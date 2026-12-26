"""Chapter 1: 12x12 Pet-Meal Matching Task ('给小动物端菜') — Shallow CNN (~50%) vs Tiny ViT (100%).

Layout (12x12 RGB):
  - Rows 0..3:  background wall
  - Rows 4..7, Cols 0..3 (Patch P3):  animal sprite ('cat' 橘猫 or 'dog' 蓝狗)
  - Rows 4..7, Cols 4..7 (Patch P4):  empty 4-column table gap (wall BG)
  - Rows 4..7, Cols 8..11 (Patch P5): food sprite ('fish' 小鱼 or 'bone' 骨头)
  - Rows 8..9, Cols 0..11:            constant wooden tabletop
  - Rows 10..11:                      background under table

Because animal (cols 0..3) and food (cols 8..11) are separated by 4 columns (8 - 3 = 5),
a 2-layer 3x3 CNN (receptive field 5x5, radius 2) can never see both objects together,
capping GAP + Linear classification at ~50%. A 1-layer TinyViT (3x3=9 patches of 4x4x3=48
+ [CLS] readout) links P3 and P5 in layer 1 and reaches 100%.
"""

from __future__ import annotations

from typing import Any

import numpy as np
import torch
import torch.nn as nn

from common import (
    load_json,
    np_conv2d_same,
    np_layernorm,
    np_linear,
    np_relu,
    np_softmax,
    save_compact_json,
    set_seed,
)

FILENAME = "ch1_vit_relation.json"

BG = np.array([0.08, 0.09, 0.12], dtype=np.float32)
TABLE_TOP = np.array([0.24, 0.18, 0.13], dtype=np.float32)
TABLE_SUB = np.array([0.16, 0.12, 0.09], dtype=np.float32)


def _sprite_from_palette(rows: list[str], palette: dict[str, list[float]]) -> np.ndarray:
    """Return [4, 4, 3] float32 array in HWC RGB order."""
    arr = np.zeros((4, 4, 3), dtype=np.float32)
    for r, row in enumerate(rows):
        for c, ch in enumerate(row):
            arr[r, c] = palette[ch]
    return arr


SPRITES_HWC: dict[str, np.ndarray] = {
    # 橘猫: pointed ears on row 0, bright orange face & dark eyes, cream cheeks & pink nose
    "cat": _sprite_from_palette(
        [
            "D..D",
            "OEEO",
            "WPPW",
            "OWWO",
        ],
        {
            ".": BG.tolist(),
            "D": [0.80, 0.42, 0.16],
            "O": [0.95, 0.58, 0.25],
            "E": [0.12, 0.12, 0.14],
            "W": [0.97, 0.89, 0.78],
            "P": [0.92, 0.50, 0.58],
        },
    ),
    # 蓝狗: floppy dark-blue ears, blue head, dark eyes, light snout & nose
    "dog": _sprite_from_palette(
        [
            "FBBF",
            "FNNF",
            "FCCF",
            ".CN.",
        ],
        {
            ".": BG.tolist(),
            "F": [0.16, 0.34, 0.64],
            "B": [0.34, 0.60, 0.94],
            "N": [0.10, 0.11, 0.15],
            "C": [0.82, 0.88, 0.96],
        },
    ),
    # 小鱼: bright cyan/silver <>< silhouette with forked teal tail
    "fish": _sprite_from_palette(
        [
            ".T.K",
            "TET.",
            "TST.",
            ".S.K",
        ],
        {
            ".": BG.tolist(),
            "T": [0.22, 0.80, 0.84],
            "E": [0.09, 0.11, 0.14],
            "S": [0.76, 0.94, 0.96],
            "K": [0.14, 0.56, 0.66],
        },
    ),
    # 骨头: classic double-knob ivory bone
    "bone": _sprite_from_palette(
        [
            "I..I",
            "IIII",
            "H..H",
            "....",
        ],
        {
            ".": BG.tolist(),
            "I": [0.95, 0.93, 0.86],
            "H": [0.78, 0.75, 0.67],
        },
    ),
}

CONFIGS = [
    ("cat", "fish", 1),
    ("dog", "bone", 1),
    ("cat", "bone", 0),
    ("dog", "fish", 0),
]


def make_image(animal_key: str, food_key: str, noise_std: float, rng: np.random.Generator) -> np.ndarray:
    img = np.broadcast_to(BG[:, None, None], (3, 12, 12)).copy()
    img[:, 8, :] = TABLE_TOP[:, None]
    img[:, 9, :] = TABLE_SUB[:, None]
    # Place 4x4 HWC sprites into CHW slices at P3 (r=4..7, c=0..3) and P5 (r=4..7, c=8..11)
    img[:, 4:8, 0:4] = np.transpose(SPRITES_HWC[animal_key], (2, 0, 1))
    img[:, 4:8, 8:12] = np.transpose(SPRITES_HWC[food_key], (2, 0, 1))
    if noise_std > 0:
        img = img + rng.normal(0.0, noise_std, size=img.shape).astype(np.float32)
    return np.clip(img, 0.0, 1.0)


def make_dataset(n_per_cfg: int, noise_std: float, rng: np.random.Generator) -> tuple[np.ndarray, np.ndarray]:
    xs, ys = [], []
    for animal_key, food_key, label in CONFIGS:
        for _ in range(n_per_cfg):
            xs.append(make_image(animal_key, food_key, noise_std, rng))
            ys.append(label)
    X = np.stack(xs, axis=0)
    y = np.asarray(ys, dtype=np.int64)
    perm = rng.permutation(len(y))
    return X[perm], y[perm]


class ShallowCNN(nn.Module):
    """2-layer 3x3 Conv (receptive field 5x5 < gap 5) + Global Average Pooling -> Linear(6, 2)."""

    def __init__(self) -> None:
        super().__init__()
        self.conv1 = nn.Conv2d(3, 6, kernel_size=3, padding=1)
        self.conv2 = nn.Conv2d(6, 6, kernel_size=3, padding=1)
        self.head = nn.Linear(6, 2)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        h = torch.relu(self.conv1(x))
        h = torch.relu(self.conv2(h))
        gap = h.mean(dim=(2, 3))
        return self.head(gap)


class TinyViT(nn.Module):
    """9 patches (3x3 grid of 4x4x3=48 -> d=8) + 2D pos + [CLS] + 1-layer 2-head bidirectional Attention + FFN -> [CLS] head."""

    def __init__(self, d: int = 8) -> None:
        super().__init__()
        self.d = d
        self.n_heads = 2
        self.d_head = d // 2
        self.patch_proj = nn.Linear(48, d)
        self.cls_tok = nn.Parameter(torch.randn(1, 1, d) * 0.25)
        self.pos_emb = nn.Parameter(torch.randn(1, 10, d) * 0.35)
        self.wq = nn.Linear(d, d, bias=False)
        self.wk = nn.Linear(d, d, bias=False)
        self.wv = nn.Linear(d, d, bias=False)
        self.wo = nn.Linear(d, d)
        self.ln2 = nn.LayerNorm(d)
        self.ff1 = nn.Linear(d, 24)
        self.ff2 = nn.Linear(24, d)
        self.head = nn.Linear(d, 2)

    def extract_patches_torch(self, x: torch.Tensor) -> torch.Tensor:
        # x: [B, 3, 12, 12] -> [B, 9, 48] in pixel-major HWC RGB order
        b = x.shape[0]
        patches = []
        for pr in range(3):
            for pc in range(3):
                sub = x[:, :, pr * 4 : pr * 4 + 4, pc * 4 : pc * 4 + 4]  # [B, 3, 4, 4]
                sub_hwc = sub.permute(0, 2, 3, 1).reshape(b, 48)
                patches.append(sub_hwc)
        return torch.stack(patches, dim=1)

    def forward(self, x: torch.Tensor, return_attn: bool = False):
        b = x.shape[0]
        p = self.extract_patches_torch(x)  # [B, 9, 48]
        h = self.patch_proj(p)  # [B, 9, d]
        cls = self.cls_tok.expand(b, -1, -1)
        seq = torch.cat([cls, h], dim=1) + self.pos_emb  # [B, 10, d]
        q = self.wq(seq).view(b, 10, self.n_heads, self.d_head).transpose(1, 2)
        k = self.wk(seq).view(b, 10, self.n_heads, self.d_head).transpose(1, 2)
        v = self.wv(seq).view(b, 10, self.n_heads, self.d_head).transpose(1, 2)
        scores = torch.matmul(q, k.transpose(-2, -1)) / (self.d_head ** 0.5)
        attn = torch.softmax(scores, dim=-1)  # [B, 2, 10, 10]
        out = torch.matmul(attn, v).transpose(1, 2).reshape(b, 10, self.d)
        seq = seq + self.wo(out)
        n2 = self.ln2(seq)
        seq = seq + self.ff2(torch.relu(self.ff1(n2)))
        logits = self.head(seq[:, 0])
        if return_attn:
            return logits, attn
        return logits


def np_forward_cnn(w: dict[str, Any], img: np.ndarray) -> np.ndarray:
    h = np_relu(np_conv2d_same(img, np.array(w["conv1_w"]), np.array(w["conv1_b"])))
    h = np_relu(np_conv2d_same(h, np.array(w["conv2_w"]), np.array(w["conv2_b"])))
    gap = h.mean(axis=(1, 2))
    return np_linear(gap, np.array(w["head_w"]), np.array(w["head_b"]))


def np_forward_vit(w: dict[str, Any], img: np.ndarray) -> np.ndarray:
    patches = []
    for pr in range(3):
        for pc in range(3):
            sub = img[:, pr * 4 : pr * 4 + 4, pc * 4 : pc * 4 + 4]
            patches.append(np.transpose(sub, (1, 2, 0)).reshape(48))
    p = np.stack(patches, axis=0)  # [9, 48]
    h = np_linear(p, np.array(w["patch_w"]), np.array(w["patch_b"]))
    cls = np.array(w["cls_tok"])[0]
    seq = np.concatenate([cls, h], axis=0) + np.array(w["pos_emb"])[0]
    q = np_linear(seq, np.array(w["wq"])).reshape(10, 2, 4).transpose(1, 0, 2)  # [2, 10, 4]
    k = np_linear(seq, np.array(w["wk"])).reshape(10, 2, 4).transpose(1, 0, 2)
    v = np_linear(seq, np.array(w["wv"])).reshape(10, 2, 4).transpose(1, 0, 2)
    outs = []
    for hd in range(2):
        a = np_softmax((q[hd] @ k[hd].T) / 2.0, axis=-1)
        outs.append(a @ v[hd])
    attn_out = np.concatenate(outs, axis=-1)  # [10, 8]
    seq = seq + np_linear(attn_out, np.array(w["wo_w"]), np.array(w["wo_b"]))
    n2 = np_layernorm(seq, np.array(w["ln2_w"]), np.array(w["ln2_b"]))
    seq = seq + np_linear(
        np_relu(np_linear(n2, np.array(w["ff1_w"]), np.array(w["ff1_b"]))),
        np.array(w["ff2_w"]),
        np.array(w["ff2_b"]),
    )
    return np_linear(seq[0], np.array(w["head_w"]), np.array(w["head_b"]))


def extract_cnn_weights(m: ShallowCNN) -> dict[str, Any]:
    return {
        "conv1_w": m.conv1.weight.detach().numpy(),
        "conv1_b": m.conv1.bias.detach().numpy(),
        "conv2_w": m.conv2.weight.detach().numpy(),
        "conv2_b": m.conv2.bias.detach().numpy(),
        "head_w": m.head.weight.detach().numpy(),
        "head_b": m.head.bias.detach().numpy(),
    }


def extract_vit_weights(m: TinyViT) -> dict[str, Any]:
    return {
        "patch_w": m.patch_proj.weight.detach().numpy(),
        "patch_b": m.patch_proj.bias.detach().numpy(),
        "cls_tok": m.cls_tok.detach().numpy(),
        "pos_emb": m.pos_emb.detach().numpy(),
        "wq": m.wq.weight.detach().numpy(),
        "wk": m.wk.weight.detach().numpy(),
        "wv": m.wv.weight.detach().numpy(),
        "wo_w": m.wo.weight.detach().numpy(),
        "wo_b": m.wo.bias.detach().numpy(),
        "ln2_w": m.ln2.weight.detach().numpy(),
        "ln2_b": m.ln2.bias.detach().numpy(),
        "ff1_w": m.ff1.weight.detach().numpy(),
        "ff1_b": m.ff1.bias.detach().numpy(),
        "ff2_w": m.ff2.weight.detach().numpy(),
        "ff2_b": m.ff2.bias.detach().numpy(),
        "head_w": m.head.weight.detach().numpy(),
        "head_b": m.head.bias.detach().numpy(),
    }


def count_params(m: nn.Module) -> int:
    return sum(p.numel() for p in m.parameters())


def run() -> dict[str, Any]:
    rng = set_seed(42)
    X_tr, y_tr = make_dataset(80, 0.04, rng)
    X_te, y_te = make_dataset(60, 0.04, rng)
    tx, ty = torch.tensor(X_tr), torch.tensor(y_tr)
    vx, vy = torch.tensor(X_te), torch.tensor(y_te)

    cnn = ShallowCNN()
    torch.manual_seed(42)
    vit = TinyViT(d=8)
    opt_c = torch.optim.Adam(cnn.parameters(), lr=0.015)
    opt_v = torch.optim.Adam(vit.parameters(), lr=0.02, weight_decay=1e-4)
    loss_fn = nn.CrossEntropyLoss()

    cnn_curve, vit_curve = [], []
    epochs = 450
    for ep in range(epochs):
        opt_c.zero_grad()
        lc = loss_fn(cnn(tx), ty)
        lc.backward()
        opt_c.step()

        opt_v.zero_grad()
        lv = loss_fn(vit(tx), ty)
        lv.backward()
        opt_v.step()

        if ep % 45 == 0 or ep == epochs - 1:
            with torch.no_grad():
                ca = float((cnn(vx).argmax(dim=1) == vy).float().mean().item())
                va = float((vit(vx).argmax(dim=1) == vy).float().mean().item())
            cnn_curve.append({"epoch": ep, "acc": ca})
            vit_curve.append({"epoch": ep, "acc": va})

    with torch.no_grad():
        cnn_acc = float((cnn(vx).argmax(dim=1) == vy).float().mean().item())
        vit_acc = float((vit(vx).argmax(dim=1) == vy).float().mean().item())

    # Representative clean samples
    sample_specs = [
        ("cat-fish", "橘猫 + 小鱼 ✓", "cat", "fish", 1),
        ("dog-bone", "蓝狗 + 骨头 ✓", "dog", "bone", 1),
        ("cat-bone", "橘猫 + 骨头 ✗", "cat", "bone", 0),
        ("dog-fish", "蓝狗 + 小鱼 ✗", "dog", "fish", 0),
    ]
    samples = []
    for sid, label, a_key, f_key, y in sample_specs:
        img = make_image(a_key, f_key, 0.0, rng)
        samples.append(
            {
                "id": sid,
                "label": label,
                "animal": a_key,
                "food": f_key,
                "labelId": y,
                "imgCHW": img,
            }
        )

    # Log [CLS] attention over P0..P8 on all 4 clean samples
    with torch.no_grad():
        for s in samples:
            logits, attn = vit(torch.tensor(s["imgCHW"][None]), return_attn=True)
            cls_to_p = attn[0].mean(dim=0)[0, 1:].numpy()
            pred = int(logits[0].argmax().item())
            probs = np_softmax(logits[0].numpy())
            p35 = float(cls_to_p[3] + cls_to_p[5])
            print(
                f"  [{s['id']}] pred={pred} (true={s['labelId']}, p={probs[pred]:.3f}) "
                f"| P3={cls_to_p[3]:.3f} P5={cls_to_p[5]:.3f} (P3+P5={p35:.3f}) "
                f"| all={[round(float(x), 3) for x in cls_to_p]}"
            )

    # Verify parity
    cw_raw = extract_cnn_weights(cnn)
    vw_raw = extract_vit_weights(vit)
    test_img = samples[0]["imgCHW"]
    with torch.no_grad():
        pt_c = cnn(torch.tensor(test_img[None])).numpy()[0]
        pt_v = vit(torch.tensor(test_img[None])).numpy()[0]
    raw_diff = max(
        float(np.max(np.abs(pt_c - np_forward_cnn(cw_raw, test_img)))),
        float(np.max(np.abs(pt_v - np_forward_vit(vw_raw, test_img)))),
    )

    payload = {
        "task": "12×12 给小动物端菜（远距离跨桌配对）",
        "gridSize": 12,
        "patchSize": 4,
        "patchGrid": 3,
        "colors": {
            "bg": BG.tolist(),
            "tableTop": TABLE_TOP.tolist(),
            "tableSub": TABLE_SUB.tolist(),
        },
        "sprites": {k: v.tolist() for k, v in SPRITES_HWC.items()},
        "metrics": {
            "cnnParams": count_params(cnn),
            "vitParams": count_params(vit),
            "cnnTestAcc": cnn_acc,
            "vitTestAcc": vit_acc,
        },
        "curves": {"cnn": cnn_curve, "vit": vit_curve},
        "samples": samples,
        "cnn": {"weights": cw_raw},
        "vit": {"weights": vw_raw},
    }
    _, size_bytes = save_compact_json(FILENAME, payload)

    loaded = load_json(FILENAME)
    json_diff = max(
        float(np.max(np.abs(pt_c - np_forward_cnn(loaded["cnn"]["weights"], test_img)))),
        float(np.max(np.abs(pt_v - np_forward_vit(loaded["vit"]["weights"], test_img)))),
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
