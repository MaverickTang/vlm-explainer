"""Chapter 6: Scheme B — Day/Night x Sea/Snow/Desert 4x4 RGB landscapes + plain-Chinese Unified Transformer."""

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

FILENAME = "ch6_unified.json"

# Natural landscape palette RGB (0..1)
PAL = {
    "d": [0.46, 0.78, 0.98],  # day sky blue
    "u": [0.99, 0.88, 0.34],  # bright sun
    "n": [0.08, 0.11, 0.24],  # night navy sky
    "m": [0.96, 0.92, 0.68],  # moon/star glow
    "b": [0.14, 0.42, 0.78],  # deep sea blue
    "t": [0.34, 0.68, 0.90],  # bright wave
    "w": [0.95, 0.97, 0.99],  # snow peak
    "g": [0.18, 0.56, 0.38],  # pine green
    "s": [0.92, 0.72, 0.38],  # golden desert sand
    "a": [0.76, 0.52, 0.22],  # shaded dune
}

# Six crisp 4x4 mini landscape icons: Day/Night x Sea/Snow/Desert
ICONS_4 = [
    {"id": "day-sea", "name": "白天海面", "time": 0, "scene": 0, "rows": ["dddu", "dddd", "btbt", "bbbb"]},
    {"id": "night-sea", "name": "黑夜海面", "time": 1, "scene": 0, "rows": ["nnnm", "nnnn", "btbb", "bbbb"]},
    {"id": "day-snow", "name": "白天雪山", "time": 0, "scene": 1, "rows": ["dddu", "dwwd", "wwww", "gggg"]},
    {"id": "night-snow", "name": "黑夜雪山", "time": 1, "scene": 1, "rows": ["nnnm", "nwwn", "wwww", "gggg"]},
    {"id": "day-desert", "name": "白天沙漠", "time": 0, "scene": 2, "rows": ["dddu", "dddd", "ssaa", "ssss"]},
    {"id": "night-desert", "name": "黑夜沙漠", "time": 1, "scene": 2, "rows": ["nnnm", "nnnn", "aass", "aaaa"]},
]

# Plain-Chinese Vocab (26 tokens):
# 0..15: VQ image patch tokens (K=16 codebook)
# 16: <看图>, 17: <画图>, 18: <答:>, 19: <开画>
# 20: 白天, 21: 黑夜
# 22: 海面, 23: 雪山, 24: 沙漠
# 25: <结束>
VOCAB = [f"VQ#{i:02d}" for i in range(16)] + [
    "<看图>", "<画图>", "<答:>", "<开画>",
    "白天", "黑夜",
    "海面", "雪山", "沙漠",
    "<结束>",
]
VOCAB_SIZE = len(VOCAB)  # 26
TOK_UND, TOK_GEN, TOK_SEP, TOK_BOI, TOK_EOS = 16, 17, 18, 19, 25


def icon_to_rgb(rows: list[str]) -> np.ndarray:
    return np.array([[PAL[ch] for ch in r] for r in rows], dtype=np.float32)  # [4, 4, 3]


def icon_to_patches(rgb: np.ndarray) -> np.ndarray:
    patches = []
    for pr in range(2):
        for pc in range(2):
            patches.append(rgb[pr * 2 : pr * 2 + 2, pc * 2 : pc * 2 + 2].reshape(12))
    return np.stack(patches, axis=0)  # [4, 12]


def learn_kmeans(data: np.ndarray, k: int, rng: np.random.Generator, iters: int = 30) -> np.ndarray:
    centers = [data[0].copy()]
    while len(centers) < k:
        dists = np.min(np.stack([np.sum((data - c) ** 2, axis=1) for c in centers], axis=1), axis=1)
        idx = int(np.argmax(dists))
        if dists[idx] < 1e-8:
            centers.append(data[int(rng.integers(0, len(data)))] + rng.normal(0.0, 0.05, size=data.shape[1]))
        else:
            centers.append(data[idx].copy())
    C = np.stack(centers, axis=0).astype(np.float32)
    for _ in range(iters):
        dmat = np.sum((data[:, None, :] - C[None, :, :]) ** 2, axis=-1)
        assign = np.argmin(dmat, axis=1)
        for j in range(k):
            mask = assign == j
            if np.any(mask):
                C[j] = data[mask].mean(axis=0)
    return C


class TinyUnified(nn.Module):
    """Single shared 1-layer causal Transformer supporting BOTH Understanding (Img->Txt) and Generation (Txt->Img)."""

    def __init__(self, vocab_size: int = VOCAB_SIZE, d: int = 16, max_len: int = 10) -> None:
        super().__init__()
        self.d = d
        self.emb = nn.Embedding(vocab_size, d)
        self.pos = nn.Parameter(torch.randn(1, max_len, d) * 0.1)
        self.ln1 = nn.LayerNorm(d)
        self.wq = nn.Linear(d, d, bias=False)
        self.wk = nn.Linear(d, d, bias=False)
        self.wv = nn.Linear(d, d, bias=False)
        self.wo = nn.Linear(d, d)
        self.ln2 = nn.LayerNorm(d)
        self.ff1 = nn.Linear(d, 24)
        self.ff2 = nn.Linear(24, d)
        self.head = nn.Linear(d, vocab_size)

    def forward(self, ids: torch.Tensor) -> torch.Tensor:
        T = ids.shape[1]
        seq = self.emb(ids) + self.pos[:, :T, :]
        n1 = self.ln1(seq)
        q, k, v = self.wq(n1), self.wk(n1), self.wv(n1)
        mask = torch.triu(torch.full((T, T), -1e9), diagonal=1)
        attn = torch.softmax(torch.matmul(q, k.transpose(-2, -1)) / (self.d ** 0.5) + mask, dim=-1)
        seq = seq + self.wo(torch.matmul(attn, v))
        n2 = self.ln2(seq)
        seq = seq + self.ff2(torch.relu(self.ff1(n2)))
        return self.head(seq)


def np_unified_forward(w: dict[str, Any], ids: list[int]) -> tuple[np.ndarray, np.ndarray]:
    T = len(ids)
    emb = np.array(w["emb"])
    seq = emb[ids] + np.array(w["pos"])[0, :T, :]
    n1 = np_layernorm(seq, np.array(w["ln1_w"]), np.array(w["ln1_b"]))
    q = np_linear(n1, np.array(w["wq"]))
    k = np_linear(n1, np.array(w["wk"]))
    v = np_linear(n1, np.array(w["wv"]))
    mask = np.triu(np.full((T, T), -1e9), k=1)
    attn = np_softmax((q @ k.T) / np.sqrt(16.0) + mask, axis=-1)
    seq = seq + np_linear(attn @ v, np.array(w["wo_w"]), np.array(w["wo_b"]))
    n2 = np_layernorm(seq, np.array(w["ln2_w"]), np.array(w["ln2_b"]))
    seq = seq + np_linear(
        np_relu(np_linear(n2, np.array(w["ff1_w"]), np.array(w["ff1_b"]))),
        np.array(w["ff2_w"]),
        np.array(w["ff2_b"]),
    )
    logits = np_linear(seq, np.array(w["head_w"]), np.array(w["head_b"]))
    return logits, attn


def run() -> dict[str, Any]:
    rng = set_seed(42)
    rgbs = [icon_to_rgb(ic["rows"]) for ic in ICONS_4]
    all_patches = np.concatenate([icon_to_patches(r) for r in rgbs], axis=0)  # [24, 12]

    codebooks = {}
    for k in (4, 8, 16):
        cb = learn_kmeans(all_patches, k, rng)
        codebooks[str(k)] = cb

    cb16 = codebooks["16"]
    icon_vq = []
    for rgb in rgbs:
        p = icon_to_patches(rgb)
        dists = np.sum((p[:, None, :] - cb16[None, :, :]) ** 2, axis=-1)
        icon_vq.append(np.argmin(dists, axis=1).tolist())

    # Build Understanding & Generation sequences
    seqs = []
    for ic, vq_ids in zip(ICONS_4, icon_vq):
        t_tok = 20 + ic["time"]   # 白天 / 黑夜
        s_tok = 22 + ic["scene"]  # 海面 / 雪山 / 沙漠
        # Understand: <看图> vq0 vq1 vq2 vq3 <答:> 白天 海面 <结束>
        seqs.append([TOK_UND, *vq_ids, TOK_SEP, t_tok, s_tok, TOK_EOS])
        # Generate: <画图> 白天 海面 <开画> vq0 vq1 vq2 vq3 <结束>
        seqs.append([TOK_GEN, t_tok, s_tok, TOK_BOI, *vq_ids, TOK_EOS])

    model = TinyUnified()
    opt = torch.optim.Adam(model.parameters(), lr=0.012)
    loss_fn = nn.CrossEntropyLoss()

    for _ in range(1000):
        opt.zero_grad()
        total_loss = 0.0
        for s in seqs:
            inp = torch.tensor([s[:-1]], dtype=torch.long)
            tgt = torch.tensor(s[1:], dtype=torch.long)
            logits = model(inp)[0]
            start = 5 if s[0] == TOK_UND else 3
            total_loss = total_loss + loss_fn(logits[start:], tgt[start:])
        (total_loss / len(seqs)).backward()
        opt.step()

    und_ok, gen_ok = 0, 0
    with torch.no_grad():
        for ic, vq_ids in zip(ICONS_4, icon_vq):
            t_tok, s_tok = 20 + ic["time"], 22 + ic["scene"]
            ctx = [TOK_UND, *vq_ids, TOK_SEP]
            pred_u = []
            for _ in range(2):
                lg = model(torch.tensor([ctx], dtype=torch.long))[0, -1]
                nxt = int(lg.argmax().item())
                pred_u.append(nxt)
                ctx.append(nxt)
            if pred_u == [t_tok, s_tok]:
                und_ok += 1

            ctx_g = [TOK_GEN, t_tok, s_tok, TOK_BOI]
            pred_g = []
            for _ in range(4):
                lg = model(torch.tensor([ctx_g], dtype=torch.long))[0, -1]
                nxt = int(lg.argmax().item())
                pred_g.append(nxt)
                ctx_g.append(nxt)
            if pred_g == vq_ids:
                gen_ok += 1

    print(f"[ch6] understand={und_ok}/{len(ICONS_4)} generate={gen_ok}/{len(ICONS_4)} params={sum(p.numel() for p in model.parameters())}")

    uw = {
        "emb": model.emb.weight.detach().numpy(),
        "pos": model.pos.detach().numpy(),
        "ln1_w": model.ln1.weight.detach().numpy(),
        "ln1_b": model.ln1.bias.detach().numpy(),
        "wq": model.wq.weight.detach().numpy(),
        "wk": model.wk.weight.detach().numpy(),
        "wv": model.wv.weight.detach().numpy(),
        "wo_w": model.wo.weight.detach().numpy(),
        "wo_b": model.wo.bias.detach().numpy(),
        "ln2_w": model.ln2.weight.detach().numpy(),
        "ln2_b": model.ln2.bias.detach().numpy(),
        "ff1_w": model.ff1.weight.detach().numpy(),
        "ff1_b": model.ff1.bias.detach().numpy(),
        "ff2_w": model.ff2.weight.detach().numpy(),
        "ff2_b": model.ff2.bias.detach().numpy(),
        "head_w": model.head.weight.detach().numpy(),
        "head_b": model.head.bias.detach().numpy(),
    }

    test_seq = [TOK_UND, *icon_vq[0], TOK_SEP]
    with torch.no_grad():
        pt_lg = model(torch.tensor([test_seq], dtype=torch.long))[0].numpy()
    raw_diff = float(np.max(np.abs(pt_lg - np_unified_forward(uw, test_seq)[0])))

    payload = {
        "task": "昼夜×风景（海面/雪山/沙漠）VQ 码本查表 + 单骨干理解/生成统一模型",
        "vocab": VOCAB,
        "codebooks": codebooks,
        "icons": [
            {
                "id": ic["id"],
                "name": ic["name"],
                "timeTok": 20 + ic["time"],
                "sceneTok": 22 + ic["scene"],
                "vqIds": icon_vq[i],
                "rgb": rgbs[i].tolist(),
            }
            for i, ic in enumerate(ICONS_4)
        ],
        "metrics": {
            "unifiedParams": sum(p.numel() for p in model.parameters()),
            "understandAcc": und_ok / len(ICONS_4),
            "generateAcc": gen_ok / len(ICONS_4),
        },
        "unified": {"weights": uw},
    }
    _, size_bytes = save_compact_json(FILENAME, payload)
    loaded = load_json(FILENAME)
    json_diff = float(np.max(np.abs(pt_lg - np_unified_forward(loaded["unified"]["weights"], test_seq)[0])))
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
