import { useId, useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import ditData from '../../../data/trained/ch5_dit_flow.json';

const SPECS = {
  tiny: {
    name: '刚才的 2D 速度场小实验',
    total: `${ditData.metrics.paramsEach.toLocaleString()} 参`,
    blocks: [
      {
        id: 'lat',
        shortEng: '2D Latent',
        official: '2D Coordinate Point x_t ∈ ℝ²',
        name: '潜空间输入',
        shape: '2 维坐标',
        params: '0',
        tone: '#7ab3f8',
        formula: String.raw`x_t \in \mathbb{R}^2`,
        paramMath: '0 参（纯输入坐标）',
        calc: '每个点对应 8×8 猫图上的一个坐标。',
        bridge: '就是 5.3 里沿着直线或弯路飞向目标圈的小粒子。',
      },
      {
        id: 'cond',
        shortEng: 'Fourier t',
        official: 'Sinusoidal Time Embedding [sin(πt), cos(πt), sin(2πt), cos(2πt)]',
        name: '时间步 t 编码',
        shape: '4 维 sin/cos',
        params: '0',
        tone: '#eab354',
        formula: String.raw`\gamma(t) = [\sin\pi t,\ \cos\pi t,\ \sin 2\pi t,\ \cos 2\pi t] \in \mathbb{R}^4`,
        paramMath: '0 参（固定三角位置编码）',
        calc: '把当前时刻 t 编成 4 个正余弦值喂给网络。',
        bridge: '对应 5.2 里旋拧 γ/β/α 旋钮的紫色小网络。',
      },
      {
        id: 'net',
        shortEng: 'MLP 6→28→2',
        official: '3-Layer Velocity/Noise MLP (SiLU)',
        name: '3 层速度场 MLP',
        shape: '6→28→28→2',
        params: `${ditData.metrics.paramsEach.toLocaleString()}`,
        tone: '#d4735e',
        formula: String.raw`v_\theta = \operatorname{MLP}\!\big([x_t(2),\ \gamma(t)(4)]\big) \in \mathbb{R}^2`,
        paramMath: '(6×28+28) + (28×28+28) + (28×2+2) = 196+812+58 = 1,066 参',
        calc: '预测此刻每一步应该往哪飞（速度 v 或噪声 ε）。',
        bridge: '5.3 里直线 Flow 与弯路 DDPM 参数量完全相同！',
      },
      {
        id: 'ode',
        shortEng: 'Euler ODE',
        official: 'Forward Euler Integrator (Δt = 1 / NFE)',
        name: '欧拉直线采样',
        shape: '2～4 步直达',
        params: '0',
        tone: '#52d1a0',
        formula: String.raw`x_{t+\Delta t} = x_t + \Delta t \cdot v_\theta(x_t, t)`,
        paramMath: '0 额外参数',
        calc: '沿速度场大步直行，走 2 步就能解出清晰猫。',
        bridge: '5.3 实测 2 步误差 0.10 vs DDPM 0.81。',
      },
    ],
  },
  ditxl: {
    name: '工业 DiT-XL/2 (Peebles & Xie, ICCV 2023)',
    total: '674,834,720 参',
    blocks: [
      {
        id: 'lat',
        shortEng: 'Patch + t/y',
        official: 'PatchEmbed (Conv2d 4→1152, k2s2) + Timestep/Label Embed',
        name: '潜切块与条件嵌入',
        shape: '32²×4 → 256 Tok',
        params: '2.80M',
        tone: '#7ab3f8',
        formula: String.raw`z_0 = \operatorname{Conv2}(z) + E_{\text{pos}} \in \mathbb{R}^{256\times 1152},\quad c = t_{\text{emb}} + y_{\text{emb}}`,
        paramMath: 'Patch(19,584) + tEmb(1,624,320) + yEmb(1,153,152) = 2,797,056 参',
        calc: '256×256 图片经 VAE 缩成 32×32×4，再按 p=2 切成 256 块；时间与类别各编成 1152 维向量。',
        bridge: '就是 5.1 里你亲手切疏密的黄色格子！',
      },
      {
        id: 'cond',
        shortEng: '28× adaLN',
        official: '28× adaLN_modulation · nn.Linear(1152, 6×1152)',
        name: 'adaLN-Zero 调音台',
        shape: '28 组 (γ,β,α)',
        params: '223.1M',
        tone: '#eab354',
        formula: String.raw`(\gamma_1,\beta_1,\alpha_1,\gamma_2,\beta_2,\alpha_2) = \operatorname{Linear}(\operatorname{SiLU}(c)) \in \mathbb{R}^{6912}`,
        paramMath: '28 × (1152×6912 + 6912) = 223,147,008 参 (占 33.07%!)',
        calc: '每层各配一套 6 旋钮零初始化调音台，把时间步 t 与类别融进残差块。',
        bridge: '就是 5.2 里绕过主干的绿色高速路 + α=0 起步。',
      },
      {
        id: 'net',
        shortEng: '28× DiT Blk',
        official: '28× DiT Transformer Core (16H MSA + 4× GELU MLP, D=1152)',
        name: '28 层标准 DiT 核',
        shape: 'd = 1152 · 16头',
        params: '446.2M',
        tone: '#d4735e',
        formula: String.raw`h' = h + \alpha_1 \odot \operatorname{MSA}(\text{mod}_1),\quad h_{\text{out}} = h' + \alpha_2 \odot \operatorname{MLP}(\text{mod}_2)`,
        paramMath: 'Attn(148.76M) + MLP(297.43M) = 446,197,248 参 (占 66.12%)',
        calc: '28 层完全同构的 Transformer 积木，告别手工拼装 U-Net。',
        bridge: '参数直接跟着宽/深稳定涨画质！',
      },
      {
        id: 'ode',
        shortEng: 'FinalLayer',
        official: 'FinalLayer (adaLN 2D + Linear 1152→32) + DDPM/DDIM Sampler',
        name: '输出层 + 解码',
        shape: '256×32 → 32²×8',
        params: '2.69M',
        tone: '#52d1a0',
        formula: String.raw`\text{out} = \operatorname{Linear}\!\big((1+\gamma)\odot\operatorname{LN}(h)+\beta\big) \to (\varepsilon,\sigma)`,
        paramMath: 'adaLN(2,656,512) + Linear(36,896) = 2,693,408 参 (0.40%)',
        calc: '输出噪声与方差还原潜特征，最后交给 VAE Decoder 放大回高清图。',
        bridge: '证明纯 Transformer 能全面取代 U-Net。',
      },
    ],
  },
  flux: {
    name: '现代旗舰 Flux.1-dev / SD3',
    total: '8B～12B 参',
    blocks: [
      {
        id: 'lat',
        shortEng: '16ch Latent',
        official: '16-Channel Autoencoder + 2×2 Patchify',
        name: '高分潜空间 Patchify',
        shape: '128²×16 → 4096',
        params: '~M',
        tone: '#7ab3f8',
        formula: String.raw`z_0 = \operatorname{Patchify}_2\!\big(\operatorname{Enc}_{16\text{ch}}(X)\big) \in \mathbb{R}^{4096\times D}`,
        paramMath: '输入通道 16（是 SD 1.5 的 4 倍）',
        calc: '支持 1024×1024 高清大图，16 通道 VAE 细节更锐利。',
        bridge: '比 SD1.5 的 4 通道草稿纸宽 4 倍！',
      },
      {
        id: 'cond',
        shortEng: 'CLIP + T5',
        official: 'Dual Text Encoders (CLIP-L + T5-XXL) + adaLN-Zero',
        name: 'adaLN + 双文本塔',
        shape: 'T5 + CLIP',
        params: '—',
        tone: '#eab354',
        formula: String.raw`c_{\text{pool}} = \operatorname{CLIP}(\text{txt}),\quad H_{\text{txt}} = \operatorname{T5}_{\text{XXL}}(\text{txt})`,
        paramMath: 'T5-XXL 负责精确长句与文字排版',
        calc: '同时吃强语义长句子（T5）和图文对齐特征（CLIP）。',
        bridge: '让“图里招牌写着 HELLO”也能准确听懂。',
      },
      {
        id: 'net',
        shortEng: 'MM-DiT Dual',
        official: 'MM-DiT Double-Stream + Single-Stream Joint Attention Blocks',
        name: 'MM-DiT 双流骨干',
        shape: '19双+38单层 (Flux)',
        params: '~12B',
        tone: '#d4735e',
        formula: String.raw`[O_i;\,O_t] = \operatorname{Softmax}\!\left(\frac{[Q_i;Q_t][K_i;K_t]^\top}{\sqrt{d}}\right)[V_i;\,V_t]`,
        paramMath: 'Flux.1-dev ≈ 12B 参（SD3 Medium ≈ 2B）',
        calc: '图像与文字拼在一起双向互看，各自保留独立投影权重。',
        bridge: '就是 5.4 里左下角亮绿的 5×5 双向矩阵！',
      },
      {
        id: 'ode',
        shortEng: 'RectifiedFlow',
        official: 'Rectified Flow Matching ODE Solver (4~28 steps)',
        name: '直线 Flow Matching',
        shape: '4～28 步出图',
        params: '0',
        tone: '#52d1a0',
        formula: String.raw`x_{t+\Delta t} = x_t + \Delta t \cdot v_\theta(x_t, t, H_{\text{txt}})`,
        paramMath: '0 额外参数（蒸馏版 Schnell 仅需 4 步！）',
        calc: '用 OT-直线流训练，大幅削减采样步数。',
        bridge: '把 5.3 的直线加速度带进了百亿级大模型。',
      },
    ],
  },
};

const DIT_XL2_LEDGER = [
  { mod: 'PatchEmbed + tEmbed + yEmbed', expr: '19,584 + 1,624,320 + 1,153,152', count: '2,797,056', pct: '0.41%', tone: '#7ab3f8' },
  { mod: '28× Self-Attention (16H, D=1152)', expr: '28 × 4×(1152² + 1152)', count: '148,764,672', pct: '22.04%', tone: '#d4735e' },
  { mod: '28× MLP (1152→4608→1152, GELU)', expr: '28 × 10,622,592', count: '297,432,576', pct: '44.07%', tone: '#52d1a0' },
  { mod: '28× adaLN-Zero Modulation (D→6D)', expr: '28 × (1152×6912 + 6912)', count: '223,147,008', pct: '33.07%', tone: '#eab354' },
  { mod: 'FinalLayer (adaLN 2D + Linear→32)', expr: '2,656,512 + 36,896', count: '2,693,408', pct: '0.40%', tone: '#b497f8' },
];

const DIT_FAMILY = [
  { name: '2D 流场实验 (本页)', lat: '2D 坐标', arch: '3L MLP', size: '3×28', path: 'DDPM / Flow', steps: '2~20', total: '1,066', hi: false },
  { name: 'DiT-XL/2 (Meta)', lat: '32²×4', arch: 'DiT (adaLN)', size: '28L · D=1152', path: 'DDPM', steps: '20~250', total: '674.8M', hi: true },
  { name: 'SD 3 Medium', lat: '128²×16', arch: 'MM-DiT', size: '24L · D=1536', path: 'Flow Match', steps: '20~28', total: '~2B', hi: false },
  { name: 'Flux.1-dev', lat: '128²×16', arch: 'MM-DiT 混合', size: '19双+38单', path: 'Flow Match', steps: '20~28', total: '~12B', hi: true },
  { name: 'Sora / Wan-2.1 (3D)', lat: 'T×H×W×16', arch: '3D DiT', size: '30~40L', path: 'Flow Match', steps: '20~50', total: '1.3B~14B', hi: false },
];

export default function DitScaleStep() {
  const uid = useId().replace(/:/g, '');
  const arId = `${uid}-ar`;
  const [scale, setScale] = useState('flux');
  const [selId, setSelId] = useState('net');

  const spec = SPECS[scale];
  const active = spec.blocks.find((b) => b.id === selId) || spec.blocks[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="editorial-callout">
        <strong>一秒打通 2D 流场与 Flux / Sora：</strong>
        把 <strong>ViT 的 Patchify + adaLN-Zero 调音台 + Flow Matching 直线流 + MM-DiT 双流互看</strong> 叠在一起，就是当今最强的文生图与视频生成大模型家族！
      </div>

      <div className="panel-box">
        <div className="panel-label">
          <span>{`${spec.name} · 4 模块对照`}</span>
          <span className="mono" style={{ color: 'var(--w-color)' }}>{`总参数 ≈ ${spec.total}`}</span>
        </div>

        <div className="sub-toolbar" style={{ marginBottom: 10 }}>
          <button type="button" className={`seg-btn ${scale === 'tiny' ? 'active' : ''}`} onClick={() => setScale('tiny')}>2D 流场小实验</button>
          <button type="button" className={`seg-btn ${scale === 'ditxl' ? 'active' : ''}`} onClick={() => setScale('ditxl')}>DiT-XL/2 (675M)</button>
          <button type="button" className={`seg-btn ${scale === 'flux' ? 'active' : ''}`} onClick={() => setScale('flux')}>SD3 / Flux (8B~12B)</button>
        </div>

        <div className="svg-wrap wide-scroll">
          <svg viewBox="0 0 740 146" role="img" aria-label="2D 流场与 DiT-XL、Flux 4 模块对照">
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
                  <text x={x + 12} y="60" fill="#f2efe9" fontSize="11.5" fontWeight="600">{b.name}</text>
                  <text x={x + 12} y="84" fill="#a19f9a" fontSize="9.4" fontFamily="monospace">{b.shape}</text>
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
            background: '#0b0b0c',
            border: `1px solid ${active.tone}55`,
          }}
        >
          <div className="mono" style={{ fontSize: '0.74rem', color: active.tone, marginBottom: 6 }}>
            {`正式模块名：${active.official}`}
          </div>
          <MathTex display tex={active.formula} />
          <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: 4 }}>
            {`参数推导：${active.paramMath}`}
          </div>
        </div>

        <div className="stage-grid-2" style={{ marginTop: 8 }}>
          <div style={{ background: '#0b0b0c', border: '1px solid var(--border)', padding: 12 }}>
            <div className="mono" style={{ fontSize: '0.76rem', color: active.tone, marginBottom: 4 }}>{`① 这一块怎么算（${active.name}）`}</div>
            <div style={{ fontSize: '0.86rem', color: 'var(--ink-muted)', lineHeight: 1.7 }}>{active.calc}</div>
          </div>
          <div style={{ background: '#0b0b0c', border: '1px solid var(--ok-border)', padding: 12 }}>
            <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--ok-color)', marginBottom: 4 }}>② 和前面小实验的对应关系</div>
            <div style={{ fontSize: '0.86rem', color: 'var(--ink-muted)', lineHeight: 1.7 }}>{active.bridge}</div>
          </div>
        </div>
      </div>

      <MathDeepDive
        title="逐步数学式解析：DiT + Flow 4 步全链路、DiT-XL/2 675M 精确账本与旗舰家族表"
        badge="1,066 参 vs 674,834,720 参"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            全貌总式：
            <MathTex tex={String.raw`\operatorname{Patchify} \to \operatorname{adaLN\text{-}Zero} \to \mathcal{L}_{\text{FM}} \to \operatorname{Euler\ ODE}`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            下方完整保留 Peebles &amp; Xie (ICCV 2023) 官方逐项参数账本与 Flux / Sora 规格对照。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={4}
            title="潜空间切块与位置编码"
            tone="#7ab3f8"
            shapeTex={String.raw`z_0 \in \mathbb{R}^{N\times D}`}
            tex={String.raw`z_0 = \operatorname{Patchify}_p(\operatorname{Enc}(X)) + E_{\text{pos}}`}
            summary="用 VAE 把像素图压成紧凑潜图，再按步长 p 切成 N 个等宽 Token，叠加 2D（或 3D 时空）位置编码。"
          >
            <FormulaDetailFold tag="小实验对照" title="2D 坐标实验和 Flux 16ch 潜空间差在哪里？" tone="#7ab3f8">
              <p>
                本页小实验直接把 2D 坐标 <MathTex tex={String.raw`x_t \in \mathbb{R}^2`} /> 当作潜空间；DiT-XL/2 用 <code>32²×4</code> 潜图切成 <code>256</code> 块；Flux.1-dev 则升级为 <code>128²×16</code>（通道数翻 4 倍）并切成 <code>4,096</code> 块以支持 1024×1024 高清大图。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：等宽潜空间 Token 序列"
            to="下一步要注入：当前时间步 t 与语义条件 c"
          >
            DiT 用零初始化的 6 旋钮自适应层归一化把时间步与条件送进每一个 Transformer 积木。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={4}
            title="adaLN-Zero 6 旋钮调音"
            tone="#eab354"
            shapeTex={String.raw`\in \mathbb{R}^{6D}`}
            tex={String.raw`\begin{aligned}
(\gamma_1,\beta_1,\alpha_1,\;\gamma_2,\beta_2,\alpha_2)
  &= \operatorname{Linear}\!\big(\operatorname{SiLU}(t_{\text{emb}} + c_{\text{emb}})\big)
\end{aligned}`}
            summary="28 层每层各自配一套 Linear(1152→6912) 调音台，第 0 步权重全置 0 保证恒等起步；在 DiT-XL/2 中这一模块独自占去总参数的 33.07%！"
          >
            <FormulaDetailFold tag="工业实账亮点" title="为何 adaLN-Zero 参数量比全部自注意力还大？" tone="#eab354">
              <p>
                单层 <code>1152×6912 + 6912 = 7,969,536</code> 参，乘上 28 层等于 <strong>223,147,008 参（33.07%）</strong>，而 28 层自注意力合计仅 <strong>148,764,672 参（22.04%）</strong>。它几乎不增加随序列长度平方增长的注意力 FLOPs，却极大提升了条件注入能力。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：带时间条件的 DiT 骨干网络 v_θ"
            to="下一步要做：用直线流目标完成高效训练"
          >
            相比老一代弯曲 DDPM，现代旗舰（SD3 / Flux / Wan-2.1）普遍切向了零曲率的 Flow Matching 速度场目标。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={4}
            title="Flow Matching 直线速度场训练"
            tone="#b497f8"
            shapeTex={String.raw`v^* = x_1 - x_0`}
            tex={String.raw`\begin{aligned}
\mathcal{L}_{\text{FM}} &= \mathbb{E}\Big[\big\|v_\theta\big((1-t)x_0 + t x_1,\, t,\, c\big) \\
&\qquad\quad - (x_1 - x_0)\big\|^2\Big]
\end{aligned}`}
            summary="直接在纯噪声 x₀ 与真实潜图 x₁ 的直线插值点上回归恒定速度向量 x₁ − x₀，无需繁琐方差日程推导。"
          >
            <FormulaDetailFold tag="多模态扩展" title="从单模态类别 DiT-XL 到双流 MM-DiT（SD3 / Flux）" tone="#b497f8">
              <p>
                DiT-XL/2 的条件 <code>c</code> 只是一个 1,000 类 ImageNet 标签 ID；SD3 与 Flux 把它升级为 <strong>CLIP-L + T5-XXL</strong> 双文本塔，并在骨干内用 MM-DiT 拼接图文双流做联合双向注意力。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：指向清晰图的速度场 v_θ"
            to="下一步要做：欧拉 ODE 步进采样并 VAE 解码"
          >
            推理时沿直线方向走 4～28 个欧拉大步即可抵达干净潜特征，再由 VAE Decoder 还原成最终高清图像或视频。
          </FormulaBridge>

          <FormulaStepCard
            step={4}
            total={4}
            title="欧拉步进采样与潜空间解码"
            tone="#63d48c"
            shapeTex={String.raw`\Delta t = 1/\text{NFE}`}
            tex={String.raw`\begin{aligned}
x_{t+\Delta t} &= x_t + \Delta t \cdot v_\theta(x_t, t, c) \\
\hat{X} &= \operatorname{Dec}(x_1)
\end{aligned}`}
            summary="仅需少量 ODE 采样步（蒸馏版 Schnell 甚至只需 4 步）即可直达终点潜图 x₁，最后经 VAE 解码输出像素画面。"
          >
            <FormulaDetailFold tag="参数量跨度" title="1,066 参小实验与 674,834,720 参 DiT-XL/2 相差 63 万倍，本质一样吗？" tone="#63d48c">
              <p>
                数学骨架完全一致：输入潜坐标与时间步编码 → 网络输出速度场 → 欧拉步进直达终点。63 万倍的差距只来自把 2D 点换成了 <code>32²×4</code> 潜图像块、把 3 层 28 宽 MLP 换成了 28 层 <code>D=1,152</code> 的 Transformer 与 adaLN-Zero 调音台。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>

        <div className="mono" style={{ fontSize: '0.84rem', color: 'var(--ink)', margin: '18px 0 6px' }}>
          ② DiT-XL/2（674,834,720 参，对齐 Peebles &amp; Xie ICCV 2023 官方实现）精确逐项账本
        </div>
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
              {DIT_XL2_LEDGER.map((row) => (
                <tr key={row.mod}>
                  <td style={{ color: row.tone, whiteSpace: 'nowrap' }}>{row.mod}</td>
                  <td className="mono">{row.expr}</td>
                  <td className="mono" style={{ textAlign: 'right' }}>{row.count}</td>
                  <td className="mono" style={{ textAlign: 'right' }}>{row.pct}</td>
                </tr>
              ))}
              <tr style={{ background: 'rgba(82,209,160,0.08)', fontWeight: 700 }}>
                <td style={{ color: '#52d1a0' }}>总计（adaLN-Zero 调音台独自吃掉 33.1%！）</td>
                <td className="mono" style={{ color: '#52d1a0' }}>28×Block = 669,344,256 (99.19%)</td>
                <td className="mono" style={{ textAlign: 'right', color: '#52d1a0' }}>674,834,720</td>
                <td className="mono" style={{ textAlign: 'right', color: '#52d1a0' }}>100.00%</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mono" style={{ fontSize: '0.84rem', color: 'var(--ink)', margin: '14px 0 6px' }}>
          ③ DiT / Flow 旗舰家族规格速查表
        </div>
        <div className="attn-matrix-scroll">
          <table className="vlm-compare-table" style={{ fontSize: '0.78rem', textAlign: 'center' }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left' }}>模型</th>
                <th>潜空间</th>
                <th>骨干类型</th>
                <th>深度×宽度</th>
                <th>路径</th>
                <th>常用步数</th>
                <th style={{ textAlign: 'right' }}>总参数</th>
              </tr>
            </thead>
            <tbody>
              {DIT_FAMILY.map((m) => (
                <tr key={m.name} style={m.hi ? { background: 'rgba(234,179,84,0.08)', fontWeight: 600 } : undefined}>
                  <td style={{ textAlign: 'left', color: m.hi ? '#eab354' : '#f2efe9', whiteSpace: 'nowrap' }}>{m.name}</td>
                  <td className="mono">{m.lat}</td>
                  <td className="mono">{m.arch}</td>
                  <td className="mono">{m.size}</td>
                  <td className="mono">{m.path}</td>
                  <td className="mono">{m.steps}</td>
                  <td className="mono" style={{ textAlign: 'right', color: m.hi ? '#eab354' : undefined }}>{m.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </MathDeepDive>

      <div className="insight-note">
        <strong>最后一章预告：</strong>现在我们手握“超级看图脑 VLM（第 3 章）”和“超级画画脑 DiT/Flow（第 5 章）”两套顶尖大脑。第 6 章回答终极问题——<strong>能不能把“看懂”和“画出来”塞进同一颗 Transformer 大脑里？</strong>
      </div>
    </div>
  );
}
