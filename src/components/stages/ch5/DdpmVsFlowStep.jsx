import { useId, useMemo, useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import DitFormulaLadder from './DitFormulaLadder.jsx';
import PixelGrid from '../../PixelGrid.jsx';
import ditData from '../../../data/trained/ch5_dit_flow.json';
import ch4Data from '../../../data/trained/ch4_diffusion_vae.json';
import { runCh4Decode2D, runCh5DdpmPath, runCh5Field, runCh5FlowPath, vec64ToRgbGrid } from '../../../utils/demoInference.js';

function ptSvg(p) {
  return [135 + p[0] * 42, 92 - p[1] * 42];
}

function meanDistToModes(pts, modes) {
  return (
    pts.reduce((sum, p) => {
      const da = Math.hypot(p[0] - modes.a[0], p[1] - modes.a[1]);
      const db = Math.hypot(p[0] - modes.b[0], p[1] - modes.b[1]);
      return sum + Math.min(da, db);
    }, 0) / pts.length
  );
}

// Map Ch5 mode coordinates (±0.9, ∓0.8) onto Ch4 CatDecoder2D modes (±0.75, ∓0.65)
function decodeCh5Pt(pt) {
  return vec64ToRgbGrid(runCh4Decode2D(ch4Data.catDecoder.weights, [pt[0] * 0.83, pt[1] * 0.81]));
}

export default function DdpmVsFlowStep({ nfe, setNfe }) {
  const uid = useId().replace(/:/g, '');
  const arR = `${uid}-r`;
  const arG = `${uid}-g`;
  const [pairing, setPairing] = useState('ot'); // 'rand' | 'ot'

  const ddpmPaths = useMemo(
    () => ditData.initParticles.slice(0, 16).map((z) => runCh5DdpmPath(ditData.ddpm.weights, z, nfe)),
    [nfe],
  );
  const flowPaths = useMemo(
    () => ditData.initParticles.slice(0, 16).map((z) => runCh5FlowPath(ditData.flow.weights, z, nfe)),
    [nfe],
  );

  const ddpmErr = useMemo(() => meanDistToModes(ddpmPaths.map((p) => p[p.length - 1]), ditData.modes), [ddpmPaths]);
  const flowErr = useMemo(() => meanDistToModes(flowPaths.map((p) => p[p.length - 1]), ditData.modes), [flowPaths]);

  const ddpmEnd0 = ddpmPaths[0][ddpmPaths[0].length - 1];
  const flowEnd0 = flowPaths[0][flowPaths[0].length - 1];
  const ddpmCat = useMemo(() => decodeCh5Pt(ddpmEnd0), [ddpmEnd0]);
  const flowCat = useMemo(() => decodeCh5Pt(flowEnd0), [flowEnd0]);

  // Live first-step Euler arithmetic check on focal particle #0
  const flowZ0 = flowPaths[0][0];
  const flowDt = 1 / nfe;
  const flowV0 = useMemo(() => runCh5Field(ditData.flow.weights, flowZ0, 0), [flowZ0]);
  const flowX1 = flowPaths[0][1];

  const renderPanel = (title, color, paths, err, markerId, catGrid) => {
    const focus = paths[0];
    const startPt = ptSvg(focus[0]);
    const endPt = ptSvg(focus[focus.length - 1]);
    const clipId = `${markerId}-clip`;
    // Keep start/end text cleanly offset with zero overlap
    const endLabelOffsetX = endPt[0] > 210 ? -16 : 12;
    const endLabelOffsetY = endPt[1] < 28 ? 14 : -8;
    const startLabelOffsetX = startPt[0] > 210 ? -16 : 10;
    const startLabelOffsetY = startPt[1] > 152 ? -10 : 13;

    return (
      <div className="panel-box">
        <div className="panel-label">
          <span style={{ color }}>{title}</span>
          <span className="mono" style={{ color }}>{`误差=${err.toFixed(2)}`}</span>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
          <div className="svg-wrap" style={{ flex: 1, minWidth: 210 }}>
            <svg viewBox="0 0 270 198" role="img" aria-label={title}>
              <defs>
                <marker id={markerId} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse">
                  <path d="M0,1 L7,4 L0,7 z" fill={color} />
                </marker>
                <clipPath id={clipId}>
                  <rect x="10" y="10" width="250" height="164" />
                </clipPath>
              </defs>
              <rect x="8" y="8" width="254" height="168" fill="#0b0b0c" stroke="rgba(255,255,255,0.08)" />
              <g clipPath={`url(#${clipId})`}>
                <circle cx={ptSvg(ditData.modes.a)[0]} cy={ptSvg(ditData.modes.a)[1]} r="12" fill="rgba(99,212,140,0.16)" stroke="#63d48c" strokeDasharray="3 2" />
                <text x={ptSvg(ditData.modes.a)[0]} y={ptSvg(ditData.modes.a)[1] - 16} textAnchor="middle" fill="#63d48c" fontSize="8">目标 A</text>
                <circle cx={ptSvg(ditData.modes.b)[0]} cy={ptSvg(ditData.modes.b)[1]} r="12" fill="rgba(122,179,248,0.16)" stroke="#7ab3f8" strokeDasharray="3 2" />
                <text x={ptSvg(ditData.modes.b)[0]} y={ptSvg(ditData.modes.b)[1] - 16} textAnchor="middle" fill="#7ab3f8" fontSize="8">目标 B</text>

                {paths.slice(1).map((p, i) => (
                  <polyline key={i} points={p.map((pt) => ptSvg(pt).join(',')).join(' ')} fill="none" stroke={color} strokeWidth="0.9" opacity="0.28" />
                ))}
                {paths.slice(1).map((p, i) => {
                  const [x, y] = ptSvg(p[p.length - 1]);
                  return <circle key={i} cx={x} cy={y} r="2.3" fill={color} opacity="0.6" />;
                })}

                {/* Bold focal particle #0 with crisp small intermediate dots and ONLY 起/终 labels (zero overlap!) */}
                <polyline points={focus.map((pt) => ptSvg(pt).join(',')).join(' ')} fill="none" stroke="#f2efe9" strokeWidth="2.2" markerEnd={`url(#${markerId})`} />
                {focus.slice(1, -1).map((pt, wi) => {
                  const [wx, wy] = ptSvg(pt);
                  return <circle key={wi} cx={wx} cy={wy} r="2.3" fill={color} stroke="#0b0b0c" strokeWidth="0.7" />;
                })}
                <circle cx={startPt[0]} cy={startPt[1]} r="4.2" fill="#eab354" stroke="#0b0b0c" strokeWidth="1" />
                <circle cx={endPt[0]} cy={endPt[1]} r="4.2" fill={color} stroke="#f2efe9" strokeWidth="1" />
                <text x={Math.max(20, Math.min(246, startPt[0] + startLabelOffsetX))} y={Math.max(20, Math.min(166, startPt[1] + startLabelOffsetY))} fill="#eab354" fontSize="8.8" fontFamily="monospace" fontWeight="700">起</text>
                <text x={Math.max(20, Math.min(246, endPt[0] + endLabelOffsetX))} y={Math.max(20, Math.min(166, endPt[1] + endLabelOffsetY))} fill="#f2efe9" fontSize="8.8" fontFamily="monospace" fontWeight="700">终</text>
              </g>
              <text x="135" y="190" textAnchor="middle" fill="#8a8884" fontSize="8" fontFamily="monospace">白粗线 = 重点追踪粒子（黄点起 → 彩色终）</text>
            </svg>
          </div>
          <div style={{ padding: 5, background: '#070708', border: `1.5px solid ${color}` }}>
            <PixelGrid grid={catGrid} size="xs" label={`${nfe} 步解码`} />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div>
      <DitFormulaLadder activeStage={3} />

      <div className="editorial-callout" style={{ marginBottom: 10 }}>
        <strong>白话理解「直线流匹配（Flow Matching）」：</strong>
        把画图想象成开车导航——随机噪声是起点，清晰猫图是终点。
        传统 <strong>DDPM（弯路扩散）</strong>的路弯弯曲曲，走太少步容易拐飞；
        <strong>Flow Matching（直线流）</strong>直接沿着直线匀速前进，只算 <strong>2～4 步</strong>也能稳稳命中清晰猫！
      </div>

      <div className="sub-toolbar" style={{ alignItems: 'center' }}>
        <span className="mono" style={{ fontSize: 11, color: 'var(--ink-subtle)' }}>采样步数（调用模型几次）：</span>
        {[2, 4, 8, 20].map((v) => (
          <button key={v} type="button" className={`seg-btn ${nfe === v ? 'active' : ''}`} onClick={() => setNfe(v)}>{`${v} 步`}</button>
        ))}
      </div>

      <div className="stage-grid-2">
        {renderPanel('传统弯路扩散 (DDPM)', '#d4735e', ddpmPaths, ddpmErr, arR, ddpmCat)}
        {renderPanel('直线流匹配 (Flow Matching)', '#63d48c', flowPaths, flowErr, arG, flowCat)}
      </div>

      <div className="insight-note" style={{ marginTop: 10 }}>
        {`两套模型参数量完全一样（各 ${ditData.metrics.paramsEach} 参），都在浏览器里真跑！只走 2 步时 Flow 误差 ${ditData.metrics.flowErr2.toFixed(2)}（解出清晰猫），DDPM 误差 ${ditData.metrics.ddpmErr2.toFixed(2)}（偏离糊图）。`}
      </div>

      {/* Interactive Mini Demo: Random crossing vs OT straight non-crossing pairing */}
      <div className="panel-box" style={{ marginTop: 12 }}>
        <div className="panel-label">
          <span>加赠直觉小实验：为什么“拉直线”还要配对（OT 就近配对）？</span>
          <div className="mode-switch-pill">
            <button type="button" className={pairing === 'rand' ? 'active' : ''} onClick={() => setPairing('rand')}>随机乱配（打架交叉）</button>
            <button type="button" className={pairing === 'ot' ? 'active' : ''} onClick={() => setPairing('ot')}>就近配对 OT（不交叉）</button>
          </div>
        </div>
        <div className="stage-grid-2" style={{ alignItems: 'center' }}>
          <div className="svg-wrap">
            <svg viewBox="0 0 320 96" role="img" aria-label="随机配对交叉 vs OT 就近配对">
              {[0, 1, 2, 3].map((i) => {
                const x1 = 44;
                const y1 = 16 + i * 21;
                const dstIdx = pairing === 'ot' ? i : [3, 2, 0, 1][i];
                const x2 = 276;
                const y2 = 16 + dstIdx * 21;
                return (
                  <g key={i}>
                    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={pairing === 'ot' ? '#63d48c' : '#d4735e'} strokeWidth="2" opacity="0.85" />
                    <circle cx={x1} cy={y1} r="4.5" fill="#eab354" />
                    <circle cx={x2} cy={y2} r="4.5" fill="#7ab3f8" />
                  </g>
                );
              })}
              {pairing === 'rand' && (
                <text x="160" y="90" textAnchor="middle" fill="#d4735e" fontSize="8.8" fontFamily="monospace">路线半空十字相撞 → 网络被迫又猜平均！</text>
              )}
              {pairing === 'ot' && (
                <text x="160" y="90" textAnchor="middle" fill="#63d48c" fontSize="8.8" fontFamily="monospace">就近连线互不干扰 → 2～4 步稳稳直达终点 ✓</text>
              )}
            </svg>
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', lineHeight: 1.68 }}>
            如果随机把左上噪声配给右下图片、左下噪声配给右上图片，两条路线就会在半空迎面相撞！<strong>OT（Optimal Transport，最优传输）</strong>按距离最近的原则配对，路不交叉，模型才敢大胆走直线大跨步。
          </div>
        </div>
      </div>

      <MathDeepDive
        title="逐步数学式解析：直线插值速度场 → Flow 回归损失 → 欧拉步进实算"
        badge={`v* = x₁ − x₀ · ${ditData.metrics.paramsEach.toLocaleString()} 参同场竞速`}
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            全貌总式：
            <MathTex tex={String.raw`x_t = (1-t)x_0 + t x_1, \qquad v^* = x_1 - x_0`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            切换上方采样步数（2 / 4 / 8 / 20 步），实时更新粒子 #0 的第 1 步欧拉代入算式。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={3}
            title="直线插值路径 vs 传统 DDPM 弯路"
            tone="#7ab3f8"
            shapeTex={String.raw`t \in [0,1],\ x_t \in \mathbb{R}^2`}
            tex={String.raw`\begin{aligned}
\text{Flow:}\quad x_t &= (1-t)x_0 + t x_1 \\
u_t &= \frac{\mathrm{d}x_t}{\mathrm{d}t} = x_1 - x_0 \\
\text{DDPM:}\quad x_t &= \sqrt{\bar{\alpha}_t}\,x_{\text{data}} + \sqrt{1-\bar{\alpha}_t}\,\varepsilon
\end{aligned}`}
            summary="Flow Matching 用 t=0 纯噪声到 t=1 清晰图的匀速直线连接两端，真实速度全程恒定（零曲率）；而 DDPM 使用带平方根的非线性日程，路径天然弯曲，步长稍大就会偏航拐飞。"
            liveStrip={
              <>
                <span style={{ color: '#eab354', fontWeight: 600 }}>追踪粒子 #0：</span>
                <MathTex tex={String.raw`x_0 = \begin{bmatrix} ${flowZ0[0].toFixed(3)} & ${flowZ0[1].toFixed(3)} \end{bmatrix}, \qquad \Delta t = \frac{1}{${nfe}} = ${flowDt.toFixed(3)}`} />
              </>
            }
          >
            <FormulaDetailFold tag="符号释义 & OT 配对" title="x₀/x₁ 分别是啥？为什么还要 OT 最优传输配对？" tone="#7ab3f8">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#eab354' }}>
                    <MathTex tex="x_0" />（纯噪起点）& <MathTex tex="x_1" />（清晰终点）
                  </div>
                  在 Flow 约定里 <MathTex tex="t=0" /> 是高斯随机噪声，<MathTex tex="t=1" /> 是真实数据样本；求导得到 <MathTex tex={String.raw`u_t = \mathrm{d}x_t/\mathrm{d}t = x_1 - x_0`} />，和 <MathTex tex="t" /> 完全无关，是一条笔直匀速的箭头。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#63d48c' }}>
                    为何 OT 就近配对消除撞车？
                  </div>
                  如果随机乱配，多条直线会在半空十字相交。同一个交叉点 <MathTex tex="x_t" /> 收到互相冲突的目标速度，MSE 损失会逼迫网络输出「两者的平均方向」，轨迹重新变弯！OT 就近配对让直线互不交叉，大跨步才稳。
                </div>
              </div>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：直线路径上恒定的真实速度 u_t = x₁ − x₀"
            to="下一步要做：用神经网络 v_θ 直接拟合这个速度场"
          >
            真实速度目标 <MathTex tex={String.raw`x_1 - x_0`} /> 已经写在明面上，训练目标不再需要复杂的变分下界推导——直接做最干净的均方误差（MSE）回归。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={3}
            title="回归恒定速度场的训练损失"
            tone="#b497f8"
            shapeTex={String.raw`v_\theta:\ \mathbb{R}^{6} \to \mathbb{R}^{2}`}
            tex={String.raw`\mathcal{L}_{\text{FM}}(\theta) = \mathbb{E}_{t,\,x_0,\,x_1}\!\left[\big\|v_\theta(x_t, t) - (x_1 - x_0)\big\|^2\right]`}
            summary="随机抽取时刻 t、起点噪声 x₀ 与目标数据 x₁，算出中间点 x_t 后喂给模型预测速度向量 v_θ(x_t, t)，用平方误差直接逼近终点减去起点的恒定方向。"
            liveStrip={
              <>
                <span style={{ color: '#b497f8', fontWeight: 600 }}>公平同场竞速：</span>
                两套模型结构完全相同（<MathTex tex={String.raw`6 \to 28 \to 28 \to 2`} />），各{' '}
                <strong>{`${ditData.metrics.paramsEach.toLocaleString()} 参`}</strong>
              </>
            }
          >
            <FormulaDetailFold tag="对比 DDPM 损失" title="为什么参数一模一样，只换训练目标就能少走好几倍步数？" tone="#b497f8">
              <p>
                本页里的 DDPM 与 Flow 两个模型连层数、隐藏维度和激活函数都分毫不差（都是 <code>{`${ditData.metrics.paramsEach.toLocaleString()}`}</code> 个参数）。DDPM 的预测目标会随噪声日程不断拐弯；而 Flow Matching 的目标 <MathTex tex={String.raw`v^* = x_1 - x_0`} /> 处处平直，同样容量的网络可以把表达能力全花在「精准指路」上。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：训练好的直线速度场 v_θ(x_t, t)"
            to="下一步要做：用欧拉前向法大步走到清晰终点"
          >
            有了指路速度场，画图就只剩下小学物理的「新位置 = 旧位置 + 时间 × 速度」。下面用粒子 #0 现场验算第 1 步。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={3}
            title="前向欧拉步进采样（NFE 步直达）"
            tone="#63d48c"
            shapeTex={String.raw`\Delta t = \frac{1}{\text{NFE}}`}
            tex={String.raw`\begin{aligned}
x_{t + \Delta t} &= x_t + \Delta t \cdot v_\theta(x_t, t) \\
\Delta t &= \frac{1}{\text{NFE}}
\end{aligned}`}
            summary="从 t=0 的纯噪声出发，每步调用一次模型算出当前方向 v_θ，乘上步长 Δt = 1/NFE 向前挪动，重复 NFE 步后送进第 4 章解码器还原图像。"
            liveStrip={
              <>
                <span style={{ color: '#63d48c', fontWeight: 600 }}>{`当前 NFE = ${nfe} 步平均误差：`}</span>
                Flow = <strong>{flowErr.toFixed(3)}</strong> vs DDPM = <strong>{ddpmErr.toFixed(3)}</strong>
                {' （2 步基准实测：Flow '}
                <MathTex tex={`${ditData.metrics.flowErr2.toFixed(2)}`} />
                {' vs DDPM '}
                <MathTex tex={`${ditData.metrics.ddpmErr2.toFixed(2)}`} />
                {'）'}
              </>
            }
          >
            <FormulaDetailFold tag="实时手算验算" title={`展开粒子 #0 第 1 步欧拉更新（NFE = ${nfe}）完整代入算式`} tone="#63d48c">
              <MathTex
                display
                tex={String.raw`\begin{aligned}
v_\theta(x_0, 0) &= \begin{bmatrix} ${flowV0[0].toFixed(3)} & ${flowV0[1].toFixed(3)} \end{bmatrix} \\
x_1 &= \begin{bmatrix} ${flowZ0[0].toFixed(3)} & ${flowZ0[1].toFixed(3)} \end{bmatrix}
  + ${flowDt.toFixed(3)} \cdot \begin{bmatrix} ${flowV0[0].toFixed(3)} & ${flowV0[1].toFixed(3)} \end{bmatrix} \\
  &= \begin{bmatrix} ${flowX1[0].toFixed(3)} & ${flowX1[1].toFixed(3)} \end{bmatrix}
\end{aligned}`}
              />
              <p>
                因为直线的一阶欧拉近似<strong>误差几乎为零</strong>，即使把 <MathTex tex="NFE" /> 砍到 <code>2</code> 步（每次跨出半张图的距离 <MathTex tex={String.raw`\Delta t = 0.5`} />），Flow 依然能稳稳扎进目标圈里。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="panel-box" style={{ marginTop: 12 }}>
        <div className="panel-label">
          <span>DDPM 曲线扩散 vs Flow Matching 直线流 原理对照表</span>
          <span className="mono" style={{ color: 'var(--ok-color)' }}>同参 1,066 实测对比</span>
        </div>
        <div className="attn-matrix-scroll">
          <table className="vlm-compare-table" style={{ fontSize: '0.8rem' }}>
            <thead>
              <tr>
                <th>对比维度</th>
                <th style={{ color: '#eab354' }}>DDPM 扩散路径</th>
                <th style={{ color: '#63d48c' }}>Flow Matching（Rectified Flow）</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>插值路径构造</td>
                <td>三角/线性退火加噪曲线 <MathTex tex={String.raw`\sqrt{\bar\alpha_t}x_0 + \sqrt{1-\bar\alpha_t}\varepsilon`} /></td>
                <td>线性直线插值 <MathTex tex={String.raw`(1-t)x_0 + t x_1`} /></td>
              </tr>
              <tr>
                <td>网络预测目标</td>
                <td>预测噪声 <MathTex tex="\varepsilon_\theta(x_t, t)" />（方向随 t 持续拐弯）</td>
                <td>预测恒定速度 <MathTex tex={String.raw`v_\theta(x_t, t) \approx x_1 - x_0`} /></td>
              </tr>
              <tr>
                <td>少步采样表现</td>
                <td>NFE=2 时曲率误差大，粒子易散落圈外</td>
                <td>直线一阶欧拉误差极小，2～8 步即可稳稳落圈</td>
              </tr>
              <tr>
                <td>代表模型</td>
                <td>DDPM · SD 1.5 · SDXL</td>
                <td>SD 3 · Flux · Sora / Wan 系列</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">符号速记：x₀、x₁、v_θ、NFE 分别指什么？</div>
          <MathTex tex="x_0" /> 是起点纯噪声，<MathTex tex="x_1" /> 是终点清晰样本，<MathTex tex="x_t" /> 是时刻 <MathTex tex="t\in[0,1]" /> 的中间点；<MathTex tex="v_\theta" /> 是网络预测的前进速度向量，<code>NFE</code>（Number of Function Evaluations）就是推理时一共调用几次模型。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">为什么拉直路径能省下十倍步数？</div>
          如果目标轨迹是一条 S 形山路，步子迈太大一脚就冲下悬崖；一旦拉成笔直的索道，哪怕每步跨出半张图的距离（<code>NFE = 2, Δt = 0.5</code>），前进方向也不会偏航。
        </div>
      </div>
    </div>
  );
}
