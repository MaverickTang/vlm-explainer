import { useId, useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import diffData from '../../../data/trained/ch4_diffusion_vae.json';

const SPECS = {
  tiny: {
    name: '刚才的 2D 玩具扩散系统',
    total: `${(diffData.metrics.aeParams + diffData.metrics.denoiserParams + diffData.metrics.catDecoderParams).toLocaleString()} 参`,
    blocks: [
      {
        id: 'vae',
        shortEng: 'TinyAE 64↔6',
        official: 'TinyAE (64→16→6→16→64, SiLU + Tanh)',
        name: 'TinyAE 编解码',
        shape: '64 → 6 → 64',
        params: `${diffData.metrics.aeParams.toLocaleString()}`,
        tone: '#7ab3f8',
        tex: String.raw`z = \operatorname{Enc}(x) \in \mathbb{R}^{6}, \qquad \hat{x} = \operatorname{Dec}(z) \in \mathbb{R}^{64}`,
        paramMath: 'Enc(1,142) + Dec(1,200) = 2,342 参',
        calc: '2 层压缩 + 2 层解压，把 8×8 图标压成 6 维潜向量 z。',
        bridge: '就是 4.2 里你亲手拖动 z0..z5 变形的沙漏网络。',
      },
      {
        id: 'txt',
        shortEng: '3D One-Hot',
        official: 'Condition Vector c ∈ {[1,0,0], [0,1,0], [0,0,1]}',
        name: '文字条件编码',
        shape: '3 维 one-hot',
        params: '0',
        tone: '#eab354',
        tex: String.raw`c \in \mathbb{R}^{3}\quad (\text{左猫} / \text{右猫} / \text{空提示 }\varnothing)`,
        paramMath: '0 参（独热编码）',
        calc: '用 [1,0,0] 代表朝左猫、[0,1,0] 朝右猫、[0,0,1] 空提示 ∅。',
        bridge: '决定黄箭是往左上指还是往右下指。',
      },
      {
        id: 'den',
        shortEng: 'MLP 9→28→2',
        official: 'TinyCondDenoiser (9→28→28→2, SiLU + Fourier t)',
        name: 'TinyCondDenoiser',
        shape: '9→28→28→2',
        params: `${diffData.metrics.denoiserParams.toLocaleString()}`,
        tone: '#d4735e',
        tex: String.raw`\varepsilon_\theta = \operatorname{MLP}\!\bigl([x_t(2),\; \gamma(t)(4),\; c(3)]\bigr) \in \mathbb{R}^{2}`,
        paramMath: '280 + 812 + 58 = 1,150 参',
        calc: '3 层小全连接网络，吃位置+时间+文字，吐出预测噪声 ε。',
        bridge: '就是 4.4 / 4.5 里驱动 32 颗粒子奔跑的小心脏。',
      },
      {
        id: 'cfg',
        shortEng: 'CFG + Dec2D',
        official: 'DDIM 20-Step CFG Sampler + CatDecoder2D (2→16→64)',
        name: 'CFG + 20步采样',
        shape: 'ε_∅ + w(ε_c−ε_∅)',
        params: `${diffData.metrics.catDecoderParams.toLocaleString()}`,
        tone: '#52d1a0',
        tex: String.raw`\tilde{\varepsilon} = \varepsilon_\varnothing + w(\varepsilon_c - \varepsilon_\varnothing) \to x_0 \to \operatorname{Dec}_{2D}(x_0) \in \mathbb{R}^{64}`,
        paramMath: '采样 0 参 + CatDecoder2D(48 + 1,088 = 1,136 参)',
        calc: '每步算 2 次前向做外推，最后由 CatDecoder2D 还原回 8×8。',
        bridge: '4.5 里调 w=3 收束、w=7.5 过冲畸变。',
      },
    ],
  },
  sd: {
    name: '工业 Stable Diffusion 1.5',
    total: '1,066,235,307 参',
    blocks: [
      {
        id: 'vae',
        shortEng: 'AutoencoderKL',
        official: 'AutoencoderKL (f=8, C=4, Enc 34.2M + Dec 49.5M)',
        name: '卷积 VAE 编解码',
        shape: '512²×3 ↔ 64²×4',
        params: '83.7M',
        tone: '#7ab3f8',
        tex: String.raw`z = 0.18215 \cdot \operatorname{Enc}(X) \in \mathbb{R}^{64\times 64\times 4}\quad (\text{压缩 } 48\times)`,
        paramMath: '83,653,863 参（占全系统 7.85%）',
        calc: '把 78 万像素压小 48 倍成 64×64×4 草稿纸，加 KL 正则防乱码空洞。',
        bridge: '把 64→6 升级成能重建高清照片的大沙漏。',
      },
      {
        id: 'txt',
        shortEng: 'CLIP-L Text',
        official: 'CLIPTextModel (CLIP-ViT-L/14, 12L, D=768, Vocab 49,408)',
        name: '冻结 CLIP 文本塔',
        shape: '77词 × 768 维',
        params: '123.1M',
        tone: '#eab354',
        tex: String.raw`C_{\mathrm{txt}} = \operatorname{TextEnc}(\text{Prompt}) \in \mathbb{R}^{77\times 768}\quad (\text{冻结})`,
        paramMath: 'Emb(37.95M) + Pos/LN(61K) + 12×Block(85.05M) = 123,060,480 参',
        calc: '直接复用第 2 章学过的 CLIP-ViT-L/14 文本塔把英文句子变成语义向量。',
        bridge: '从 3 维猫朝向升级成能听懂任意复杂长句子。',
      },
      {
        id: 'den',
        shortEng: 'UNet2DCond',
        official: 'UNet2DConditionModel (4-Scale ResNet + Cross-Attention)',
        name: '卷积 U-Net 去噪器',
        shape: '64²×4 → 64²×4',
        params: '859.5M',
        tone: '#d4735e',
        tex: String.raw`\varepsilon_\theta(z_t, t, C_{\mathrm{txt}}) \in \mathbb{R}^{64\times 64\times 4}\quad (\text{CrossAttn 注入文本})`,
        paramMath: '859,520,964 参（占全系统 80.61%！）',
        calc: '含 Cross-Attention 层把 CLIP 文本注进图像特征，是整个系统的算力与参数核心！',
        bridge: '下一章（第 5 章）我们会把它换成更易扩大的 DiT。',
      },
      {
        id: 'cfg',
        shortEng: 'CFG + DDIM',
        official: 'Classifier-Free Guidance (w=7.5) + DDIM / DPM++ (20~50 steps)',
        name: 'CFG + 采样器',
        shape: '20~50 步去噪',
        params: '0',
        tone: '#52d1a0',
        tex: String.raw`\tilde{\varepsilon} = \varepsilon_\varnothing + w(\varepsilon_c - \varepsilon_\varnothing) \to z_0 \to \operatorname{Dec}(z_0 / 0.18215)`,
        paramMath: '0 额外参数（但每步 2× U-Net 前向算力）',
        calc: '常用 DDIM / DPM++ 加速采样，最后送回 VAE Decoder 放大成 512×512 大图。',
        bridge: '原理与 4.4 / 4.5 一模一样！',
      },
    ],
  },
};

const SD15_LEDGER = [
  { mod: 'AutoencoderKL (VAE 编解码)', expr: 'Enc 34.2M + Dec 49.5M', count: '83,653,863', pct: '7.85%', tone: '#7ab3f8' },
  { mod: 'CLIP-ViT-L/14 Text Encoder (冻结)', expr: 'Emb 37.95M + Pos/LN 61K + 12L 85.05M', count: '123,060,480', pct: '11.54%', tone: '#eab354' },
  { mod: 'UNet2DConditionModel (去噪骨干)', expr: '4 尺度 ResNet + Cross-Attention', count: '859,520,964', pct: '80.61%', tone: '#d4735e' },
];

const DIFF_FAMILY = [
  { name: '2D 玩具系统 (本页)', res: '8×8', lat: '2D / 6D', txt: '3D 独热', backbone: 'MLP 28宽', steps: '20 (DDIM)', total: '4,628', hi: false },
  { name: 'Stable Diffusion 1.5', res: '512²', lat: '64²×4', txt: 'CLIP-L (123M)', backbone: 'U-Net (860M)', steps: '20~50', total: '1.07B', hi: true },
  { name: 'SDXL 1.0', res: '1024²', lat: '128²×4', txt: 'CLIP-L + OpenCLIP-G', backbone: 'U-Net (2.57B)', steps: '25~50', total: '~3.47B', hi: false },
  { name: 'SD 3 / Flux (第5章)', res: '1024²+', lat: '128²×16', txt: 'CLIP + T5-XXL', backbone: 'MM-DiT (Flow)', steps: '4~28', total: '2B~12B', hi: true },
];

export default function DiffusionScaleStep() {
  const uid = useId().replace(/:/g, '');
  const arId = `${uid}-ar`;
  const [scale, setScale] = useState('sd');
  const [selId, setSelId] = useState('den');

  const spec = SPECS[scale];
  const active = spec.blocks.find((b) => b.id === selId) || spec.blocks[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="editorial-callout">
        <strong>一秒打通 2D 玩具与 Stable Diffusion：</strong>
        你刚才亲手体验的 <strong>“压缩进潜空间 → 逐步去噪 → CFG 放大听话方向 → 解码回图像”</strong>，就是整个现代文生图工业的完整骨架！
      </div>

      <div className="panel-box">
        <div className="panel-label">
          <span>{`${spec.name} · 4 模块对照`}</span>
          <span className="mono" style={{ color: 'var(--w-color)' }}>{`总参数 ≈ ${spec.total}`}</span>
        </div>

        <div className="sub-toolbar" style={{ marginBottom: 10 }}>
          <button type="button" className={`seg-btn ${scale === 'tiny' ? 'active' : ''}`} onClick={() => setScale('tiny')}>2D 玩具版 (4,628 参)</button>
          <button type="button" className={`seg-btn ${scale === 'sd' ? 'active' : ''}`} onClick={() => setScale('sd')}>Stable Diffusion 1.5 (1.07B)</button>
        </div>

        <div className="svg-wrap wide-scroll">
          <svg viewBox="0 0 740 146" role="img" aria-label="2D 玩具扩散与 Stable Diffusion 1.5 对照">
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
                  <text x={x + 12} y="60" fill="#f2efe9" fontSize="11.6" fontWeight="600">{b.name}</text>
                  <text x={x + 12} y="84" fill="#a19f9a" fontSize="9.5" fontFamily="monospace">{b.shape}</text>
                  <text x={x + 12} y="108" fill="#6c6a66" fontSize="9.2" fontFamily="monospace">{`参数: ${b.params}`}</text>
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
            padding: '12px 14px',
            background: '#0e0e13',
            border: `1px solid var(--border-strong)`,
            borderLeft: `3px solid ${active.tone}`,
          }}
        >
          <div className="mono" style={{ fontSize: '0.76rem', color: active.tone, marginBottom: 4 }}>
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
            <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--ok-color)', marginBottom: 4 }}>② 和前面 2D 玩具实验的对应关系</div>
            <div style={{ fontSize: '0.86rem', color: 'var(--ink-muted)', lineHeight: 1.7 }}>{active.bridge}</div>
          </div>
        </div>
      </div>

      <MathDeepDive
        title="硬核论文级拆解：LDM 完整 4 步方程、SD 1.5 精确 1.07B 账本与生图家族表"
        badge="KaTeX · 3 步公式链"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            规模跨越：
            <MathTex tex={String.raw`4{,}628\text{ 参} \;\longrightarrow\; 1{,}066{,}235{,}307\text{ 参}\ (\approx 2.3\times 10^5\times)`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            同一套“压缩 → 加噪 → 去噪 → CFG 外推”方程，原封不动放大了 23 万倍。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={3}
            title="潜空间扩散（LDM, Rombach et al., CVPR 2022）完整 4 步方程"
            tone="#7ab3f8"
            shapeTex={String.raw`512^2\times 3 \leftrightarrow 64^2\times 4`}
            tex={String.raw`\begin{aligned}
z_0 &= s \cdot \operatorname{Enc}(X) \in \mathbb{R}^{64\times 64\times 4} \quad (s = 0.18215) \\
z_t &= \sqrt{\bar{\alpha}_t}\,z_0 + \sqrt{1 - \bar{\alpha}_t}\,\varepsilon, \quad \varepsilon \sim \mathcal{N}(0, I) \\
\mathcal{L}_{\mathrm{LDM}} &= \mathbb{E}\!\left[\|\varepsilon - \varepsilon_\theta(z_t, t, \tau(c))\|^2\right] \\
\tilde{\varepsilon} &= \varepsilon_\varnothing + w(\varepsilon_c - \varepsilon_\varnothing) \to z_0 \to \hat{X} = \operatorname{Dec}(z_0 / s)
\end{aligned}`}
            summary="这四行公式完整概括了第 4 章全部内容：VAE 压缩 48× → 一步闭式加噪 → 条件噪声预测训练 → CFG 外推与解码还原高清大图。"
          >
            <FormulaDetailFold tag="逐行映射" title="这 4 行方程各自对应第 4 章哪一节？" tone="#7ab3f8">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>第 1 行 → 4.2 VAE 潜空间</div>
                  用 AutoencoderKL 把 786,432 像素压进 16,384 潜数值，并乘 <MathTex tex="s=0.18215" /> 归一化方差。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#eab354' }}>第 2 行 → 4.3 一步加噪</div>
                  无需循环 1000 次，用平方和为 1 的根号系数直接混成任意时刻 <MathTex tex="z_t" />。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#d4735e' }}>第 3 行 → 4.4 去噪训练</div>
                  冻结文本塔 <MathTex tex={String.raw`\tau(c)`} />（CLIP-L）通过 Cross-Attention 注入去噪骨干 U-Net。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#52d1a0' }}>第 4 行 → 4.5 CFG 与解码</div>
                  外推放大听话方向后走 DDIM/DPM++ 采样，最后除以 <MathTex tex="s" /> 解码回 512×512 原图。
                </div>
              </div>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：LDM 完整 4 步方程"
            to="下一步要做：逐项核对 SD 1.5 的 1,066,235,307 精确参数账本"
          >
            方程本身非常简洁，但工程落地时参数全都花在哪里了？下面把 Stable Diffusion 1.5 的三大权重文件精确拆开加总。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={3}
            title="Stable Diffusion 1.5 精确逐项参数账本"
            tone="#d4735e"
            shapeTex={String.raw`1{,}066{,}235{,}307\text{ 参}`}
            tex={String.raw`\begin{aligned}
N_{\mathrm{SD1.5}}
  &= \underbrace{83{,}653{,}863}_{\text{VAE } (7.85\%)} + \underbrace{123{,}060{,}480}_{\text{CLIP-L } (11.54\%)} + \underbrace{859{,}520{,}964}_{\text{U-Net } (80.61\%)} \\
  &= 1{,}066{,}235{,}307
\end{aligned}`}
            summary="去噪骨干 U-Net 独自吃掉了全系统 80.61% 的参数；冻结的 CLIP 文本塔占 11.54%；VAE 编解码器占 7.85%；而 CFG 与 DDIM 采样器本身是 0 额外参数。"
            liveStrip={
              <div className="attn-matrix-scroll">
                <table className="vlm-compare-table" style={{ fontSize: '0.78rem' }}>
                  <thead>
                    <tr>
                      <th>模块</th>
                      <th>组成说明</th>
                      <th style={{ textAlign: 'right' }}>精确参数量</th>
                      <th style={{ textAlign: 'right' }}>占比</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SD15_LEDGER.map((row) => (
                      <tr key={row.mod}>
                        <td style={{ color: row.tone, whiteSpace: 'nowrap' }}>{row.mod}</td>
                        <td className="mono">{row.expr}</td>
                        <td className="mono" style={{ textAlign: 'right' }}>{row.count}</td>
                        <td className="mono" style={{ textAlign: 'right' }}>{row.pct}</td>
                      </tr>
                    ))}
                    <tr style={{ background: 'rgba(82,209,160,0.08)', fontWeight: 700 }}>
                      <td style={{ color: '#52d1a0' }}>总计（U-Net 独自吃掉 80.6% 参数！）</td>
                      <td className="mono" style={{ color: '#52d1a0' }}>CFG 与 DDIM 采样器本身 0 参数</td>
                      <td className="mono" style={{ textAlign: 'right', color: '#52d1a0' }}>1,066,235,307</td>
                      <td className="mono" style={{ textAlign: 'right', color: '#52d1a0' }}>100.00%</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            }
          >
            <FormulaDetailFold tag="2D 玩具账本对照" title="对照展开本页 4,628 参玩具系统逐项验算" tone="#d4735e">
              <MathTex
                display
                tex={String.raw`\begin{aligned}
N_{\mathrm{Tiny}} &= \underbrace{2{,}342}_{\text{TinyAE}} + \underbrace{1{,}150}_{\text{TinyCondDenoiser}} \\
                  &\quad + \underbrace{1{,}136}_{\text{CatDecoder2D}} = 4{,}628
\end{aligned}`}
              />
              <p>
                其中 TinyAE 占 <MathTex tex="50.6\%" />、TinyCondDenoiser 占 <MathTex tex="24.8\%" />、CatDecoder2D 占 <MathTex tex="24.5\%" />；工业版则是把几乎全部参数预算都集中压在了“负责去噪推理的骨干网络”上。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：SD 1.5 的完整规格与瓶颈"
            to="下一步要做：横向速查从玩具系统到 SD 3 / Flux 的演进"
          >
            看清 U-Net 独自占去 80.6% 参数后，就能明白为什么后续文生图革命几乎全都围绕“把 U-Net 换成更大更规整的 Transformer（DiT）并拉直去噪轨迹”展开。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={3}
            title="文生图扩散家族规格速查表（U-Net → MM-DiT）"
            tone="#eab354"
            shapeTex={String.raw`4{,}628 \longrightarrow 12\text{B}`}
            tex={String.raw`\begin{aligned}
\text{MLP }(4{,}628) &\;\longrightarrow\; \text{SD 1.5 }(1.07\text{B}) \\
&\;\longrightarrow\; \text{SDXL }(3.47\text{B}) \\
&\;\longrightarrow\; \text{SD 3 / Flux }(2\text{B}\!\sim\!12\text{B})
\end{aligned}`}
            summary="分辨率从 8×8 一路跃迁至 1024²+，潜空间通道从 4 扩容到 16，文本编码器也从单一 CLIP-L 进化为双塔（CLIP + T5-XXL）协同理解复杂长提示。"
            liveStrip={
              <div className="attn-matrix-scroll">
                <table className="vlm-compare-table" style={{ fontSize: '0.78rem', textAlign: 'center' }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign: 'left' }}>模型</th>
                      <th>分辨率</th>
                      <th>潜空间</th>
                      <th>文本塔</th>
                      <th>去噪骨干</th>
                      <th>采样步数</th>
                      <th style={{ textAlign: 'right' }}>总参数</th>
                    </tr>
                  </thead>
                  <tbody>
                    {DIFF_FAMILY.map((m) => (
                      <tr key={m.name} style={m.hi ? { background: 'rgba(234,179,84,0.08)', fontWeight: 600 } : undefined}>
                        <td style={{ textAlign: 'left', color: m.hi ? '#eab354' : '#f2efe9', whiteSpace: 'nowrap' }}>{m.name}</td>
                        <td className="mono">{m.res}</td>
                        <td className="mono">{m.lat}</td>
                        <td className="mono">{m.txt}</td>
                        <td className="mono">{m.backbone}</td>
                        <td className="mono">{m.steps}</td>
                        <td className="mono" style={{ textAlign: 'right', color: m.hi ? '#eab354' : undefined }}>{m.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            }
          >
            <FormulaDetailFold tag="第 5 章预告" title="为什么 SD 3 / Flux 能把步数从 30～50 步压到 4～28 步？" tone="#eab354">
              <p>
                一方面，<strong>MM-DiT</strong> 用统一的注意力块同时处理图像 patch 与文本 token，告别了卷积 U-Net 繁琐的多尺度跳连，更符合 Scaling Law；另一方面，<strong>Flow Matching（流匹配）</strong>把原本弯曲的噪声扩散弧线拉成近乎笔直的直线，因此大幅减少 Euler 积分步数就能抵达高质量图像终点。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="insight-note">
        <strong>下一章预告：</strong>Stable Diffusion 1.5 的去噪器用的是老式卷积 U-Net，想继续砸算力变强很快遇瓶颈，而且走 30～50 步太慢。第 5 章我们直接把 <strong>ViT 搬进潜空间（DiT）</strong>，再把弯曲去噪路径拉成 <strong>直线（Flow Matching）</strong>！
      </div>
    </div>
  );
}
