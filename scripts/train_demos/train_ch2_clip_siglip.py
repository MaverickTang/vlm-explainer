"""Chapter 2: 8 real 8x8 RGB pixel scenes (6 train + 2 unseen zero-shot) — 2D unit-circle CLIP vs SigLIP."""

from __future__ import annotations

from typing import Any

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

from common import (
    load_json,
    np_l2_norm,
    np_linear,
    save_compact_json,
    set_seed,
)

FILENAME = "ch2_clip_siglip.json"
SHAPES = ["橘猫", "咖啡杯", "雪山", "帆船"]
TONES = ["白天", "夜晚"]

# Train/Zero-Shot compositional split:
# Train on 6 combos, hold out "夜晚雪山" (5) and "白天帆船" (6) as TRUE unseen zero-shot pairs!
TRAIN_IDS = [0, 1, 2, 3, 4, 7]
ZERO_SHOT_IDS = [5, 6]

PAIRS = [
    {
        "id": si * 2 + ti,
        "shape": si,
        "tone": ti,
        "isZeroShot": (si * 2 + ti) in ZERO_SHOT_IDS,
        "label": f"{TONES[ti]}{SHAPES[si]}",
        "text": f"{TONES[ti]}的{SHAPES[si]}照片",
    }
    for si in range(4)
    for ti in range(2)
]
SNAP_EPOCHS = [0, 80, 220, 500]

# Pure sky band (rows 0..1) + crisp 6x8 subject frame (rows 2..7) -> exact compositional additivity
SKY_DAY = np.array([0.46, 0.78, 0.98], dtype=np.float32)
SUN_DOT = np.array([1.00, 0.88, 0.30], dtype=np.float32)
SKY_NIGHT = np.array([0.07, 0.10, 0.24], dtype=np.float32)
MOON_DOT = np.array([0.96, 0.92, 0.65], dtype=np.float32)
BG = np.array([0.11, 0.12, 0.16], dtype=np.float32)

FG_PALETTE = {
    ".": BG,
    "o": [0.92, 0.54, 0.25],
    "d": [0.72, 0.36, 0.16],
    "e": [0.98, 0.96, 0.90],
    "s": [0.85, 0.85, 0.88],
    "r": [0.94, 0.90, 0.84],
    "m": [0.76, 0.34, 0.24],
    "k": [0.34, 0.20, 0.14],
    "_": [0.36, 0.28, 0.22],
    "w": [0.95, 0.97, 1.00],
    "i": [0.72, 0.81, 0.92],
    "g": [0.22, 0.62, 0.40],
    "f": [0.13, 0.40, 0.26],
    "p": [0.92, 0.28, 0.32],
    "h": [0.56, 0.34, 0.18],
    "b": [0.16, 0.42, 0.78],
}

SPRITES = {
    0: [  # 橘猫
        ".o...o..",
        ".ooooo..",
        ".oeoeo..",
        ".ododo..",
        "..ooo...",
        "________",
    ],
    1: [  # 咖啡杯
        "...s.s..",
        "..rrrr..",
        "..mkkmd.",
        "..mmmmd.",
        "..mmmm..",
        "________",
    ],
    2: [  # 雪山
        "...ww...",
        "..wwii..",
        ".wwrrii.",
        "rrgrrgrr",
        "ggfggfgf",
        "gggggggg",
    ],
    3: [  # 帆船
        "....p...",
        "...pp...",
        "..ppp...",
        ".pppp...",
        ".hhhhhh.",
        "bbbbbbbb",
    ],
}


def make_scene_rgb(shape_id: int, tone_id: int) -> np.ndarray:
    g = np.zeros((8, 8, 3), dtype=np.float32)
    sky = SKY_DAY if tone_id == 0 else SKY_NIGHT
    dot = SUN_DOT if tone_id == 0 else MOON_DOT
    for r in range(2):
        for c in range(8):
            g[r, c] = dot if (r == 0 and c == 6) else sky
    rows = SPRITES[shape_id]
    for r in range(6):
        for c in range(8):
            g[2 + r, c] = FG_PALETTE[rows[r][c]]
    return g


def pool_4x4_rgb(rgb8: np.ndarray) -> np.ndarray:
    pooled = rgb8.reshape(4, 2, 4, 2, 3).mean(axis=(1, 3))
    return pooled.reshape(48).astype(np.float32)


def make_dataset() -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    imgs_rgb, raw_feats, txts = [], [], []
    for p in PAIRS:
        rgb = make_scene_rgb(p["shape"], p["tone"])
        imgs_rgb.append(rgb)
        raw_feats.append(pool_4x4_rgb(rgb))
        txts.append([p["shape"], 4 + p["tone"]])
    imgs_arr = np.stack(imgs_rgb, axis=0)
    feats_arr = np.stack(raw_feats, axis=0)
    feat_mean = feats_arr[TRAIN_IDS].mean(axis=0)
    return (
        imgs_arr,
        feats_arr,
        feat_mean.astype(np.float32),
        np.array(txts, dtype=np.int64),
    )


class DualTower2D(nn.Module):
    """Bias-free Linear image tower (48->2) + additive text tower (Emb 6->2), L2-normalized to 2D unit circle."""

    def __init__(self, use_bias: bool = False) -> None:
        super().__init__()
        self.img = nn.Linear(48, 2, bias=False)
        self.txt_emb = nn.Embedding(6, 2)
        with torch.no_grad():
            self.txt_emb.weight.copy_(torch.randn(6, 2) * 0.5)
        self.logit_scale = nn.Parameter(torch.tensor(np.log(10.0), dtype=torch.float32))
        self.bias = nn.Parameter(torch.tensor(-5.0 if use_bias else 0.0, dtype=torch.float32))

    def encode_img(self, x: torch.Tensor) -> torch.Tensor:
        return F.normalize(self.img(x), dim=-1)

    def encode_txt(self, toks: torch.Tensor) -> torch.Tensor:
        return F.normalize(self.txt_emb(toks).sum(dim=1), dim=-1)

    def forward(self, x: torch.Tensor, toks: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
        return self.encode_img(x), self.encode_txt(toks)


def np_encode_img(w: dict[str, Any], raw_feat48: np.ndarray, feat_mean: np.ndarray) -> np.ndarray:
    centered = raw_feat48 - feat_mean
    return np_l2_norm(np_linear(centered, np.array(w["img_w"])))


def np_encode_txt(w: dict[str, Any], toks: np.ndarray) -> np.ndarray:
    emb = np.array(w["txt_emb"])
    return np_l2_norm(emb[toks].sum(axis=1))


def extract_weights(m: DualTower2D) -> dict[str, Any]:
    return {
        "img_w": m.img.weight.detach().numpy(),
        "txt_emb": m.txt_emb.weight.detach().numpy(),
        "logit_scale": float(m.logit_scale.detach().item()),
        "bias": float(m.bias.detach().item()),
    }


def train_variant(mode: str, img_c: torch.Tensor, txt_t: torch.Tensor, seed: int) -> dict[str, Any]:
    set_seed(seed)
    model = DualTower2D(use_bias=(mode == "siglip"))
    opt = torch.optim.AdamW(model.parameters(), lr=0.04, weight_decay=0.02)

    tr_idx = torch.tensor(TRAIN_IDS, dtype=torch.long)
    img_tr = img_c[tr_idx]
    txt_tr = txt_t[tr_idx]
    labels_tr = torch.arange(len(TRAIN_IDS), dtype=torch.long)
    y_bin_tr = torch.eye(len(TRAIN_IDS)) * 2.0 - 1.0

    snapshots = []
    curve = []
    for ep in range(501):
        model.train()
        iv_tr, tv_tr = model(img_tr, txt_tr)
        scale = model.logit_scale.exp().clamp(max=16.0)
        logits_tr = scale * (iv_tr @ tv_tr.T)
        if mode == "clip":
            loss_i = F.cross_entropy(logits_tr, labels_tr)
            loss_t = F.cross_entropy(logits_tr.T, labels_tr)
            loss = 0.5 * (loss_i + loss_t)
        else:
            loss = -F.logsigmoid(y_bin_tr * (logits_tr + model.bias)).mean()

        if ep in SNAP_EPOCHS:
            model.eval()
            with torch.no_grad():
                iv_all, tv_all = model(img_c, txt_t)
                sim = (iv_all @ tv_all.T).numpy()
                preds = sim.argmax(axis=1)
                top1 = float((preds == np.arange(len(PAIRS))).mean())
                tr_top1 = float((preds[TRAIN_IDS] == np.array(TRAIN_IDS)).mean())
                zs_top1 = float((preds[ZERO_SHOT_IDS] == np.array(ZERO_SHOT_IDS)).mean())
                snapshots.append({
                    "epoch": ep,
                    "loss": float(loss.item()),
                    "scale": float(scale.item()),
                    "bias": float(model.bias.item()),
                    "top1Acc": top1,
                    "trainTop1": tr_top1,
                    "zeroShotTop1": zs_top1,
                    "imgPts": iv_all.numpy().tolist(),
                    "txtPts": tv_all.numpy().tolist(),
                    "simMatrix": sim.tolist(),
                })
        if ep % 35 == 0:
            curve.append({"epoch": ep, "loss": float(loss.item())})

        if ep < 500:
            opt.zero_grad()
            loss.backward()
            opt.step()

    return {
        "weights": extract_weights(model),
        "snapshots": snapshots,
        "curve": curve,
        "finalTop1": snapshots[-1]["top1Acc"],
        "finalTrainTop1": snapshots[-1]["trainTop1"],
        "finalZeroShotTop1": snapshots[-1]["zeroShotTop1"],
        "finalLoss": snapshots[-1]["loss"],
        "model": model,
    }


def run() -> dict[str, Any]:
    imgs_rgb, raw_feats, feat_mean, txt_np = make_dataset()
    img_c = torch.tensor(raw_feats - feat_mean[None, :])
    txt_t = torch.tensor(txt_np)

    clip_res = train_variant("clip", img_c, txt_t, seed=2)
    sig_res = train_variant("siglip", img_c, txt_t, seed=8)
    print(
        f"[ch2] CLIP train={clip_res['finalTrainTop1']:.2f} zs={clip_res['finalZeroShotTop1']:.2f} | "
        f"SigLIP train={sig_res['finalTrainTop1']:.2f} zs={sig_res['finalZeroShotTop1']:.2f}"
    )

    with torch.no_grad():
        c_iv, c_tv = clip_res["model"](img_c, txt_t)
        s_iv, s_tv = sig_res["model"](img_c, txt_t)
    raw_diff = max(
        float(np.max(np.abs(c_iv.numpy() - np_encode_img(clip_res["weights"], raw_feats, feat_mean)))),
        float(np.max(np.abs(c_tv.numpy() - np_encode_txt(clip_res["weights"], txt_np)))),
        float(np.max(np.abs(s_iv.numpy() - np_encode_img(sig_res["weights"], raw_feats, feat_mean)))),
        float(np.max(np.abs(s_tv.numpy() - np_encode_txt(sig_res["weights"], txt_np)))),
    )

    payload = {
        "task": "8 组 8×8 真实像素场景（6 组训练 + 2 组真零样本留出）· 2D 单位圆双塔对齐",
        "shapes": SHAPES,
        "tones": TONES,
        "trainIds": TRAIN_IDS,
        "zeroShotIds": ZERO_SHOT_IDS,
        "pairs": PAIRS,
        "images": np.round(imgs_rgb, 3).tolist(),
        "features": {
            "img": raw_feats,
            "imgMean": feat_mean,
            "txt": txt_np,
        },
        "metrics": {
            "clipFinalTop1": clip_res["finalTop1"],
            "siglipFinalTop1": sig_res["finalTop1"],
            "clipTrainTop1": clip_res["finalTrainTop1"],
            "siglipTrainTop1": sig_res["finalTrainTop1"],
            "clipZeroShotTop1": clip_res["finalZeroShotTop1"],
            "siglipZeroShotTop1": sig_res["finalZeroShotTop1"],
            "clipFinalLoss": clip_res["finalLoss"],
            "siglipFinalLoss": sig_res["finalLoss"],
            "paramCount": sum(p.numel() for p in clip_res["model"].parameters()),
        },
        "clip": {k: v for k, v in clip_res.items() if k != "model"},
        "siglip": {k: v for k, v in sig_res.items() if k != "model"},
    }
    _, size_bytes = save_compact_json(FILENAME, payload)

    loaded = load_json(FILENAME)
    l_mean = np.array(loaded["features"]["imgMean"])
    json_diff = max(
        float(np.max(np.abs(c_iv.numpy() - np_encode_img(loaded["clip"]["weights"], raw_feats, l_mean)))),
        float(np.max(np.abs(c_tv.numpy() - np_encode_txt(loaded["clip"]["weights"], txt_np)))),
        float(np.max(np.abs(s_iv.numpy() - np_encode_img(loaded["siglip"]["weights"], raw_feats, l_mean)))),
        float(np.max(np.abs(s_tv.numpy() - np_encode_txt(loaded["siglip"]["weights"], txt_np)))),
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
