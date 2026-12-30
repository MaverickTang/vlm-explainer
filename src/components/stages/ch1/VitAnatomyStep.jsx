import { useId, useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';

const MODEL_SPECS = {
  tiny: {
    name: '刚才的餐桌迷你版 TinyViT',
    total: '1,194',
    layers: [
      {
        id: 'input',
        shortEng: 'Input RGB',
        official: 'Input Image Tensor X',
        name: '输入餐桌图',
        shape: '12×12×3',
        params: '0',
        tone: '#7ab3f8',
        formulaTex: String.raw`X \in \mathbb{R}^{3\times 12\times 12} \quad (\text{共 } 432 \text{ 个像素值})`,
        paramMath: '0 参（纯输入数据）',
        calc: '宽 12 × 高 12 = 144 颗像素，每颗含红绿蓝 3 个亮度值（共 432 个数）。',
        bridge: '就是你上一节刚亲手切换过橘猫/蓝狗、小鱼/骨头的那张小图。',
      },
      {
        id: 'patch',
        shortEng: 'PatchEmbed',
        official: 'Patch Embedding · nn.Linear(48, 8)',
        name: '切块 + 投影',
        shape: '9 × 8',
        params: '392',
        tone: '#eab354',
        formulaTex: String.raw`\begin{aligned}
E &= X_{\text{patch}} W_E + b_E \\
[9\times 48]\times[48\times 8] &\to [9\times 8]
\end{aligned}`,
        paramMath: '48×8 + 8 = 392 参',
        calc: '12 ÷ 4 = 3 → 切成 3×3 = 9 块；每块 4×4×3 = 48 个数，用 Linear(48→8) 压成 8 维（48×8 + 8 = 392 参）。',
        bridge: '微步 ② 里橙框 P3（猫/狗）与青框 P5（鱼/骨头）各变成一行 8 个数字。',
      },
      {
        id: 'pos',
        shortEng: 'CLS + PosEmb',
        official: 'Class Token + Learnable PosEmbed (nn.Parameter)',
        name: '+[CLS] & 门牌',
        shape: '10 × 8',
        params: '88',
        tone: '#b497f8',
        formulaTex: String.raw`Z_0 = [x_{\text{cls}};\, E] + E_{\text{pos}} \quad ([10\times 8])`,
        paramMath: '1×8 (x_cls) + 10×8 (E_pos) = 88 参',
        calc: '队首加 1 个 [CLS]（8 参），再给全部 10 行各配一个 8 维位置门牌（10×8 = 80 参），合计 88 参。',
        bridge: '微步 ③ 里挂在左图顶部的紫色 [CLS] 和每块中央的 (行,列) 坐标牌。',
      },
      {
        id: 'enc',
        shortEng: '1× Block',
        official: '1× Transformer Block (2-Head MSA + LN + FFN 3× ReLU)',
        name: '1 层 Encoder',
        shape: '10 × 8',
        params: '696',
        tone: '#52d1a0',
        formulaTex: String.raw`\begin{aligned}
H &= \operatorname{MSA}(Z_0) + Z_0 \\
Z_1 &= \operatorname{FFN}(\operatorname{LN}(H)) + H
\end{aligned}`,
        paramMath: 'QKV(3×64) + W_O(64+8) + LN(16) + FFN(8×24+24 + 24×8+8) = 696 参',
        calc: '2 头注意力（wq/wk/wv/wo = 264 参）+ LN（16 参）+ FFN 8→24→8（416 参）= 696 参。',
        bridge: '餐桌任务很简单，所以只需要 1 层 + 2 个头就能分头盯住 P3 和 P5。',
      },
      {
        id: 'head',
        shortEng: 'Linear Head',
        official: 'Classification Head · nn.Linear(8, 2)',
        name: '[CLS] 分类头',
        shape: '2 类',
        params: '18',
        tone: '#d4735e',
        formulaTex: String.raw`\begin{aligned}
\text{logits} &= Z_1[0]\, W_{\text{head}} + b_{\text{head}} \\
[1\times 8]\times[8\times 2] &\to [1\times 2]
\end{aligned}`,
        paramMath: '8×2 + 2 = 18 参',
        calc: '只取第 0 行 [CLS] 向量（8 维），过 Linear(8→2) 吐出「端错 / 端对」两个分数（8×2 + 2 = 18 参）。',
        bridge: '微步 ⑤ 里得出 100%「端对了 ✓ / 端错了 ✗」的最后一道小开关。',
      },
    ],
  },
  base: {
    name: '工业标准版 ViT-B/16',
    total: '86.6M',
    layers: [
      {
        id: 'input',
        shortEng: 'Input RGB',
        official: 'Input Image Tensor X (ImageNet 224)',
        name: '输入真实照片',
        shape: '224×224×3',
        params: '0',
        tone: '#7ab3f8',
        formulaTex: String.raw`X \in \mathbb{R}^{224\times 224\times 3} \quad (150{,}528 \text{ 个数})`,
        paramMath: '0 参（纯输入数据）',
        calc: '标准 ImageNet 照片：224 × 224 = 50,176 颗像素，乘以 RGB 3 通道 = 150,528 个数。',
        bridge: '只是把 12×12 的小餐桌换成了手机拍的一张清晰小照片。',
      },
      {
        id: 'patch',
        shortEng: 'Conv2d k16s16',
        official: 'PatchEmbed · nn.Conv2d(3, 768, kernel=16, stride=16)',
        name: '切块 + 投影',
        shape: '196 × 768',
        params: '591K',
        tone: '#eab354',
        formulaTex: String.raw`\begin{aligned}
E &= X_{\text{patch}} W_E + b_E \\
[196\times 768]\times[768\times 768] &\to [196\times 768]
\end{aligned}`,
        paramMath: '768×768 + 768 = 590,592 参 (≈ 591K)',
        calc: '224 ÷ 16 = 14 → 切成 14×14 = 196 块；每块 16×16×3 = 768 个数，压成 768 维（768×768 + 768 = 590,592 参）。',
        bridge: '工程里常写成 Conv2d(k=16, stride=16)——不是重叠滑窗 CNN，只是“不重叠切块 + 乘 W_E”一步算完的加速写法！',
      },
      {
        id: 'pos',
        shortEng: 'CLS + PosEmb',
        official: 'Class Token + Learnable 1D PosEmbed (nn.Parameter)',
        name: '+[CLS] & 门牌',
        shape: '197 × 768',
        params: '152K',
        tone: '#b497f8',
        formulaTex: String.raw`Z_0 = [x_{\text{cls}};\, E] + E_{\text{pos}} \quad ([197\times 768])`,
        paramMath: '1×768 (x_cls) + 197×768 (E_pos) = 152,064 参 (≈ 152K)',
        calc: '队首加 1 个 [CLS]（196→197 行），给 197 行各加 768 维可学习门牌（198 × 768 = 152,064 参）。',
        bridge: '与餐桌版完全同构，只是从 10 个座位扩成 197 个座位的大会议室。',
      },
      {
        id: 'enc',
        shortEng: '12× Pre-LN',
        official: '12× Transformer Encoder Block (Pre-LN · 12-Head MSA + 4× GELU MLP)',
        name: '12 层 Encoder',
        shape: '197 × 768',
        params: '85.1M',
        tone: '#52d1a0',
        formulaTex: String.raw`\begin{aligned}
z'_\ell &= \operatorname{MSA}(\operatorname{LN}_1(z_{\ell-1})) + z_{\ell-1} \\
z_\ell &= \operatorname{MLP}(\operatorname{LN}_2(z'_\ell)) + z'_\ell \quad (\ell = 1\dots 12)
\end{aligned}`,
        paramMath: '单层 [LN₁ 1.5K + MSA 2.36M + LN₂ 1.5K + MLP 4.72M] = 7,087,872 × 12 = 85,054,464 参 (≈ 85.1M)',
        calc: '每层 12 头注意力（2.36M）+ 4×MLP（4.72M）≈ 7.09M 参；重复叠 12 层 = 85.1M（占全模型 98.25%！）。',
        bridge: '餐桌只有 2 个色块，1 层就够；现实照片有毛发、光影、遮挡，需要连开 12 轮会议逐层提炼。',
      },
      {
        id: 'head',
        shortEng: 'LN + Head',
        official: 'Final LayerNorm(768) + nn.Linear(768, 1000)',
        name: '[CLS] 分类头',
        shape: '1000 类',
        params: '771K',
        tone: '#d4735e',
        formulaTex: String.raw`\begin{aligned}
y &= \operatorname{LN}(Z_{12}[0])\, W_{\text{head}} + b_{\text{head}} \\
Z_{12}[0] \in \mathbb{R}^{768} &\to y \in \mathbb{R}^{1000}
\end{aligned}`,
        paramMath: 'LN(768×2 = 1,536) + Head(768×1000 + 1000 = 769,000) = 770,536 参 (≈ 771K)',
        calc: '只取第 0 行 [CLS]（768 维），过最终 LayerNorm + Linear(768→1000)，共 770,536 参。',
        bridge: '与餐桌版判 2 类（对/错）一模一样，只是菜单扩成 1000 种日常物体。',
      },
    ],
  },
};

const VIT_B16_LEDGER = [
  { mod: 'PatchEmbed (Conv2d 3→768, k16 s16)', expr: '768×768 + 768', count: '590,592', pct: '0.68%', tone: '#eab354' },
  { mod: '[CLS] + PosEmbed (1 + 197 个 768D 向量)', expr: '198 × 768', count: '152,064', pct: '0.18%', tone: '#b497f8' },
  { mod: '12× Pre-LN (LN₁ & LN₂ 的 γ, β)', expr: '12 × 2 × (768×2)', count: '36,864', pct: '0.04%', tone: '#a19f9a' },
  { mod: '12× MSA (12 头注意力 Q/K/V/O)', expr: '12 × 4 × (768² + 768)', count: '28,348,416', pct: '32.75%', tone: '#d4735e' },
  { mod: '12× MLP (768 → 3072 → 768 · GELU)', expr: '12 × (2×768×3072 + 3072+768)', count: '56,669,184', pct: '65.46%', tone: '#52d1a0' },
  { mod: 'Final LayerNorm + Linear Head (1000类)', expr: '1,536 + (768×1000 + 1000)', count: '770,536', pct: '0.89%', tone: '#7ab3f8' },
];

const VIT_FAMILY = [
  { name: 'TinyViT (本页餐桌版)', layers: '1', dim: '8', mlp: '24 (3×)', heads: '2 (4)', patch: '4', total: '1,194', hi: false },
  { name: 'ViT-B/16 (Base 基准)', layers: '12', dim: '768', mlp: '3,072', heads: '12 (64)', patch: '16', total: '86.6M', hi: true },
  { name: 'ViT-L/16 (Large 大号)', layers: '24', dim: '1,024', mlp: '4,096', heads: '16 (64)', patch: '16', total: '304M', hi: false },
  { name: 'ViT-H/14 (Huge 超大)', layers: '32', dim: '1,280', mlp: '5,120', heads: '16 (80)', patch: '14', total: '632M', hi: false },
];

const DATA_PRESETS = [
  { val: 12, label: '10万张（小数据）' },
  { val: 34, label: '100万张（IN-1K）' },
  { val: 64, label: '1400万张（交叉点）' },
  { val: 90, label: '3亿+张（JFT/CLIP）' },
];

// Smooth conceptual curves matching the SVG paths (x from 0..100 mapped onto [68, 496])
function evalCnnY(t) {
  return 62 - 30 * (1 - Math.exp(-3.8 * t));
}
function evalVitY(t) {
  return 90 - 76 * Math.pow(t, 0.72);
}

export default function VitAnatomyStep() {
  const uid = useId().replace(/:/g, '');
  const arrowId = `${uid}-ar`;
  const [scaleMode, setScaleMode] = useState('base'); // 'tiny' | 'base'
  const [selLayerId, setSelLayerId] = useState('patch');
  const [dataPct, setDataPct] = useState(64); // 0..100 (crossover ≈ 64)

  const spec = MODEL_SPECS[scaleMode];
  const active = spec.layers.find((l) => l.id === selLayerId) || spec.layers[1];

  const t = dataPct / 100;
  const cursorX = 68 + t * (496 - 68);
  const cnnY = evalCnnY(t);
  const vitY = evalVitY(t);
  const vitWins = vitY < cnnY - 1;
  const isCross = Math.abs(vitY - cnnY) <= 1;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Plain-language name decoder */}
      <div className="editorial-callout">
        <strong>先翻译一下黑话：工业模型名 <code>ViT-B/16</code> 到底啥意思？</strong>
        <br />
        • <strong>ViT</strong> = Vision Transformer（用 Transformer 看图）　
        • <strong>B</strong> = Base 中号规格（叠 12 层、每块用 768 个数表示）　
        • <strong>/16</strong> = 每块拼图切 <code>16×16</code> 像素（就像刚才餐桌图切 <code>4×4</code> 像素）。
        <br />
        它没有新增任何神秘零件——就是把你上一节亲手玩的<strong>餐桌迷你版原样放大</strong>！
      </div>

      {/* Section 1: TinyViT vs ViT-B/16 scale toggle + 5 clickable blocks */}
      <div className="panel-box">
        <div className="panel-label">
          <span>{`${spec.name} · 5 步完整流水线（点任一格看算账）`}</span>
          <span className="mono" style={{ color: 'var(--w-color)' }}>{`总参数 ≈ ${spec.total}`}</span>
        </div>

        <div className="sub-toolbar" style={{ marginBottom: 10 }}>
          <button type="button" className={`seg-btn ${scaleMode === 'tiny' ? 'active' : ''}`} onClick={() => setScaleMode('tiny')}>
            餐桌迷你版 (1,194 参)
          </button>
          <button type="button" className={`seg-btn ${scaleMode === 'base' ? 'active' : ''}`} onClick={() => setScaleMode('base')}>
            工业标准 ViT-B/16 (86.6M)
          </button>
        </div>

        <div className="svg-wrap wide-scroll">
          <svg viewBox="0 0 780 156" role="img" aria-label="TinyViT 与 ViT-B/16 5 步流水线对比">
            <defs>
              <marker id={arrowId} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse">
                <path d="M0,1 L7,4 L0,7 z" fill="rgba(255,255,255,0.42)" />
              </marker>
            </defs>
            {spec.layers.map((layer, i) => {
              const x = 12 + i * 154;
              const isSel = selLayerId === layer.id;
              return (
                <g key={layer.id} onClick={() => setSelLayerId(layer.id)} style={{ cursor: 'pointer' }}>
                  <rect
                    x={x}
                    y={16}
                    width="134"
                    height="116"
                    fill={isSel ? '#1d1a19' : '#0b0b0c'}
                    stroke={isSel ? '#d4735e' : layer.tone}
                    strokeWidth={isSel ? 2.2 : 1.1}
                  />
                  <text x={x + 10} y={36} fill={layer.tone} fontSize="9.2" fontFamily="monospace">{`0${i + 1} · ${layer.shortEng}`}</text>
                  <text x={x + 10} y={62} fill="#f2efe9" fontSize="12.5" fontWeight="600">{layer.name}</text>
                  <text x={x + 10} y={88} fill="#a19f9a" fontSize="10.2" fontFamily="monospace">{layer.shape}</text>
                  <text x={x + 10} y={114} fill="#6c6a66" fontSize="9.8" fontFamily="monospace">{`参数: ${layer.params}`}</text>
                  {i < spec.layers.length - 1 && (
                    <line x1={x + 134} y1={74} x2={x + 151} y2={74} stroke="rgba(255,255,255,0.42)" strokeWidth="1.3" markerEnd={`url(#${arrowId})`} />
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        <div className="sub-toolbar" style={{ marginTop: 8 }}>
          {spec.layers.map((l) => (
            <button key={l.id} type="button" className={`locator-chip ${selLayerId === l.id ? 'active' : ''}`} onClick={() => setSelLayerId(l.id)}>
              {l.name}
            </button>
          ))}
        </div>

        <div className="formula-live-strip" style={{ marginTop: 10 }}>
          <div className="mono" style={{ fontSize: '0.76rem', color: active.tone, marginBottom: 4 }}>
            {`正式模块名：${active.official}`}
          </div>
          <MathTex display tex={active.formulaTex} />
          <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--ink-subtle)' }}>
            {`参数推导：${active.paramMath}`}
          </div>
        </div>

        <div className="stage-grid-2" style={{ marginTop: 8 }}>
          <div style={{ background: '#0b0b0c', border: '1px solid var(--border)', padding: 12 }}>
            <div className="mono" style={{ fontSize: '0.76rem', color: active.tone, marginBottom: 4 }}>
              {`① 为什么这样算（${active.name} · ${active.shape}）`}
            </div>
            <div style={{ fontSize: '0.86rem', color: 'var(--ink-muted)', lineHeight: 1.7 }}>{active.calc}</div>
          </div>
          <div style={{ background: '#0b0b0c', border: '1px solid var(--ok-border)', padding: 12 }}>
            <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--ok-color)', marginBottom: 4 }}>
              ② 和上一节「餐桌小任务」的对应关系
            </div>
            <div style={{ fontSize: '0.86rem', color: 'var(--ink-muted)', lineHeight: 1.7 }}>{active.bridge}</div>
          </div>
        </div>
      </div>

      {/* Section 2: Always-visible Single Encoder Block Cross-section + Hardcore Paper Equations */}
      <div className="panel-box">
        <div className="panel-label">
          <span>
            {scaleMode === 'base'
              ? '剖开 1 层 ViT-B/16 Encoder（Pre-LN 结构：先开会交流 → 再各自消化）'
              : '剖开 1 层餐桌 TinyViT Block（2 头 MSA → 残差 → LN + 3× ReLU FFN）'}
          </span>
          <span className="mono" style={{ color: 'var(--ok-color)' }}>
            {scaleMode === 'base' ? '12 层占总参 98.25%' : '1 层占总参 58.3%'}
          </span>
        </div>

        <div className="svg-wrap wide-scroll">
          {scaleMode === 'base' ? (
            <svg viewBox="0 0 760 132" role="img" aria-label="ViT-B/16 Pre-LN 单层 Encoder 剖面图">
              <defs>
                <marker id={`${arrowId}-b`} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse">
                  <path d="M0,1 L7,4 L0,7 z" fill="rgba(255,255,255,0.45)" />
                </marker>
              </defs>

              <path d="M46,54 C46,14 374,14 374,54" fill="none" stroke="rgba(180,151,248,0.72)" strokeWidth="1.4" strokeDasharray="4 3" markerEnd={`url(#${arrowId}-b)`} />
              <text x="210" y="20" textAnchor="middle" fill="#b497f8" fontSize="9.4" fontFamily="monospace">残差直连 +z(ℓ−1)（z′(ℓ) = MSA(LN₁)+z）</text>

              <path d="M392,54 C392,14 694,14 694,54" fill="none" stroke="rgba(82,209,160,0.72)" strokeWidth="1.4" strokeDasharray="4 3" markerEnd={`url(#${arrowId}-b)`} />
              <text x="543" y="20" textAnchor="middle" fill="#52d1a0" fontSize="9.4" fontFamily="monospace">残差直连 +z′(ℓ)（z(ℓ) = MLP(LN₂)+z′）</text>

              {[
                { x: 10, w: 74, title: '输入 z(ℓ−1)', sub: '197×768', c: '#7ab3f8' },
                { x: 96, w: 72, title: 'Pre-LN', sub: 'LN₁ (1.5K)', c: '#a19f9a' },
                { x: 180, w: 164, title: '① MSA 先开会交流', sub: '12头 d_h=64 · 2.36M', c: '#d4735e' },
                { x: 356, w: 34, title: '+', sub: '叠笔记', c: '#b497f8' },
                { x: 402, w: 72, title: 'Pre-LN', sub: 'LN₂ (1.5K)', c: '#a19f9a' },
                { x: 486, w: 178, title: '② MLP 4× GELU', sub: '768→3072→768 · 4.72M', c: '#eab354' },
                { x: 676, w: 34, title: '+', sub: '叠笔记', c: '#52d1a0' },
              ].map((b, i, arr) => (
                <g key={`${b.title}-${i}`}>
                  <rect x={b.x} y={56} width={b.w} height={52} fill="#141416" stroke={b.c} strokeWidth="1.2" />
                  <text x={b.x + b.w / 2} y={76} textAnchor="middle" fill="#f2efe9" fontSize="10">{b.title}</text>
                  <text x={b.x + b.w / 2} y={96} textAnchor="middle" fill={b.c} fontSize="8.3" fontFamily="monospace">{b.sub}</text>
                  {i < arr.length - 1 && (
                    <line x1={b.x + b.w} y1={82} x2={arr[i + 1].x - 2} y2={82} stroke="rgba(255,255,255,0.42)" strokeWidth="1.2" markerEnd={`url(#${arrowId}-b)`} />
                  )}
                </g>
              ))}
              <text x="736" y="85" textAnchor="middle" fill="#52d1a0" fontSize="9.8" fontFamily="monospace">下一层</text>
              <line x1="710" y1="82" x2="718" y2="82" stroke="rgba(255,255,255,0.42)" strokeWidth="1.2" />
            </svg>
          ) : (
            <svg viewBox="0 0 760 132" role="img" aria-label="TinyViT 单层 Block 剖面图">
              <defs>
                <marker id={`${arrowId}-t`} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse">
                  <path d="M0,1 L7,4 L0,7 z" fill="rgba(255,255,255,0.45)" />
                </marker>
              </defs>

              <path d="M52,54 C52,14 316,14 316,54" fill="none" stroke="rgba(180,151,248,0.72)" strokeWidth="1.4" strokeDasharray="4 3" markerEnd={`url(#${arrowId}-t)`} />
              <text x="184" y="20" textAnchor="middle" fill="#b497f8" fontSize="9.4" fontFamily="monospace">残差直连 +Z₀（H = MSA(Z₀) + Z₀）</text>

              <path d="M334,54 C334,14 680,14 680,54" fill="none" stroke="rgba(82,209,160,0.72)" strokeWidth="1.4" strokeDasharray="4 3" markerEnd={`url(#${arrowId}-t)`} />
              <text x="507" y="20" textAnchor="middle" fill="#52d1a0" fontSize="9.4" fontFamily="monospace">残差直连 +H（Z₁ = FFN(LN(H)) + H）</text>

              {[
                { x: 14, w: 80, title: '输入 Z₀', sub: '10×8 序列', c: '#7ab3f8' },
                { x: 112, w: 170, title: '① 2头 MSA 交流', sub: 'd_h=4 · 264 参', c: '#d4735e' },
                { x: 298, w: 36, title: '+', sub: 'H', c: '#b497f8' },
                { x: 352, w: 90, title: 'LayerNorm', sub: 'LN (16 参)', c: '#a19f9a' },
                { x: 460, w: 184, title: '② FFN 3× ReLU', sub: '8→24→8 · 416 参', c: '#eab354' },
                { x: 662, w: 36, title: '+', sub: 'Z₁', c: '#52d1a0' },
              ].map((b, i, arr) => (
                <g key={`${b.title}-${i}`}>
                  <rect x={b.x} y={56} width={b.w} height={52} fill="#141416" stroke={b.c} strokeWidth="1.2" />
                  <text x={b.x + b.w / 2} y={76} textAnchor="middle" fill="#f2efe9" fontSize="10">{b.title}</text>
                  <text x={b.x + b.w / 2} y={96} textAnchor="middle" fill={b.c} fontSize="8.3" fontFamily="monospace">{b.sub}</text>
                  {i < arr.length - 1 && (
                    <line x1={b.x + b.w} y1={82} x2={arr[i + 1].x - 2} y2={82} stroke="rgba(255,255,255,0.42)" strokeWidth="1.2" markerEnd={`url(#${arrowId}-t)`} />
                  )}
                </g>
              ))}
              <text x="730" y="85" textAnchor="middle" fill="#52d1a0" fontSize="9.8" fontFamily="monospace">分类头</text>
              <line x1="698" y1="82" x2="706" y2="82" stroke="rgba(255,255,255,0.42)" strokeWidth="1.2" />
            </svg>
          )}
        </div>

        {/* Why stack 12 layers strip */}
        <div className="vlm-kpi-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginTop: 10 }}>
          <div className="vlm-kpi">
            <div className="vlm-kpi-label">第 1～3 层（刚开场）</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 2 }}>认出基础线条、色块和边角。</div>
          </div>
          <div className="vlm-kpi">
            <div className="vlm-kpi-label">第 4～8 层（拼部件）</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 2 }}>把色块拼出猫耳、车轮、文字笔画。</div>
          </div>
          <div className="vlm-kpi">
            <div className="vlm-kpi-label">第 9～12 层（看全局）</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 2 }}>搞懂整张照片的场景与谁在谁旁边。</div>
          </div>
        </div>

        <MathDeepDive
          title="逐步数学式解析：ViT 原论文 Eq. 1–4、单层核心零件与 86.6M 精确账本"
          badge="Dosovitskiy et al. (ICLR 2021)"
          defaultOpen
        >
          <div className="formula-flow">
            <FormulaStepCard
              step={1}
              total={4}
              title="Eq.(1) 切块投影 + [CLS] + 位置编码"
              tone="#eab354"
              shapeTex={String.raw`z_0 \in \mathbb{R}^{(N+1)\times D}`}
              tex={String.raw`\begin{aligned}
z_0 &= \bigl[x_{\text{cls}};\ x_p^1 W_E;\ \dots;\ x_p^N W_E\bigr] \\
    &\quad + E_{\text{pos}}
\end{aligned}`}
              summary="把 224×224 照片切成 N=196 块并投影到 D=768 维，队首拼上 [CLS]，再叠加 197×768 可学习位置编码。"
            >
              <FormulaDetailFold tag="工程实现" title="PatchEmbed 为什么在 PyTorch 里写成 Conv2d？" tone="#eab354">
                <p>
                  <code>nn.Conv2d(3, 768, kernel_size=16, stride=16)</code> 的卷积核与步长相等、<strong>完全不重叠</strong>，数学上与「切 16×16 块 → 摊平 768 维 → 乘 <MathTex tex="W_E" />」一字不差，但 GPU 跑起来更快。
                </p>
              </FormulaDetailFold>
            </FormulaStepCard>

            <FormulaBridge from="上一步拿到：197×768 初始序列 z₀" to="下一步要做：过 L=12 层多头自注意力子层">
              每块已经带着颜色语义和位置门牌站进队列，接下来让所有 Token 反复开会交流远距离关系。
            </FormulaBridge>

            <FormulaStepCard
              step={2}
              total={4}
              title="Eq.(2) Pre-LN 多头自注意力 + 残差"
              tone="#d4735e"
              shapeTex={String.raw`z'_\ell \in \mathbb{R}^{197\times 768}`}
              tex={String.raw`\begin{aligned}
z'_\ell &= \operatorname{MSA}\!\left(\operatorname{LN}_1(z_{\ell-1})\right) + z_{\ell-1} \\
\operatorname{MSA}(x) &= \operatorname{Concat}(\text{head}_1,\dots,\text{head}_{12})\, W_O
\end{aligned}`}
              summary="先把特征归一到稳定尺度（Pre-LN），再拆成 12 个 64 维注意力头并行全双向互看，最后通过残差直连 +z 把新笔记叠在原特征上。"
            >
              <FormulaDetailFold tag="LayerNorm & MSA 详拆" title="展开 Pre-LN 公式、12 头分工与 2.36M 参数/层算账" tone="#d4735e">
                <div className="formula-subgrid">
                  <div className="formula-subcard">
                    <div className="formula-subcard-title" style={{ color: '#a19f9a' }}>Pre-LN（1,536 参/个）</div>
                    <MathTex display tex={String.raw`\begin{aligned}
y &= \gamma \odot \frac{x - \mu}{\sqrt{\sigma^2 + \varepsilon}} \\
  &\quad + \beta
\end{aligned}`} />
                    对每个 Token 的 768 维单独求均值 <MathTex tex="\mu" /> 与方差 <MathTex tex="\sigma^2" />（<MathTex tex="\varepsilon" /> 防除零），再由可学习的缩放 <MathTex tex="\gamma" /> 与平移 <MathTex tex="\beta" /> 恢复表达力，让 12 层深网无需繁琐热身也能训稳。
                  </div>
                  <div className="formula-subcard">
                    <div className="formula-subcard-title" style={{ color: '#d4735e' }}>12 头 MSA（2.36M 参/层）</div>
                    <MathTex display tex={String.raw`\begin{aligned}
\text{head}_h &= \operatorname{Softmax}\!\left(\frac{Q_h K_h^\top}{\sqrt{64}}\right) \\
              &\quad \times V_h
\end{aligned}`} />
                    单层 <MathTex tex={String.raw`4\times(768^2 + 768) = 2{,}362{,}368`} /> 参，各头专盯边缘、颜色与远距离物体关系。
                  </div>
                </div>
              </FormulaDetailFold>
            </FormulaStepCard>

            <FormulaBridge from="上一步拿到：交流完上下文的 z'_ℓ" to="下一步要做：逐 Token 4× 扩张非线性消化">
              MSA 负责“跨块搬运信息”，但还没对每块自己收到的混合情报做非线性加工。下一步由 MLP 单独消化。
            </FormulaBridge>

            <FormulaStepCard
              step={3}
              total={4}
              title="Eq.(3) Pre-LN 前馈 MLP（4× 扩张）+ 残差"
              tone="#52d1a0"
              shapeTex={String.raw`z_\ell \in \mathbb{R}^{197\times 768}`}
              tex={String.raw`\begin{aligned}
z_\ell &= \operatorname{MLP}\!\left(\operatorname{LN}_2(z'_\ell)\right) + z'_\ell \\
\operatorname{MLP}(x) &= \operatorname{GELU}(x W_1 + b_1)\, W_2 + b_2
\end{aligned}`}
              summary="各 Token 互不交流，各自把 768 维放大 4 倍到 3,072 维做平滑非线性重组（GELU），再压回 768 维——这一块占了全模型 65.46% 参数！"
            >
              <FormulaDetailFold tag="为什么比 MSA 还重" title="MLP 4.72M/层 vs 残差连接 0 参数怎么协同？" tone="#52d1a0">
                <p>
                  <strong>符号含义：</strong><MathTex tex={String.raw`W_1 \in \mathbb{R}^{768\times 3072},\ b_1 \in \mathbb{R}^{3072}`} /> 负责升维扩张；<code>GELU</code> 是比 ReLU 更平滑的非线性开关；<MathTex tex={String.raw`W_2 \in \mathbb{R}^{3072\times 768},\ b_2 \in \mathbb{R}^{768}`} /> 负责压回原宽度以便残差相加。
                </p>
                <p>
                  单层 MLP 参数：<MathTex tex={String.raw`2\times 768\times 3072 + 3072 + 768 = 4{,}722{,}432`} />，<strong>正好是注意力层（2.36M）的两倍</strong>。配合顶部 0 参数的残差直连（<MathTex tex={String.raw`\text{out} = \text{SubLayer}(\operatorname{LN}(z)) + z`} />），梯度能顺着 <code>+</code> 号直达底层，不会随 12 层叠深消失。
                </p>
              </FormulaDetailFold>
            </FormulaStepCard>

            <FormulaBridge from="上一步拿到：叠满 12 层后的 Z₁₂" to="下一步要做：抽出第 0 行 [CLS] 分类 & 核对 86.6M 总账">
              12 轮“交流 + 消化”全部结束后，只需取第 0 行 [CLS] 向量做最终归一化和线性分类，即可输出 1,000 类得分。
            </FormulaBridge>

            <FormulaStepCard
              step={4}
              total={4}
              title="Eq.(4) 分类输出与 86,567,656 精确总账"
              tone="#7ab3f8"
              shapeTex={String.raw`y \in \mathbb{R}^{1000}`}
              tex={String.raw`\begin{aligned}
y &= \operatorname{LN}(z_L^0)\, W_{\text{head}} \\
  &\quad + b_{\text{head}}
\end{aligned}`}
              summary="最终 LayerNorm（1,536 参）+ Linear(768→1000)（769,000 参）= 770,536 参；全模型精确总计 86,567,656 参（MLP+MSA 占 98.21%）。"
            >
              <FormulaDetailFold tag="精确参数账本 & 家族表" title="展开 ViT-B/16 (86,567,656) 逐项账本与 ViT-B/L/H 速查表" tone="#7ab3f8">
                <div className="attn-matrix-scroll" style={{ marginBottom: 12 }}>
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
                      {VIT_B16_LEDGER.map((row) => (
                        <tr key={row.mod}>
                          <td style={{ color: row.tone, whiteSpace: 'nowrap' }}>{row.mod}</td>
                          <td className="mono">{row.expr}</td>
                          <td className="mono" style={{ textAlign: 'right' }}>{row.count}</td>
                          <td className="mono" style={{ textAlign: 'right' }}>{row.pct}</td>
                        </tr>
                      ))}
                      <tr style={{ background: 'rgba(82,209,160,0.08)', fontWeight: 700 }}>
                        <td style={{ color: '#52d1a0' }}>总计（ImageNet-1K 1000 类）</td>
                        <td className="mono" style={{ color: '#52d1a0' }}>MLP 65.5% + MSA 32.7% = 98.2%</td>
                        <td className="mono" style={{ textAlign: 'right', color: '#52d1a0' }}>86,567,656</td>
                        <td className="mono" style={{ textAlign: 'right', color: '#52d1a0' }}>100.00%</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="attn-matrix-scroll">
                  <table className="vlm-compare-table" style={{ fontSize: '0.78rem', textAlign: 'center' }}>
                    <thead>
                      <tr>
                        <th style={{ textAlign: 'left' }}>型号</th>
                        <th>层数 L</th>
                        <th>通道宽 D</th>
                        <th>MLP 宽 4D</th>
                        <th>头数 H (d_h)</th>
                        <th>Patch P</th>
                        <th style={{ textAlign: 'right' }}>总参数</th>
                      </tr>
                    </thead>
                    <tbody>
                      {VIT_FAMILY.map((m) => (
                        <tr key={m.name} style={m.hi ? { background: 'rgba(234,179,84,0.09)', fontWeight: 700 } : undefined}>
                          <td style={{ textAlign: 'left', color: m.hi ? '#eab354' : '#f2efe9', whiteSpace: 'nowrap' }}>{m.name}</td>
                          <td className="mono">{m.layers}</td>
                          <td className="mono">{m.dim}</td>
                          <td className="mono">{m.mlp}</td>
                          <td className="mono">{m.heads}</td>
                          <td className="mono">{m.patch}</td>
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
      </div>

      {/* Section 3: Interactive Training Dataset Size Slider explaining Inductive Bias */}
      <div className="panel-box">
        <div className="panel-label">
          <span>拖动「训练图片数量」滑块：亲眼看懂「归纳偏置」与 ViT 反超</span>
          <span className="mono" style={{ color: isCross ? 'var(--w-color)' : vitWins ? 'var(--ok-color)' : 'var(--hot-color)' }}>
            {isCross ? '⚖️ 刚好打平反超点' : vitWins ? 'ViT 胜出 ✓' : 'CNN 胜出'}
          </span>
        </div>

        <div className="vlm-slider-row" style={{ marginBottom: 8 }}>
          <span className="mono" style={{ fontSize: '0.75rem' }}>数据规模</span>
          <input type="range" min={0} max={100} step={2} value={dataPct} onChange={(e) => setDataPct(Number(e.target.value))} />
        </div>
        <div className="sub-toolbar" style={{ marginBottom: 10 }}>
          {DATA_PRESETS.map((p) => (
            <button key={p.label} type="button" className={`locator-chip ${Math.abs(dataPct - p.val) <= 6 ? 'active' : ''}`} onClick={() => setDataPct(p.val)}>
              {p.label}
            </button>
          ))}
        </div>

        <div className="svg-wrap">
          <svg viewBox="0 0 604 152" style={{ width: '100%', maxWidth: 604, display: 'block', margin: '0 auto' }} role="img" aria-label="训练数据量与 CNN/ViT 准确率交叉曲线">
            {/* Axes */}
            <line x1="56" y1="106" x2="498" y2="106" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
            <line x1="56" y1="12" x2="56" y2="106" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
            <text x="278" y="143" textAnchor="middle" fill="#8a8884" fontSize="9.5" fontFamily="monospace">训练图片数量（对数尺度）→</text>
            <text x="14" y="22" fill="#8a8884" fontSize="9.5" fontFamily="monospace">准确率</text>

            {/* X ticks synced directly to DATA_PRESETS */}
            {[{ x: 119, l: '10万' }, { x: 214, l: '100万 (IN-1K)' }, { x: 342, l: '1400万 (IN-21K)' }, { x: 453, l: '3亿+ (JFT/CLIP)' }].map((tk) => (
              <g key={tk.l}>
                <line x1={tk.x} y1="106" x2={tk.x} y2="110" stroke="rgba(255,255,255,0.35)" />
                <text x={tk.x} y="123" textAnchor="middle" fill="#a19f9a" fontSize="8.8" fontFamily="monospace">{tk.l}</text>
              </g>
            ))}

            {/* Curves built from exact same math helpers */}
            <polyline
              points={Array.from({ length: 41 }, (_, i) => {
                const u = i / 40;
                return `${(68 + u * 428).toFixed(1)},${evalCnnY(u).toFixed(1)}`;
              }).join(' ')}
              fill="none"
              stroke="#d4735e"
              strokeWidth="2.2"
            />
            <text x="504" y="36" textAnchor="start" fill="#d4735e" fontSize="9.6" fontFamily="monospace">CNN (ResNet)</text>

            <polyline
              points={Array.from({ length: 41 }, (_, i) => {
                const u = i / 40;
                return `${(68 + u * 428).toFixed(1)},${evalVitY(u).toFixed(1)}`;
              }).join(' ')}
              fill="none"
              stroke="#52d1a0"
              strokeWidth="2.2"
            />
            <text x="504" y="18" textAnchor="start" fill="#52d1a0" fontSize="9.6" fontFamily="monospace">ViT (无预设上限)</text>

            {/* Live vertical cursor & dots */}
            <line x1={cursorX} y1="14" x2={cursorX} y2="106" stroke="#eab354" strokeDasharray="3 3" strokeWidth="1.2" />
            <circle cx={cursorX} cy={cnnY} r="4.8" fill="#d4735e" stroke="#0b0b0c" strokeWidth="1.3" />
            <circle cx={cursorX} cy={vitY} r="4.8" fill="#52d1a0" stroke="#0b0b0c" strokeWidth="1.3" />
          </svg>
        </div>

        <div className={`insight-note ${isCross ? '' : vitWins ? 'ok' : 'hot'}`} style={{ marginTop: 8 }}>
          {!vitWins && !isCross
            ? '此时数据不多：CNN 像出生就带着一本“解题小抄”（相邻像素有关联、平移不变性——即猫挪到右边也认得），学起来又快又稳；而 ViT 啥预设都没带，容易看花眼学不稳。'
            : isCross
              ? '刚好走到交叉点（约千万张照片）：CNN 的小抄红利开始见顶，ViT 靠自己把“哪些块有关联”慢慢摸索出来了。'
              : '数据迈过千万级甚至亿级（如 CLIP 4 亿图文）：ViT 没有“只能看邻居”的思维束缚，能自由连起远距离复杂关系，天花板稳稳反超 CNN！'}
        </div>
      </div>

      {/* 2 crisp takeaway cards */}
      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">一句话记住「归纳偏置 (Inductive Bias)」</div>
          就是设计模型时<strong>提前写死的经验小抄</strong>。CNN 强行写死了两样小抄：<strong>局部性（Locality，只看邻近像素）</strong>与<strong>平移等变性（Translation Equivariance，物体移到右半边依然触发同样卷积核）</strong>——小数据起步快但视野受限；而 ViT 里只有 <code>PatchEmbed</code> 和 <code>MLP</code> 共享权重，空间关系全靠自注意力从海量数据里自己学，上限极高。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">下一章预告：它还只认 1000 个死类别</div>
          现在这颗 <code>ViT-B/16</code> 虽然看图很厉害，但最后输出头写死了 1000 个类别，连“橘猫在蓝杯左边”这种句子都听不懂。第 2 章我们请出 <strong>CLIP / SigLIP</strong>，教它把整张图和自然语言对齐！
        </div>
      </div>
    </div>
  );
}
