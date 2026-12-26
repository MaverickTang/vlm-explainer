import { useId, useMemo, useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import PixelGrid from '../../PixelGrid.jsx';
import clipData from '../../../data/trained/ch2_clip_siglip.json';

const PAIR_COLORS = ['#eab354', '#d4735e', '#4fd1c5', '#7ab3f8', '#b497f8', '#63d48c', '#f2b857', '#94b8e8'];

function grid01To255(rgb01) {
  return rgb01.map((row) => row.map((px) => px.map((v) => Math.round(v * 255))));
}

export default function DualTowerLabStep({ mode, setMode, snapIdx, setSnapIdx }) {
  const uid = useId().replace(/:/g, '');
  const arrowId = `${uid}-ar`;
  const [selPair, setSelPair] = useState(5); // Highlight true zero-shot "夜晚雪山" by default

  const activeData = mode === 'clip' ? clipData.clip : clipData.siglip;
  const snap = activeData.snapshots[snapIdx] || activeData.snapshots[activeData.snapshots.length - 1];

  const grids255 = useMemo(() => clipData.images.map(grid01To255), []);

  // Build SVG loss curve path
  const curve = activeData.curve || [];
  const maxLoss = Math.max(0.5, ...curve.map((c) => c.loss));
  const maxEpoch = Math.max(1, ...curve.map((c) => c.epoch));
  const cxOf = (ep) => 38 + (ep / maxEpoch) * 204;
  const cyOf = (ls) => 84 - (ls / maxLoss) * 66;
  const curvePts = curve.map((c) => `${cxOf(c.epoch).toFixed(1)},${cyOf(c.loss).toFixed(1)}`).join(' ');

  const ipSel = snap.imgPts[selPair];
  const tpSel = snap.txtPts[selPair];
  const ox = 140;
  const oy = 112;
  const rad = 82;
  const ixSel = ox + ipSel[0] * rad;
  const iySel = oy - ipSel[1] * rad;
  const txSel = ox + tpSel[0] * rad;
  const tySel = oy - tpSel[1] * rad;
  const selCos = snap.simMatrix[selPair][selPair];
  const selAngleDeg = (Math.acos(Math.max(-1, Math.min(1, selCos))) * 180) / Math.PI;
  const selInfo = clipData.pairs[selPair];
  const isFinalSnap = snapIdx === activeData.snapshots.length - 1;
  const txtIds = clipData.features.txt[selPair];
  const rawShapeVec = activeData.weights.txt_emb[txtIds[0]];
  const rawToneVec = activeData.weights.txt_emb[txtIds[1]];
  const rawTxtSum = [rawShapeVec[0] + rawToneVec[0], rawShapeVec[1] + rawToneVec[1]];
  const scaledLogit = snap.scale * selCos + snap.bias;

  return (
    <div>
      {/* Compact Dual-Tower Architecture + Real Loss Curve */}
      <div className="stage-grid-2" style={{ marginBottom: 12 }}>
        <div className="panel-box">
          <div className="panel-label">
            <span>{`真实 2D 像素双塔（${clipData.metrics.paramCount} 参数 · 零降维）`}</span>
          </div>
          <div className="svg-wrap">
            <svg viewBox="0 0 360 112" role="img" aria-label="双塔编码器结构图">
              <defs>
                <marker id={arrowId} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M0,0 L6,3 L0,6 z" fill="rgba(255,255,255,0.4)" />
                </marker>
              </defs>
              {/* Top: Image Tower */}
              <rect x="8" y="10" width="84" height="36" fill="#0b0b0c" stroke="#eab354" strokeWidth="1" />
              <text x="50" y="25" textAnchor="middle" fill="#eab354" fontSize="9">8×8 像素图</text>
              <text x="50" y="39" textAnchor="middle" fill="#a19f9a" fontSize="8" fontFamily="monospace">池化→48维RGB</text>
              <line x1="92" y1="28" x2="112" y2="28" stroke="rgba(255,255,255,0.35)" markerEnd={`url(#${arrowId})`} />

              <rect x="116" y="10" width="116" height="36" fill="#141416" stroke="#eab354" strokeWidth="1.2" />
              <text x="174" y="25" textAnchor="middle" fill="#f2efe9" fontSize="9.3">线性投影头</text>
              <text x="174" y="39" textAnchor="middle" fill="#a19f9a" fontSize="8.2" fontFamily="monospace">48 → 2 + L2</text>
              <line x1="232" y1="28" x2="254" y2="48" stroke="#eab354" markerEnd={`url(#${arrowId})`} />

              {/* Bottom: Text Tower */}
              <rect x="8" y="64" width="84" height="36" fill="#0b0b0c" stroke="#7ab3f8" strokeWidth="1" />
              <text x="50" y="79" textAnchor="middle" fill="#7ab3f8" fontSize="9">文本词对</text>
              <text x="50" y="93" textAnchor="middle" fill="#a19f9a" fontSize="8" fontFamily="monospace">白天/黑夜+物体</text>
              <line x1="92" y1="82" x2="112" y2="82" stroke="rgba(255,255,255,0.35)" markerEnd={`url(#${arrowId})`} />

              <rect x="116" y="64" width="116" height="36" fill="#141416" stroke="#7ab3f8" strokeWidth="1.2" />
              <text x="174" y="79" textAnchor="middle" fill="#f2efe9" fontSize="9.3">词向量相加</text>
              <text x="174" y="93" textAnchor="middle" fill="#a19f9a" fontSize="8.2" fontFamily="monospace">6词×2维 + L2</text>
              <line x1="232" y1="82" x2="254" y2="62" stroke="#7ab3f8" markerEnd={`url(#${arrowId})`} />

              {/* Shared Dot Product */}
              <rect x="258" y="32" width="94" height="48" fill="#0d1a15" stroke="#63d48c" strokeWidth="1.3" />
              <text x="305" y="51" textAnchor="middle" fill="#63d48c" fontSize="9.5" fontFamily="monospace">I · T = cos θ</text>
              <text x="305" y="67" textAnchor="middle" fill="#a19f9a" fontSize="8.4" fontFamily="monospace">2D 单位圆</text>
            </svg>
          </div>
        </div>

        <div className="panel-box">
          <div className="panel-label">
            <span>{`真实训练 Loss 曲线（仅训 6 组 · 留出 2 组测试）`}</span>
            <span className="mono" style={{ color: 'var(--ok-color)' }}>{`E${snap.epoch}: ${snap.loss.toFixed(3)}`}</span>
          </div>
          <div className="svg-wrap">
            <svg viewBox="0 0 260 104" role="img" aria-label="双塔真实训练损失曲线">
              <line x1="38" y1="84" x2="244" y2="84" stroke="rgba(255,255,255,0.22)" />
              <line x1="38" y1="14" x2="38" y2="84" stroke="rgba(255,255,255,0.22)" />
              <text x="34" y="20" textAnchor="end" fill="#8a8884" fontSize="8" fontFamily="monospace">{maxLoss.toFixed(1)}</text>
              <text x="34" y="86" textAnchor="end" fill="#8a8884" fontSize="8" fontFamily="monospace">0</text>
              <text x="38" y="96" fill="#8a8884" fontSize="8" fontFamily="monospace">E0</text>
              <text x="244" y="96" textAnchor="end" fill="#8a8884" fontSize="8" fontFamily="monospace">{`E${maxEpoch}`}</text>
              <polyline points={curvePts} fill="none" stroke={mode === 'clip' ? '#eab354' : '#63d48c'} strokeWidth="2.2" />
              <line x1={cxOf(snap.epoch)} y1="16" x2={cxOf(snap.epoch)} y2="84" stroke="#d4735e" strokeDasharray="3 2" strokeWidth="1.2" />
              <circle cx={cxOf(snap.epoch)} cy={cyOf(snap.loss)} r="4" fill="#d4735e" stroke="#0b0b0c" strokeWidth="1.2" />
            </svg>
          </div>
        </div>
      </div>

      {/* Mode & Snapshot toolbar */}
      <div className="sub-toolbar" style={{ alignItems: 'center', marginBottom: 10 }}>
        <div className="mode-switch-pill">
          <button type="button" className={mode === 'clip' ? 'active' : ''} onClick={() => setMode('clip')}>CLIP (Softmax)</button>
          <button type="button" className={mode === 'siglip' ? 'active' : ''} onClick={() => setMode('siglip')}>SigLIP (Sigmoid)</button>
        </div>
        <span className="mono" style={{ fontSize: 11, color: 'var(--ink-subtle)' }}>训练进度：</span>
        {activeData.snapshots.map((s, i) => (
          <button key={s.epoch} type="button" className={`seg-btn ${snapIdx === i ? 'active' : ''}`} onClick={() => setSnapIdx(i)}>
            {`E${s.epoch}`}
          </button>
        ))}
      </div>

      {/* Visual 8-scene thumbnail gallery so readers SEE real images! */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(96px, 1fr))', gap: 6, marginBottom: 12 }}>
        {clipData.pairs.map((p, i) => {
          const isSel = selPair === i;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelPair(i)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 4,
                padding: '6px 4px',
                background: isSel ? '#1a1917' : '#0f0f11',
                border: isSel ? `2px solid ${PAIR_COLORS[i]}` : p.isZeroShot ? '1px dashed #63d48c' : '1px solid var(--border)',
                cursor: 'pointer',
              }}
            >
              <PixelGrid grid={grids255[i]} size="xs" />
              <span className="mono" style={{ fontSize: '0.62rem', color: isSel ? PAIR_COLORS[i] : 'var(--ink-muted)' }}>
                {`#${i} ${p.label}`}
              </span>
              {p.isZeroShot && (
                <span className="mono" style={{ fontSize: '0.54rem', color: '#63d48c', background: 'rgba(99,212,140,0.14)', padding: '1px 4px' }}>
                  零样本留出
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Live formula recall synced to current sample, mode & epoch */}
      <div className="math-calc-box" style={{ fontSize: '0.8rem', marginBottom: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ color: '#eab354' }}>
          <MathTex
            tex={String.raw`\text{图像塔：}\hat{i} = \operatorname{L2}\big((x_{48}-\mu_{48})\,W_{\text{img}}^\top\big) = [${ipSel[0].toFixed(3)},\,${ipSel[1].toFixed(3)}],\quad \|\hat{i}\|_2 = ${Math.hypot(ipSel[0], ipSel[1]).toFixed(3)}`}
          />
        </div>
        <div style={{ color: '#7ab3f8' }}>
          <MathTex
            tex={String.raw`\text{文本塔：}\hat{t} = \operatorname{L2}\big(E_{\text{txt}}[\text{${clipData.shapes[selInfo.shape]}}]+E_{\text{txt}}[\text{${clipData.tones[selInfo.tone]}}]\big) = [${tpSel[0].toFixed(3)},\,${tpSel[1].toFixed(3)}],\quad \|\hat{t}\|_2 = ${Math.hypot(tpSel[0], tpSel[1]).toFixed(3)}`}
          />
        </div>
        {isFinalSnap && (
          <div style={{ color: '#b497f8' }}>
            <MathTex
              tex={String.raw`\text{词向量实加（E500）：}[${rawShapeVec.map((v) => v.toFixed(2)).join(',')}]+[${rawToneVec.map((v) => v.toFixed(2)).join(',')}] = [${rawTxtSum.map((v) => v.toFixed(2)).join(',')}]\ \xrightarrow{\text{L2}}\ \hat{t}`}
            />
          </div>
        )}
        <div style={{ color: '#63d48c', fontWeight: 700, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <MathTex
            tex={String.raw`\cos\theta = (${ipSel[0].toFixed(2)}\times ${tpSel[0].toFixed(2)})+(${ipSel[1].toFixed(2)}\times ${tpSel[1].toFixed(2)}) = ${selCos.toFixed(3)}`}
          />
          <MathTex
            tex={String.raw`s\cos\theta+b = ${snap.scale.toFixed(1)}\times ${selCos.toFixed(3)}+(${snap.bias.toFixed(1)}) = ${scaledLogit.toFixed(2)}`}
          />
        </div>
      </div>

      <div className="stage-grid-2">
        <div className="panel-box">
          <div className="panel-label">
            <span>真实 2D 单位圆输出（● 图 / △ 文）</span>
            <span className="mono" style={{ color: snap.zeroShotTop1 > 0.9 ? 'var(--ok-color)' : 'var(--hot-color)' }}>
              {`训练${Math.round(snap.trainTop1 * 100)}% · 留出${Math.round(snap.zeroShotTop1 * 100)}%`}
            </span>
          </div>
          <div className="svg-wrap">
            <svg viewBox="0 0 280 236" role="img" aria-label="真实训练 2D 单位圆对齐快照">
              <circle cx={ox} cy={oy} r={rad} fill="none" stroke="rgba(255,255,255,0.16)" strokeDasharray="3 3" />
              <line x1="48" y1={oy} x2="232" y2={oy} stroke="rgba(255,255,255,0.08)" />
              <line x1={ox} y1="20" x2={ox} y2="204" stroke="rgba(255,255,255,0.08)" />

              <polygon
                points={`${ox},${oy} ${ixSel.toFixed(1)},${iySel.toFixed(1)} ${txSel.toFixed(1)},${tySel.toFixed(1)}`}
                fill={PAIR_COLORS[selPair]}
                fillOpacity="0.16"
              />
              <line x1={ox} y1={oy} x2={ixSel} y2={iySel} stroke={PAIR_COLORS[selPair]} strokeWidth="1.6" />
              <line x1={ox} y1={oy} x2={txSel} y2={tySel} stroke={PAIR_COLORS[selPair]} strokeWidth="1.6" strokeDasharray="3 2" />

              {clipData.pairs.map((p, i) => {
                const ip = snap.imgPts[i];
                const tp = snap.txtPts[i];
                const ix = ox + ip[0] * rad;
                const iy = oy - ip[1] * rad;
                const tx = ox + tp[0] * rad;
                const ty = oy - tp[1] * rad;
                const col = PAIR_COLORS[i];
                const isSel = i === selPair;
                return (
                  <g key={p.id} style={{ cursor: 'pointer', opacity: isSel ? 1 : 0.42 }} onClick={() => setSelPair(i)}>
                    <line x1={ix} y1={iy} x2={tx} y2={ty} stroke={col} strokeWidth={isSel ? 2 : 1.1} strokeDasharray="2 2" />
                    <circle cx={ix} cy={iy} r={isSel ? 7 : 5} fill={col} stroke={isSel ? '#f2efe9' : 'none'} strokeWidth="1.4" />
                    <polygon points={`${tx},${ty - (isSel ? 7 : 5.5)} ${tx - (isSel ? 6 : 4.8)},${ty + 5} ${tx + (isSel ? 6 : 4.8)},${ty + 5}`} fill="#0b0b0c" stroke={col} strokeWidth={isSel ? 2.2 : 1.5} />
                    {isSel && (
                      <text x={(ix + tx) / 2} y={Math.max(16, Math.min(iy, ty) - 10)} textAnchor="middle" fill={col} fontSize="9.2" fontFamily="monospace">
                        {`#${i} cos=${selCos.toFixed(2)}`}
                      </text>
                    )}
                  </g>
                );
              })}
              <text x="14" y="224" fill="#a19f9a" fontSize="8.8" fontFamily="monospace">
                {`放大 s=${snap.scale.toFixed(1)} · 偏置 b=${snap.bias.toFixed(1)} · 夹角=${selAngleDeg.toFixed(1)}°`}
              </text>
            </svg>
          </div>
        </div>

        <div className="panel-box">
          <div className="panel-label"><span>真实 8×8 余弦矩阵（点击行标签联动左图）</span></div>
          <div className="attn-matrix-scroll">
            <div style={{ display: 'inline-grid', gridTemplateColumns: '74px repeat(8, 28px)', gap: 2 }}>
              <span />
              {clipData.pairs.map((p, j) => (
                <button
                  key={j}
                  type="button"
                  onClick={() => setSelPair(j)}
                  className="mono"
                  style={{
                    fontSize: '0.58rem',
                    color: j === selPair ? PAIR_COLORS[j] : p.isZeroShot ? '#63d48c' : '#8a8884',
                    textAlign: 'center',
                    background: j === selPair ? 'rgba(255,255,255,0.08)' : 'transparent',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                  }}
                  title={p.label}
                >
                  {`#${j}`}
                </button>
              ))}
              {snap.simMatrix.map((row, i) => (
                <div key={i} style={{ display: 'contents' }}>
                  <button
                    type="button"
                    onClick={() => setSelPair(i)}
                    className="mono"
                    style={{
                      fontSize: '0.6rem',
                      color: i === selPair ? PAIR_COLORS[i] : clipData.pairs[i].isZeroShot ? '#63d48c' : 'var(--ink-muted)',
                      whiteSpace: 'nowrap',
                      textAlign: 'left',
                      background: i === selPair ? 'rgba(255,255,255,0.07)' : 'transparent',
                      border: 'none',
                      padding: '0 2px',
                      cursor: 'pointer',
                      fontWeight: i === selPair ? 700 : 400,
                    }}
                  >
                    {`${clipData.pairs[i].isZeroShot ? '★' : ''}${clipData.pairs[i].label}`}
                  </button>
                  {row.map((sim, j) => {
                    const hl = i === selPair || j === selPair;
                    return (
                      <span
                        key={j}
                        onClick={() => setSelPair(i)}
                        className="mono"
                        style={{
                          width: 28,
                          height: 22,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '0.55rem',
                          cursor: 'pointer',
                          background: i === j ? `rgba(99,212,140,${Math.max(0.2, ((sim + 1) / 2) * 0.8).toFixed(2)})` : `rgba(212,115,94,${Math.max(0, sim * 0.36).toFixed(2)})`,
                          border: i === selPair && j === selPair ? `2px solid ${PAIR_COLORS[i]}` : hl ? '1px solid rgba(255,255,255,0.32)' : i === j ? '1px solid #63d48c' : '1px solid rgba(255,255,255,0.06)',
                          opacity: hl ? 1 : 0.72,
                        }}
                      >
                        {sim.toFixed(1)}
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
          <div style={{ fontSize: '0.73rem', color: 'var(--ink-subtle)', marginTop: 8 }}>
            当前高亮 <strong>{`#${selPair} ${selInfo.label}${selInfo.isZeroShot ? '（训练从未见过！）' : ''}`}</strong>：正配余弦 = <code>{selCos.toFixed(2)}</code>（夹角 <code>{selAngleDeg.toFixed(1)}°</code>）。
          </div>
        </div>
      </div>

      <MathDeepDive
        title="融会贯通：2.1～2.3 公式如何一字不差落进这颗 110 参 PyTorch 真实双塔？"
        badge="6 组训练 + 2 组真零样本 · 110 参"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            总参数账本：
            <MathTex tex={String.raw`96 + 12 + 1 + 1 = 110\text{ 参（CLIP 活跃 109 / SigLIP 满 110）}`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            {`当前样本 #${selPair} ${selInfo.label} · ${mode.toUpperCase()} · E${snap.epoch}`}
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={4}
            title="图像塔投影 + L2 归一化（2.1）"
            tone="#eab354"
            shapeTex={String.raw`W_{\text{img}} \in \mathbb{R}^{2\times 48}\ (96\text{ 参})`}
            tex={String.raw`\hat{i} = \operatorname{L2}\!\big((x_{48} - \mu_{48})\,W_{\text{img}}^\top\big)`}
            summary="8×8 RGB 图像经 2×2 平均池化得到 48 维向量，减去训练集均值 μ₄₈ 后乘无偏置线性矩阵 W_imgᵀ 压进 2D 单位圆。"
            liveStrip={
              <>
                <span style={{ color: '#eab354', fontWeight: 600 }}>{`#${selPair} ${selInfo.label} 图像输出：`}</span>
                <MathTex
                  tex={String.raw`\hat{i} = [${ipSel[0].toFixed(3)},\,${ipSel[1].toFixed(3)}],\quad \|\hat{i}\|_2 = ${Math.hypot(ipSel[0], ipSel[1]).toFixed(3)}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="结构细节" title="为什么先减 μ₄₈？96 个参数怎么数出来的？" tone="#eab354">
              <p>
                <code>8×8×3</code> 经 <code>AvgPool(2×2)</code> 变为 <code>4×4×3 = 48</code> 维特征。减去训练集均值 <MathTex tex={String.raw`\mu_{48}`} /> 可把所有输入对齐到原点附近，让线性投影 <MathTex tex={String.raw`W_{\text{img}} \in \mathbb{R}^{2\times 48}`} /> 不需要偏置也能自由旋转方向，精确参数量 = <MathTex tex={String.raw`48\times 2 = 96`} />。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：图像单位向量 î ∈ ℝ²"
            to="下一步要做：文本塔查表相加得到 t̂ ∈ ℝ²"
          >
            图像已经落在了 2D 圆环上，接下来文本塔用同样极简的结构把“物体词 + 昼夜词”查表相加，送进同一个 2D 单位圆。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={4}
            title="文本塔词向量相加 + L2 归一化（2.1）"
            tone="#7ab3f8"
            shapeTex={String.raw`E_{\text{txt}} \in \mathbb{R}^{6\times 2}\ (12\text{ 参})`}
            tex={String.raw`\hat{t} = \operatorname{L2}\!\big(E_{\text{txt}}[\text{物体}] + E_{\text{txt}}[\text{昼夜}]\big)`}
            summary="词表只有 6 个词（4 个物体 + 2 个昼夜），每个词配 1 个 2 维可学习向量；拼句子时直接把两个词向量相加再做 L2 归一化。"
            liveStrip={
              <>
                <span style={{ color: '#7ab3f8', fontWeight: 600 }}>{`${clipData.shapes[selInfo.shape]} + ${clipData.tones[selInfo.tone]}：`}</span>
                <MathTex
                  tex={
                    isFinalSnap
                      ? String.raw`[${rawShapeVec.map((v) => v.toFixed(2)).join(',')}]+[${rawToneVec.map((v) => v.toFixed(2)).join(',')}]\xrightarrow{\text{L2}}[${tpSel[0].toFixed(3)},\,${tpSel[1].toFixed(3)}]`
                      : String.raw`\hat{t} = [${tpSel[0].toFixed(3)},\,${tpSel[1].toFixed(3)}],\quad \|\hat{t}\|_2 = ${Math.hypot(tpSel[0], tpSel[1]).toFixed(3)}`
                  }
                />
              </>
            }
          >
            <FormulaDetailFold tag="组合泛化数学原理" title="为何训练从未见过「★夜晚雪山」「★白天帆船」也能 100% 对齐？" tone="#7ab3f8">
              <p>
                8×8 图像里「天空（第 0～1 行）」与「物体（第 2～7 行）」在像素上是<strong>线性互不遮挡可加</strong>的；去均值后乘线性矩阵 <MathTex tex={String.raw`W_{\text{img}}`} /> 依然保留加法结构，正好与文本塔的 <MathTex tex={String.raw`E[\text{物体}]+E[\text{昼夜}]`} /> 一一对应。
              </p>
              <p>
                所以哪怕训练集里从未出现过「★夜晚雪山」或「★白天帆船」，两条学好的独立方向向量一相加，依然能 <strong>100%</strong> 精准落到对的位置！
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：2D 单位圆上的 î 与 t̂"
            to="下一步要做：算 8×8 余弦表并乘温度倍率 e^t"
          >
            两边向量都落在同一张圆环上之后，直接按 2.2 的公式做矩阵乘并乘可学习温度参数 <MathTex tex={String.raw`s = e^t`} />。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={4}
            title="温度相似度矩阵（2.2）"
            tone="#b497f8"
            shapeTex={String.raw`S \in \mathbb{R}^{8\times 8}\ (1\text{ 参})`}
            tex={String.raw`S = (\hat{I}\,\hat{T}^\top)\,e^{t}`}
            summary="训练期只取 6 组样本构成 6×6 矩阵算损失；展示期把 2 组未见组合一并拼进 8×8 矩阵，实时检验零样本对齐效果。"
            liveStrip={
              <>
                <span style={{ color: '#b497f8', fontWeight: 600 }}>{`当前 #${selPair}（E${snap.epoch}）：`}</span>
                <MathTex
                  tex={String.raw`\cos\theta = ${selCos.toFixed(3)}\ (\theta=${selAngleDeg.toFixed(1)}^\circ),\qquad s = e^t = ${snap.scale.toFixed(1)}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="训练与留出切分" title="6 组训练 + 2 组真零样本是怎么检验泛化的？" tone="#b497f8">
              <p>
                PyTorch 训练循环中只喂入 <strong>6 组</strong>图文对（反向传播永远见不到 <code>#5 夜晚雪山</code> 和 <code>#6 白天帆船</code>）。当前快照 <code>E{snap.epoch}</code> 的真实 Top-1 准确率：训练集 <strong>{Math.round(snap.trainTop1 * 100)}%</strong>，零样本留出集 <strong>{Math.round(snap.zeroShotTop1 * 100)}%</strong>。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：温度放大后的矩阵 S"
            to="下一步要做：用对比/Sigmoid 损失反向转动双塔"
          >
            最后一个组件就是 2.3 的损失函数：CLIP 固定 <code>b = 0</code>（活跃 109 参），SigLIP 开启可学习负偏置 <code>b</code>（用满全部 110 参）。
          </FormulaBridge>

          <FormulaStepCard
            step={4}
            total={4}
            title="对比损失头与 110 参精确总账（2.3）"
            tone="#63d48c"
            shapeTex={String.raw`\text{Total} = 110\text{ 参}`}
            tex={String.raw`\begin{aligned} \text{CLIP}:&\ \tfrac{1}{2}\big(\mathrm{CE}_r(S)+\mathrm{CE}_c(S)\big) \\ \text{SigLIP}:&\ \tfrac{1}{B}\textstyle\sum_{i,j}-\log\sigma\!\big(y_{ij}(S_{ij}+b)\big) \end{aligned}`}
            summary="CLIP 与 SigLIP 在这里只差 1 个标量偏置 b 和损失计算方式，其余 109 个参数完全同构——反向传播把所有正对角线齐刷刷推向 +1。"
            liveStrip={
              <>
                <span style={{ color: '#63d48c', fontWeight: 600 }}>{`当前 ${mode.toUpperCase()} · E${snap.epoch}：`}</span>
                <MathTex
                  tex={String.raw`s\cos\theta + b = ${snap.scale.toFixed(1)}\times ${selCos.toFixed(3)} + (${snap.bias.toFixed(1)}) = ${scaledLogit.toFixed(2)},\qquad \text{Loss} = ${snap.loss.toFixed(3)}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="精确参数账本" title="展开 110 参逐模块精确核对表（对齐 2.1～2.3）" tone="#63d48c">
              <div className="attn-matrix-scroll">
                <table className="vlm-compare-table" style={{ fontSize: '0.8rem' }}>
                  <thead>
                    <tr>
                      <th>对应步骤</th>
                      <th>模块与参数张量</th>
                      <th>核心算式</th>
                      <th style={{ textAlign: 'right' }}>精确参数</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td style={{ color: '#eab354', whiteSpace: 'nowrap' }}>2.1 图像塔投影 + L2</td>
                      <td className="mono">W_img [2×48] (无偏置)</td>
                      <td className="mono">î = L2((x₄₈ − μ₄₈) · W_imgᵀ)</td>
                      <td className="mono" style={{ textAlign: 'right' }}>96</td>
                    </tr>
                    <tr>
                      <td style={{ color: '#7ab3f8', whiteSpace: 'nowrap' }}>2.1 文本塔查表 + L2</td>
                      <td className="mono">E_txt [6×2] (4物体+2昼夜)</td>
                      <td className="mono">t̂ = L2(E[物体] + E[昼夜])</td>
                      <td className="mono" style={{ textAlign: 'right' }}>12</td>
                    </tr>
                    <tr>
                      <td style={{ color: '#b497f8', whiteSpace: 'nowrap' }}>2.2 可学习温度倍率</td>
                      <td className="mono">logit_scale (t)</td>
                      <td className="mono">S = (Î · T̂ᵀ) · e^t</td>
                      <td className="mono" style={{ textAlign: 'right' }}>1</td>
                    </tr>
                    <tr>
                      <td style={{ color: '#63d48c', whiteSpace: 'nowrap' }}>2.3 SigLIP 负偏置</td>
                      <td className="mono">bias (b)（CLIP 固定为 0）</td>
                      <td className="mono">ℓ = −log σ(y · (S + b))</td>
                      <td className="mono" style={{ textAlign: 'right' }}>1</td>
                    </tr>
                    <tr style={{ background: 'rgba(99,212,140,0.08)', fontWeight: 700 }}>
                      <td colSpan={3} style={{ color: '#63d48c' }}>总计（CLIP 活跃 109 参，SigLIP 全部 110 参）</td>
                      <td className="mono" style={{ textAlign: 'right', color: '#63d48c' }}>110</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">为什么要直接训成 2 维，不画复杂的降维图？</div>
          降维算法会扭曲真实夹角，甚至把原本不近的点画在一起。我们让 PyTorch 直接输出 <code>2D 单位圆</code>，你在圆环上看到的夹角就是模型内部算余弦的真几何。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">神奇现象：留出的「★夜晚雪山」「★白天帆船」怎么也对角线全绿？</div>
          训练时模型只见过“白天雪山”和“夜晚猫/杯/帆船”。但它学会了<strong>把“天空亮暗”和“物体形状”拆成两个独立方向相加</strong>！碰到从未见过的组合，两份特征自动相加就能落到对的文本箭头旁边。
        </div>
      </div>
    </div>
  );
}
