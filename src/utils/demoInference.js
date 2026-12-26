/**
 * Pure-JS real forward inference engine mirroring scripts/train_demos/common.py.
 * Every function returns full intermediate tensors so UI components can animate
 * genuine step-by-step data flow inside real PyTorch-trained tiny models.
 */

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function dot(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i += 1) s += a[i] * b[i];
  return s;
}

export function linearVec(x, w, b = null) {
  const out = new Array(w.length);
  for (let i = 0; i < w.length; i += 1) {
    let s = b ? b[i] : 0;
    const row = w[i];
    for (let j = 0; j < x.length; j += 1) s += x[j] * row[j];
    out[i] = s;
  }
  return out;
}

export function linearMat(mat, w, b = null) {
  return mat.map((row) => linearVec(row, w, b));
}

export function reluVec(x) {
  return x.map((v) => (v > 0 ? v : 0));
}

export function sigmoid(x) {
  const c = clamp(x, -30, 30);
  return 1 / (1 + Math.exp(-c));
}

export function siluVec(x) {
  return x.map((v) => v * sigmoid(v));
}

export function tanhVec(x) {
  return x.map((v) => Math.tanh(v));
}

export function softmax(xs) {
  const m = Math.max(...xs);
  const ex = xs.map((x) => Math.exp(x - m));
  const sum = ex.reduce((a, b) => a + b, 0) || 1;
  return ex.map((v) => v / sum);
}

export function l2NormVec(x) {
  const n = Math.sqrt(dot(x, x)) || 1e-8;
  return x.map((v) => v / n);
}

export function layerNormVec(x, w = null, b = null, eps = 1e-5) {
  const mean = x.reduce((a, v) => a + v, 0) / x.length;
  const variance = x.reduce((a, v) => a + (v - mean) * (v - mean), 0) / x.length;
  const inv = 1 / Math.sqrt(variance + eps);
  return x.map((v, i) => {
    let y = (v - mean) * inv;
    if (w) y *= w[i];
    if (b) y += b[i];
    return y;
  });
}

export function conv2dSame(imgCHW, w, b) {
  const cIn = imgCHW.length;
  const H = imgCHW[0].length;
  const W = imgCHW[0][0].length;
  const cOut = w.length;
  const out = Array.from({ length: cOut }, () =>
    Array.from({ length: H }, () => new Array(W).fill(0)),
  );
  for (let oc = 0; oc < cOut; oc += 1) {
    for (let r = 0; r < H; r += 1) {
      for (let c = 0; c < W; c += 1) {
        let s = b[oc];
        for (let ic = 0; ic < cIn; ic += 1) {
          for (let kr = 0; kr < 3; kr += 1) {
            const ir = r + kr - 1;
            if (ir < 0 || ir >= H) continue;
            for (let kc = 0; kc < 3; kc += 1) {
              const icc = c + kc - 1;
              if (icc < 0 || icc >= W) continue;
              s += imgCHW[ic][ir][icc] * w[oc][ic][kr][kc];
            }
          }
        }
        out[oc][r][c] = s;
      }
    }
  }
  return out;
}

export function cosineAlphaBar(tNorm) {
  const s = 0.008;
  const f = (u) => Math.pow(Math.cos(((u + s) / (1 + s)) * (Math.PI / 2)), 2);
  return clamp(f(tNorm) / f(0), 1e-4, 0.9999);
}

export function timeFourierEmbed(tNorm) {
  const a1 = tNorm * Math.PI;
  const a2 = tNorm * 2 * Math.PI;
  return [Math.sin(a1), Math.cos(a1), Math.sin(a2), Math.cos(a2)];
}

/* =========================================================
   Ch 1 · Real ShallowCNN vs 2-Head TinyViT (12x12 Pet-Meal Task)
   ========================================================= */

export function buildPetMealImageCHW(animalKey, foodKey, sprites, colors) {
  const bg = colors.bg;
  const img = Array.from({ length: 3 }, (_, ch) =>
    Array.from({ length: 12 }, () => new Array(12).fill(bg[ch])),
  );
  // Tabletop rows 8 (top) and 9 (sub)
  for (let c = 0; c < 12; c += 1) {
    for (let ch = 0; ch < 3; ch += 1) {
      img[ch][8][c] = colors.tableTop[ch];
      img[ch][9][c] = colors.tableSub[ch];
    }
  }
  const animal = sprites[animalKey]; // [4][4][3]
  const food = sprites[foodKey]; // [4][4][3]
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      for (let ch = 0; ch < 3; ch += 1) {
        img[ch][4 + r][c] = animal[r][c][ch]; // Patch P3: r=4..7, c=0..3
        img[ch][4 + r][8 + c] = food[r][c][ch]; // Patch P5: r=4..7, c=8..11
      }
    }
  }
  return img;
}

export function chwToHwcGrid(imgCHW) {
  const H = imgCHW[0].length;
  const W = imgCHW[0][0].length;
  return Array.from({ length: H }, (_, r) =>
    Array.from({ length: W }, (__, c) => [
      clamp(Math.round(imgCHW[0][r][c] * 255), 0, 255),
      clamp(Math.round(imgCHW[1][r][c] * 255), 0, 255),
      clamp(Math.round(imgCHW[2][r][c] * 255), 0, 255),
    ]),
  );
}

export function runCh1ShallowCnn(w, imgCHW) {
  const c1 = conv2dSame(imgCHW, w.conv1_w, w.conv1_b).map((ch) =>
    ch.map((row) => row.map((v) => Math.max(0, v))),
  );
  const c2 = conv2dSame(c1, w.conv2_w, w.conv2_b).map((ch) =>
    ch.map((row) => row.map((v) => Math.max(0, v))),
  );
  const hw = c2[0].length * c2[0][0].length;
  const gap = c2.map((ch) => ch.flat().reduce((a, b) => a + b, 0) / hw);
  const logits = linearVec(gap, w.head_w, w.head_b);
  const probs = softmax(logits);
  return { c1, c2, gap, logits, probs };
}

export function runCh1TinyVit(w, imgCHW) {
  // Extract 3x3 = 9 patches of 4x4x3 = 48 floats in pixel-major HWC RGB order
  const patches48 = [];
  for (let pr = 0; pr < 3; pr += 1) {
    for (let pc = 0; pc < 3; pc += 1) {
      const vec = [];
      for (let dr = 0; dr < 4; dr += 1) {
        for (let dc = 0; dc < 4; dc += 1) {
          vec.push(
            imgCHW[0][pr * 4 + dr][pc * 4 + dc],
            imgCHW[1][pr * 4 + dr][pc * 4 + dc],
            imgCHW[2][pr * 4 + dr][pc * 4 + dc],
          );
        }
      }
      patches48.push(vec);
    }
  }
  const projToks = linearMat(patches48, w.patch_w, w.patch_b); // [9, 8]
  const clsInit = w.cls_tok[0][0];
  const rawSeq = [clsInit, ...projToks]; // [10, 8]
  const posSeq = rawSeq.map((row, i) => row.map((v, j) => v + w.pos_emb[0][i][j]));
  const q = linearMat(posSeq, w.wq); // [10, 8]
  const k = linearMat(posSeq, w.wk);
  const v = linearMat(posSeq, w.wv);

  // 2-head attention (d_head = 4, scale = sqrt(4) = 2.0)
  const attnHeads = [];
  const headOuts = [];
  for (let hd = 0; hd < 2; hd += 1) {
    const start = hd * 4;
    const end = start + 4;
    const qh = q.map((r) => r.slice(start, end));
    const kh = k.map((r) => r.slice(start, end));
    const vh = v.map((r) => r.slice(start, end));
    const scores = qh.map((qr) => kh.map((kr) => dot(qr, kr) / 2.0));
    const ah = scores.map((row) => softmax(row)); // [10, 10]
    attnHeads.push(ah);
    headOuts.push(
      ah.map((ar) => {
        const out = [0, 0, 0, 0];
        for (let j = 0; j < 10; j += 1) {
          const wt = ar[j];
          for (let d = 0; d < 4; d += 1) out[d] += wt * vh[j][d];
        }
        return out;
      }),
    );
  }
  const attn = attnHeads[0].map((row, i) =>
    row.map((val, j) => (val + attnHeads[1][i][j]) / 2),
  );
  const attnOut = headOuts[0].map((h0, i) => [...h0, ...headOuts[1][i]]); // [10, 8]

  const afterAttn = posSeq.map((row, i) => {
    const o = linearVec(attnOut[i], w.wo_w, w.wo_b);
    return row.map((val, d) => val + o[d]);
  });
  const n2 = afterAttn.map((row) => layerNormVec(row, w.ln2_w, w.ln2_b));
  const afterFfn = afterAttn.map((row, i) => {
    const h = reluVec(linearVec(n2[i], w.ff1_w, w.ff1_b));
    const o = linearVec(h, w.ff2_w, w.ff2_b);
    return row.map((val, d) => val + o[d]);
  });
  const clsFinal = afterFfn[0];
  const logits = linearVec(clsFinal, w.head_w, w.head_b);
  const probs = softmax(logits);
  return {
    patches48,
    projToks,
    posSeq,
    attn,
    attnHeads,
    clsFinal,
    logits,
    probs,
  };
}

/* =========================================================
   Ch 2 · Real 2D Dual-Tower (CLIP / SigLIP)
   ========================================================= */

export function runCh2EncodeImg(w, rawFeat48, featMean = null) {
  const x = featMean ? rawFeat48.map((v, i) => v - featMean[i]) : rawFeat48;
  return l2NormVec(linearVec(x, w.img_w));
}

export function runCh2EncodeTxt(w, toks2) {
  const e0 = w.txt_emb[toks2[0]];
  const e1 = w.txt_emb[toks2[1]];
  return l2NormVec(e0.map((v, i) => v + e1[i]));
}

/* =========================================================
   Ch 3 · Real Tiny VLM Spatial VQA (8x8 RGB Left/Right)
   ========================================================= */

export function buildCh3SceneRgb(leftId, rightId, sprites) {
  const left = sprites[String(leftId)]; // [8][4][3]
  const right = sprites[String(rightId)]; // [8][4][3]
  return Array.from({ length: 8 }, (_, r) => [...left[r], ...right[r]]);
}

export function runCh3ClsBaseline(w, patches4x48, qIdx) {
  const dim = patches4x48[0].length;
  const cls = new Array(dim).fill(0);
  for (let p = 0; p < 4; p += 1) {
    for (let d = 0; d < dim; d += 1) cls[d] += patches4x48[p][d] / 4;
  }
  const v = reluVec(linearVec(cls, w.proj_w, w.proj_b));
  const qv = w.q_emb[qIdx];
  const logits = linearVec([...v, ...qv], w.head_w, w.head_b);
  return { cls, v, qv, logits, probs: softmax(logits) };
}

export function runCh3TinyVlm(w, patches4x48, qIdx) {
  const projH = patches4x48.map((p) => reluVec(linearVec(p, w.proj1_w, w.proj1_b)));
  const projOut = projH.map((h) => linearVec(h, w.proj2_w, w.proj2_b));
  const imgTok = projOut.map((row, i) => row.map((v, d) => v + w.pos_img[0][i][d]));
  const qTok = w.q_emb[qIdx];
  const seq = [...imgTok, qTok]; // [5, 8]
  const n1 = seq.map((row) => layerNormVec(row, w.ln1_w, w.ln1_b));
  const q = linearMat(n1, w.wq);
  const k = linearMat(n1, w.wk);
  const v = linearMat(n1, w.wv);
  const scale = Math.sqrt(8);
  const scores = q.map((qr, i) =>
    k.map((kr, j) => (i < 4 && j === 4 ? -1e9 : dot(qr, kr) / scale)),
  );
  const attn = scores.map((row) => softmax(row)); // [5, 5]
  const attnOut = attn.map((ar) => {
    const out = new Array(8).fill(0);
    for (let j = 0; j < 5; j += 1) {
      for (let d = 0; d < 8; d += 1) out[d] += ar[j] * v[j][d];
    }
    return out;
  });
  const afterAttn = seq.map((row, i) => {
    const o = linearVec(attnOut[i], w.wo_w, w.wo_b);
    return row.map((val, d) => val + o[d]);
  });
  const n2 = afterAttn.map((row) => layerNormVec(row, w.ln2_w, w.ln2_b));
  const afterFfn = afterAttn.map((row, i) => {
    const h = reluVec(linearVec(n2[i], w.ff1_w, w.ff1_b));
    const o = linearVec(h, w.ff2_w, w.ff2_b);
    return row.map((val, d) => val + o[d]);
  });
  const logits = linearVec(afterFfn[4], w.head_w, w.head_b);
  return { projOut, imgTok, qTok, seq, attn, logits, probs: softmax(logits) };
}

/* =========================================================
   Ch 4 · Real 2D Diffusion + CFG + Tiny 8x8 Autoencoder
   ========================================================= */

export function runCh4MseOneStep(w, z2) {
  const h = reluVec(linearVec(z2, w.fc1_w, w.fc1_b));
  return linearVec(h, w.fc2_w, w.fc2_b);
}

export function runCh4Denoiser(w, xt, tNorm, cond3) {
  const te = timeFourierEmbed(tNorm);
  const h1 = siluVec(linearVec([...xt, ...te, ...cond3], w.fc1_w, w.fc1_b));
  const h2 = siluVec(linearVec(h1, w.fc2_w, w.fc2_b));
  return linearVec(h2, w.fc3_w, w.fc3_b);
}

export function runCh4CfgSample(w, z0, condClass, cfgW = 3.0, steps = 20) {
  const cVec = condClass === 0 ? [1, 0, 0] : [0, 1, 0];
  const uVec = [0, 0, 1];
  const path = [[...z0]];
  let x = [...z0];
  for (let i = 0; i < steps; i += 1) {
    const tCur = 0.98 - (i / steps) * (0.98 - 0.02);
    const tNxt = 0.98 - ((i + 1) / steps) * (0.98 - 0.02);
    const abCur = cosineAlphaBar(tCur);
    const abNxt = cosineAlphaBar(tNxt);
    const epsU = runCh4Denoiser(w, x, tCur, uVec);
    const epsC = runCh4Denoiser(w, x, tCur, cVec);
    const eps = [
      epsU[0] + cfgW * (epsC[0] - epsU[0]),
      epsU[1] + cfgW * (epsC[1] - epsU[1]),
    ];
    const x0Hat = [
      clamp((x[0] - Math.sqrt(1 - abCur) * eps[0]) / Math.sqrt(abCur), -2.4, 2.4),
      clamp((x[1] - Math.sqrt(1 - abCur) * eps[1]) / Math.sqrt(abCur), -2.4, 2.4),
    ];
    x = [
      Math.sqrt(abNxt) * x0Hat[0] + Math.sqrt(1 - abNxt) * eps[0],
      Math.sqrt(abNxt) * x0Hat[1] + Math.sqrt(1 - abNxt) * eps[1],
    ];
    path.push([...x]);
  }
  return path;
}

export function runCh4TinyAe(w, vec64) {
  const z = linearVec(siluVec(linearVec(vec64, w.enc1_w, w.enc1_b)), w.enc2_w, w.enc2_b);
  const recon = tanhVec(linearVec(siluVec(linearVec(z, w.dec1_w, w.dec1_b)), w.dec2_w, w.dec2_b));
  return { z, recon };
}

export function runCh4AeDecode(w, z6) {
  return tanhVec(linearVec(siluVec(linearVec(z6, w.dec1_w, w.dec1_b)), w.dec2_w, w.dec2_b));
}

export function runCh4Decode2D(w, pt2) {
  const h = siluVec(linearVec(pt2, w.fc1_w, w.fc1_b));
  return tanhVec(linearVec(h, w.fc2_w, w.fc2_b));
}

export function vec64ToRgbGrid(vec64) {
  // Map [-1, 1] grayscale cat decoder output to warm orange-tinted 8x8 RGB grid
  return Array.from({ length: 8 }, (_, r) =>
    Array.from({ length: 8 }, (__, c) => {
      const v = clamp((vec64[r * 8 + c] + 1) * 0.5, 0, 1);
      return [
        Math.round(18 + v * 224),
        Math.round(19 + v * 145 + Math.max(0, v - 0.72) * 260),
        Math.round(24 + Math.max(0, v - 0.65) * 320),
      ];
    }),
  );
}

/* =========================================================
   Ch 5 · Real DDPM vs Flow Matching + adaLN-Zero
   ========================================================= */

export function runCh5Field(w, x2, tNorm) {
  const inp = [...x2, ...timeFourierEmbed(tNorm)];
  const h1 = siluVec(linearVec(inp, w.fc1_w, w.fc1_b));
  const h2 = siluVec(linearVec(h1, w.fc2_w, w.fc2_b));
  return linearVec(h2, w.fc3_w, w.fc3_b);
}

export function runCh5DdpmPath(w, z0, steps = 4) {
  let x = [...z0];
  const path = [[...x]];
  const tStart = 0.98;
  const tEnd = 0.02;
  const dt = (tStart - tEnd) / steps;
  for (let i = 0; i < steps; i += 1) {
    const tCur = tStart - i * dt;
    const epsT = 0.005;
    const abCur = cosineAlphaBar(tCur);
    const abPrev = cosineAlphaBar(Math.max(0, tCur - epsT));
    const betaT = Math.max(0.02, -(Math.log(abCur) - Math.log(abPrev)) / epsT);
    const eps = runCh5Field(w, x, tCur);
    const denom = Math.sqrt(Math.max(1e-4, 1 - abCur));
    x = [
      clamp(x[0] + dt * 0.5 * betaT * (x[0] - eps[0] / denom), -3.2, 3.2),
      clamp(x[1] + dt * 0.5 * betaT * (x[1] - eps[1] / denom), -3.2, 3.2),
    ];
    path.push([...x]);
  }
  return path;
}

export function runCh5FlowPath(w, z0, steps = 4) {
  let x = [...z0];
  const path = [[...x]];
  const dt = 1 / steps;
  for (let i = 0; i < steps; i += 1) {
    const t = i * dt;
    const v = runCh5Field(w, x, t);
    x = [x[0] + dt * v[0], x[1] + dt * v[1]];
    path.push([...x]);
  }
  return path;
}

export function runCh5AdaLn(w, tNorm, zeroInit = false) {
  const te = timeFourierEmbed(tNorm);
  if (zeroInit) {
    return {
      te,
      gamma: [0, 0, 0, 0],
      beta: [0, 0, 0, 0],
      alpha: [0, 0, 0, 0],
    };
  }
  const h = siluVec(linearVec(te, w.m1_w, w.m1_b));
  const out = linearVec(h, w.m2_w, w.m2_b);
  return {
    te,
    gamma: out.slice(0, 4),
    beta: out.slice(4, 8),
    alpha: out.slice(8, 12),
  };
}

/* =========================================================
   Ch 6 · Real VQ Codebook Lookup & Unified Transformer
   ========================================================= */

export function runCh6VqLookup(codebook, patch12) {
  const dists = codebook.map((entry) => {
    let s = 0;
    for (let i = 0; i < patch12.length; i += 1) {
      const d = patch12[i] - entry[i];
      s += d * d;
    }
    return s;
  });
  let bestIdx = 0;
  for (let i = 1; i < dists.length; i += 1) {
    if (dists[i] < dists[bestIdx]) bestIdx = i;
  }
  return { bestIdx, dists, bestEntry: codebook[bestIdx] };
}

export function runCh6UnifiedForward(w, ids) {
  const T = ids.length;
  const seq = ids.map((id, pos) => w.emb[id].map((v, d) => v + w.pos[0][pos][d]));
  const n1 = seq.map((row) => layerNormVec(row, w.ln1_w, w.ln1_b));
  const q = linearMat(n1, w.wq);
  const k = linearMat(n1, w.wk);
  const v = linearMat(n1, w.wv);
  const scale = Math.sqrt(16);
  const scores = q.map((qr, i) => k.map((kr, j) => (j > i ? -1e9 : dot(qr, kr) / scale)));
  const attn = scores.map((row) => softmax(row));
  const attnOut = attn.map((ar) => {
    const out = new Array(16).fill(0);
    for (let j = 0; j < T; j += 1) {
      for (let d = 0; d < 16; d += 1) out[d] += ar[j] * v[j][d];
    }
    return out;
  });
  const afterAttn = seq.map((row, i) => {
    const o = linearVec(attnOut[i], w.wo_w, w.wo_b);
    return row.map((val, d) => val + o[d]);
  });
  const n2 = afterAttn.map((row) => layerNormVec(row, w.ln2_w, w.ln2_b));
  const afterFfn = afterAttn.map((row, i) => {
    const h = reluVec(linearVec(n2[i], w.ff1_w, w.ff1_b));
    const o = linearVec(h, w.ff2_w, w.ff2_b);
    return row.map((val, d) => val + o[d]);
  });
  const logits = afterFfn.map((row) => linearVec(row, w.head_w, w.head_b));
  return { logits, attn };
}
