import { useEffect, useId, useMemo, useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import DiffusionFormulaLadder from './DiffusionFormulaLadder.jsx';
import PixelGrid from '../../PixelGrid.jsx';
import diffData from '../../../data/trained/ch4_diffusion_vae.json';
import { clamp, cosineAlphaBar, runCh4CfgSample, runCh4Decode2D, runCh4Denoiser, vec64ToRgbGrid } from '../../../utils/demoInference.js';

function ptToSvg(pt, cx = 135, cy = 104, scale = 70) {
  return [cx + pt[0] * scale, cy - pt[1] * scale];
}

export default function RealDenoiseStep({ condClass, setCondClass, denoiseStep, setDenoiseStep }) {
  const uid = useId().replace(/:/g, '');
  const arrowField = `${uid}-af`;
  const arrowNet = `${uid}-an`;
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return undefined;
    const timer = setInterval(() => {
      setDenoiseStep((s) => {
        if (s >= 20) {
          setPlaying(false);
          return 20;
        }
        return s + 1;
      });
    }, 260);
    return () => clearInterval(timer);
  }, [playing, setDenoiseStep]);

  // PURE conditional sampling (cfgW = 1.0) so the single-step readout matches the actual trajectory 100%!
  const paths = useMemo(
    () => diffData.initParticles.map((z) => runCh4CfgSample(diffData.denoiser.weights, z, condClass, 1.0, 20)),
    [condClass],
  );

  const tNormCur = 0.98 - (denoiseStep / 20) * (0.98 - 0.02);
  const cVec = condClass === 0 ? [1, 0, 0] : [0, 1, 0];

  const fieldArrows = useMemo(() => {
    const arr = [];
    for (let gx = -1.2; gx <= 1.21; gx += 0.6) {
      for (let gy = -1.2; gy <= 1.21; gy += 0.6) {
        const eps = runCh4Denoiser(diffData.denoiser.weights, [gx, gy], tNormCur, cVec);
        arr.push({ x: gx, y: gy, dx: -eps[0] * 0.14, dy: -eps[1] * 0.14 });
      }
    }
    return arr;
  }, [condClass, tNormCur]);

  const focusPath = paths[0];
  const stepIdx = Math.min(denoiseStep, 19);
  const tCurStep = 0.98 - (stepIdx / 20) * (0.98 - 0.02);
  const tNxtStep = 0.98 - ((stepIdx + 1) / 20) * (0.98 - 0.02);
  const abCurStep = cosineAlphaBar(tCurStep);
  const abNxtStep = cosineAlphaBar(tNxtStep);
  const sCur = Math.sqrt(abCurStep);
  const nCur = Math.sqrt(1 - abCurStep);
  const sNxt = Math.sqrt(abNxtStep);
  const nNxt = Math.sqrt(1 - abNxtStep);
  const focusCur = focusPath[stepIdx];
  const focusNext = focusPath[stepIdx + 1];
  const focusEps = runCh4Denoiser(diffData.denoiser.weights, focusCur, tCurStep, cVec);
  const focusX0Hat = [
    clamp((focusCur[0] - nCur * focusEps[0]) / sCur, -2.4, 2.4),
    clamp((focusCur[1] - nCur * focusEps[1]) / sCur, -2.4, 2.4),
  ];
  const abCur = cosineAlphaBar(tNormCur);

  // Scheme A: REAL 2D -> 8x8 cat decoder synced live to red focus particle #0!
  const focusPtNow = focusPath[denoiseStep];
  const liveCatGrid = useMemo(
    () => vec64ToRgbGrid(runCh4Decode2D(diffData.catDecoder.weights, focusPtNow)),
    [focusPtNow],
  );

  return (
    <div>
      <DiffusionFormulaLadder activeStage={4} />

      {/* TinyCondDenoiser architecture strip */}
      <div className="panel-box" style={{ marginBottom: 12 }}>
        <div className="panel-label">
          <span>{`TinyCondDenoiser 真实去噪网络（${diffData.metrics.denoiserParams} 参数 · 纯条件 w=1.0）`}</span>
          <span className="mono" style={{ color: 'var(--w-color)' }}>{`t=${tNormCur.toFixed(2)} · ᾱ_t=${abCur.toFixed(2)}`}</span>
        </div>
        <div className="svg-wrap wide-scroll">
          <svg viewBox="0 0 740 68" role="img" aria-label="TinyCondDenoiser 结构图">
            <defs>
              <marker id={arrowNet} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                <path d="M0,0 L6,3 L0,6 z" fill="rgba(255,255,255,0.42)" />
              </marker>
            </defs>
            {[
              { x: 12, w: 196, t: '拼接输入 (9维)', s: '[位置x_t(2), 时间sin/cos(4), 文字(3)]', c: '#7ab3f8' },
              { x: 232, w: 136, t: 'Linear + SiLU', s: '9 → 28', c: '#eab354' },
              { x: 392, w: 136, t: 'Linear + SiLU', s: '28 → 28', c: '#eab354' },
              { x: 552, w: 176, t: '输出预测雪花 ε_θ', s: '28 → 2 维偏移方向', c: '#52d1a0' },
            ].map((b, i, arr) => (
              <g key={b.t}>
                <rect x={b.x} y="10" width={b.w} height="48" fill="#131316" stroke={b.c} strokeWidth="1.2" />
                <text x={b.x + b.w / 2} y="30" textAnchor="middle" fill="#f2efe9" fontSize="9.8">{b.t}</text>
                <text x={b.x + b.w / 2} y="47" textAnchor="middle" fill={b.c} fontSize="8.3" fontFamily="monospace">{b.s}</text>
                {i < arr.length - 1 && (
                  <line x1={b.x + b.w} y1="34" x2={arr[i + 1].x - 2} y2="34" stroke="rgba(255,255,255,0.4)" markerEnd={`url(#${arrowNet})`} />
                )}
              </g>
            ))}
          </svg>
        </div>
      </div>

      <div className="stage-grid-2">
        <div className="panel-box">
          <div className="panel-label"><span>真实 2D 去噪箭头场（红点 #0 = 追踪粒子）</span></div>
          <div className="sub-toolbar">
            <button type="button" className={`seg-btn ${condClass === 0 ? 'active' : ''}`} onClick={() => setCondClass(0)}>提示：朝左猫 (A)</button>
            <button type="button" className={`seg-btn ${condClass === 1 ? 'active' : ''}`} onClick={() => setCondClass(1)}>提示：朝右猫 (B)</button>
          </div>
          <div className="svg-wrap">
            <svg viewBox="0 0 270 212" role="img" aria-label="带箭头的真实 2D 得分场与粒子去噪轨迹">
              <defs>
                <marker id={arrowField} markerWidth="5.5" markerHeight="5.5" refX="4.5" refY="2.75" orient="auto">
                  <path d="M0,0 L5.5,2.75 L0,5.5 z" fill="rgba(234,179,84,0.85)" />
                </marker>
              </defs>
              <rect x="8" y="8" width="254" height="196" fill="#0b0b0c" stroke="rgba(255,255,255,0.08)" />
              <circle cx={ptToSvg([-0.75, 0.65])[0]} cy={ptToSvg([-0.75, 0.65])[1]} r="18" fill="rgba(99,212,140,0.14)" stroke="#63d48c" strokeDasharray="3 3" />
              <text x={ptToSvg([-0.75, 0.65])[0]} y={ptToSvg([-0.75, 0.65])[1] - 22} textAnchor="middle" fill="#63d48c" fontSize="8.4">画法 A · 朝左猫</text>

              <circle cx={ptToSvg([0.75, -0.65])[0]} cy={ptToSvg([0.75, -0.65])[1]} r="18" fill="rgba(122,179,248,0.14)" stroke="#7ab3f8" strokeDasharray="3 3" />
              <text x={ptToSvg([0.75, -0.65])[0]} y={ptToSvg([0.75, -0.65])[1] + 29} textAnchor="middle" fill="#7ab3f8" fontSize="8.4">画法 B · 朝右猫</text>

              {fieldArrows.map((a, i) => {
                const [x1, y1] = ptToSvg([a.x, a.y]);
                const [x2, y2] = ptToSvg([a.x + a.dx, a.y + a.dy]);
                return (
                  <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(234,179,84,0.52)" strokeWidth="1.2" markerEnd={`url(#${arrowField})`} />
                );
              })}

              <polyline
                points={focusPath.slice(0, denoiseStep + 1).map((p) => ptToSvg(p).join(',')).join(' ')}
                fill="none"
                stroke="#d4735e"
                strokeWidth="2.2"
              />

              {paths.map((path, i) => {
                if (i === 0) return null;
                const [px, py] = ptToSvg(path[denoiseStep]);
                return <circle key={i} cx={px} cy={py} r="2.8" fill={condClass === 0 ? '#63d48c' : '#7ab3f8'} opacity="0.82" />;
              })}

              <circle cx={ptToSvg(focusPtNow)[0]} cy={ptToSvg(focusPtNow)[1]} r="5" fill="#d4735e" stroke="#f2efe9" strokeWidth="1.5" />
            </svg>
          </div>
        </div>

        <div className="panel-box">
          <div className="panel-label"><span>实时解码红点 #0 → 8×8 画面进化</span></div>
          <div className="sub-toolbar" style={{ marginBottom: 8 }}>
            <button
              type="button"
              className={`seg-btn ${playing ? 'active' : ''}`}
              onClick={() => {
                if (!playing && denoiseStep >= 20) setDenoiseStep(0);
                setPlaying((p) => !p);
              }}
            >
              {playing ? '⏸ 暂停去噪' : '▶ 自动播放 (0→20)'}
            </button>
            <button type="button" className="seg-btn" onClick={() => { setPlaying(false); setDenoiseStep(0); }}>重置</button>
          </div>
          <div className="vlm-slider-row" style={{ marginBottom: 10 }}>
            <span className="mono">{`步数 ${denoiseStep} / 20`}</span>
            <input
              type="range"
              min={0}
              max={20}
              step={1}
              value={denoiseStep}
              onChange={(e) => {
                setPlaying(false);
                setDenoiseStep(Number(e.target.value));
              }}
            />
          </div>

          {/* Live 8x8 decoded cat + single-step readout */}
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', marginBottom: 10 }}>
            <div style={{ padding: 6, background: '#070708', border: '1.5px solid #d4735e' }}>
              <PixelGrid grid={liveCatGrid} size="xs" label={`步 ${denoiseStep} 解码`} />
            </div>
            <div style={{ flex: 1, minWidth: 150, background: '#0b0b0c', border: '1px solid var(--hot-border)', padding: 10 }}>
              <div className="mono" style={{ fontSize: '0.68rem', color: '#d4735e', marginBottom: 5 }}>
                红点粒子 #0 单步真算账（w=1.0）：
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.73rem' }} className="mono">
                <div><span style={{ color: '#7ab3f8' }}>① 当前 x_t</span> = [{focusCur[0].toFixed(2)}, {focusCur[1].toFixed(2)}]</div>
                <div><span style={{ color: '#eab354' }}>② 预测雪花 ε</span> = [{focusEps[0].toFixed(2)}, {focusEps[1].toFixed(2)}]</div>
                <div><span style={{ color: '#52d1a0' }}>③ 下一步 x_next</span> = [{focusNext[0].toFixed(2)}, {focusNext[1].toFixed(2)}]</div>
              </div>
            </div>
          </div>

          <div className="insight-note ok">
            点「<strong>▶ 自动播放</strong>」，盯着左边那张 8×8 小猫图：随着红点粒子顺黄箭流进目标圈，画面从杂乱噪点一步步长成清晰的{condClass === 0 ? '朝左猫' : '朝右猫'}！
          </div>
        </div>
      </div>

      <MathDeepDive
        title="逐步数学解析：DDPM 训练损失、得分等价性 & DDIM 2 步去噪手算"
        badge="KaTeX · 3 步公式链"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            推理单步闭环：
            <MathTex tex={String.raw`x_t \xrightarrow{\text{预测 }\varepsilon_\theta} \hat{x}_0 \xrightarrow{\text{混回更小噪}} x_{\mathrm{next}}`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            播放或拖动去噪步数，同步验算红点 #0 在第 <MathTex tex={`${stepIdx} \\to ${stepIdx + 1}`} /> 步的真实 DDIM 坐标更新。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={3}
            title="DDPM 简化训练目标：猜出刚掺进去的雪花 ε"
            tone="#d4735e"
            shapeTex={String.raw`\varepsilon_\theta \in \mathbb{R}^{2}`}
            tex={String.raw`\begin{aligned}
\mathcal{L}_{\mathrm{simple}} = \mathbb{E}_{t,x_0,\varepsilon}\!\Bigl[\,\bigl\|\varepsilon - \varepsilon_\theta\bigl(&\sqrt{\bar{\alpha}_t}\,x_0 \\
  &+ \sqrt{1 - \bar{\alpha}_t}\,\varepsilon,\; t,\; c\bigr)\bigr\|^2\Bigr]
\end{aligned}`}
            summary="训练时拿上一步的一步闭式公式现场混一张带噪图 x_t，让网络看着 x_t、时间步 t 与文字提示 c，用均方误差把真正掺入的雪花 ε 猜出来（Ho et al., 2020）。"
            liveStrip={
              <>
                <span style={{ color: '#d4735e', fontWeight: 600 }}>{`红点 #0 当前步（t = ${tCurStep.toFixed(2)}）：`}</span>
                <MathTex
                  tex={String.raw`x_t = \begin{bmatrix} ${focusCur[0].toFixed(3)} & ${focusCur[1].toFixed(3)} \end{bmatrix},\quad \varepsilon_\theta = \begin{bmatrix} ${focusEps[0].toFixed(3)} & ${focusEps[1].toFixed(3)} \end{bmatrix}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="为什么猜噪声 ε？" title="直接预测干净原图 x₀ 不行吗？为什么要拐个弯猜 ε？" tone="#d4735e">
              <p>
                因为真实噪声 <MathTex tex={String.raw`\varepsilon \sim \mathcal{N}(0, I)`} /> 在所有时间步 <MathTex tex="t" /> 上都保持<strong>零均值、单位方差</strong>，损失尺度非常均匀；而直接预测 <MathTex tex="x_0" /> 在高噪端（<MathTex tex="t \approx T" />）会退化成巨大的模糊误差，优化极易发散。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：训练好的噪声预测网络 ε_θ(x_t, t, c)"
            to="下一步要做：把预测噪声翻译成“走回真图的方向”"
          >
            网络现在会准确报出“当前图里掺了多少雪花”，但它和我们要的“怎么把画面推回清晰猫”之间，只差一个负号和缩放因子。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={3}
            title="得分函数等价关系：−ε 就是爬回真图的上坡方向"
            tone="#eab354"
            shapeTex={String.raw`\nabla_{x_t}\log p(x_t) \in \mathbb{R}^{d}`}
            tex={String.raw`\varepsilon_\theta(x_t, t) \approx -\sqrt{1 - \bar{\alpha}_t}\;\nabla_{x_t}\log p(x_t)`}
            summary="雪花 ε 正是把真图推离高概率区的偏移向量；所以取反号 −ε，就等价于顺着数据分布密度最陡的上坡（得分函数 ∇log p）一步步走回清晰图片。"
            liveStrip={
              <>
                <span style={{ color: '#eab354', fontWeight: 600 }}>黄箭去噪方向（−ε_θ）：</span>
                <MathTex
                  tex={String.raw`-\varepsilon_\theta = \begin{bmatrix} ${(-focusEps[0]).toFixed(3)} & ${(-focusEps[1]).toFixed(3)} \end{bmatrix}`}
                />
                <span style={{ marginLeft: 8, color: 'var(--ink-muted)' }}>（图中每一支黄色小箭头正是这个方向）</span>
              </>
            }
          >
            <FormulaDetailFold tag="几何直觉" title="为什么“去噪”会自然对应“得分函数”？" tone="#eab354">
              <p>
                把清晰猫想象成概率密度地图上的两座高峰。加噪会把山顶上的粒子随机推向低谷；去噪网络只要能认出“你偏出去的噪声方向 <MathTex tex={String.raw`\varepsilon`} />”，往反方向 <MathTex tex={String.raw`-\varepsilon`} /> 走就能顺坡爬回离你最近的那座猫峰——这正是 <strong>Score-based Generative Modeling</strong> 与 <strong>DDPM</strong> 的大统一。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：当前时刻的噪声估计 ε_θ"
            to="下一步要做：用确定性 DDIM 从 t 退到更干净的 t_next"
          >
            推理时如果直接把全部噪声一次扣光，又会撞回第 1 步的模糊陷阱；<strong>DDIM</strong> 聪明地采用“两拍一小步”——先暂时扣光估出终点 <MathTex tex={String.raw`\hat{x}_0`} />，再按更小一档的噪声权重混回来。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={3}
            title="确定性 DDIM 单步去噪：先估终点，再退小一步"
            tone="#52d1a0"
            shapeTex={String.raw`t = ${tCurStep.toFixed(2)} \to ${tNxtStep.toFixed(2)}`}
            tex={String.raw`\begin{aligned}
\hat{x}_0 &= \frac{x_t - \sqrt{1 - \bar{\alpha}_t}\,\varepsilon_\theta}{\sqrt{\bar{\alpha}_t}} \\
x_{\mathrm{next}} &= \sqrt{\bar{\alpha}_{\mathrm{next}}}\,\hat{x}_0 + \sqrt{1 - \bar{\alpha}_{\mathrm{next}}}\,\varepsilon_\theta
\end{aligned}`}
            summary="第 1 行把前向加噪公式倒解出“暂定干净终点 x̂₀”；第 2 行再用下一档更低的雪花比例重新混合，稳稳往前挪一小步，全程无额外随机抖动。"
            liveStrip={
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div>
                  <span style={{ color: 'var(--ink-subtle)' }}>系数：</span>
                  <MathTex
                    tex={String.raw`\sqrt{\bar{\alpha}_t}=${sCur.toFixed(3)},\ \sqrt{1-\bar{\alpha}_t}=${nCur.toFixed(3)} \;\to\; \sqrt{\bar{\alpha}_{\mathrm{next}}}=${sNxt.toFixed(3)},\ \sqrt{1-\bar{\alpha}_{\mathrm{next}}}=${nNxt.toFixed(3)}`}
                  />
                </div>
                <div>
                  <span style={{ color: '#eab354', fontWeight: 600 }}>① 暂估终点：</span>
                  <MathTex
                    tex={String.raw`\hat{x}_0 = \begin{bmatrix} ${focusX0Hat[0].toFixed(3)} & ${focusX0Hat[1].toFixed(3)} \end{bmatrix}`}
                  />
                  <span style={{ color: '#52d1a0', fontWeight: 600, marginLeft: 12 }}>② 下一步落点：</span>
                  <MathTex
                    tex={String.raw`x_{\mathrm{next}} = \begin{bmatrix} ${focusNext[0].toFixed(3)} & ${focusNext[1].toFixed(3)} \end{bmatrix}`}
                  />
                </div>
              </div>
            }
          >
            <FormulaDetailFold tag="实时逐项手算 & 参数账本" title={`展开红点 #0 第 ${stepIdx}→${stepIdx + 1} 步精确坐标代入 + 2 个真实网络账本`} tone="#52d1a0">
              <MathTex
                display
                tex={String.raw`\begin{aligned}
\hat{x}_0 &= \frac{[${focusCur[0].toFixed(3)},\; ${focusCur[1].toFixed(3)}] - ${nCur.toFixed(3)}\cdot[${focusEps[0].toFixed(3)},\; ${focusEps[1].toFixed(3)}]}{${sCur.toFixed(3)}}
  = [${focusX0Hat[0].toFixed(3)},\; ${focusX0Hat[1].toFixed(3)}] \\
x_{\mathrm{next}} &= ${sNxt.toFixed(3)}\cdot[${focusX0Hat[0].toFixed(3)},\; ${focusX0Hat[1].toFixed(3)}] + ${nNxt.toFixed(3)}\cdot[${focusEps[0].toFixed(3)},\; ${focusEps[1].toFixed(3)}]
  = [${focusNext[0].toFixed(3)},\; ${focusNext[1].toFixed(3)}]
\end{aligned}`}
              />
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#d4735e' }}>
                    <code>TinyCondDenoiser (9→28→28→2)</code>
                  </div>
                  <MathTex tex={String.raw`(9\times 28 + 28) + (28\times 28 + 28) + (28\times 2 + 2) = 280 + 812 + 58 = 1{,}150`} /> 参
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    <code>CatDecoder2D (2→16→64)</code>
                  </div>
                  <MathTex tex={String.raw`(2\times 16 + 16) + (16\times 64 + 64) = 48 + 1{,}088 = 1{,}136`} /> 参
                </div>
              </div>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="panel-box" style={{ marginTop: 12 }}>
        <div className="panel-label">
          <span>DDPM vs DDIM 采样器原理对照表（同一套 ε_θ 权重）</span>
          <span className="mono" style={{ color: 'var(--ok-color)' }}>免重训直接提速</span>
        </div>
        <div className="attn-matrix-scroll">
          <table className="vlm-compare-table" style={{ fontSize: '0.8rem' }}>
            <thead>
              <tr>
                <th>对比维度</th>
                <th style={{ color: '#eab354' }}>DDPM 随机采样</th>
                <th style={{ color: '#52d1a0' }}>DDIM 确定性采样（本页）</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>更新公式特点</td>
                <td>每步额外注入高斯随机噪声 <MathTex tex="\sigma_t z" /></td>
                <td>设 <MathTex tex="\eta = 0" /> 去掉随机抖动，先估 <MathTex tex="\hat{x}_0" /> 再回推</td>
              </tr>
              <tr>
                <td>常见采样步数</td>
                <td className="mono">500 ～ 1,000 步</td>
                <td className="mono">20 ～ 50 步（可跳步加速）</td>
              </tr>
              <tr>
                <td>同一起点可复现性</td>
                <td>每次结果随机微变（多样性高）</td>
                <td>严格确定性映射（方便插值与编辑）</td>
              </tr>
              <tr>
                <td>是否需要重新训练</td>
                <td>基准训练目标</td>
                <td><strong>不需要</strong>，直接复用同一个 <MathTex tex="\varepsilon_\theta" /></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">为什么“猜雪花 ε”等价于“往清晰图走”？</div>
          噪声 <code>ε</code> 正是把真图推歪的偏移方向；只要网络猜准掺了多少雪花，往<strong>反方向 <code>-ε</code></strong>挪一小步，就等同于顺着最陡的上坡（数学叫得分函数 <code>∇log p</code>）走回清晰图片。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">但有些粒子还是“走得犹豫”怎么办？</div>
          注意纯条件 <code>w=1.0</code> 时，少数远离目标圈的粒子收束得偏慢——<strong>下一步</strong>我们请出让画图更听文字指挥的秘密武器：<strong>CFG（无分类器引导）</strong>！
        </div>
      </div>
    </div>
  );
}
