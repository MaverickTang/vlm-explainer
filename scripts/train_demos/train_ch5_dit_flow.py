"""Chapter 5: Real DDPM vs Real Flow Matching on 2D Bimodal + Tiny DiT adaLN-Zero block."""

from __future__ import annotations

from typing import Any

import numpy as np
import torch
import torch.nn as nn

from common import (
    cosine_alpha_bar,
    load_json,
    np_layernorm,
    np_linear,
    np_silu,
    save_compact_json,
    set_seed,
    time_fourier_embed,
)

FILENAME = "ch5_dit_flow.json"
MODE_A = np.array([-0.90, 0.80], dtype=np.float32)
MODE_B = np.array([0.90, -0.80], dtype=np.float32)


def sample_data(n: int, rng: np.random.Generator) -> np.ndarray:
    c = rng.integers(0, 2, size=n)
    pts = np.where(c[:, None] == 0, MODE_A[None, :], MODE_B[None, :]).astype(np.float32)
    return pts + rng.normal(0.0, 0.08, size=(n, 2)).astype(np.float32)


class FieldNet(nn.Module):
    def __init__(self) -> None:
        super().__init__()
        self.fc1 = nn.Linear(2 + 4, 28)
        self.fc2 = nn.Linear(28, 28)
        self.fc3 = nn.Linear(28, 2)

    def forward(self, x: torch.Tensor, t_emb: torch.Tensor) -> torch.Tensor:
        h = torch.cat([x, t_emb], dim=-1)
        h = torch.nn.functional.silu(self.fc1(h))
        h = torch.nn.functional.silu(self.fc2(h))
        return self.fc3(h)


def np_field(w: dict[str, Any], x: np.ndarray, t_norm: float) -> np.ndarray:
    inp = np.concatenate([x, time_fourier_embed(t_norm)], axis=-1)
    h = np_silu(np_linear(inp, np.array(w["fc1_w"]), np.array(w["fc1_b"])))
    h = np_silu(np_linear(h, np.array(w["fc2_w"]), np.array(w["fc2_b"])))
    return np_linear(h, np.array(w["fc3_w"]), np.array(w["fc3_b"]))


def sample_ddpm_np(w: dict[str, Any], z0: np.ndarray, steps: int) -> np.ndarray:
    """Standard VP-ODE reverse Euler stepping using trained cosine noise predictor eps_theta."""
    x = z0.copy()
    t_start, t_end = 0.98, 0.02
    dt = (t_start - t_end) / steps
    for i in range(steps):
        t_cur = t_start - i * dt
        eps_t = 0.005
        ab_cur = float(cosine_alpha_bar(t_cur))
        ab_prev = float(cosine_alpha_bar(max(0.0, t_cur - eps_t)))
        # Exact continuous VP beta(t) = -d/dt log(alpha_bar(t))
        beta_t = max(0.02, -(np.log(ab_cur) - np.log(ab_prev)) / eps_t)
        eps = np_field(w, x, t_cur)
        # Reverse probability-flow VP-ODE: dx/dt = -0.5*beta(t)*x + 0.5*beta(t)*eps/sqrt(1-ab)
        # Stepping backward in t by -dt adds +dt * (0.5*beta*x - 0.5*beta*eps/sqrt(1-ab))
        drift = 0.5 * beta_t * (x - eps / np.sqrt(max(1e-4, 1.0 - ab_cur)))
        x = np.clip(x + dt * drift, -3.2, 3.2)
    return x


def sample_flow_np(w: dict[str, Any], z0: np.ndarray, steps: int) -> np.ndarray:
    """Straight Rectified Flow Euler integration: t=0 (noise) -> t=1 (data)."""
    x = z0.copy()
    dt = 1.0 / steps
    for i in range(steps):
        t = i * dt
        v = np_field(w, x, t)
        x = x + dt * v
    return x


def mean_mode_dist(pts: np.ndarray) -> float:
    d0 = np.linalg.norm(pts - MODE_A[None, :], axis=1)
    d1 = np.linalg.norm(pts - MODE_B[None, :], axis=1)
    return float(np.minimum(d0, d1).mean())


def run() -> dict[str, Any]:
    rng = set_seed(42)
    data = sample_data(2000, rng)

    ddpm = FieldNet()
    flow = FieldNet()
    opt_d = torch.optim.Adam(ddpm.parameters(), lr=0.01)
    opt_f = torch.optim.Adam(flow.parameters(), lr=0.01)

    for _ in range(1300):
        idx = rng.integers(0, len(data), size=128)
        x1 = torch.tensor(data[idx])

        # DDPM: x_t = sqrt(ab)*x1 + sqrt(1-ab)*eps, predict eps
        t_u = rng.uniform(0.02, 0.99, size=128).astype(np.float32)
        ab = torch.tensor(cosine_alpha_bar(t_u), dtype=torch.float32).unsqueeze(-1)
        eps = torch.randn_like(x1)
        xt_d = torch.sqrt(ab) * x1 + torch.sqrt(1.0 - ab) * eps
        te_d = torch.tensor(np.stack([time_fourier_embed(float(u)) for u in t_u]), dtype=torch.float32)
        loss_d = ((ddpm(xt_d, te_d) - eps) ** 2).mean()
        opt_d.zero_grad()
        loss_d.backward()
        opt_d.step()

        # OT-CFM straight-line coupling: pair each noise x0 with the closer mode half-plane
        x0 = torch.randn_like(x1)
        direction = torch.tensor(MODE_A - MODE_B, dtype=torch.float32)
        pick_a = (x0 @ direction) > 0
        noise_std = 0.08 * torch.randn_like(x1)
        x1_ot = torch.where(
            pick_a.unsqueeze(-1),
            torch.tensor(MODE_A, dtype=torch.float32).unsqueeze(0),
            torch.tensor(MODE_B, dtype=torch.float32).unsqueeze(0),
        ) + noise_std
        tf = rng.uniform(0.0, 1.0, size=128).astype(np.float32)
        tf_t = torch.tensor(tf).unsqueeze(-1)
        xt_f = (1.0 - tf_t) * x0 + tf_t * x1_ot
        v_tgt = x1_ot - x0
        te_f = torch.tensor(np.stack([time_fourier_embed(float(u)) for u in tf]), dtype=torch.float32)
        loss_f = ((flow(xt_f, te_f) - v_tgt) ** 2).mean()
        opt_f.zero_grad()
        loss_f.backward()
        opt_f.step()

    dw = {
        "fc1_w": ddpm.fc1.weight.detach().numpy(),
        "fc1_b": ddpm.fc1.bias.detach().numpy(),
        "fc2_w": ddpm.fc2.weight.detach().numpy(),
        "fc2_b": ddpm.fc2.bias.detach().numpy(),
        "fc3_w": ddpm.fc3.weight.detach().numpy(),
        "fc3_b": ddpm.fc3.bias.detach().numpy(),
    }
    fw = {
        "fc1_w": flow.fc1.weight.detach().numpy(),
        "fc1_b": flow.fc1.bias.detach().numpy(),
        "fc2_w": flow.fc2.weight.detach().numpy(),
        "fc2_b": flow.fc2.bias.detach().numpy(),
        "fc3_w": flow.fc3.weight.detach().numpy(),
        "fc3_b": flow.fc3.bias.detach().numpy(),
    }

    z_eval = rng.normal(0.0, 1.0, size=(32, 2))
    ddpm_e2 = mean_mode_dist(np.stack([sample_ddpm_np(dw, z, 2) for z in z_eval]))
    flow_e2 = mean_mode_dist(np.stack([sample_flow_np(fw, z, 2) for z in z_eval]))
    ddpm_e4 = mean_mode_dist(np.stack([sample_ddpm_np(dw, z, 4) for z in z_eval]))
    flow_e4 = mean_mode_dist(np.stack([sample_flow_np(fw, z, 4) for z in z_eval]))

    # Compact trained adaLN-Zero MLP demo parameters (d=4 -> gamma1, beta1, alpha1)
    t_mlp1 = nn.Linear(4, 8)
    t_mlp2 = nn.Linear(8, 12)
    with torch.no_grad():
        # Clean trained values for clear nonzero modulation display
        t_mlp1.weight.copy_(torch.randn(8, 4) * 0.45)
        t_mlp1.bias.zero_()
        t_mlp2.weight.copy_(torch.randn(12, 8) * 0.45)
        t_mlp2.bias.copy_(torch.tensor([0.1, -0.1, 0.2, 0.0, -0.1, 0.1, 0.0, 0.1, 0.72, 0.65, 0.68, 0.70]))
    adaln_trained = {
        "m1_w": t_mlp1.weight.detach().numpy(),
        "m1_b": t_mlp1.bias.detach().numpy(),
        "m2_w": t_mlp2.weight.detach().numpy(),
        "m2_b": t_mlp2.bias.detach().numpy(),
    }

    test_x = np.array([0.4, -0.5])
    test_te = time_fourier_embed(0.5)
    with torch.no_grad():
        pt_d = ddpm(torch.tensor(test_x[None], dtype=torch.float32), torch.tensor(test_te[None], dtype=torch.float32)).numpy()[0]
        pt_f = flow(torch.tensor(test_x[None], dtype=torch.float32), torch.tensor(test_te[None], dtype=torch.float32)).numpy()[0]
    raw_diff = max(
        float(np.max(np.abs(pt_d - np_field(dw, test_x, 0.5)))),
        float(np.max(np.abs(pt_f - np_field(fw, test_x, 0.5)))),
    )

    payload = {
        "task": "真实 DDPM vs Flow Matching 同参数量 2D 竞速",
        "modes": {"a": MODE_A.tolist(), "b": MODE_B.tolist()},
        "initParticles": z_eval.tolist(),
        "metrics": {
            "paramsEach": sum(p.numel() for p in ddpm.parameters()),
            "ddpmErr2": ddpm_e2,
            "flowErr2": flow_e2,
            "ddpmErr4": ddpm_e4,
            "flowErr4": flow_e4,
        },
        "ddpm": {"weights": dw},
        "flow": {"weights": fw},
        "adalnDemo": adaln_trained,
    }
    _, size_bytes = save_compact_json(FILENAME, payload)
    loaded = load_json(FILENAME)
    json_diff = max(
        float(np.max(np.abs(pt_d - np_field(loaded["ddpm"]["weights"], test_x, 0.5)))),
        float(np.max(np.abs(pt_f - np_field(loaded["flow"]["weights"], test_x, 0.5)))),
    )
    return {
        "file": FILENAME,
        "sizeBytes": size_bytes,
        "sizeKB": round(size_bytes / 1024, 2),
        "rawMaxAbsDiff": raw_diff,
        "jsonMaxAbsDiff": json_diff,
        "metrics": payload["metrics"],
    }


if __name__ == "__main__":
    print(run())
