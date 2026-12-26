import { useId, useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import clipData from '../../../data/trained/ch2_clip_siglip.json';

const SPECS = {
  tiny: {
    name: '刚才的 8×8 像素迷你双塔',
    total: `${clipData.metrics.paramCount} 参`,
    blocks: [
      {
        id: 'img',
        shortEng: 'Pool 4×4×3',
        official: '8×8 RGB AvgPool(2×2) − μ₄₈',
        name: '图像塔入口',
        shape: '8×8 → 48维',
        params: '0',
        tone: '#eab354',
        tex: String.raw`x = \operatorname{AvgPool}_{2\times 2}(\text{Img}) - \mu \in \mathbb{R}^{48}`,
        paramMath: '0 参（预处理与均值中心化）',
        calc: '8×8 RGB 像素池化成 4×4×3 = 48 个数。',
        bridge: '就是你在 2.4 / 2.5 里看到的昼夜橘猫/杯/雪山/帆船小图。',
      },
      {
        id: 'iproj',
        shortEng: 'Linear 48→2',
        official: 'Image Projection · nn.Linear(48, 2, bias=False) + L2',
        name: '图像投影头',
        shape: '48 → 2 维',
        params: '96',
        tone: '#eab354',
        tex: String.raw`\begin{aligned}
\hat{i} &= \operatorname{L2}(x\,W_{\text{img}}^\top) \\
[1\times 48] &\times [48\times 2] \to [1\times 2]
\end{aligned}`,
        paramMath: '48 × 2 = 96 参',
        calc: '无偏置 Linear(48→2)（48×2 = 96 参），再做 L2 归一化拉到单位圆。',
        bridge: '为了能直接画在 2D 圆环上零失真观察夹角。',
      },
      {
        id: 'txt',
        shortEng: 'Embedding 6×2',
        official: 'Text Embedding Bag · nn.Embedding(6, 2) + Sum + L2',
        name: '文本塔 + 投影',
        shape: '6词 → 2 维',
        params: '12',
        tone: '#7ab3f8',
        tex: String.raw`\begin{aligned}
\hat{t} &= \operatorname{L2}\big(E[\text{物体}]+E[\text{昼夜}]\big) \\
[2] &+ [2] \to [2]
\end{aligned}`,
        paramMath: '6 × 2 = 12 参',
        calc: '6 个词（4 物体 + 2 天气）查表后直接相加再做 L2 归一化。',
        bridge: '让“白天+帆船”即使没一起训练过，也能拼出对的方向。',
      },
      {
        id: 'loss',
        shortEng: 'Scale + Bias',
        official: 'Learnable logit_scale (t) + logit_bias (b)',
        name: '对比打分头',
        shape: '8×8 余弦矩阵',
        params: '2',
        tone: '#63d48c',
        tex: String.raw`S = (\hat{I}\,\hat{T}^\top)\,e^{t}\ (+b)`,
        paramMath: '1 (t) + 1 (b) = 2 参（CLIP 固定 b=0 用 109 参，SigLIP 用满 110 参）',
        calc: '可学习温度放大 s（1 参）+ SigLIP 偏置 b（1 参）。',
        bridge: '把整张对角线拉到接近 +1.0，反对角线推远。',
      },
    ],
  },
  clip: {
    name: '工业 CLIP-ViT-B/32 (OpenAI)',
    total: '151,277,313 参',
    blocks: [
      {
        id: 'img',
        shortEng: 'ViT-B/32',
        official: 'VisionTransformer (12L, D=768, 12H, P=32, Pre-LN)',
        name: '图像塔 (ViT-B/32)',
        shape: '224×224 → 768',
        params: '87.5M',
        tone: '#eab354',
        tex: String.raw`\begin{aligned}
v_{\text{cls}} &= \operatorname{LN}_{\text{post}}\!\big(\operatorname{Enc}_{12}([x_{\text{cls}};\,\operatorname{Conv}_{32}(X)]+E_{\text{pos}})\big)[0] \\
&\in \mathbb{R}^{768}
\end{aligned}`,
        paramMath: 'Patch(2.36M) + CLS/Pos/LN(42K) + 12×Block(85.05M) = 87,456,000 参',
        calc: '第 1 章学过的 12 层 ViT，切 32×32 大块（共 49 块 + [CLS]），取 [CLS] 输出。注意 OpenAI CLIP 的 conv1 不带偏置。',
        bridge: '把我们 48 维池化 RGB 换成了能看复杂真实照片的 12 层 ViT。',
      },
      {
        id: 'iproj',
        shortEng: 'Proj 768→512',
        official: 'visual_projection (768×512, bias=False) + L2Norm',
        name: '图像投影头',
        shape: '768 → 512',
        params: '393K',
        tone: '#eab354',
        tex: String.raw`\begin{aligned}
\hat{i} &= \operatorname{L2}(v_{\text{cls}}\,W_I) \\
[1\times 768] &\times [768\times 512] \to [1\times 512]
\end{aligned}`,
        paramMath: '768 × 512 = 393,216 参 (≈ 0.39M)',
        calc: 'Linear(768→512, 无偏置) 再做 L2 归一化，压到 512 维超球面。',
        bridge: '跟小模型 48→2 一模一样，只是圆环变成了 512 维超球面。',
      },
      {
        id: 'txt',
        shortEng: 'Causal 12L',
        official: 'Causal Text Transformer (Vocab 49,408, ctx=77, 12L, D=512, 8H) + W_T',
        name: '文本塔 (12层GPT)',
        shape: '77词 → 512',
        params: '63.4M',
        tone: '#7ab3f8',
        tex: String.raw`\begin{aligned}
\hat{t} &= \operatorname{L2}\!\big(\operatorname{LN}_f(\operatorname{Enc}_{12}(\text{Tok}+\text{Pos}))[\text{EOS}]\,W_T\big) \\
&\in \mathbb{R}^{512}
\end{aligned}`,
        paramMath: 'Emb(25.34M) + 12×Block+LN(37.83M) + W_T(262K) = 63,428,096 参',
        calc: '12 层因果 Transformer 读完整句话，取句尾 [EOS] 向量再线性投影到 512 维。',
        bridge: '从只会加 2 个词，升级成能读懂一整句自然语言描述。',
      },
      {
        id: 'loss',
        shortEng: 'InfoNCE',
        official: 'Symmetric Cross-Entropy (Batch 32,768 · logit_scale)',
        name: 'InfoNCE 损失',
        shape: '32K×32K 矩阵',
        params: '1 参',
        tone: '#63d48c',
        tex: String.raw`L = \tfrac{1}{2}\big(\mathrm{CE}_{\text{row}}(\hat{I}\,\hat{T}^\top e^{t}) + \mathrm{CE}_{\text{col}}(\hat{I}\,\hat{T}^\top e^{t})\big)`,
        paramMath: '1 参（可学习 logit_scale，上限截断 e^t ≤ 100）',
        calc: '在 4 亿图文对上用超大 Batch=32,768 跑对称 Softmax，学出 1/τ ≈ 100。',
        bridge: '原理与 2.3 完全一致，只是矩阵从 6×6 扩成了 32K×32K。',
      },
    ],
  },
  siglip: {
    name: '工业 SigLIP-SO400M (Google)',
    total: '877,960,498 参',
    blocks: [
      {
        id: 'img',
        shortEng: 'ViT-SO400M',
        official: 'Shape-Optimized ViT (384², P=14 → 729块, 27L, D=1152, 16H, MLP=4304)',
        name: '图像塔 (SO400M)',
        shape: '384×384 → 1152',
        params: '413.0M',
        tone: '#eab354',
        tex: String.raw`\begin{aligned}
H_{\text{vis}} &= \operatorname{LN}_{\text{post}}\!\big(\operatorname{Enc}_{27}(\operatorname{Conv}_{14}(X)+E_{\text{pos}})\big) \\
&\in \mathbb{R}^{729\times 1152}
\end{aligned}`,
        paramMath: 'Patch(679K) + Pos(840K) + 27×Block(411.47M) + LN(2.3K) = 412,987,248 参',
        calc: '27 层高分 ViT（无 [CLS]，切 14×14 小块共 729 块），细节抓取力远超老 CLIP。',
        bridge: '后来很多开源强 VLM（如 PaliGemma / Janus-Pro）都选它当眼睛。',
      },
      {
        id: 'iproj',
        shortEng: 'MAP Pool',
        official: 'MultiheadAttentionPoolingHead (1-Query CrossAttn + MLP) + L2',
        name: 'MAP 注意力池化',
        shape: '729×1152 → 1152',
        params: '15.2M',
        tone: '#eab354',
        tex: String.raw`\hat{i} = \operatorname{L2}\big(\operatorname{MAP}(\text{probe}, H_{\text{vis}})\big) \in \mathbb{R}^{1152}`,
        paramMath: 'Probe + MHA(5.31M) + LN + MLP(9.92M) = 15,238,352 参 (≈ 15.2M)',
        calc: '不用传统 [CLS]，而是在末尾用 1 个可学习 probe 向量做交叉注意力汇总 729 块特征并 L2 归一化。',
        bridge: '维度比 CLIP 512 宽一倍多，装得下更细腻的视觉与文字关系。',
      },
      {
        id: 'txt',
        shortEng: 'Text 27L',
        official: '27-Layer Text Transformer (Vocab 32,000, ctx=64, D=1152, 16H) + Head',
        name: '文本塔 (27层)',
        shape: '64词 → 1152',
        params: '449.7M',
        tone: '#7ab3f8',
        tex: String.raw`\begin{aligned}
\hat{t} &= \operatorname{L2}\!\big(\operatorname{Linear}(\operatorname{LN}(\operatorname{Enc}_{27}(\text{Tok}+\text{Pos}))[\text{EOS}])\big) \\
&\in \mathbb{R}^{1152}
\end{aligned}`,
        paramMath: 'Emb(36.94M) + 27×Block(411.47M) + LN+Head(1.33M) = 449,734,896 参',
        calc: '对称的 27 层 Transformer 文本编码器，与视觉塔等宽等深。',
        bridge: '同样把句子压缩进 1152 维单位球面做点积。',
      },
      {
        id: 'loss',
        shortEng: 'Sigmoid BCE',
        official: 'Pairwise Sigmoid Loss (logit_scale + logit_bias)',
        name: '逐对 Sigmoid 损失',
        shape: '分块并行计算',
        params: '2 参',
        tone: '#63d48c',
        tex: String.raw`L = \frac{1}{B}\sum_{i,j} -\log\sigma\!\Big(y_{ij}\big(e^{t}(\hat{i}_i\cdot\hat{t}_j) + b\big)\Big)`,
        paramMath: '2 参（可学习 t 与负偏置 b≈−10，解耦超大 Batch 依赖）',
        calc: '抛弃全局 Softmax，用可学习 s 与负偏置 b≈−10，在中等 Batch 也极其稳定。',
        bridge: '就是你在 2.3 拖动过负偏置 b 的那条紫色 S 形曲线！',
      },
    ],
  },
};

const CLIP_B32_LEDGER = [
  { mod: 'Vision Patch + CLS + Pos + LN', expr: '2,359,296 + 39,168 + 3,072', count: '2,401,536', pct: '1.59%', tone: '#eab354' },
  { mod: 'Vision 12× Pre-LN Encoder (D=768)', expr: '12 × 7,087,872', count: '85,054,464', pct: '56.22%', tone: '#eab354' },
  { mod: 'Vision Projection (768→512, no bias)', expr: '768 × 512', count: '393,216', pct: '0.26%', tone: '#eab354' },
  { mod: 'Text Token Embedding (49,408 词表)', expr: '49,408 × 512', count: '25,296,896', pct: '16.72%', tone: '#7ab3f8' },
  { mod: 'Text PosEmb (77) + Final LN', expr: '39,424 + 1,024', count: '40,448', pct: '0.03%', tone: '#7ab3f8' },
  { mod: 'Text 12× Causal Encoder (D=512)', expr: '12 × 3,152,384', count: '37,828,608', pct: '25.01%', tone: '#7ab3f8' },
  { mod: 'Text Projection (512→512, no bias)', expr: '512 × 512', count: '262,144', pct: '0.17%', tone: '#7ab3f8' },
  { mod: 'Learnable logit_scale (t)', expr: '1', count: '1', pct: '0.00%', tone: '#63d48c' },
];

const FAMILY_TABLE = [
  { name: '2D 演示双塔 (本页)', res: '8×8', patch: '2×2池化', vis: '线性 48→2', txt: '词表 6×2', dim: '2', loss: 'InfoNCE / Sig', total: '110', hi: false },
  { name: 'CLIP-ViT-B/32', res: '224²', patch: '32 (49块)', vis: '12L · D=768', txt: '12L · D=512', dim: '512', loss: 'InfoNCE', total: '151.3M', hi: true },
  { name: 'CLIP-ViT-L/14', res: '224²', patch: '14 (256块)', vis: '24L · D=1024', txt: '12L · D=768', dim: '768', loss: 'InfoNCE', total: '428M', hi: false },
  { name: 'SigLIP-SO400M-384', res: '384²', patch: '14 (729块)', vis: '27L · D=1152', txt: '27L · D=1152', dim: '1,152', loss: 'Sigmoid BCE', total: '878.0M', hi: true },
];

export default function DualTowerScaleStep() {
  const uid = useId().replace(/:/g, '');
  const arId = `${uid}-ar`;
  const [scale, setScale] = useState('clip');
  const [selId, setSelId] = useState('img');

  const spec = SPECS[scale];
  const active = spec.blocks.find((b) => b.id === selId) || spec.blocks[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="editorial-callout">
        <strong>一秒打通小玩具与工业巨兽：</strong>
        真实 CLIP / SigLIP 没有魔法，就是把你刚才亲手验证过的 <strong>“两座塔 + L2 归一化 + 对比/Sigmoid 损失”</strong> 原样放大了上百万倍。切换顶部规格，点任意模块看对应关系：
      </div>

      <div className="panel-box">
        <div className="panel-label">
          <span>{`${spec.name} · 4 模块对照`}</span>
          <span className="mono" style={{ color: 'var(--w-color)' }}>{`总参数 ≈ ${spec.total}`}</span>
        </div>

        <div className="sub-toolbar" style={{ marginBottom: 10 }}>
          <button type="button" className={`seg-btn ${scale === 'tiny' ? 'active' : ''}`} onClick={() => setScale('tiny')}>刚才的 2D 小双塔</button>
          <button type="button" className={`seg-btn ${scale === 'clip' ? 'active' : ''}`} onClick={() => setScale('clip')}>CLIP-ViT-B/32 (151M)</button>
          <button type="button" className={`seg-btn ${scale === 'siglip' ? 'active' : ''}`} onClick={() => setScale('siglip')}>SigLIP-SO400M (878M)</button>
        </div>

        <div className="svg-wrap wide-scroll">
          <svg viewBox="0 0 740 146" role="img" aria-label="双塔小模型与工业模型 4 模块对照">
            <defs>
              <marker id={arId} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                <path d="M0,0 L7,3.5 L0,7 z" fill="rgba(255,255,255,0.42)" />
              </marker>
            </defs>
            {spec.blocks.map((b, i) => {
              const x = 14 + i * 182;
              const isSel = selId === b.id;
              return (
                <g key={b.id} onClick={() => setSelId(b.id)} style={{ cursor: 'pointer' }}>
                  <rect x={x} y="16" width="160" height="110" fill={isSel ? '#1d1a19' : '#0b0b0c'} stroke={isSel ? '#d4735e' : b.tone} strokeWidth={isSel ? 2.2 : 1.1} />
                  <text x={x + 12} y="36" fill={b.tone} fontSize="9.2" fontFamily="monospace">{`0${i + 1} · ${b.shortEng}`}</text>
                  <text x={x + 12} y="60" fill="#f2efe9" fontSize="12" fontWeight="600">{b.name}</text>
                  <text x={x + 12} y="84" fill="#a19f9a" fontSize="9.6" fontFamily="monospace">{b.shape}</text>
                  <text x={x + 12} y="108" fill="#6c6a66" fontSize="9.4" fontFamily="monospace">{`参数: ${b.params}`}</text>
                  {i < spec.blocks.length - 1 && (
                    <line x1={x + 160} y1="71" x2={x + 179} y2="71" stroke="rgba(255,255,255,0.42)" strokeWidth="1.3" markerEnd={`url(#${arId})`} />
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        <div className="sub-toolbar" style={{ marginTop: 8 }}>
          {spec.blocks.map((b) => (
            <button key={b.id} type="button" className={`locator-chip ${selId === b.id ? 'active' : ''}`} onClick={() => setSelId(b.id)}>
              {b.name}
            </button>
          ))}
        </div>

        <div
          style={{
            marginTop: 10,
            padding: '10px 14px',
            background: '#0b0b0c',
            border: '1px solid var(--border)',
            borderLeft: `3px solid ${active.tone}`,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          <div className="mono" style={{ fontSize: '0.76rem', color: active.tone }}>
            {`正式模块名：${active.official}`}
          </div>
          <MathTex display tex={active.tex} />
          <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
            {`参数推导：${active.paramMath}`}
          </div>
        </div>

        <div className="stage-grid-2" style={{ marginTop: 8 }}>
          <div style={{ background: '#0b0b0c', border: '1px solid var(--border)', padding: 12 }}>
            <div className="mono" style={{ fontSize: '0.76rem', color: active.tone, marginBottom: 4 }}>{`① 这一块怎么算（${active.name}）`}</div>
            <div style={{ fontSize: '0.86rem', color: 'var(--ink-muted)', lineHeight: 1.7 }}>{active.calc}</div>
          </div>
          <div style={{ background: '#0b0b0c', border: '1px solid var(--ok-border)', padding: 12 }}>
            <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--ok-color)', marginBottom: 4 }}>② 和前面迷你实验的对应关系</div>
            <div style={{ fontSize: '0.86rem', color: 'var(--ink-muted)', lineHeight: 1.7 }}>{active.bridge}</div>
          </div>
        </div>
      </div>

      <MathDeepDive
        title="硬核论文级拆解：CLIP vs SigLIP 完整训练方程、精确参数账本与家族表"
        badge="151,277,313 vs 877,960,498 参"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            全貌总式：
            <MathTex tex={String.raw`S = \operatorname{L2}(u W_I)\,\operatorname{L2}(v W_T)^\top\,e^{t}`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            对齐 HuggingFace <code>openai/clip-vit-base-patch32</code> 与 <code>SigLIP-SO400M-384</code> 精确参数账本。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={4}
            title="双塔独立编码（视觉塔 + 文本塔）"
            tone="#eab354"
            shapeTex={String.raw`u \in \mathbb{R}^{B\times d_I},\ v \in \mathbb{R}^{B\times d_T}`}
            tex={String.raw`\begin{aligned} u &= \operatorname{ImageEnc}(X) \\ v &= \operatorname{TextEnc}(\text{Tok}) \end{aligned}`}
            summary="图像塔与文本塔各自前向编码一整批图文对，完全不共享权重、中途零交互——这是双塔能离线建库检索的根源。"
            liveStrip={
              <>
                <span style={{ color: '#eab354', fontWeight: 600 }}>骨干规模对比：</span>
                <MathTex
                  tex={String.raw`\text{CLIP-B/32: } 87.5\text{M}+63.4\text{M}\quad |\quad \text{SigLIP-SO400M: } 413.0\text{M}+449.7\text{M}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="编码器差异" title="CLIP 与 SigLIP 在 [CLS] vs MAP、conv1 偏置与输入分辨率上有何不同？" tone="#eab354">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#eab354' }}>CLIP-ViT-B/32（224², P=32）</div>
                  12 层 ViT（49 块 + <code>[CLS]</code>，注意 OpenAI 的 <code>conv1</code> 无偏置）配 12 层因果文本 Transformer（词表 <code>49,408</code>，取句尾 <code>[EOS]</code>）。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>SigLIP-SO400M-384（384², P=14）</div>
                  27 层高分 ViT（729 块，无 <code>[CLS]</code>，末尾接可学习 probe 的 <code>MAP</code> 交叉注意力池化）配对称 27 层文本编码器（词表 <code>32,000</code>）。
                </div>
              </div>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：宽度各异的双塔特征 u, v"
            to="下一步要做：线性投影 + L2 归一化进同一超球面"
          >
            视觉塔和文本塔输出的维度未必相同，各自经过投影头压进公共维度 <MathTex tex="d" />，再用 L2 归一化统一拉回单位超球面。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={4}
            title="投影对齐与 L2 单位超球面归一化"
            tone="#7ab3f8"
            shapeTex={String.raw`\hat{I}, \hat{T} \in \mathbb{R}^{B\times d}`}
            tex={String.raw`\hat{I} = \operatorname{L2}(u W_I), \qquad \hat{T} = \operatorname{L2}(v W_T)`}
            summary="无论是 2D 圆环还是 1,152 维超球面，这一步的作用始终如一：统一维度、抹掉向量长度干扰、只留语义方向。"
            liveStrip={
              <>
                <span style={{ color: '#7ab3f8', fontWeight: 600 }}>公共维度 d：</span>
                <MathTex
                  tex={String.raw`\text{Tiny: } d=2\quad |\quad \text{CLIP-B/32: } d=512\quad |\quad \text{SigLIP-SO400M: } d=1{,}152`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="投影头参数核算" title="从 48→2 到 MAP 池化，投影层占多少参数？" tone="#7ab3f8">
              <p>
                2D 演示双塔投影头仅 <code>48×2 = 96</code> 参；CLIP-ViT-B/32 图像投影 <code>768×512 = 393,216</code> 参（0.26%），文本投影 <code>512×512 = 262,144</code> 参（0.17%）；SigLIP-SO400M-384 的 MAP 注意力池化头共 <code>15,238,352</code> 参（≈15.2M）。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：超球面批次矩阵 Î, T̂"
            to="下一步要做：算温度相似度表 S 并选择损失尺子"
          >
            两批单位向量做一次矩阵乘就得到全部 <MathTex tex="B\times B" /> 配对余弦，随后按 CLIP（InfoNCE）或 SigLIP（逐对 Sigmoid）计算训练损失。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={4}
            title="温度相似度矩阵与双路线损失函数"
            tone="#b497f8"
            shapeTex={String.raw`S \in \mathbb{R}^{B\times B}`}
            tex={String.raw`\begin{aligned} S &= (\hat{I}\,\hat{T}^\top)\,e^{t} \qquad (\text{CLIP: } e^{t} \le 100) \\ L_{\text{CLIP}} &= \tfrac{1}{2}\big(\mathrm{CE}_{\text{row}}(S) + \mathrm{CE}_{\text{col}}(S)\big) \\ L_{\text{SigLIP}} &= \tfrac{1}{B}\textstyle\sum_{i,j} -\log\sigma\!\big(y_{ij}(S_{ij} + b)\big) \end{aligned}`}
            summary="工业训练同样只靠 1 个温度标量 t（CLIP 上限截断 100）或 (t, b) 两个标量（SigLIP 负偏置 b ≈ −10）掌控整张相似度表的锐度与平衡。"
            liveStrip={
              <>
                <span style={{ color: '#b497f8', fontWeight: 600 }}>损失头参数量：</span>
                <MathTex
                  tex={String.raw`\text{CLIP: } 1\text{ 参 }(t,\ e^t\le 100)\quad |\quad \text{SigLIP: } 2\text{ 参 }(t,\,b\approx -10)`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="工程保护细节" title="为什么 OpenAI CLIP 要强制截断 e^t ≤ 100？" tone="#b497f8">
              <p>
                互联网图文对里混着大量噪声标签。若允许温度倍率 <MathTex tex={String.raw`e^t`} /> 无限飙升，Softmax 会过度死磕极少数噪声样本、导致梯度陡峭发散。把 <MathTex tex={String.raw`e^t`} /> 截断在 <code>100</code>（即最低温度 <MathTex tex={String.raw`\tau \ge 0.01`} />）是维持大规模对比训练稳定的关键保险丝。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：完整前向 + 损失方程"
            to="下一步要做：逐项加总对齐工业精确参数总账"
          >
            把每一块张量的形状与个数严格相加，就能看到视觉塔、文本塔、乃至词表 Embedding 各自吃掉了多少参数预算。
          </FormulaBridge>

          <FormulaStepCard
            step={4}
            total={4}
            title="精确参数总账与工业双塔家族速查"
            tone="#63d48c"
            shapeTex={String.raw`151{,}277{,}313\text{ vs }877{,}960{,}498`}
            tex={String.raw`\begin{aligned} \text{CLIP-B/32}:&\ 87{,}849{,}216 + 63{,}428{,}096 + 1 = 151{,}277{,}313 \\ \text{SigLIP-SO400M}:&\ 428{,}225{,}600 + 449{,}734{,}896 + 2 = 877{,}960{,}498 \end{aligned}`}
            summary="CLIP-ViT-B/32 中词表 Embedding 单项就占 16.72%（25.3M）；SigLIP-SO400M-384 则把视觉与文本两座塔做到几乎 1:1 对称等重。"
            liveStrip={
              <>
                <span style={{ color: '#63d48c', fontWeight: 600 }}>双塔占比核对：</span>
                <MathTex
                  tex={String.raw`\text{CLIP 视 } 58.07\% + \text{文 } 41.93\%\quad |\quad \text{SigLIP 视 } 48.78\% + \text{文 } 51.22\%`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="逐项参数账本" title="展开 CLIP-ViT-B/32（151,277,313 参）与 SigLIP-SO400M-384（877,960,498 参）精确账本" tone="#63d48c">
              <div className="attn-matrix-scroll">
                <table className="vlm-compare-table" style={{ fontSize: '0.78rem' }}>
                  <thead>
                    <tr>
                      <th>模块</th>
                      <th>参数算式</th>
                      <th style={{ textAlign: 'right' }}>精确参数量</th>
                      <th style={{ textAlign: 'right' }}>占比</th>
                    </tr>
                  </thead>
                  <tbody>
                    {CLIP_B32_LEDGER.map((row) => (
                      <tr key={row.mod}>
                        <td style={{ color: row.tone, whiteSpace: 'nowrap' }}>{row.mod}</td>
                        <td className="mono">{row.expr}</td>
                        <td className="mono" style={{ textAlign: 'right' }}>{row.count}</td>
                        <td className="mono" style={{ textAlign: 'right' }}>{row.pct}</td>
                      </tr>
                    ))}
                    <tr style={{ background: 'rgba(99,212,140,0.08)', fontWeight: 700 }}>
                      <td style={{ color: '#63d48c' }}>总计（视觉塔 58.07% + 文本塔 41.93%）</td>
                      <td className="mono" style={{ color: '#63d48c' }}>词表 Embedding 单项即占 16.72%！</td>
                      <td className="mono" style={{ textAlign: 'right', color: '#63d48c' }}>151,277,313</td>
                      <td className="mono" style={{ textAlign: 'right', color: '#63d48c' }}>100.00%</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="insight-note" style={{ marginTop: 8 }}>
                <strong>对照 SigLIP-SO400M-384 精确总账：</strong>
                视觉塔 <code>412,987,248 + MAP 15,238,352 = 428,225,600 (48.78%)</code> + 文本塔 <code>449,734,896 (51.22%)</code> + <code>(t, b) = 2</code> = <strong><code>877,960,498</code></strong> 参。
              </div>
            </FormulaDetailFold>

            <FormulaDetailFold tag="家族速查表" title="展开常见双塔家族规格速查表（8×8 → 384²）" tone="#7ab3f8">
              <div className="attn-matrix-scroll">
                <table className="vlm-compare-table" style={{ fontSize: '0.78rem', textAlign: 'center' }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign: 'left' }}>模型</th>
                      <th>分辨率</th>
                      <th>Patch</th>
                      <th>视觉塔</th>
                      <th>文本塔</th>
                      <th>公共维 d</th>
                      <th>损失</th>
                      <th style={{ textAlign: 'right' }}>总参数</th>
                    </tr>
                  </thead>
                  <tbody>
                    {FAMILY_TABLE.map((m) => (
                      <tr key={m.name} style={m.hi ? { background: 'rgba(234,179,84,0.08)', fontWeight: 600 } : undefined}>
                        <td style={{ textAlign: 'left', color: m.hi ? '#eab354' : '#f2efe9', whiteSpace: 'nowrap' }}>{m.name}</td>
                        <td className="mono">{m.res}</td>
                        <td className="mono">{m.patch}</td>
                        <td className="mono">{m.vis}</td>
                        <td className="mono">{m.txt}</td>
                        <td className="mono">{m.dim}</td>
                        <td className="mono">{m.loss}</td>
                        <td className="mono" style={{ textAlign: 'right', color: m.hi ? '#eab354' : undefined }}>{m.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="insight-note">
        <strong>下一章预告：</strong>双塔很会给“整张图”打总分，但它最后把整张图压成了 <strong>1 个孤零零的向量</strong>——一问“橘猫在杯子的左边还是右边”，它就抓瞎了。第 3 章我们把空间 Patch 全部留住，直接接进会聊天的大语言模型！
      </div>
    </div>
  );
}
