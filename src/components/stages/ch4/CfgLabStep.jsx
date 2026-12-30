import { useId, useMemo } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import DiffusionFormulaLadder from './DiffusionFormulaLadder.jsx';
import PixelGrid from '../../PixelGrid.jsx';
import diffData from '../../../data/trained/ch4_diffusion_vae.json';
import { runCh4CfgSample, runCh4Decode2D, runCh4Denoiser, vec64ToRgbGrid } from '../../../utils/demoInference.js';

export default function CfgLabStep({ condClass, setCondClass, cfgW, setCfgW }) {
  const uid = useId().replace(/:/g, '');
  const arG = `${uid}-g`;
  const arB = `${uid}-b`;
  const arO = `${uid}-o`;

  const cfgPaths = useMemo(
    () => diffData.initParticles.map((z) => runCh4CfgSample(diffData.denoiser.weights, z, condClass, cfgW, 20)),
    [condClass, cfgW],
  );

  // Decode particle #0's REAL final landing point at current CFG w!
  const endPt0 = cfgPaths[0][20];
  const decodedCfgCat = useMemo(
    () => vec64ToRgbGrid(runCh4Decode2D(diffData.catDecoder.weights, endPt0)),
    [endPt0],
  );

  // Exact mathematically faithful 2D vector extrapolation: eTilde = eU + w * (eC - eU)
  const ox = 28;
  const oy = 114;
  const eU = [42, -16]; // ε_∅ (no prompt)
  const eC = [70, -28]; // ε_c (with prompt)
  const diff = [eC[0] - eU[0], eC[1] - eU[1]]; // [28, -12]
  const rawEndX = ox + eU[0] + cfgW * diff[0];
  const rawEndY = oy + eU[1] + cfgW * diff[1];

  // Clamp along the EXACT ray direction only if exiting SVG bounds, keeping w=1 EXACTLY at eC!
  const maxTx = (264 - (ox + eU[0])) / diff[0];
  const maxTy = (14 - (oy + eU[1])) / diff[1];
  const maxW = Math.min(maxTx, maxTy);
  const drawW = Math.min(cfgW, maxW);
  const endX = ox + eU[0] + drawW * diff[0];
  const endY = oy + eU[1] + drawW * diff[1];
  const clipped = cfgW > maxW + 0.01;

  // Non-overlapping label coordinates
  const ptToSvg = (pt, cx = 135, cy = 100, scale = 70) => [cx + pt[0] * scale, cy - pt[1] * scale];

  // Real live CFG arithmetic check using TinyCondDenoiser at midpoint step (t = 0.50)
  const ptMid = cfgPaths[0][10];
  const cVec = condClass === 0 ? [1, 0, 0] : [0, 1, 0];
  const uVec = [0, 0, 1];
  const realEpsU = runCh4Denoiser(diffData.denoiser.weights, ptMid, 0.5, uVec);
  const realEpsC = runCh4Denoiser(diffData.denoiser.weights, ptMid, 0.5, cVec);
  const realDiff = [realEpsC[0] - realEpsU[0], realEpsC[1] - realEpsU[1]];
  const realEpsTilde = [realEpsU[0] + cfgW * realDiff[0], realEpsU[1] + cfgW * realDiff[1]];
  const modeCenter = condClass === 0 ? [-0.75, 0.65] : [0.75, -0.65];
  const distToMode = Math.hypot(endPt0[0] - modeCenter[0], endPt0[1] - modeCenter[1]);

  return (
    <div>
      <DiffusionFormulaLadder activeStage={5} />

      <div className="editorial-callout" style={{ marginBottom: 12 }}>
        <strong>CFG = Classifier-Free Guidance（无分类器引导）：</strong>
        只靠“有文字提示 <code>ε_c</code>”生成时，模型容易偷懒画成平庸大众脸。
        CFG 的绝招是让同一个网络再算一遍“完全不给提示 <code>ε_∅</code>”，把两者的差 <code>ε_c − ε_∅</code>（纯粹代表“听文字话的方向”）<strong>按倍数 w 往外推</strong>！
      </div>

      <div className="stage-grid-2">
        <div className="panel-box">
          <div className="panel-label"><span>拖动 CFG w：真实粒子落点响应</span></div>
          <div className="sub-toolbar">
            <button type="button" className={`seg-btn ${condClass === 0 ? 'active' : ''}`} onClick={() => setCondClass(0)}>朝左猫 (A)</button>
            <button type="button" className={`seg-btn ${condClass === 1 ? 'active' : ''}`} onClick={() => setCondClass(1)}>朝右猫 (B)</button>
          </div>
          <div className="vlm-slider-row" style={{ marginBottom: 8 }}>
            <span className="mono">{`w = ${cfgW.toFixed(1)}`}</span>
            <input type="range" min={0.5} max={9.0} step={0.5} value={cfgW} onChange={(e) => setCfgW(Number(e.target.value))} />
            <button type="button" className="seg-btn" onClick={() => setCfgW(1)}>w=1</button>
            <button type="button" className="seg-btn" onClick={() => setCfgW(3)}>w=3</button>
            <button type="button" className="seg-btn" onClick={() => setCfgW(7.5)}>w=7.5</button>
          </div>
          <div className="svg-wrap">
            <svg viewBox="0 0 270 202" role="img" aria-label="真实 CFG 外推改变粒子落点">
              <rect x="8" y="8" width="254" height="186" fill="#0b0b0c" stroke="rgba(255,255,255,0.08)" />
              <circle cx={ptToSvg([-0.75, 0.65])[0]} cy={ptToSvg([-0.75, 0.65])[1]} r="18" fill="rgba(99,212,140,0.12)" stroke="#63d48c" strokeDasharray="3 3" />
              <text x={ptToSvg([-0.75, 0.65])[0]} y={ptToSvg([-0.75, 0.65])[1] - 22} textAnchor="middle" fill="#63d48c" fontSize="8">画法 A</text>
              <circle cx={ptToSvg([0.75, -0.65])[0]} cy={ptToSvg([0.75, -0.65])[1]} r="18" fill="rgba(122,179,248,0.12)" stroke="#7ab3f8" strokeDasharray="3 3" />
              <text x={ptToSvg([0.75, -0.65])[0]} y={ptToSvg([0.75, -0.65])[1] - 22} textAnchor="middle" fill="#7ab3f8" fontSize="8">画法 B</text>
              {cfgPaths.map((path, i) => {
                const [px, py] = ptToSvg(path[20]);
                return (
                  <circle
                    key={i}
                    cx={Math.max(12, Math.min(258, px))}
                    cy={Math.max(12, Math.min(170, py))}
                    r={i === 0 ? 4.8 : 3.1}
                    fill={i === 0 ? '#eab354' : cfgW > 5.5 ? '#d4735e' : '#63d48c'}
                    stroke={i === 0 ? '#f2efe9' : 'none'}
                    strokeWidth="1.2"
                    opacity="0.9"
                  />
                );
              })}
              <text x="135" y="185" textAnchor="middle" fill="#a19f9a" fontSize="8.4" fontFamily="monospace">
                {cfgW <= 1.2 ? 'w 偏小：粒子收束较散' : cfgW <= 5.5 ? 'w 适中：紧贴目标圈 ✓' : 'w 过大：粒子被甩出边界（过冲失真）！'}
              </text>
            </svg>
          </div>
        </div>

        <div className="panel-box">
          <div className="panel-label"><span>精确 2D 向量外推：ε̃ = ε_∅ + w · (ε_c − ε_∅)</span></div>
          <div className="svg-wrap" style={{ marginBottom: 10 }}>
            <svg viewBox="0 0 284 140" role="img" aria-label="CFG 精确向量外推图">
              <defs>
                <marker id={arG} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M0,0 L6,3 L0,6 z" fill="#8a8884" />
                </marker>
                <marker id={arB} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M0,0 L6,3 L0,6 z" fill="#7ab3f8" />
                </marker>
                <marker id={arO} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M0,0 L6,3 L0,6 z" fill={cfgW > 5.5 ? '#d4735e' : '#63d48c'} />
                </marker>
              </defs>

              <circle cx={ox} cy={oy} r="2.8" fill="#f2efe9" />
              {/* ε_∅ arrow */}
              <line x1={ox} y1={oy} x2={ox + eU[0]} y2={oy + eU[1]} stroke="#8a8884" strokeWidth="2" markerEnd={`url(#${arG})`} />
              <text x={ox + eU[0]} y={oy + eU[1] + 15} textAnchor="middle" fill="#a19f9a" fontSize="8.8" fontFamily="monospace">ε_∅ 无提示</text>

              {/* ε_c arrow */}
              <line x1={ox} y1={oy} x2={ox + eC[0]} y2={oy + eC[1]} stroke="#7ab3f8" strokeWidth="2" markerEnd={`url(#${arB})`} />
              <text x={ox + eC[0] - 4} y={oy + eC[1] - 11} textAnchor="middle" fill="#7ab3f8" fontSize="8.8" fontFamily="monospace">ε_c 有文字</text>

              {/* EXACT extrapolation ray starting from tip of ε_∅ along (ε_c - ε_∅) */}
              <line
                x1={ox + eU[0]}
                y1={oy + eU[1]}
                x2={endX}
                y2={endY}
                stroke={cfgW > 5.5 ? '#d4735e' : '#63d48c'}
                strokeWidth="2.3"
                strokeDasharray="4 2"
                markerEnd={`url(#${arO})`}
              />
              <text
                x={Math.min(238, Math.max(106, endX))}
                y={Math.min(106, endY + (cfgW <= 1.2 ? 16 : 16))}
                textAnchor="middle"
                fill={cfgW > 5.5 ? '#d4735e' : '#63d48c'}
                fontSize="8.8"
                fontFamily="monospace"
                fontWeight="700"
              >
                {`ε̃ (w=${cfgW.toFixed(1)}${clipped ? ' ↗出界' : ''})`}
              </text>

              <text x="12" y="132" fill="#8a8884" fontSize="8.1" fontFamily="monospace">
                {`w=1 时精确重合 ε_c (${Math.round(rawEndX)},${Math.round(rawEndY)}) · w 越大沿差向量推越远`}
              </text>
            </svg>
          </div>

          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ padding: 5, background: '#070708', border: `1.5px solid ${cfgW > 5.5 ? '#d4735e' : '#63d48c'}` }}>
              <PixelGrid grid={decodedCfgCat} size="xs" label={cfgW <= 1.2 ? '略淡/散' : cfgW <= 5.5 ? '清晰收束 ✓' : '过冲伪影!'} />
            </div>
            <div style={{ flex: 1, minWidth: 140, padding: 8, background: '#0b0b0c', border: '1px solid var(--border)', fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
              <div className="mono" style={{ color: '#eab354', marginBottom: 4 }}>空提示 ε_∅ 是怎么学出来的？</div>
              训练时故意扔掉一部分文字标签：
              <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                <span className="mono" style={{ flex: 85, background: 'rgba(99,212,140,0.22)', border: '1px solid #63d48c', padding: '2px 4px', textAlign: 'center', fontSize: '0.62rem' }}>85% 保留文字</span>
                <span className="mono" style={{ flex: 32, background: 'rgba(212,115,94,0.22)', border: '1px solid #d4735e', padding: '2px 4px', textAlign: 'center', fontSize: '0.62rem' }}>15% 置空</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <MathDeepDive
        title="逐步数学解析：CFG 线性外推、隐式贝叶斯推导与中点步实时验算"
        badge="KaTeX · 3 步公式链"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            引导总式：
            <MathTex tex={String.raw`\tilde{\varepsilon}_\theta(x_t, c) = \varepsilon_\varnothing + w\,(\varepsilon_c - \varepsilon_\varnothing)`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            拖动 <MathTex tex="w" /> 滑块可实时更新真实网络中点步的向量外推与落点误差。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={3}
            title="CFG 双分支线性外推公式"
            tone="#52d1a0"
            shapeTex={String.raw`w = ${cfgW.toFixed(1)}`}
            tex={String.raw`\begin{aligned}
\tilde{\varepsilon}_\theta(x_t, c)
  &= \varepsilon_\theta(x_t, \varnothing) + w\!\left[\varepsilon_\theta(x_t, c) - \varepsilon_\theta(x_t, \varnothing)\right] \\
  &= (1 - w)\,\varepsilon_\varnothing + w\,\varepsilon_c
\end{aligned}`}
            summary="同一个去噪网络算两遍：一遍不给文字（ε_∅），一遍给文字（ε_c），再把代表“纯粹听话方向”的差向量按引导系数 w 线性往外推。"
            liveStrip={
              <>
                <span style={{ color: '#a19f9a' }}>无提示：</span>
                <MathTex tex={String.raw`\varepsilon_\varnothing = [${realEpsU[0].toFixed(3)},\, ${realEpsU[1].toFixed(3)}]`} />
                <span style={{ color: '#7ab3f8', marginLeft: 10 }}>有文字：</span>
                <MathTex tex={String.raw`\varepsilon_c = [${realEpsC[0].toFixed(3)},\, ${realEpsC[1].toFixed(3)}]`} />
              </>
            }
          >
            <FormulaDetailFold tag="3 个关键 w 档位" title="w = 0、w = 1、w > 1 各自对应什么生成行为？" tone="#52d1a0">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#a19f9a' }}>
                    <MathTex tex="w = 0" />（纯无条件）
                  </div>
                  退化为 <MathTex tex={String.raw`\tilde{\varepsilon} = \varepsilon_\varnothing`} />，完全无视文字提示，自由随机画猫。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    <MathTex tex="w = 1" />（标准条件）
                  </div>
                  退化为 <MathTex tex={String.raw`\tilde{\varepsilon} = \varepsilon_c`} />，绿虚线精确停在蓝箭尖端，听话但略偏平庸。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#d4735e' }}>
                    <MathTex tex="w > 1" />（强化引导）
                  </div>
                  越推越强调文字特征；但过大时粒子会被推出高密度真实流形，导致色彩炸裂与伪影。
                </div>
              </div>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：两个预测的差向量 (ε_c − ε_∅)"
            to="下一步要做：用贝叶斯定理揭秘它到底在优化什么分布"
          >
            这条线性外推看起来像“经验小技巧”，其实背后藏着严格的贝叶斯概率推论——不需要额外训练任何图像分类器，就能精准放大文字条件概率。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={3}
            title="隐式贝叶斯得分推导：无需分类器也能锐化提示"
            tone="#7ab3f8"
            shapeTex={String.raw`\tilde{p}(x_t \mid c) \propto p(x_t)\,p(c \mid x_t)^w`}
            tex={String.raw`\begin{aligned}
\nabla \log p(c \mid x_t)
  &= \nabla \log p(x_t \mid c) - \nabla \log p(x_t) \\
  &\propto -(\varepsilon_c - \varepsilon_\varnothing)
\end{aligned}`}
            summary="取对数再求梯度后，“有文字减无文字”的得分差恰恰就是隐式分类器的梯度！把它乘上 w 倍，等效于从更加尖锐的倾斜分布 p(x_t)·p(c|x_t)^w 中采样。"
            liveStrip={
              <>
                <span style={{ color: '#7ab3f8', fontWeight: 600 }}>中点步（t = 0.50）听话差向量：</span>
                <MathTex
                  tex={String.raw`\varepsilon_c - \varepsilon_\varnothing = \begin{bmatrix} ${realDiff[0].toFixed(3)} & ${realDiff[1].toFixed(3)} \end{bmatrix}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="反直觉 Q&A" title="既然提高 w 更听话，为什么工业界不把 w 设成 50？" tone="#7ab3f8">
              <p>
                因为把 <MathTex tex={String.raw`p(c \mid x_t)^w`} /> 的指数拉得过高，相当于在概率地形图上只留最极端的“刻板印象特征”、同时大幅牺牲多样性和真实感。反应在 2D 地图上，粒子会被过强的外推箭头一路推飞出高密度目标圈，解码出来就是过饱和、边缘畸变的伪影图。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：真实网络中点步的 ε_∅ 与差向量 (ε_c − ε_∅)"
            to="下一步要做：代入当前滑块 w 验算精确外推与落点误差"
          >
            直接把上面刚算出的真实数值代入 CFG 公式，对照上方黄点粒子 #0 在第 20 步结束时的真实坐标误差。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={3}
            title="中点步实时向量外推 & 粒子落点误差验算"
            tone="#eab354"
            shapeTex={String.raw`t = 0.50,\ \text{err} = ${distToMode.toFixed(2)}`}
            tex={String.raw`\tilde{\varepsilon} = \begin{bmatrix} ${realEpsU[0].toFixed(3)} \\ ${realEpsU[1].toFixed(3)} \end{bmatrix} + ${cfgW.toFixed(1)} \begin{bmatrix} ${realDiff[0].toFixed(3)} \\ ${realDiff[1].toFixed(3)} \end{bmatrix} = \begin{bmatrix} ${realEpsTilde[0].toFixed(3)} \\ ${realEpsTilde[1].toFixed(3)} \end{bmatrix}`}
            summary="每次拖动 w 滑块，真实 20 步 DDIM 采样轨迹都会用这条公式重新计算整条路径，黄点 #0 的最终位置与右侧 8×8 解码小猫同步联动。"
            liveStrip={
              <>
                <span style={{ color: cfgW > 5.5 ? '#f4a896' : '#eab354', fontWeight: 600 }}>粒子 #0 最终落点：</span>
                <MathTex
                  tex={String.raw`x_0 = [${endPt0[0].toFixed(2)},\; ${endPt0[1].toFixed(2)}], \qquad \|x_0 - c^*\|_2 = ${distToMode.toFixed(2)}`}
                />
                {cfgW > 5.5 && <span style={{ color: '#f4a896', fontWeight: 700, marginLeft: 8 }}>（明显过冲出圈！）</span>}
              </>
            }
          >
            <FormulaDetailFold tag="训练技巧与代价" title="空提示 ε_∅ 怎么不用再练一个新网络？算力代价是多少？" tone="#eab354">
              <p>
                训练阶段以约 <strong>15%</strong> 的概率随机把文本条件置空成特殊标记 <MathTex tex={String.raw`\varnothing`} />，其余 <strong>85%</strong> 保留正常文字。这样<strong>同一个网络参数</strong>同时学会了有条件和无条件两种预测！代价是推理时每走 1 步都要跑 <strong>2 次</strong>前向（通常拼成一个 batch size = 2 并行计算）。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="panel-box" style={{ marginTop: 12 }}>
        <div className="panel-label">
          <span>CFG 引导强度 w 区间效果对照表</span>
          <span className="mono" style={{ color: 'var(--v-color)' }}>ε̃ = ε_∅ + w(ε_c − ε_∅)</span>
        </div>
        <div className="attn-matrix-scroll">
          <table className="vlm-compare-table" style={{ fontSize: '0.8rem' }}>
            <thead>
              <tr>
                <th>引导强度 w</th>
                <th>退化形式</th>
                <th>图文对齐度</th>
                <th>画面观感与典型风险</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="mono" style={{ color: 'var(--ink-muted)' }}>w = 0</td>
                <td className="mono">ε̃ = ε_∅</td>
                <td>几乎忽略文字</td>
                <td>完全按无条件平均分布自由发挥</td>
              </tr>
              <tr>
                <td className="mono" style={{ color: '#eab354' }}>w = 1.0</td>
                <td className="mono">ε̃ = ε_c</td>
                <td>基础条件对齐</td>
                <td>多样性好，但对复杂提示词容易“走得犹豫”</td>
              </tr>
              <tr>
                <td className="mono" style={{ color: '#52d1a0' }}>w = 3.0 ～ 7.5</td>
                <td>适度外推</td>
                <td>强（工业常用甜点）</td>
                <td>构图清晰、主体明确且保留自然纹理</td>
              </tr>
              <tr>
                <td className="mono" style={{ color: '#d4735e' }}>w ≥ 10</td>
                <td>过度外推</td>
                <td>刻板过强</td>
                <td>冲出高密度数据圈，色彩过饱和、边缘畸变</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">点一下 <code>w=1</code> 试试！</div>
          这时公式变成 <code>ε̃ = ε_∅ + 1·(ε_c − ε_∅) = ε_c</code>，绿虚线<strong>分毫不差地停在蓝箭 <code>ε_c</code> 尖端</strong>。调到 <code>w=3</code> 就稳稳往外推 3 倍；拉到 <code>w=7.5</code> 黄点直接被甩出目标圈，解码小图也跟着发花畸变！
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">CFG 的算力代价</div>
          因为每走 1 步去噪都要同时算“有文字”和“无文字”两次前向推理，计算量直接<strong>翻倍</strong>——但画质对提示词的忠实度跃升巨大，成了几乎所有扩散模型的标配。
        </div>
      </div>
    </div>
  );
}
