"""Chapter 3: Real 8x8 RGB two-object Spatial VQA — Single-[CLS] Baseline (~50%) vs Tiny VLM (100%)."""

from __future__ import annotations

from typing import Any

import numpy as np
import torch
import torch.nn as nn

from common import (
    load_json,
    np_layernorm,
    np_linear,
    np_relu,
    np_softmax,
    save_compact_json,
    set_seed,
)

FILENAME = "ch3_tiny_vlm.json"
OBJECTS = [
    {"id": 0, "name": "橘猫", "color": [0.92, 0.55, 0.30]},
    {"id": 1, "name": "蓝杯", "color": [0.31, 0.56, 0.90]},
    {"id": 2, "name": "绿松", "color": [0.32, 0.80, 0.55]},
    {"id": 3, "name": "暖阳", "color": [0.95, 0.78, 0.30]},
]

BG_RGB = [0.09, 0.10, 0.13]
TABLE_RGB = [0.24, 0.19, 0.16]

# Four crisp 8x4 RGB pixel sprites so (left, right) forms a real 8x8 RGB scene!
# Row-major 4x4 patches: P0=TL(r0..3,c0..3), P1=TR(r0..3,c4..7), P2=BL(r4..7,c0..3), P3=BR(r4..7,c4..7)
SPRITES_8X4 = {
    0: [  # 橘猫
        "o..o",
        "oooo",
        "oeoe",
        "oddo",
        "oooo",
        "o..o",
        "____",
        "____",
    ],
    1: [  # 蓝杯
        "....",
        ".cc.",
        ".bbh",
        ".bbh",
        ".bbh",
        ".hh.",
        "____",
        "____",
    ],
    2: [  # 绿松
        ".gg.",
        "gggg",
        ".gg.",
        "gggg",
        "ffff",
        ".tt.",
        "____",
        "____",
    ],
    3: [  # 暖阳
        ".yy.",
        "ywwy",
        "ywwy",
        ".yy.",
        ".aa.",
        "....",
        "____",
        "____",
    ],
}

PAL = {
    ".": BG_RGB,
    "_": TABLE_RGB,
    "o": [0.92, 0.55, 0.28],
    "d": [0.72, 0.36, 0.16],
    "e": [0.97, 0.95, 0.88],
    "c": [0.56, 0.78, 0.98],
    "b": [0.30, 0.56, 0.90],
    "h": [0.18, 0.36, 0.68],
    "g": [0.28, 0.78, 0.50],
    "f": [0.16, 0.52, 0.34],
    "t": [0.46, 0.30, 0.18],
    "y": [0.96, 0.78, 0.28],
    "w": [0.99, 0.93, 0.66],
    "a": [0.88, 0.58, 0.22],
}


def build_sprite_rgb(obj_id: int) -> np.ndarray:
    return np.array([[PAL[ch] for ch in row] for row in SPRITES_8X4[obj_id]], dtype=np.float32)  # [8, 4, 3]


def build_scene_rgb(left_obj: int, right_obj: int) -> np.ndarray:
    left = build_sprite_rgb(left_obj)
    right = build_sprite_rgb(right_obj)
    return np.concatenate([left, right], axis=1)  # [8, 8, 3]


def extract_patches_4x48(rgb8: np.ndarray, noise_std: float, rng: np.random.Generator) -> np.ndarray:
    """Slice 8x8x3 into 4 row-major 4x4x3 = 48-dim patches: P0(TL), P1(TR), P2(BL), P3(BR)."""
    patches = []
    for pr in range(2):
        for pc in range(2):
            p = rgb8[pr * 4 : pr * 4 + 4, pc * 4 : pc * 4 + 4].reshape(48)
            patches.append(p)
    arr = np.stack(patches, axis=0).astype(np.float32)
    if noise_std > 0:
        arr = np.clip(arr + rng.normal(0.0, noise_std, size=arr.shape).astype(np.float32), 0.0, 1.0)
    return arr


def make_dataset(n_per_combo: int, noise_std: float, rng: np.random.Generator) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    xs, qs, ys = [], [], []
    for a in range(4):
        for b in range(4):
            if a == b:
                continue
            rgb = build_scene_rgb(a, b)
            for q in (0, 1):  # 0=问左边, 1=问右边
                target = a if q == 0 else b
                for _ in range(n_per_combo):
                    xs.append(extract_patches_4x48(rgb, noise_std, rng))
                    qs.append(q)
                    ys.append(target)
    X = np.stack(xs, axis=0)
    Q = np.array(qs, dtype=np.int64)
    Y = np.array(ys, dtype=np.int64)
    perm = rng.permutation(len(Y))
    return X[perm], Q[perm], Y[perm]


class ClsBaseline(nn.Module):
    """Mean-pools all 4 spatial patches into 1 [CLS] vector -> destroys left/right coordinates."""

    def __init__(self) -> None:
        super().__init__()
        self.proj = nn.Linear(48, 8)
        self.q_emb = nn.Embedding(2, 8)
        self.head = nn.Linear(16, 4)

    def forward(self, x: torch.Tensor, q: torch.Tensor) -> torch.Tensor:
        cls = x.mean(dim=1)  # [B, 48]
        v = torch.relu(self.proj(cls))
        qv = self.q_emb(q)
        return self.head(torch.cat([v, qv], dim=-1))


class TinyVLM(nn.Module):
    """Keeps 4 row-major 4x4x3 spatial patches -> MLP Projector (48->12->8) -> Hybrid-Mask 1-layer Decoder."""

    def __init__(self, d: int = 8) -> None:
        super().__init__()
        self.d = d
        self.proj1 = nn.Linear(48, 12)
        self.proj2 = nn.Linear(12, d)
        self.pos_img = nn.Parameter(torch.randn(1, 4, d) * 0.2)
        self.q_emb = nn.Embedding(2, d)
        self.ln1 = nn.LayerNorm(d)
        self.wq = nn.Linear(d, d, bias=False)
        self.wk = nn.Linear(d, d, bias=False)
        self.wv = nn.Linear(d, d, bias=False)
        self.wo = nn.Linear(d, d)
        self.ln2 = nn.LayerNorm(d)
        self.ff1 = nn.Linear(d, 16)
        self.ff2 = nn.Linear(16, d)
        self.head = nn.Linear(d, 4)

        # Hybrid mask (5x5): img(0..3) attend bidir to img(0..3), blocked from q(4); q(4) attends to all(0..4)
        mask = torch.zeros(5, 5)
        mask[:4, 4] = -1e9
        self.register_buffer("hybrid_mask", mask)

    def forward(self, x: torch.Tensor, q: torch.Tensor) -> torch.Tensor:
        img_tok = self.proj2(torch.relu(self.proj1(x))) + self.pos_img  # [B, 4, d]
        q_tok = self.q_emb(q).unsqueeze(1)  # [B, 1, d]
        seq = torch.cat([img_tok, q_tok], dim=1)  # [B, 5, d]
        n1 = self.ln1(seq)
        qq, kk, vv = self.wq(n1), self.wk(n1), self.wv(n1)
        scores = torch.matmul(qq, kk.transpose(-2, -1)) / (self.d ** 0.5) + self.hybrid_mask
        attn = torch.softmax(scores, dim=-1)
        seq = seq + self.wo(torch.matmul(attn, vv))
        n2 = self.ln2(seq)
        seq = seq + self.ff2(torch.relu(self.ff1(n2)))
        return self.head(seq[:, 4, :])


def np_forward_cls(w: dict[str, Any], x: np.ndarray, q: int) -> np.ndarray:
    cls = x.mean(axis=0)
    v = np_relu(np_linear(cls, np.array(w["proj_w"]), np.array(w["proj_b"])))
    qv = np.array(w["q_emb"])[q]
    return np_linear(np.concatenate([v, qv]), np.array(w["head_w"]), np.array(w["head_b"]))


def np_forward_vlm(w: dict[str, Any], x: np.ndarray, q: int) -> tuple[np.ndarray, np.ndarray]:
    img_tok = np_linear(
        np_relu(np_linear(x, np.array(w["proj1_w"]), np.array(w["proj1_b"]))),
        np.array(w["proj2_w"]),
        np.array(w["proj2_b"]),
    )
    img_tok = img_tok + np.array(w["pos_img"])[0]
    q_tok = np.array(w["q_emb"])[q][None, :]
    seq = np.concatenate([img_tok, q_tok], axis=0)
    n1 = np_layernorm(seq, np.array(w["ln1_w"]), np.array(w["ln1_b"]))
    qq = np_linear(n1, np.array(w["wq"]))
    kk = np_linear(n1, np.array(w["wk"]))
    vv = np_linear(n1, np.array(w["wv"]))
    mask = np.zeros((5, 5), dtype=np.float64)
    mask[:4, 4] = -1e9
    attn = np_softmax((qq @ kk.T) / np.sqrt(8.0) + mask, axis=-1)
    seq = seq + np_linear(attn @ vv, np.array(w["wo_w"]), np.array(w["wo_b"]))
    n2 = np_layernorm(seq, np.array(w["ln2_w"]), np.array(w["ln2_b"]))
    seq = seq + np_linear(
        np_relu(np_linear(n2, np.array(w["ff1_w"]), np.array(w["ff1_b"]))),
        np.array(w["ff2_w"]),
        np.array(w["ff2_b"]),
    )
    return np_linear(seq[4], np.array(w["head_w"]), np.array(w["head_b"])), attn


def run() -> dict[str, Any]:
    rng = set_seed(42)
    X_tr, Q_tr, Y_tr = make_dataset(18, 0.03, rng)
    X_te, Q_te, Y_te = make_dataset(10, 0.03, rng)
    tx, tq, ty = torch.tensor(X_tr), torch.tensor(Q_tr), torch.tensor(Y_tr)
    vx, vq, vy = torch.tensor(X_te), torch.tensor(Q_te), torch.tensor(Y_te)

    cls_m = ClsBaseline()
    vlm_m = TinyVLM(d=8)
    opt_c = torch.optim.Adam(cls_m.parameters(), lr=0.025)
    opt_v = torch.optim.Adam(vlm_m.parameters(), lr=0.02)
    loss_fn = nn.CrossEntropyLoss()

    for _ in range(360):
        opt_c.zero_grad()
        loss_fn(cls_m(tx, tq), ty).backward()
        opt_c.step()

        opt_v.zero_grad()
        loss_fn(vlm_m(tx, tq), ty).backward()
        opt_v.step()

    with torch.no_grad():
        cls_acc = float((cls_m(vx, vq).argmax(dim=1) == vy).float().mean().item())
        vlm_acc = float((vlm_m(vx, vq).argmax(dim=1) == vy).float().mean().item())

    cw = {
        "proj_w": cls_m.proj.weight.detach().numpy(),
        "proj_b": cls_m.proj.bias.detach().numpy(),
        "q_emb": cls_m.q_emb.weight.detach().numpy(),
        "head_w": cls_m.head.weight.detach().numpy(),
        "head_b": cls_m.head.bias.detach().numpy(),
    }
    vw = {
        "proj1_w": vlm_m.proj1.weight.detach().numpy(),
        "proj1_b": vlm_m.proj1.bias.detach().numpy(),
        "proj2_w": vlm_m.proj2.weight.detach().numpy(),
        "proj2_b": vlm_m.proj2.bias.detach().numpy(),
        "pos_img": vlm_m.pos_img.detach().numpy(),
        "q_emb": vlm_m.q_emb.weight.detach().numpy(),
        "ln1_w": vlm_m.ln1.weight.detach().numpy(),
        "ln1_b": vlm_m.ln1.bias.detach().numpy(),
        "wq": vlm_m.wq.weight.detach().numpy(),
        "wk": vlm_m.wk.weight.detach().numpy(),
        "wv": vlm_m.wv.weight.detach().numpy(),
        "wo_w": vlm_m.wo.weight.detach().numpy(),
        "wo_b": vlm_m.wo.bias.detach().numpy(),
        "ln2_w": vlm_m.ln2.weight.detach().numpy(),
        "ln2_b": vlm_m.ln2.bias.detach().numpy(),
        "ff1_w": vlm_m.ff1.weight.detach().numpy(),
        "ff1_b": vlm_m.ff1.bias.detach().numpy(),
        "ff2_w": vlm_m.ff2.weight.detach().numpy(),
        "ff2_b": vlm_m.ff2.bias.detach().numpy(),
        "head_w": vlm_m.head.weight.detach().numpy(),
        "head_b": vlm_m.head.bias.detach().numpy(),
    }

    sample_pairs = [(0, 1), (1, 0), (2, 3), (0, 2)]
    samples = []
    for a, b in sample_pairs:
        rgb = build_scene_rgb(a, b)
        samples.append({
            "left": a,
            "right": b,
            "label": f"左{OBJECTS[a]['name']} · 右{OBJECTS[b]['name']}",
            "patches": extract_patches_4x48(rgb, 0.0, rng),
        })

    # Inspect attention grounding on sample 0
    _, attn_left = np_forward_vlm(vw, samples[0]["patches"], 0)
    _, attn_right = np_forward_vlm(vw, samples[0]["patches"], 1)
    left_focus = float(attn_left[4, 0] + attn_left[4, 2])
    right_focus = float(attn_right[4, 1] + attn_right[4, 3])
    print(f"[ch3] clsAcc={cls_acc:.3f} vlmAcc={vlm_acc:.3f} | attnLeft->(P0+P2)={left_focus:.3f} attnRight->(P1+P3)={right_focus:.3f}")

    sx = samples[0]["patches"]
    with torch.no_grad():
        pt_c = cls_m(torch.tensor(sx[None]), torch.tensor([0])).numpy()[0]
        pt_v = vlm_m(torch.tensor(sx[None]), torch.tensor([0])).numpy()[0]
    raw_diff = max(
        float(np.max(np.abs(pt_c - np_forward_cls(cw, sx, 0)))),
        float(np.max(np.abs(pt_v - np_forward_vlm(vw, sx, 0)[0]))),
    )

    sprites_json = {str(k): np.round(build_sprite_rgb(k), 3).tolist() for k in range(4)}

    payload = {
        "task": "真实 8×8 双物体像素图空间问答（问左 / 问右 · 行主序 P0..P3）",
        "objects": OBJECTS,
        "sprites": sprites_json,
        "metrics": {
            "clsParams": sum(p.numel() for p in cls_m.parameters()),
            "vlmParams": sum(p.numel() for p in vlm_m.parameters()),
            "clsTestAcc": cls_acc,
            "vlmTestAcc": vlm_acc,
            "leftAttnFocus": left_focus,
            "rightAttnFocus": right_focus,
        },
        "samples": samples,
        "clsBaseline": {"weights": cw},
        "tinyVlm": {"weights": vw},
    }
    _, size_bytes = save_compact_json(FILENAME, payload)
    loaded = load_json(FILENAME)
    json_diff = max(
        float(np.max(np.abs(pt_c - np_forward_cls(loaded["clsBaseline"]["weights"], sx, 0)))),
        float(np.max(np.abs(pt_v - np_forward_vlm(loaded["tinyVlm"]["weights"], sx, 0)[0]))),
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
