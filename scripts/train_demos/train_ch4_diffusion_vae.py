"""Chapter 4: 2D Bimodal Denoising + CFG + 8x8 Tiny Autoencoder + 2D->8x8 CatDecoder."""

from __future__ import annotations

from typing import Any

import numpy as np
import torch
import torch.nn as nn

from common import (
    cosine_alpha_bar,
    load_json,
    np_linear,
    np_relu,
    np_silu,
    np_tanh,
    save_compact_json,
    set_seed,
    time_fourier_embed,
)

FILENAME = "ch4_diffusion_vae.json"

# Six crisp 8x8 grayscale icons (-1..+1) for Tiny AE
ICONS_8 = {
    "cat": [
        "10000100",
        "11001100",
        "11111100",
        "10110100",
        "11111100",
        "01111000",
        "00000000",
        "00000000",
    ],
    "cup": [
        "00100100",
        "00010000",
        "01111100",
        "01111110",
        "01111110",
        "01111100",
        "00111000",
        "00000000",
    ],
    "plus": [
        "00011000",
        "00011000",
        "00011000",
        "11111111",
        "11111111",
        "00011000",
        "00011000",
        "00011000",
    ],
    "ring": [
        "00111100",
        "01000010",
        "10000001",
        "10000001",
        "10000001",
        "10000001",
        "01000010",
        "00111100",
    ],
    "peak": [
        "00011000",
        "00111100",
        "01111110",
        "11111111",
        "01100110",
        "01100110",
        "11111111",
        "00000000",
    ],
    "diag": [
        "11000000",
        "01100000",
        "00110000",
        "00011000",
        "00001100",
        "00000110",
        "00000011",
        "00000000",
    ],
}
ICON_LABELS = {"cat": "橘猫", "cup": "咖啡杯", "plus": "十字", "ring": "圆环", "peak": "雪山", "diag": "斜杠"}

# Left-facing vs Right-facing 8x8 cat silhouettes matching src/data/scenes.js
CAT_LEFT_ROWS = [
    "oo..o...",
    "ooooo...",
    "eoeoo...",
    "oooo....",
    ".oooo...",
    ".ooooo..",
    "..o..o..",
    "........",
]
CAT_RIGHT_ROWS = [
    "...o..oo",
    "...ooooo",
    "...ooeoe",
    "....oooo",
    "...oooo.",
    "..ooooo.",
    "..o..o..",
    "........",
]


def cat_rows_to_vec64(rows: list[str]) -> np.ndarray:
    cmap = {".": -1.0, "o": 0.55, "e": 1.0}
    return np.array([[cmap[ch] for ch in r] for r in rows], dtype=np.float32).reshape(64)


def icons_to_np() -> tuple[list[str], np.ndarray]:
    keys = list(ICONS_8.keys())
    arr = np.stack(
        [
            np.array([[1.0 if ch == "1" else -1.0 for ch in row] for row in ICONS_8[k]], dtype=np.float32).reshape(64)
            for k in keys
        ],
        axis=0,
    )
    return keys, arr


def sample_bimodal(n: int, rng: np.random.Generator) -> tuple[np.ndarray, np.ndarray]:
    """Two clean 2D clusters: class 0 upper-left (-0.75, +0.65), class 1 lower-right (+0.75, -0.65)."""
    labels = rng.integers(0, 2, size=n)
    pts = np.zeros((n, 2), dtype=np.float32)
    for i, c in enumerate(labels):
        if c == 0:
            pts[i] = np.array([-0.75, 0.65]) + rng.normal(0.0, 0.14, size=2)
        else:
            pts[i] = np.array([0.75, -0.65]) + rng.normal(0.0, 0.14, size=2)
    return pts, labels.astype(np.int64)


class MseOneStep(nn.Module):
    def __init__(self) -> None:
        super().__init__()
        self.fc1 = nn.Linear(2, 16)
        self.fc2 = nn.Linear(16, 2)

    def forward(self, z: torch.Tensor) -> torch.Tensor:
        return self.fc2(torch.relu(self.fc1(z)))


class TinyCondDenoiser(nn.Module):
    def __init__(self) -> None:
        super().__init__()
        self.fc1 = nn.Linear(2 + 4 + 3, 28)
        self.fc2 = nn.Linear(28, 28)
        self.fc3 = nn.Linear(28, 2)

    def forward(self, x_t: torch.Tensor, t_emb: torch.Tensor, cond: torch.Tensor) -> torch.Tensor:
        h = torch.cat([x_t, t_emb, cond], dim=-1)
        h = torch.nn.functional.silu(self.fc1(h))
        h = torch.nn.functional.silu(self.fc2(h))
        return self.fc3(h)


class TinyAE(nn.Module):
    def __init__(self) -> None:
        super().__init__()
        self.enc1 = nn.Linear(64, 16)
        self.enc2 = nn.Linear(16, 6)
        self.dec1 = nn.Linear(6, 16)
        self.dec2 = nn.Linear(16, 64)

    def encode(self, x: torch.Tensor) -> torch.Tensor:
        return self.enc2(torch.nn.functional.silu(self.enc1(x)))

    def decode(self, z: torch.Tensor) -> torch.Tensor:
        return torch.tanh(self.dec2(torch.nn.functional.silu(self.dec1(z))))

    def forward(self, x: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
        z = self.encode(x)
        return self.decode(z), z


class CatDecoder2D(nn.Module):
    """Real neural decoder mapping any 2D latent point -> 8x8 cat image (-1..+1)."""

    def __init__(self) -> None:
        super().__init__()
        self.fc1 = nn.Linear(2, 16)
        self.fc2 = nn.Linear(16, 64)

    def forward(self, pt: torch.Tensor) -> torch.Tensor:
        return torch.tanh(self.fc2(torch.nn.functional.silu(self.fc1(pt))))


def np_mse_forward(w: dict[str, Any], z: np.ndarray) -> np.ndarray:
    return np_linear(np_relu(np_linear(z, np.array(w["fc1_w"]), np.array(w["fc1_b"]))), np.array(w["fc2_w"]), np.array(w["fc2_b"]))


def np_den_forward(w: dict[str, Any], xt: np.ndarray, t_norm: float, cond: np.ndarray) -> np.ndarray:
    te = time_fourier_embed(t_norm)
    inp = np.concatenate([xt, te, cond], axis=-1)
    h = np_silu(np_linear(inp, np.array(w["fc1_w"]), np.array(w["fc1_b"])))
    h = np_silu(np_linear(h, np.array(w["fc2_w"]), np.array(w["fc2_b"])))
    return np_linear(h, np.array(w["fc3_w"]), np.array(w["fc3_b"]))


def np_ae_forward(w: dict[str, Any], x: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    z = np_linear(np_silu(np_linear(x, np.array(w["enc1_w"]), np.array(w["enc1_b"]))), np.array(w["enc2_w"]), np.array(w["enc2_b"]))
    out = np_tanh(np_linear(np_silu(np_linear(z, np.array(w["dec1_w"]), np.array(w["dec1_b"]))), np.array(w["dec2_w"]), np.array(w["dec2_b"])))
    return out, z


def np_cat_dec_forward(w: dict[str, Any], pt: np.ndarray) -> np.ndarray:
    h = np_silu(np_linear(pt, np.array(w["fc1_w"]), np.array(w["fc1_b"])))
    return np_tanh(np_linear(h, np.array(w["fc2_w"]), np.array(w["fc2_b"])))


def run() -> dict[str, Any]:
    rng = set_seed(42)
    x0_np, y_np = sample_bimodal(1600, rng)

    # 1. One-step MSE regressor (noise -> image)
    mse_m = MseOneStep()
    opt_mse = torch.optim.Adam(mse_m.parameters(), lr=0.02)
    x0_t = torch.tensor(x0_np)
    for _ in range(300):
        z = torch.randn_like(x0_t)
        pred = mse_m(z)
        loss = ((pred - x0_t) ** 2).mean()
        opt_mse.zero_grad()
        loss.backward()
        opt_mse.step()

    with torch.no_grad():
        mse_preds = mse_m(torch.randn(40, 2)).numpy()
        mse_mean_dist = float(np.linalg.norm(mse_preds.mean(axis=0)))

    # 2. Conditional Diffusion Denoiser (cosine schedule, 15% unconditional dropout for CFG)
    den_m = TinyCondDenoiser()
    opt_den = torch.optim.Adam(den_m.parameters(), lr=0.008)
    for _ in range(900):
        idx = rng.integers(0, len(x0_np), size=128)
        bx = torch.tensor(x0_np[idx])
        by = y_np[idx]
        t_u = rng.uniform(0.02, 0.99, size=128).astype(np.float32)
        ab = torch.tensor(cosine_alpha_bar(t_u), dtype=torch.float32).unsqueeze(-1)
        eps = torch.randn_like(bx)
        xt = torch.sqrt(ab) * bx + torch.sqrt(1.0 - ab) * eps
        te = torch.tensor(np.stack([time_fourier_embed(float(u)) for u in t_u]), dtype=torch.float32)
        cond = np.zeros((128, 3), dtype=np.float32)
        for i, c in enumerate(by):
            if rng.random() < 0.15:
                cond[i, 2] = 1.0  # unconditional null token
            else:
                cond[i, c] = 1.0
        pred_eps = den_m(xt, te, torch.tensor(cond))
        loss = ((pred_eps - eps) ** 2).mean()
        opt_den.zero_grad()
        loss.backward()
        opt_den.step()

    # 3. Tiny 8x8 Autoencoder (64 -> 6 -> 64)
    icon_keys, icon_np = icons_to_np()
    icon_t = torch.tensor(icon_np)
    ae_m = TinyAE()
    opt_ae = torch.optim.Adam(ae_m.parameters(), lr=0.03)
    for _ in range(500):
        rec, _ = ae_m(icon_t)
        loss = ((rec - icon_t) ** 2).mean()
        opt_ae.zero_grad()
        loss.backward()
        opt_ae.step()

    with torch.no_grad():
        ae_rec, _ = ae_m(icon_t)
        ae_mse = float(((ae_rec - icon_t) ** 2).mean().item())

    # 4. Real 2D -> 8x8 CatDecoder2D so every particle in Ch4 & Ch5 decodes into a live 8x8 image!
    cat_left = cat_rows_to_vec64(CAT_LEFT_ROWS)
    cat_right = cat_rows_to_vec64(CAT_RIGHT_ROWS)
    cat_mean = 0.5 * (cat_left + cat_right)

    n_each = 160
    pts_left = np.array([-0.75, 0.65], dtype=np.float32) + rng.normal(0.0, 0.14, size=(n_each, 2)).astype(np.float32)
    pts_right = np.array([0.75, -0.65], dtype=np.float32) + rng.normal(0.0, 0.14, size=(n_each, 2)).astype(np.float32)
    pts_mid = rng.normal(0.0, 0.16, size=(n_each, 2)).astype(np.float32)

    # Outer noise/overshoot ring so starting noise & CFG overshoots decode to visibly corrupted static
    angles = rng.uniform(0.0, 2.0 * np.pi, size=n_each).astype(np.float32)
    radii = rng.uniform(1.45, 2.25, size=n_each).astype(np.float32)
    pts_out = np.stack([radii * np.cos(angles), radii * np.sin(angles)], axis=1).astype(np.float32)
    static_targets = np.clip(
        cat_mean[None, :] * 0.25 + rng.normal(0.0, 0.72, size=(n_each, 64)).astype(np.float32),
        -1.0,
        1.0,
    )

    dec_x = torch.tensor(np.concatenate([pts_left, pts_right, pts_mid, pts_out], axis=0))
    dec_y = torch.tensor(
        np.concatenate([
            np.repeat(cat_left[None, :], n_each, axis=0),
            np.repeat(cat_right[None, :], n_each, axis=0),
            np.repeat(cat_mean[None, :], n_each, axis=0),
            static_targets,
        ], axis=0)
    )

    cat_dec_m = CatDecoder2D()
    opt_dec = torch.optim.Adam(cat_dec_m.parameters(), lr=0.025)
    for _ in range(700):
        pred_img = cat_dec_m(dec_x)
        loss = ((pred_img - dec_y) ** 2).mean()
        opt_dec.zero_grad()
        loss.backward()
        opt_dec.step()

    with torch.no_grad():
        c0_rec = cat_dec_m(torch.tensor([[-0.75, 0.65]])).numpy()[0]
        c1_rec = cat_dec_m(torch.tensor([[0.75, -0.65]])).numpy()[0]
        mid_rec = cat_dec_m(torch.tensor([[0.0, 0.0]])).numpy()[0]
        cat_dec_mse = float(
            (
                np.mean((c0_rec - cat_left) ** 2)
                + np.mean((c1_rec - cat_right) ** 2)
                + np.mean((mid_rec - cat_mean) ** 2)
            ) / 3.0
        )
    print(f"[ch4] aeMse={ae_mse:.4f} | catDecMse={cat_dec_mse:.4f} | catDecParams={sum(p.numel() for p in cat_dec_m.parameters())}")

    mse_w = {
        "fc1_w": mse_m.fc1.weight.detach().numpy(),
        "fc1_b": mse_m.fc1.bias.detach().numpy(),
        "fc2_w": mse_m.fc2.weight.detach().numpy(),
        "fc2_b": mse_m.fc2.bias.detach().numpy(),
    }
    den_w = {
        "fc1_w": den_m.fc1.weight.detach().numpy(),
        "fc1_b": den_m.fc1.bias.detach().numpy(),
        "fc2_w": den_m.fc2.weight.detach().numpy(),
        "fc2_b": den_m.fc2.bias.detach().numpy(),
        "fc3_w": den_m.fc3.weight.detach().numpy(),
        "fc3_b": den_m.fc3.bias.detach().numpy(),
    }
    ae_w = {
        "enc1_w": ae_m.enc1.weight.detach().numpy(),
        "enc1_b": ae_m.enc1.bias.detach().numpy(),
        "enc2_w": ae_m.enc2.weight.detach().numpy(),
        "enc2_b": ae_m.enc2.bias.detach().numpy(),
        "dec1_w": ae_m.dec1.weight.detach().numpy(),
        "dec1_b": ae_m.dec1.bias.detach().numpy(),
        "dec2_w": ae_m.dec2.weight.detach().numpy(),
        "dec2_b": ae_m.dec2.bias.detach().numpy(),
    }
    cat_dec_w = {
        "fc1_w": cat_dec_m.fc1.weight.detach().numpy(),
        "fc1_b": cat_dec_m.fc1.bias.detach().numpy(),
        "fc2_w": cat_dec_m.fc2.weight.detach().numpy(),
        "fc2_b": cat_dec_m.fc2.bias.detach().numpy(),
    }

    # Parity check
    test_x = np.array([0.2, -0.3], dtype=np.float64)
    test_cond = np.array([1.0, 0.0, 0.0], dtype=np.float64)
    test_te = time_fourier_embed(0.5)
    with torch.no_grad():
        pt_mse = mse_m(torch.tensor(test_x[None], dtype=torch.float32)).numpy()[0]
        pt_den = den_m(
            torch.tensor(test_x[None], dtype=torch.float32),
            torch.tensor(test_te[None], dtype=torch.float32),
            torch.tensor(test_cond[None], dtype=torch.float32),
        ).numpy()[0]
        pt_ae, _ = ae_m(icon_t[:1])
        pt_ae = pt_ae.numpy()[0]
        pt_cat = cat_dec_m(torch.tensor([[-0.75, 0.65]], dtype=torch.float32)).numpy()[0]

    raw_diff = max(
        float(np.max(np.abs(pt_mse - np_mse_forward(mse_w, test_x)))),
        float(np.max(np.abs(pt_den - np_den_forward(den_w, test_x, 0.5, test_cond)))),
        float(np.max(np.abs(pt_ae - np_ae_forward(ae_w, icon_np[0])[0]))),
        float(np.max(np.abs(pt_cat - np_cat_dec_forward(cat_dec_w, np.array([-0.75, 0.65]))))),
    )

    payload = {
        "task": "2D 双峰条件去噪 (CFG) + 8×8 微型自编码器 + 2D→8×8 实时小猫解码器",
        "modes": {"c0": [-0.75, 0.65], "c1": [0.75, -0.65]},
        "metrics": {
            "mseMeanNorm": mse_mean_dist,
            "denoiserParams": sum(p.numel() for p in den_m.parameters()),
            "aeParams": sum(p.numel() for p in ae_m.parameters()),
            "aeReconMse": ae_mse,
            "catDecoderParams": sum(p.numel() for p in cat_dec_m.parameters()),
            "catDecoderMse": cat_dec_mse,
        },
        "initParticles": rng.normal(0.0, 1.0, size=(32, 2)).tolist(),
        "mseOneStep": {"weights": mse_w},
        "denoiser": {"weights": den_w},
        "ae": {
            "weights": ae_w,
            "icons": [{"id": k, "label": ICON_LABELS[k], "vec64": icon_np[i].tolist()} for i, k in enumerate(icon_keys)],
        },
        "catDecoder": {"weights": cat_dec_w},
    }
    _, size_bytes = save_compact_json(FILENAME, payload)
    loaded = load_json(FILENAME)
    json_diff = max(
        float(np.max(np.abs(pt_mse - np_mse_forward(loaded["mseOneStep"]["weights"], test_x)))),
        float(np.max(np.abs(pt_den - np_den_forward(loaded["denoiser"]["weights"], test_x, 0.5, test_cond)))),
        float(np.max(np.abs(pt_ae - np_ae_forward(loaded["ae"]["weights"], icon_np[0])[0]))),
        float(np.max(np.abs(pt_cat - np_cat_dec_forward(loaded["catDecoder"]["weights"], np.array([-0.75, 0.65]))))),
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
