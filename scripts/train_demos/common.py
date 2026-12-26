"""Shared helpers and pure-NumPy reference ops for vlm-explainer PyTorch demos."""

from __future__ import annotations

import json
import random
from pathlib import Path
from typing import Any

import numpy as np
import torch

SCRIPT_DIR = Path(__file__).resolve().parent
OUT_DIR = SCRIPT_DIR.parent.parent / "src" / "data" / "trained"
DECIMALS = 5


def set_seed(seed: int = 42) -> np.random.Generator:
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    torch.use_deterministic_algorithms(False)
    return np.random.default_rng(seed)


def round_nested(obj: Any, decimals: int = DECIMALS) -> Any:
    if isinstance(obj, bool) or obj is None or isinstance(obj, str) or isinstance(obj, int):
        return obj
    if isinstance(obj, (float, np.floating)):
        v = float(obj)
        if not np.isfinite(v):
            return 0.0
        r = round(v, decimals)
        return 0.0 if r == 0 else r
    if isinstance(obj, np.integer):
        return int(obj)
    if isinstance(obj, np.ndarray):
        return round_nested(obj.tolist(), decimals)
    if isinstance(obj, (list, tuple)):
        return [round_nested(x, decimals) for x in obj]
    if isinstance(obj, dict):
        return {str(k): round_nested(v, decimals) for k, v in obj.items()}
    return obj


def save_compact_json(filename: str, payload: dict[str, Any]) -> tuple[Path, int]:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    path = OUT_DIR / filename
    rounded = round_nested(payload, DECIMALS)
    raw = json.dumps(rounded, ensure_ascii=False, separators=(",", ":"))
    path.write_text(raw, encoding="utf-8")
    return path, len(raw.encode("utf-8"))


def load_json(filename: str) -> dict[str, Any]:
    path = OUT_DIR / filename
    return json.loads(path.read_text(encoding="utf-8"))


def np_linear(x: np.ndarray, w: np.ndarray, b: np.ndarray | None = None) -> np.ndarray:
    out = x @ w.T
    if b is not None:
        out = out + b
    return out


def np_relu(x: np.ndarray) -> np.ndarray:
    return np.maximum(0.0, x)


def np_sigmoid(x: np.ndarray) -> np.ndarray:
    x_clip = np.clip(x, -30.0, 30.0)
    return 1.0 / (1.0 + np.exp(-x_clip))


def np_silu(x: np.ndarray) -> np.ndarray:
    return x * np_sigmoid(x)


def np_tanh(x: np.ndarray) -> np.ndarray:
    return np.tanh(x)


def np_softmax(x: np.ndarray, axis: int = -1) -> np.ndarray:
    m = np.max(x, axis=axis, keepdims=True)
    ex = np.exp(x - m)
    return ex / np.sum(ex, axis=axis, keepdims=True)


def np_layernorm(
    x: np.ndarray,
    weight: np.ndarray | None = None,
    bias: np.ndarray | None = None,
    eps: float = 1e-5,
) -> np.ndarray:
    mean = np.mean(x, axis=-1, keepdims=True)
    var = np.var(x, axis=-1, keepdims=True)
    norm = (x - mean) / np.sqrt(var + eps)
    if weight is not None:
        norm = norm * weight
    if bias is not None:
        norm = norm + bias
    return norm


def np_conv2d_same(
    x: np.ndarray, w: np.ndarray, b: np.ndarray
) -> np.ndarray:
    """Single-image Conv2d with k=3, pad=1, stride=1. x: [C_in, H, W], w: [C_out, C_in, 3, 3]."""
    c_in, h, ww = x.shape
    c_out = w.shape[0]
    padded = np.pad(x, ((0, 0), (1, 1), (1, 1)), mode="constant")
    out = np.zeros((c_out, h, ww), dtype=np.float64)
    for oc in range(c_out):
        for r in range(h):
            for c in range(ww):
                patch = padded[:, r : r + 3, c : c + 3]
                out[oc, r, c] = np.sum(patch * w[oc]) + b[oc]
    return out


def np_l2_norm(x: np.ndarray, axis: int = -1, eps: float = 1e-8) -> np.ndarray:
    return x / np.maximum(np.linalg.norm(x, axis=axis, keepdims=True), eps)


def cosine_alpha_bar(t_norm: np.ndarray | float) -> np.ndarray | float:
    s = 0.008
    f = lambda u: np.cos(((u + s) / (1.0 + s)) * (np.pi / 2.0)) ** 2
    return np.clip(f(t_norm) / f(0.0), 1e-4, 0.9999)


def time_fourier_embed(t_norm: float) -> np.ndarray:
    """Compact 4D time embedding matching PyTorch & JS identically."""
    ang1 = t_norm * np.pi
    ang2 = t_norm * 2.0 * np.pi
    return np.array([np.sin(ang1), np.cos(ang1), np.sin(ang2), np.cos(ang2)], dtype=np.float64)
