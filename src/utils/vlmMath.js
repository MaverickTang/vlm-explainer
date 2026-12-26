/**
 * Pure mathematical simulation helpers powering all 6 interactive chapters of vlm-explainer.
 * Every control, slider, and preset drives genuine equations and live visual outputs.
 */

import { SCENES, SCENE_MAP } from '../data/scenes.js';

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function dot(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i += 1) s += a[i] * b[i];
  return s;
}

export function norm(a) {
  return Math.sqrt(dot(a, a));
}

export function normalize(a) {
  const n = norm(a) || 1;
  return a.map((v) => v / n);
}

export function cosine(a, b) {
  return dot(a, b) / ((norm(a) || 1) * (norm(b) || 1));
}

export function softmax(xs) {
  const m = Math.max(...xs);
  const exps = xs.map((x) => Math.exp(x - m));
  const sum = exps.reduce((a, b) => a + b, 0) || 1;
  return exps.map((e) => e / sum);
}

export function sigmoid(x) {
  return 1 / (1 + Math.exp(-clamp(x, -30, 30)));
}

/* =========================================
   Ch 1 · ViT Math
   ========================================= */

// Fixed 12x4 Patch Embedding projection matrix (representing R,G,B contrast & warm/cool detectors)
export const PATCH_W_E = [
  [0.28, -0.14, 0.22, -0.11], // p00 R
  [0.06, 0.26, 0.08, -0.16],  // p00 G
  [-0.19, -0.08, 0.24, 0.29], // p00 B
  [0.24, -0.11, -0.16, -0.08], // p01 R
  [0.09, 0.29, -0.05, -0.14], // p01 G
  [-0.16, -0.12, 0.21, 0.26], // p01 B
  [0.25, 0.14, 0.19, -0.12],  // p10 R
  [0.05, 0.25, 0.04, -0.15],  // p10 G
  [-0.21, -0.06, 0.18, 0.28], // p10 B
  [0.26, -0.15, -0.18, -0.10], // p11 R
  [0.08, 0.27, -0.07, -0.12], // p11 G
  [-0.18, -0.09, 0.22, 0.27], // p11 B
];

export const PATCH_B_E = [0.05, -0.02, 0.03, 0.01];

export function extractPatches(rgbGrid, patchSize = 2) {
  const H = rgbGrid.length;
  const gridDim = Math.floor(H / patchSize);
  const patches = [];
  for (let pr = 0; pr < gridDim; pr += 1) {
    for (let pc = 0; pc < gridDim; pc += 1) {
      const cells = [];
      const vec12 = [];
      for (let dr = 0; dr < patchSize; dr += 1) {
        for (let dc = 0; dc < patchSize; dc += 1) {
          const rgb = rgbGrid[pr * patchSize + dr][pc * patchSize + dc];
          cells.push(rgb);
          vec12.push(
            Number(((rgb[0] / 127.5) - 1).toFixed(2)),
            Number(((rgb[1] / 127.5) - 1).toFixed(2)),
            Number(((rgb[2] / 127.5) - 1).toFixed(2)),
          );
        }
      }
      patches.push({
        idx: pr * gridDim + pc,
        r: pr,
        c: pc,
        cells,
        vec: vec12,
      });
    }
  }
  return patches;
}

export function projectPatch(vec12) {
  const out = PATCH_B_E.map((b, j) => {
    let s = b;
    for (let i = 0; i < vec12.length; i += 1) {
      s += vec12[i] * PATCH_W_E[i][j];
    }
    return Number(s.toFixed(3));
  });
  return out;
}

export function compute2DPosEmbedding(r, c, gridSize = 4) {
  const nr = (r / Math.max(1, gridSize - 1)) * Math.PI * 0.9;
  const nc = (c / Math.max(1, gridSize - 1)) * Math.PI * 0.9;
  return [
    Math.sin(nr),
    Math.cos(nr),
    Math.sin(nc),
    Math.cos(nc),
  ];
}

export function computePosCosineMap(selR, selC, gridSize = 4) {
  const ref = compute2DPosEmbedding(selR, selC, gridSize);
  const map = [];
  for (let r = 0; r < gridSize; r += 1) {
    for (let c = 0; c < gridSize; c += 1) {
      const e = compute2DPosEmbedding(r, c, gridSize);
      map.push(cosine(ref, e));
    }
  }
  return map;
}

export function computeSelfAttention(rawTokens, queryIdx, { causal = false, usePos = true, gridSize = 4 } = {}) {
  const d = 4;
  const scale = Math.sqrt(d);
  const tokens = rawTokens.map((t, idx) => {
    const r = Math.floor(idx / gridSize);
    const c = idx % gridSize;
    if (!usePos) return t;
    const pe = compute2DPosEmbedding(r, c, gridSize);
    return t.map((v, k) => v + 0.55 * pe[k]);
  });

  const q = tokens[queryIdx];
  const rawLogits = tokens.map((k, j) => {
    if (causal && j > queryIdx) return -1e9;
    return dot(q, k) / scale;
  });
  const weights = softmax(rawLogits);
  return { rawLogits, weights };
}

export function computeVitStats(imgSize = 224, patchSize = 16, dModel = 768, depth = 12) {
  const grid = Math.floor(imgSize / patchSize);
  const numPatches = grid * grid;
  const patchDim = patchSize * patchSize * 3;
  const patchProjParams = patchDim * dModel + dModel;
  const posParams = (numPatches + 1) * dModel;
  const attnParams = 4 * (dModel * dModel + dModel);
  const ffnParams = 2 * dModel * (4 * dModel) + 4 * dModel + dModel;
  const lnParams = 4 * dModel;
  const blockParams = attnParams + ffnParams + lnParams;
  const totalParams = patchProjParams + posParams + depth * blockParams + dModel * 1000;
  return {
    grid,
    numPatches,
    seqLen: numPatches + 1,
    patchDim,
    patchProjParams,
    blockParams,
    totalParams,
  };
}

/* =========================================
   Ch 2 · CLIP & SigLIP Math
   ========================================= */

function projectTo2D(vec4, idx) {
  // Deterministic readable unit-circle projection matching our 4 semantic axes
  const angles = [Math.PI * 0.18, Math.PI * 0.72, Math.PI * 1.24, Math.PI * 1.76];
  const baseA = angles[idx % 4];
  const x = vec4[0] * Math.cos(baseA * 0.25) - vec4[1] * 0.55 + vec4[2] * 0.48 - vec4[3] * 0.42;
  const y = vec4[1] * 0.8 + vec4[0] * 0.42 - vec4[2] * 0.52 - vec4[3] * 0.48;
  const len = Math.hypot(x, y) || 1;
  return [x / len, y / len];
}

export function computeAlignmentState(progress = 0.85, tau = 0.18, siglipBias = -2.2) {
  const p = clamp(progress, 0, 1);
  const imgEmb = SCENES.map((s) =>
    normalize(s.unalignedImg.map((v, k) => v * (1 - p) + s.imgVec[k] * p)),
  );
  const txtEmb = SCENES.map((s) =>
    normalize(s.unalignedTxt.map((v, k) => v * (1 - p) + s.txtVec[k] * p)),
  );

  const simMatrix = imgEmb.map((iv) => txtEmb.map((tv) => cosine(iv, tv)));
  const logits = simMatrix.map((row) => row.map((s) => s / tau));

  const rowProbs = logits.map((row) => softmax(row));
  const colProbs = [0, 1, 2, 3].map((j) => softmax(logits.map((row) => row[j])));

  // Symmetric InfoNCE loss
  let i2tLoss = 0;
  let t2iLoss = 0;
  for (let i = 0; i < 4; i += 1) {
    i2tLoss += -Math.log(Math.max(1e-7, rowProbs[i][i]));
    t2iLoss += -Math.log(Math.max(1e-7, colProbs[i][i]));
  }
  const clipLoss = (i2tLoss + t2iLoss) / 8;

  // Pairwise SigLIP loss: -log(sigmoid(y_ij * (s_ij / tau + b)))
  const siglipScale = 1 / Math.max(0.08, tau);
  const siglipCellLoss = simMatrix.map((row, i) =>
    row.map((s, j) => {
      const y = i === j ? 1 : -1;
      const z = y * (s * siglipScale * 0.65 + siglipBias);
      return -Math.log(Math.max(1e-7, sigmoid(z)));
    }),
  );
  const siglipLoss = siglipCellLoss.flat().reduce((a, b) => a + b, 0) / 16;

  // 2D unit-circle visualization coordinates (direct angle interpolation for clear motion)
  const imgAnglesTarget = [0.42, 1.96, 3.52, 5.05];
  const imgAnglesStart = [2.6, 4.9, 0.85, 3.95];
  const txtAnglesStart = [5.4, 1.15, 2.35, 0.25];
  const coords = SCENES.map((s, i) => {
    const ia = imgAnglesStart[i] * (1 - p) + (imgAnglesTarget[i] - 0.04) * p;
    const ta = txtAnglesStart[i] * (1 - p) + (imgAnglesTarget[i] + 0.04) * p;
    return {
      id: s.id,
      name: s.name,
      ix: Math.cos(ia),
      iy: Math.sin(ia),
      tx: Math.cos(ta),
      ty: Math.sin(ta),
      diagSim: simMatrix[i][i],
      rawProj: projectTo2D(imgEmb[i], i),
    };
  });

  return {
    simMatrix,
    logits,
    rowProbs,
    colProbs,
    clipLoss,
    siglipCellLoss,
    siglipLoss,
    coords,
  };
}

export function computeZeroShotProbs(sceneId, promptList, tau = 0.22) {
  const scene = SCENE_MAP[sceneId] || SCENES[0];
  const iv = normalize(scene.imgVec);
  const sims = promptList.map((p) => cosine(iv, normalize(p.vec)));
  const probs = softmax(sims.map((s) => s / tau));
  return promptList.map((p, idx) => ({
    ...p,
    sim: sims[idx],
    prob: probs[idx],
  }));
}

/* =========================================
   Ch 3 · VLM Fusion Math
   ========================================= */

export function computeVlmConnectorStats(connectorType = 'mlp', imgRes = 224, patchSize = 14, dVis = 1024, dLlm = 4096) {
  const grid = Math.floor(imgRes / patchSize);
  const rawTokens = grid * grid;
  let visualTokens = rawTokens;
  let projectorParams = 0;
  let label = '';

  if (connectorType === 'mlp') {
    visualTokens = rawTokens;
    projectorParams = dVis * dLlm + dLlm + dLlm * dLlm + dLlm;
    label = '2-Layer MLP (LLaVA)';
  } else if (connectorType === 'merger') {
    visualTokens = Math.ceil(rawTokens / 4);
    projectorParams = 4 * dVis * dLlm + dLlm + dLlm * dLlm + dLlm;
    label = '2×2 PixelShuffle / Merger (Qwen2-VL)';
  } else {
    visualTokens = 32;
    projectorParams = 32 * dVis + 6 * (4 * dVis * dVis + 8 * dVis * dVis) + dVis * dLlm;
    label = 'Q-Former (BLIP-2)';
  }

  const txtTokens = 64;
  const totalSeq = visualTokens + txtTokens;
  const baseSeq = rawTokens + txtTokens;
  const relFlops = (totalSeq * totalSeq) / (baseSeq * baseSeq);

  return {
    label,
    rawTokens,
    visualTokens,
    projectorParams,
    totalSeq,
    relFlops,
    reductionRatio: rawTokens / visualTokens,
  };
}

export function computeHybridAttentionMatrix(imgLabels, textTokens, queryIdx) {
  const numImg = imgLabels.length;
  const total = numImg + textTokens.length;
  // Semantic grounding weights: left patches match "橘猫", right patches match "蓝杯"
  const getAffinity = (qIdx, kIdx) => {
    const qIsImg = qIdx < numImg;
    const kIsImg = kIdx < numImg;
    if (qIsImg && kIsImg) {
      return qIdx === kIdx ? 2.1 : 1.05;
    }
    if (!qIsImg && kIsImg) {
      const tok = textTokens[qIdx - numImg];
      if (tok === '橘猫') return kIdx < 2 ? 3.4 : 0.25;
      if (tok === '蓝杯') return kIdx >= 2 ? 3.4 : 0.25;
      if (tok === '左边') return kIdx < 2 ? 2.8 : 0.4;
      if (tok === '右边') return kIdx >= 2 ? 2.8 : 0.4;
      return 1.25;
    }
    if (qIsImg && !kIsImg) {
      return -1e9; // Image tokens cannot peek at later text prompt in hybrid mask
    }
    // Text -> Text causal
    if (kIdx > qIdx) return -1e9;
    return qIdx === kIdx ? 1.8 : 1.0;
  };

  const matrix = Array.from({ length: total }, (_, qi) => {
    const logits = Array.from({ length: total }, (__, ki) => getAffinity(qi, ki));
    return softmax(logits);
  });

  return {
    matrix,
    activeRow: matrix[clamp(queryIdx, 0, total - 1)],
  };
}

export function computeHighResLayout(mode, width, height) {
  if (mode === 'resize') {
    return {
      title: '硬缩放 224×224',
      cols: 16,
      rows: 16,
      crops: 1,
      tokens: 256,
      detailScore: 28,
      note: '长宽比被强行压扁，细小表格数字和截图文字糊成一团。',
    };
  }
  if (mode === 'anyres') {
    const tileW = 448;
    const cols = Math.max(1, Math.round(width / tileW));
    const rows = Math.max(1, Math.round(height / tileW));
    const crops = cols * rows;
    const perTile = 144;
    return {
      title: 'AnyRes 动态切片',
      cols,
      rows,
      crops: crops + 1, // +1 global thumbnail
      tokens: (crops + 1) * perTile,
      detailScore: 86,
      note: `保留 1 张全局缩略图 + ${cols}×${rows} 张高清局部瓦片，总 Token 按图幅自适应。`,
    };
  }
  // Native Resolution + M-RoPE
  const cols = Math.ceil(width / 28);
  const rows = Math.ceil(height / 28);
  return {
    title: '原生分辨率 + 2D M-RoPE',
    cols,
    rows,
    crops: 1,
    tokens: cols * rows,
    detailScore: 95,
    note: `直接按原生网格 ${cols}×${rows} 切块并写入 (H, W) 二维旋转位置编码，零裁切零变形。`,
  };
}

/* =========================================
   Ch 4 · Latent Diffusion Math
   ========================================= */

export function computeVaeStats(imgSize = 512, downsampleF = 8, latentC = 4) {
  const rawElems = imgSize * imgSize * 3;
  const latSize = Math.floor(imgSize / downsampleF);
  const latElems = latSize * latSize * latentC;
  const ratio = rawElems / latElems;
  const attnSpeedup = (Math.pow(imgSize / 16, 2) / Math.pow(Math.max(1, latSize / 2), 2));
  const pixelSpaceTokens = Math.pow(imgSize / 16, 2);
  const latSpatialTokens = Math.pow(latSize, 2);
  const rawSpatial = imgSize * imgSize;
  const spatialAttnRatio = Math.pow(rawSpatial / latSpatialTokens, 2);
  return {
    imgSize,
    latSize,
    latentC,
    rawElems,
    latElems,
    ratio,
    attnSpeedup,
    pixelSpaceTokens,
    spatialAttnRatio,
  };
}

export function getNoiseSchedule(t = 0, schedule = 'cosine') {
  const u = clamp(t / 1000, 0, 1);
  let alphaBar = 1;
  if (schedule === 'linear') {
    // Smooth continuous integral matching beta_start=0.0001 -> beta_end=0.02 over T=1000
    const intBeta = 0.0001 * 1000 * u + 0.5 * (0.02 - 0.0001) * 1000 * u * u;
    alphaBar = Math.exp(-intBeta);
  } else {
    // Nichol & Dhariwal Cosine schedule
    const s = 0.008;
    const f = (x) => Math.pow(Math.cos(((x + s) / (1 + s)) * (Math.PI / 2)), 2);
    alphaBar = clamp(f(u) / f(0), 1e-4, 1);
  }
  const signalScale = Math.sqrt(alphaBar);
  const noiseScale = Math.sqrt(1 - alphaBar);
  const logSnr = Math.log(Math.max(1e-5, alphaBar) / Math.max(1e-5, 1 - alphaBar));
  return { alphaBar, signalScale, noiseScale, logSnr };
}

export function mixNoisyScene(cleanGrid, noiseGrid, t = 0, schedule = 'cosine') {
  const { signalScale, noiseScale } = getNoiseSchedule(t, schedule);
  return cleanGrid.map((row, r) =>
    row.map((rgb, c) =>
      rgb.map((v, k) => {
        const x0 = v / 127.5 - 1;
        const eps = noiseGrid[r][c][k];
        const xt = signalScale * x0 + noiseScale * eps;
        return clamp((xt + 1) * 127.5, 0, 255);
      }),
    ),
  );
}

export function computeCfgOutput(w = 7.5) {
  // 2D geometric vectors for ε_∅ and ε_c
  const uncond = [0.65, 0.25];
  const cond = [0.22, 0.92];
  const delta = [cond[0] - uncond[0], cond[1] - uncond[1]];
  const guided = [uncond[0] + w * delta[0], uncond[1] + w * delta[1]];
  const mag = Math.hypot(guided[0], guided[1]);
  const zone = w <= 1.5 ? '欠引导（偏平均、模糊淡色）' : w <= 9 ? '黄金引导区（忠实提示、层次自然）' : '过引导（色彩过饱和、边缘过锐）';
  return { uncond, cond, delta, guided, mag, zone };
}

export function applyCfgVisual(cleanGrid, w = 7.5) {
  // Compute scene mean color (unconditional average reference) and contrast/saturation response to CFG w
  let mr = 0;
  let mg = 0;
  let mb = 0;
  const n = cleanGrid.length * cleanGrid[0].length;
  cleanGrid.forEach((row) => row.forEach(([r, g, b]) => { mr += r; mg += g; mb += b; }));
  mr /= n; mg /= n; mb /= n;

  // Map w=1 -> slightly muted/avg, w=7.5 -> crisp reference, w=15 -> clipped oversaturated
  const gain = w <= 7.5 ? 0.38 + (w - 1) * (0.62 / 6.5) : 1.0 + (w - 7.5) * 0.16;
  const satBoost = w <= 7.5 ? 0.55 + (w - 1) * (0.45 / 6.5) : 1.0 + (w - 7.5) * 0.22;

  return cleanGrid.map((row) =>
    row.map(([r, g, b]) => {
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const sr = luma + (r - luma) * satBoost;
      const sg = luma + (g - luma) * satBoost;
      const sb = luma + (b - luma) * satBoost;
      return [
        clamp(mr + (sr - mr) * gain, 0, 255),
        clamp(mg + (sg - mg) * gain, 0, 255),
        clamp(mb + (sb - mb) * gain, 0, 255),
      ];
    }),
  );
}

/* =========================================
   Ch 5 · DiT & Flow Matching Math
   ========================================= */

export function computeDitPatchStats(latentSize = 64, patchP = 2, dModel = 1152, depth = 28) {
  const grid = Math.floor(latentSize / patchP);
  const tokens = grid * grid;
  const baseTokens = Math.pow(Math.floor(latentSize / 2), 2);
  const relAttnFlops = (tokens * tokens) / (baseTokens * baseTokens);
  const blockParams = 4 * dModel * dModel + 8 * dModel * dModel + 6 * dModel * dModel; // + adaLN modulation
  return {
    grid,
    tokens,
    relAttnFlops,
    blockParams,
    totalParams: depth * blockParams + patchP * patchP * 4 * dModel,
  };
}

export function computeAdaLnParams(tNorm = 0.5, condStrength = 0.8, zeroInit = false) {
  if (zeroInit) {
    return { gamma: 0, beta: 0, alpha: 0 };
  }
  const s = Math.sin(tNorm * Math.PI);
  return {
    gamma: Number((0.42 * condStrength * Math.cos(tNorm * Math.PI * 0.8)).toFixed(3)),
    beta: Number((-0.28 * condStrength * s).toFixed(3)),
    alpha: Number((0.18 + 0.72 * condStrength * (1 - 0.35 * tNorm)).toFixed(3)),
  };
}

export function simulateTrajectory(method = 'flow', nfe = 8) {
  // Start in noise region (x=15, y=15), target mode (x=84, y=22) in normalized 100x100 canvas
  const start = [16, 18];
  const target = [84, 24];
  const pts = [start];

  if (method === 'flow') {
    // Straight rectified velocity field v = target - start with tiny realistic learned curvature
    const dt = 1 / nfe;
    let x = start[0];
    let y = start[1];
    for (let i = 0; i < nfe; i += 1) {
      const t = i * dt;
      const vx = (target[0] - start[0]) + 4 * Math.sin(t * Math.PI);
      const vy = (target[1] - start[1]) - 6 * Math.sin(t * Math.PI);
      x += vx * dt;
      y += vy * dt;
      pts.push([x, y]);
    }
  } else {
    // Curved DDPM score field (bends sharply toward mean corridor before snapping to target)
    const dt = 1 / nfe;
    let x = start[0];
    let y = start[1];
    for (let i = 0; i < nfe; i += 1) {
      const t = i * dt;
      // Analytic derivative of curved path passing through (50, 74)
      const p0 = start;
      const p1 = [48, 92];
      const p2 = target;
      const vx = 2 * (1 - t) * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
      const vy = 2 * (1 - t) * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
      x += vx * dt;
      y += vy * dt;
      pts.push([x, y]);
    }
  }

  const last = pts[pts.length - 1];
  const error = Math.hypot(last[0] - target[0], last[1] - target[1]);
  return { start, target, pts, error };
}

/* =========================================
   Ch 6 · VQ-Tokenizer Quantization Math
   ========================================= */

export function quantizeSceneVq(sceneGrid, codebookSize = 16) {
  // Levels per RGB channel matching approximate codebook capacity K
  const levels = codebookSize <= 4 ? 2 : codebookSize <= 16 ? 3 : codebookSize <= 64 ? 4 : 8;
  const step = 255 / (levels - 1);
  const patchSize = 2;
  const gridDim = Math.floor(sceneGrid.length / patchSize);

  const recon = sceneGrid.map((row) => row.map((rgb) => [...rgb]));
  const tokenIds = [];
  let sqErr = 0;
  let count = 0;

  for (let pr = 0; pr < gridDim; pr += 1) {
    for (let pc = 0; pc < gridDim; pc += 1) {
      // Compute patch average RGB
      let ar = 0; let ag = 0; let ab = 0;
      for (let dr = 0; dr < patchSize; dr += 1) {
        for (let dc = 0; dc < patchSize; dc += 1) {
          const [r, g, b] = sceneGrid[pr * patchSize + dr][pc * patchSize + dc];
          ar += r; ag += g; ab += b;
        }
      }
      ar /= 4; ag /= 4; ab /= 4;

      // Quantize patch average to nearest codebook centroid
      const qrIdx = Math.round(ar / step);
      const qgIdx = Math.round(ag / step);
      const qbIdx = Math.round(ab / step);
      const qr = Math.round(qrIdx * step);
      const qg = Math.round(qgIdx * step);
      const qb = Math.round(qbIdx * step);

      // Deterministic token ID modulo codebookSize
      const rawId = qrIdx * levels * levels + qgIdx * levels + qbIdx;
      const tokenId = ((rawId % codebookSize) + codebookSize) % codebookSize;
      tokenIds.push(tokenId);

      // For larger codebooks, retain finer intra-patch residual detail
      const detailKeep = codebookSize <= 4 ? 0 : codebookSize <= 16 ? 0.35 : codebookSize <= 64 ? 0.68 : 0.92;
      for (let dr = 0; dr < patchSize; dr += 1) {
        for (let dc = 0; dc < patchSize; dc += 1) {
          const orig = sceneGrid[pr * patchSize + dr][pc * patchSize + dc];
          const rr = clamp(qr + (orig[0] - ar) * detailKeep, 0, 255);
          const rg = clamp(qg + (orig[1] - ag) * detailKeep, 0, 255);
          const rb = clamp(qb + (orig[2] - ab) * detailKeep, 0, 255);
          recon[pr * patchSize + dr][pc * patchSize + dc] = [rr, rg, rb];
          sqErr += Math.pow(orig[0] - rr, 2) + Math.pow(orig[1] - rg, 2) + Math.pow(orig[2] - rb, 2);
          count += 3;
        }
      }
    }
  }

  return {
    tokenIds,
    recon,
    mse: sqErr / Math.max(1, count),
  };
}
