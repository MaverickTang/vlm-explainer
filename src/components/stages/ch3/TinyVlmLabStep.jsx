import { useId, useMemo, useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import vlmData from '../../../data/trained/ch3_tiny_vlm.json';
import { buildCh3SceneRgb, runCh3ClsBaseline, runCh3TinyVlm } from '../../../utils/demoInference.js';

const MICRO_VLM = [
  '① 切 4 块 4×4',
  '② 翻译成 8 维条',
  '③ 贴门牌 + 拼问题',
  '④ 问题Q射出注意力光束',
  '⑤ 对比答对 vs 瞎猜',
];
const TOK_LABELS = ['P0左上', 'P1右上', 'P2左下', 'P3右下', '问题Q'];

function rgb01Css(rgb) {
  return `rgb(${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v * 255)))).join(',')})`;
}

export default function TinyVlmLabStep({ sampleIdx, setSampleIdx, qIdx, setQIdx }) {
  const uid = useId().replace(/:/g, '');
  const arrowId = `${uid}-ar`;
  const [micro, setMicro] = useState(3);

  const sample = vlmData.samples[sampleIdx] || vlmData.samples[0];
  const sceneRgb = useMemo(
    () => buildCh3SceneRgb(sample.left, sample.right, vlmData.sprites),
    [sample],
  );
  const clsOut = useMemo(() => runCh3ClsBaseline(vlmData.clsBaseline.weights, sample.patches, qIdx), [sample, qIdx]);
  const vlmOut = useMemo(() => runCh3TinyVlm(vlmData.tinyVlm.weights, sample.patches, qIdx), [sample, qIdx]);
  const trueObjId = qIdx === 0 ? sample.left : sample.right;
  const qAttnToImg = vlmOut.attn[4].slice(0, 4);
  const clsPred = clsOut.probs.indexOf(Math.max(...clsOut.probs));
  const vlmPred = vlmOut.probs.indexOf(Math.max(...vlmOut.probs));

  // Unified 8x8 SVG canvas coords inside viewBox="0 0 240 278"
  const x0 = 28;
  const y0 = 38;
  const px = 23; // 8 * 23 = 184
  const tile = px * 4; // 92
  const patchMeta = [
    { idx: 0, r: 0, c: 0, x: x0, y: y0, cx: x0 + tile / 2, cy: y0 + tile / 2, label: 'P0', side: '左' },
    { idx: 1, r: 0, c: 1, x: x0 + tile, y: y0, cx: x0 + tile * 1.5, cy: y0 + tile / 2, label: 'P1', side: '右' },
    { idx: 2, r: 1, c: 0, x: x0, y: y0 + tile, cx: x0 + tile / 2, cy: y0 + tile * 1.5, label: 'P2', side: '左' },
    { idx: 3, r: 1, c: 1, x: x0 + tile, y: y0 + tile, cx: x0 + tile * 1.5, cy: y0 + tile * 1.5, label: 'P3', side: '右' },
  ];
  const qNode = { x: 120, y: 248 };

  const hi = (id) => micro === id;
  const leftFocusPct = ((qAttnToImg[0] + qAttnToImg[2]) * 100).toFixed(1);
  const rightFocusPct = ((qAttnToImg[1] + qAttnToImg[3]) * 100).toFixed(1);

  return (
    <div>
      {/* Top 5-block TinyVLM pipeline SVG synced to micro-steps */}
      <div className="panel-box" style={{ marginBottom: 12 }}>
        <div className="panel-label">
          <span>{`TinyVLM 真实网络全貌（${vlmData.metrics.vlmParams} 参数 · 点任一格联动下方画布）`}</span>
          <span className="mono" style={{ color: 'var(--ok-color)' }}>实测测试集 100%</span>
        </div>
        <div className="svg-wrap wide-scroll">
          <svg viewBox="0 0 760 88" role="img" aria-label="5-Token TinyVLM 数据流图">
            <defs>
              <marker id={arrowId} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                <path d="M0,0 L6,3 L0,6 z" fill="rgba(255,255,255,0.42)" />
              </marker>
            </defs>
            {[
              { x: 10, w: 126, t: '① 切 4 块 4×4', s: '4 × 48 像素值', c: '#7ab3f8', id: 0 },
              { x: 158, w: 140, t: '② MLP Projector', s: '48→12(ReLU)→8', c: '#eab354', id: 1 },
              { x: 320, w: 130, t: '③ 拼 5-Token', s: '[P0..P3, 问Q]', c: '#b497f8', id: 2 },
              { x: 472, w: 146, t: '④ 1层混合 Attn', s: '5×5 矩阵 + FFN', c: '#d4735e', id: 3 },
              { x: 640, w: 110, t: '⑤ 分类输出头', s: '8 → 4 物体概率', c: '#52d1a0', id: 4 },
            ].map((b, i, arr) => (
              <g key={b.t} onClick={() => setMicro(b.id)} style={{ cursor: 'pointer' }}>
                <rect
                  x={b.x}
                  y="14"
                  width={b.w}
                  height="60"
                  fill={hi(b.id) ? '#1f1b19' : '#0b0b0c'}
                  stroke={hi(b.id) ? b.c : 'rgba(255,255,255,0.18)'}
                  strokeWidth={hi(b.id) ? 2 : 1}
                />
                <text x={b.x + b.w / 2} y="39" textAnchor="middle" fill={hi(b.id) ? '#f2efe9' : '#b8b5b0'} fontSize="10.5">{b.t}</text>
                <text x={b.x + b.w / 2} y="58" textAnchor="middle" fill={b.c} fontSize="9" fontFamily="monospace">{b.s}</text>
                {i < arr.length - 1 && (
                  <line x1={b.x + b.w} y1="44" x2={arr[i + 1].x - 2} y2="44" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2" markerEnd={`url(#${arrowId})`} />
                )}
              </g>
            ))}
          </svg>
        </div>
      </div>

      <div className="panel-box">
        <div className="sub-toolbar" style={{ alignItems: 'center' }}>
          {vlmData.samples.map((s, i) => (
            <button key={s.label} type="button" className={`seg-btn ${sampleIdx === i ? 'active' : ''}`} onClick={() => setSampleIdx(i)}>
              {s.label}
            </button>
          ))}
          <div className="mode-switch-pill">
            <button type="button" className={qIdx === 0 ? 'active' : ''} onClick={() => setQIdx(0)}>问：左边是什么？</button>
            <button type="button" className={qIdx === 1 ? 'active' : ''} onClick={() => setQIdx(1)}>问：右边是什么？</button>
          </div>
        </div>

        <div className="sub-toolbar">
          {MICRO_VLM.map((lbl, i) => (
            <button key={lbl} type="button" className={`locator-chip ${micro === i ? 'active' : ''}`} onClick={() => setMicro(i)}>
              {lbl}
            </button>
          ))}
        </div>

        <div className="stage-grid-2" style={{ alignItems: 'start' }}>
          {/* Left: Reactive 8x8 pixel SVG canvas synced to ALL 5 micro-steps! */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <svg
              viewBox="0 0 240 278"
              style={{ width: '100%', maxWidth: 264, display: 'block', background: '#0b0b0c', border: '1px solid var(--border-strong)' }}
              role="img"
              aria-label="随 5 个微步同步变形的 8x8 双物体像素图"
            >
              {/* Top status banner per micro-step */}
              <rect
                x="18"
                y="8"
                width="204"
                height="22"
                rx="3"
                fill={micro === 4 ? (vlmPred === trueObjId ? '#0e2018' : '#2a1312') : '#17161c'}
                stroke={micro === 4 ? (vlmPred === trueObjId ? '#52d1a0' : '#d4735e') : '#eab354'}
                strokeWidth="1.1"
              />
              <text
                x="120"
                y="22.5"
                textAnchor="middle"
                fill={micro === 4 ? '#52d1a0' : '#f8df9c'}
                fontSize="8.5"
                fontFamily="monospace"
                fontWeight="700"
              >
                {micro === 0 && '✂️ 8×8 原图 → 按行主序切 4 块'}
                {micro === 1 && 'Projector：每块 48 数 → 8 维条'}
                {micro === 2 && '贴 2D 门牌 + 队尾接入问题 Q'}
                {micro === 3 && `问题 Q 正在扫描${qIdx === 0 ? '左半' : '右半'}像素！`}
                {micro === 4 && `VLM 答：${vlmData.objects[vlmPred].name} ✓ (${Math.round(vlmOut.probs[vlmPred] * 100)}%)`}
              </text>

              {/* Base 8x8 RGB scene */}
              {sceneRgb.map((row, r) =>
                row.map((rgb, c) => (
                  <rect
                    key={`${r}-${c}`}
                    x={x0 + c * px}
                    y={y0 + r * px}
                    width={px}
                    height={px}
                    fill={rgb01Css(rgb)}
                    stroke="rgba(0,0,0,0.22)"
                    strokeWidth="0.4"
                  />
                )),
              )}

              {/* Micro-step overlays on all 4 patches */}
              {patchMeta.map((pm) => {
                const wt = qAttnToImg[pm.idx];
                const isTargetSide = (qIdx === 0 && pm.c === 0) || (qIdx === 1 && pm.c === 1);
                const projVec = vlmOut.projOut[pm.idx];
                const dimAlpha =
                  micro === 1 ? 0.58 : micro === 3 ? Math.max(0, 0.55 - wt * 1.1) : micro === 4 ? (isTargetSide ? 0 : 0.6) : 0;

                return (
                  <g key={pm.idx}>
                    {dimAlpha > 0.02 && (
                      <rect x={pm.x} y={pm.y} width={tile} height={tile} fill={`rgba(11,11,12,${dimAlpha.toFixed(2)})`} />
                    )}
                    <rect
                      x={pm.x}
                      y={pm.y}
                      width={tile}
                      height={tile}
                      fill="none"
                      stroke={
                        (micro === 3 || micro === 4) && isTargetSide
                          ? '#eab354'
                          : micro === 0
                            ? 'rgba(234,179,84,0.85)'
                            : 'rgba(255,255,255,0.28)'
                      }
                      strokeWidth={(micro === 3 || micro === 4) && isTargetSide ? 2.4 : 1.3}
                      strokeDasharray={micro === 0 ? '4 2' : undefined}
                    />

                    {/* Patch index corner badge */}
                    <rect x={pm.x + 3} y={pm.y + 3} width="26" height="13" rx="2" fill="rgba(11,11,12,0.82)" />
                    <text x={pm.x + 16} y={pm.y + 12.5} textAnchor="middle" fill={isTargetSide ? '#f8df9c' : '#c9c4bc'} fontSize="7.4" fontFamily="monospace">
                      {pm.label}
                    </text>

                    {/* ② Mini 8-bar Projector output drawn right inside each patch */}
                    {micro === 1 && (
                      <g>
                        {projVec.map((val, d) => {
                          const h = Math.max(3, Math.min(34, Math.abs(val) * 18));
                          const bx = pm.x + 11 + d * 9;
                          const by = pm.cy + 14;
                          return (
                            <rect
                              key={d}
                              x={bx}
                              y={val >= 0 ? by - h : by}
                              width="6"
                              height={h}
                              fill={val >= 0 ? '#eab354' : '#7ab3f8'}
                              stroke="#0b0b0c"
                              strokeWidth="0.4"
                            />
                          );
                        })}
                        <line x1={pm.x + 9} y1={pm.cy + 14} x2={pm.x + 83} y2={pm.cy + 14} stroke="rgba(255,255,255,0.35)" strokeWidth="0.7" />
                      </g>
                    )}

                    {/* ③ Coordinate doorplate badge */}
                    {micro === 2 && (
                      <g>
                        <rect x={pm.cx - 26} y={pm.cy - 9} width="52" height="18" rx="2" fill="rgba(11,11,12,0.88)" stroke="#b497f8" strokeWidth="1.2" />
                        <text x={pm.cx} y={pm.cy + 3} textAnchor="middle" fill="#e4dcff" fontSize="8" fontFamily="monospace">
                          {`(${pm.r},${pm.c}) ${pm.side}`}
                        </text>
                      </g>
                    )}

                    {/* ④ Weight badge inside patch */}
                    {micro === 3 && (
                      <g>
                        <rect x={pm.cx - 18} y={pm.cy - 8} width="36" height="16" rx="2" fill="rgba(11,11,12,0.88)" stroke={isTargetSide ? '#eab354' : 'rgba(255,255,255,0.22)'} strokeWidth="1" />
                        <text x={pm.cx} y={pm.cy + 3} textAnchor="middle" fill={isTargetSide ? '#f8df9c' : '#a19f9a'} fontSize="8.2" fontFamily="monospace" fontWeight="700">
                          {`${Math.round(wt * 100)}%`}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* ④ Live attention beams shooting from bottom Question Q node up to all 4 patches */}
              {micro === 3 &&
                patchMeta.map((pm) => {
                  const wt = qAttnToImg[pm.idx];
                  if (wt < 0.04) return null;
                  return (
                    <line
                      key={`beam-${pm.idx}`}
                      x1={qNode.x}
                      y1={qNode.y - 16}
                      x2={pm.cx}
                      y2={pm.cy + 10}
                      stroke="#eab354"
                      strokeWidth={Math.max(1.1, wt * 11)}
                      strokeOpacity={Math.min(0.95, 0.25 + wt * 1.1)}
                      strokeLinecap="round"
                    />
                  );
                })}

              {/* Bottom Question Q node (visible on ③④⑤) */}
              <g>
                <rect
                  x="48"
                  y="232"
                  width="144"
                  height="32"
                  rx="4"
                  fill={micro >= 2 ? '#211912' : '#131317'}
                  stroke={micro >= 2 ? '#eab354' : 'rgba(255,255,255,0.16)'}
                  strokeWidth={micro >= 2 ? 1.6 : 1}
                />
                <text x="120" y="252" textAnchor="middle" fill={micro >= 2 ? '#f8df9c' : '#6c6a66'} fontSize="9.2" fontFamily="monospace" fontWeight="700">
                  {micro < 2 ? '等待接入文字问题…' : `问题 Q：「${qIdx === 0 ? '左边' : '右边'}是什么？」`}
                </text>
              </g>
            </svg>
            <span className="mono" style={{ fontSize: '0.67rem', color: 'var(--ink-subtle)' }}>
              {`正确答案：${vlmData.objects[trueObjId].name}（左${vlmData.objects[sample.left].name} · 右${vlmData.objects[sample.right].name}）`}
            </span>
          </div>

          {/* Right: Live Micro-step Tensor Inspector */}
          <div style={{ background: '#0b0b0c', border: '1px solid var(--border)', padding: 12 }}>
            {micro === 0 && (
              <div style={{ fontSize: '0.81rem', color: 'var(--ink-muted)', lineHeight: 1.72 }}>
                <MathTex display tex={String.raw`X_{\text{raw}}\,[8\times 8\times 3] \;\longrightarrow\; X_{\text{patch}}\,[4\times 48]`} />
                左边是一张真实的 <strong>8×8 彩色像素图</strong>，按正常阅读顺序（从左到右、从上到下）切成 4 块 <code>4×4×3 = 48</code> 维 Patch：
                <br />• <code>P0(左上)、P2(左下)</code> 拼出<strong>{vlmData.objects[sample.left].name}</strong>
                <br />• <code>P1(右上)、P3(右下)</code> 拼出<strong>{vlmData.objects[sample.right].name}</strong>
                <br />下一步点 <strong>「② 翻译成 8 维条」</strong>，看 Projector 把每块变成跟文字同宽的向量。
              </div>
            )}
            {micro === 1 && (
              <div>
                <MathTex
                  display
                  tex={String.raw`\begin{aligned}
E_{\text{vis}} &= \operatorname{ReLU}(X_{\text{patch}} W_1 + b_1)\, W_2 + b_2 \\
&[4\times 48] \to [4\times 12] \to [4\times 8]\quad(692\text{ 参})
\end{aligned}`}
                />
                <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--q-color)', marginBottom: 6 }}>
                  左图已把 4 块各自投影成 8 维小柱条（48 → 12 → 8）：
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--ink-subtle)', marginBottom: 6 }}>以 P0（左上角）为例，8 个真实输出数值：</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
                  {vlmOut.projOut[0].map((v, i) => (
                    <span key={i} className="matrix-cell q" style={{ minWidth: 0, height: 28, fontSize: '0.66rem' }}>{v.toFixed(2)}</span>
                  ))}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--ink-subtle)', marginTop: 8 }}>
                  黄色柱代表正数，蓝色柱代表负数。这一步相当于把“像素颜色语言”翻译成了 LLM 听得懂的“8 维词向量语言”。
                </div>
              </div>
            )}
            {micro === 2 && (
              <div>
                <MathTex
                  display
                  tex={String.raw`\begin{aligned}
H_0 &= [E_{\text{vis}} + E_{\text{pos}};\, E_q] \in \mathbb{R}^{5\times 8} \\
&\text{位置门牌 } 32\text{ 参} + \text{提问槽 } 16\text{ 参} = 48\text{ 参}
\end{aligned}`}
                />
                <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--v-color)', marginBottom: 8 }}>
                  左图每块贴上了 (行,列) 坐标门牌，现在排成 1 条 5-Token 混合队列：
                </div>
                <div className="seq-token-strip" style={{ marginBottom: 10 }}>
                  <span className="seq-token-chip img">P0(0,0 左)</span>
                  <span className="seq-token-chip img">P1(0,1 右)</span>
                  <span className="seq-token-chip img">P2(1,0 左)</span>
                  <span className="seq-token-chip img">P3(1,1 右)</span>
                  <span className="seq-token-chip txt active">{qIdx === 0 ? '问:左' : '问:右'}</span>
                </div>
                <div className="math-calc-box" style={{ fontSize: '0.76rem', padding: '8px 10px', marginBottom: 8 }}>
                  <div style={{ color: 'var(--ink-subtle)', marginBottom: 3 }}>
                    真实 P0 前 4 维实算（加可学习 2D 门牌）：
                  </div>
                  <div style={{ color: '#eab354' }}>
                    {`E_vis[P0] = [${vlmOut.projOut[0].slice(0, 4).map((v) => v.toFixed(2)).join(', ')}, …]`}
                  </div>
                  <div style={{ color: '#b497f8' }}>
                    {`+ E_pos[0] = [${vlmData.tinyVlm.weights.pos_img[0][0].slice(0, 4).map((v) => (v >= 0 ? `+${v.toFixed(2)}` : v.toFixed(2))).join(', ')}, …]`}
                  </div>
                  <div style={{ color: '#63d48c', fontWeight: 700 }}>
                    {`= H₀[0]    = [${vlmOut.imgTok[0].slice(0, 4).map((v) => v.toFixed(2)).join(', ')}, …]`}
                  </div>
                </div>
                <div style={{ fontSize: '0.77rem', color: 'var(--ink-muted)', lineHeight: 1.68 }}>
                  就像把 4 张拼图照片摆在桌前，最后再递进一张纸条写着“{qIdx === 0 ? '左边' : '右边'}是什么？”。
                </div>
              </div>
            )}
            {micro === 3 && (
              <div>
                <MathTex
                  display
                  tex={String.raw`\begin{aligned}
A &= \operatorname{Softmax}\!\left(\frac{Q K^\top}{\sqrt{8}} + M_{\text{hyb}}\right) \\
H_1 &= \operatorname{FFN}(\operatorname{LN}_2(H')) + H'\quad(576\text{ 参})
\end{aligned}`}
                />
                <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--accent)', marginBottom: 6 }}>
                  真实 5×5 混合注意力矩阵（右上角 <code>图→问</code> 被遮挡为 ×）：
                </div>
                <div className="attn-matrix-scroll">
                  <div style={{ display: 'inline-grid', gridTemplateColumns: '48px repeat(5, 40px)', gap: 2 }}>
                    <span />
                    {TOK_LABELS.map((lbl) => (
                      <span key={lbl} className="mono" style={{ fontSize: '0.56rem', color: '#a19f9a', textAlign: 'center' }}>{lbl.slice(0, 2)}</span>
                    ))}
                    {vlmOut.attn.map((row, r) => (
                      <div key={r} style={{ display: 'contents' }}>
                        <span className="mono" style={{ fontSize: '0.58rem', color: r === 4 ? '#eab354' : '#7ab3f8', alignSelf: 'center' }}>{TOK_LABELS[r]}</span>
                        {row.map((val, c) => {
                          const masked = r < 4 && c === 4;
                          const alpha = Math.min(0.92, val * 1.65);
                          return (
                            <span
                              key={c}
                              className="mono"
                              style={{
                                height: 26,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '0.58rem',
                                background: masked ? '#131316' : r === 4 ? `rgba(234,179,84,${alpha.toFixed(2)})` : `rgba(122,179,248,${alpha.toFixed(2)})`,
                                color: masked ? '#555450' : val > 0.35 ? '#0b0b0c' : '#e4e1dc',
                                fontWeight: val > 0.35 ? 700 : 400,
                                border: masked ? '1px dashed rgba(212,115,94,0.45)' : '1px solid rgba(255,255,255,0.06)',
                              }}
                            >
                              {masked ? '×' : `${Math.round(val * 100)}%`}
                            </span>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
                <div style={{ fontSize: '0.73rem', color: 'var(--ink-subtle)', marginTop: 8 }}>
                  {`看最后一行（问题Q）和左图光束：切换提问到「${qIdx === 0 ? '左边' : '右边'}」，黄光立刻自动瞄准 ${qIdx === 0 ? 'P0/P2（左半边）' : 'P1/P3（右半边）'}！`}
                </div>
              </div>
            )}
            {micro === 4 && (
              <div>
                <MathTex
                  display
                  tex={String.raw`\begin{aligned}
\text{logits} &= H_1[4]\, W_{\text{head}} + b_{\text{head}} \in \mathbb{R}^4 \\
\text{probs} &= \operatorname{Softmax}(\text{logits})\quad(36\text{ 参})
\end{aligned}`}
                />
                <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--ok-color)', marginBottom: 8 }}>
                  同一张 8×8 像素图，两个真实 PyTorch 模型的最终回答：
                </div>
                <div className="vlm-kpi-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
                  <div className="vlm-kpi" style={{ borderColor: clsPred === trueObjId ? 'var(--ok-border)' : 'var(--hot-border)' }}>
                    <div className="vlm-kpi-label">单 [CLS] 猜</div>
                    <div className="vlm-kpi-val" style={{ color: clsPred === trueObjId ? 'var(--ok-color)' : 'var(--hot-color)' }}>
                      {`${vlmData.objects[clsPred].name} ${Math.round(clsOut.probs[clsPred] * 100)}%`}
                    </div>
                  </div>
                  <div className="vlm-kpi" style={{ borderColor: 'var(--ok-border)' }}>
                    <div className="vlm-kpi-label">Tiny VLM 答</div>
                    <div className="vlm-kpi-val" style={{ color: 'var(--ok-color)' }}>
                      {`${vlmData.objects[vlmPred].name} ${Math.round(vlmOut.probs[vlmPred] * 100)}%`}
                    </div>
                  </div>
                </div>
                <div className="math-calc-box" style={{ fontSize: '0.76rem', padding: '9px 10px', marginTop: 10 }}>
                  <div style={{ color: '#eab354', wordBreak: 'break-word' }}>
                    {`TinyVLM logits = [${vlmData.objects.map((o, i) => `${o.name}:${vlmOut.logits[i].toFixed(2)}`).join(', ')}]`}
                  </div>
                  <div style={{ color: '#63d48c', fontWeight: 700, wordBreak: 'break-word' }}>
                    {`TinyVLM probs  = [${vlmData.objects.map((o, i) => `${o.name}:${(vlmOut.probs[i] * 100).toFixed(1)}%`).join(', ')}]`}
                  </div>
                  <div style={{ color: '#f4a896', wordBreak: 'break-word' }}>
                    {`单 [CLS] probs = [${vlmData.objects.map((o, i) => `${o.name}:${(clsOut.probs[i] * 100).toFixed(1)}%`).join(', ')}]`}
                  </div>
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: 10, lineHeight: 1.65 }}>
                  左图自动高亮了被问到的那一半区域！Tiny VLM 靠保留空间坐标 + 混合掩码，测试集 <strong>100% 全对</strong>；单 [CLS] 因为左右求平均混淆，只能停在 <strong>{Math.round(vlmData.metrics.clsTestAcc * 100)}%</strong>。
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <MathDeepDive
        title="融会贯通：1,352 参真实 PyTorch TinyVLM 5 步公式链与精确参数账本"
        badge="692 + 48 + 576 + 36 = 1,352 参"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            完整前向：
            <MathTex tex={String.raw`X_{\text{raw}} \to X_{\text{patch}} \to E_{\text{vis}} \to H_0 \to H_1 \to \text{probs}`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            切换上方样本或提问左右，5 张卡片中的实算数值会同步联动。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={5}
            title="行主序切块：保留 4 块 4×4 RGB 空间网格"
            tone="#7ab3f8"
            shapeTex={String.raw`[8\times 8\times 3] \to [4\times 48]`}
            tex={String.raw`X_{\text{patch}} = \operatorname{Patchify}_{4\times 4}(X_{\text{raw}}) \in \mathbb{R}^{4\times 48}`}
            summary="把 8×8 彩色图按阅读顺序切出左上 P0、右上 P1、左下 P2、右下 P3 共 4 块，每块 16 个像素展开为 48 维。"
            liveStrip={
              <>
                <span style={{ color: '#7ab3f8', fontWeight: 600 }}>当前场景：</span>
                {`左半 (P0, P2) = ${vlmData.objects[sample.left].name} ｜ 右半 (P1, P3) = ${vlmData.objects[sample.right].name}（纯切分，0 参数）`}
              </>
            }
          >
            <FormulaDetailFold tag="张量对应" title="为什么不做卷积提取特征，而是直接拉平像素？" tone="#7ab3f8">
              <p>
                为了让读者能用最小参数量（总计 <code>1,352</code> 参）在浏览器里真实跑通端到端 PyTorch 权重，本节直接把每块 <code>4×4×3</code> 像素拉平成 48 维输入向量，下一步交给 MLP Projector 统一完成线性特征抽取与维度对齐。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：4 行 48 维像素特征 X_patch"
            to="下一步要做：过 2 层 MLP 翻译成 LLM 听得懂的 8 维向量"
          >
            48 维原始 RGB 数值还没法和文本提问词槽直接对话。下一步让 2 层 MLP Projector 把每块分别压缩映射成 8 维“视觉单词”。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={5}
            title="2 层 MLP Projector：像素 → 8 维词向量空间"
            tone="#eab354"
            shapeTex={String.raw`[4\times 48] \to [4\times 8]\ (692\text{ 参})`}
            tex={String.raw`\begin{aligned}
E_{\text{vis}} &= \operatorname{ReLU}(X_{\text{patch}} W_1 + b_1)\, W_2 + b_2 \\
W_1 &\in \mathbb{R}^{48\times 12},\quad W_2 \in \mathbb{R}^{12\times 8}
\end{aligned}`}
            summary="逐块执行 48 → 12(ReLU) → 8 的非线性映射，对应上方微步 ② 里每块图中心画出的 8 根黄蓝小柱条。"
            liveStrip={
              <>
                <span style={{ color: '#eab354', fontWeight: 600 }}>实时 P0 前 4 维输出：</span>
                <MathTex tex={String.raw`E_{\text{vis}}[P_0]_{0:4} = \begin{bmatrix} ${vlmOut.projOut[0].slice(0, 4).map((v) => v.toFixed(2)).join(' & ')} \end{bmatrix}`} />
              </>
            }
          >
            <FormulaDetailFold tag="参数手算" title="692 个参数是从哪里算出来的？" tone="#eab354">
              <MathTex
                display
                tex={String.raw`\begin{aligned}
P_{\text{proj}} &= \underbrace{(48\times 12 + 12)}_{\text{proj1\_w/b} = 588} + \underbrace{(12\times 8 + 8)}_{\text{proj2\_w/b} = 104} = 692
\end{aligned}`}
              />
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：4 块同宽的 8 维视觉单词 E_vis"
            to="下一步要做：贴上 2D 位置门牌并在队尾拼入提问词槽 E_q"
          >
            注意此时 4 块图像还不知道自己站在左上还是右下，队伍里也还没有用户的问题。下一步加上可学习位置向量并在末尾接上问题 Q。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={5}
            title="贴门牌 + 拼成 5-Token 混合序列"
            tone="#b497f8"
            shapeTex={String.raw`H_0 \in \mathbb{R}^{5\times 8}\ (48\text{ 参})`}
            tex={String.raw`H_0 = \big[\, E_{\text{vis}} + E_{\text{pos}}\;;\; E_q \,\big] \in \mathbb{R}^{5\times 8}`}
            summary="给 4 块视觉向量分别加上可学习位置门牌 E_pos（4×8 = 32 参），再把当前问题向量 E_q（从 2×8 = 16 参里按左/右查表）拼在第 5 行。"
            liveStrip={
              <>
                <span style={{ color: '#b497f8', fontWeight: 600 }}>{`当前 P0 叠加门牌后前 4 维：`}</span>
                <MathTex tex={String.raw`H_0[0]_{0:4} = \begin{bmatrix} ${vlmOut.imgTok[0].slice(0, 4).map((v) => v.toFixed(2)).join(' & ')} \end{bmatrix}`} />
              </>
            }
          >
            <FormulaDetailFold tag="参数手算" title="pos_img 与 q_emb 的 48 个参数怎么来的？" tone="#b497f8">
              <p>
                <code>pos_img</code> 为 4 块各存 1 条 8 维门牌（<MathTex tex="4\times 8 = 32" /> 参）；<code>q_emb</code> 分别为「左边是什么？」和「右边是什么？」存 1 条 8 维向量（<MathTex tex="2\times 8 = 16" /> 参），合计 <strong>48 参</strong>。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：带坐标门牌的 5-Token 混合序列 H_0"
            to="下一步要做：1 层混合掩码 Transformer 让问题 Q 瞄准正确半边"
          >
            图像与问题已经排进了同一条队列。下一步送进 1 层带混合掩码的 Transformer：图像之间双向互看、问题 Q 看全图，但禁止图像提前偷看问题。
          </FormulaBridge>

          <FormulaStepCard
            step={4}
            total={5}
            title="1 层混合注意力 Transformer Block"
            tone="#d4735e"
            shapeTex={String.raw`A \in \mathbb{R}^{5\times 5},\ H_1 \in \mathbb{R}^{5\times 8}\ (576\text{ 参})`}
            tex={String.raw`\begin{aligned}
A &= \operatorname{Softmax}\!\left(\frac{Q K^\top}{\sqrt{8}} + M_{\text{hyb}}\right) \\
H' &= (AV)W_O + H_0,\quad H_1 = \operatorname{FFN}(\operatorname{LN}_2(H')) + H'
\end{aligned}`}
            summary="右上角 图→问 位置设 −∞ 封锁；第 5 行（问题 Q）放行看到全部 4 块图像，自动把注意力权重集中到被问到的那一半。"
            liveStrip={
              <>
                <span style={{ color: '#d4735e', fontWeight: 600 }}>{`当前提问「${qIdx === 0 ? '左边' : '右边'}」注意力分布：`}</span>
                {`左半 (P0+P2) = ${leftFocusPct}% ｜ 右半 (P1+P3) = ${rightFocusPct}%`}
              </>
            }
          >
            <FormulaDetailFold tag="参数手算" title="576 个参数逐项拆解（Pre-LN + Attn + FFN）" tone="#d4735e">
              <MathTex
                display
                tex={String.raw`\begin{aligned}
P_{\text{blk}} &= \underbrace{16}_{\text{LN}_1} + \underbrace{264}_{QKV/O} + \underbrace{16}_{\text{LN}_2} + \underbrace{(144 + 136)}_{\text{FFN } 8\to 16\to 8} = 576
\end{aligned}`}
              />
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：融合完视觉上下文的问题行向量 H_1[4]"
            to="下一步要做：线性分类头输出 4 种物体概率"
          >
            队尾第 5 行（下标 4）已经把被问那一侧的特征抄进了自己的 8 维向量。最后接一个线性头映射成 4 个物体的得分与概率。
          </FormulaBridge>

          <FormulaStepCard
            step={5}
            total={5}
            title="分类输出头：从问题向量读出答案"
            tone="#52d1a0"
            shapeTex={String.raw`[1\times 8] \to [1\times 4]\ (36\text{ 参})`}
            tex={String.raw`\operatorname{probs} = \operatorname{Softmax}\!\big(H_1[4]\, W_{\text{head}} + b_{\text{head}}\big) \in \mathbb{R}^4`}
            summary="只读取队尾问题槽 H₁[4]，乘上 8×4 权重表加偏置（36 参）并做 Softmax，得到橘猫/蓝杯/绿松/暖阳的概率分布。"
            liveStrip={
              <>
                <span style={{ color: '#52d1a0', fontWeight: 700 }}>{`当前实测输出：`}</span>
                {`TinyVLM = ${vlmData.objects[vlmPred].name} ${(vlmOut.probs[vlmPred] * 100).toFixed(1)}% ｜ 单 [CLS] = ${vlmData.objects[clsPred].name} ${(clsOut.probs[clsPred] * 100).toFixed(1)}%`}
              </>
            }
          >
            <FormulaDetailFold tag="为什么只读 H_1[4]" title="为什么不把 5 行向量求平均再分类？" tone="#52d1a0">
              <p>
                因为只有队尾第 4 行（问题 Q）知道用户此刻问的是「左边」还是「右边」，并且已经通过混合注意力定向抄回了对应半边的物体特征；如果再把整条序列求平均，反而会重新混入另一侧无关物体的颜色噪声。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>

        <div className="mono" style={{ fontSize: '0.84rem', color: 'var(--ink)', margin: '16px 0 6px' }}>
          精确参数总账本（PyTorch 实测权重 1,352 参，零遗漏）
        </div>
        <div className="attn-matrix-scroll">
          <table className="vlm-compare-table" style={{ fontSize: '0.8rem' }}>
            <thead>
              <tr>
                <th>模块</th>
                <th>PyTorch 张量名</th>
                <th>张量形状与算式</th>
                <th style={{ textAlign: 'right' }}>精确参数</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ color: '#eab354', whiteSpace: 'nowrap' }}>② 2 层 MLP Projector</td>
                <td className="mono">proj1_w/b, proj2_w/b</td>
                <td className="mono">(48×12+12) + (12×8+8)</td>
                <td className="mono" style={{ textAlign: 'right' }}>692</td>
              </tr>
              <tr>
                <td style={{ color: '#b497f8', whiteSpace: 'nowrap' }}>③ 位置门牌 + 提问槽</td>
                <td className="mono">pos_img, q_emb</td>
                <td className="mono">(4×8) + (2×8)</td>
                <td className="mono" style={{ textAlign: 'right' }}>48</td>
              </tr>
              <tr>
                <td style={{ color: '#d4735e', whiteSpace: 'nowrap' }}>④ 1 层混合 Transformer</td>
                <td className="mono">ln1, wq/wk/wv/wo, ln2, ff1/ff2</td>
                <td className="mono">16 + 264 + 16 + (144+136)</td>
                <td className="mono" style={{ textAlign: 'right' }}>576</td>
              </tr>
              <tr>
                <td style={{ color: '#52d1a0', whiteSpace: 'nowrap' }}>⑤ 4 分类输出头</td>
                <td className="mono">head_w, head_b</td>
                <td className="mono">8×4 + 4（仅读第 4 行 Q）</td>
                <td className="mono" style={{ textAlign: 'right' }}>36</td>
              </tr>
              <tr style={{ background: 'rgba(82,209,160,0.08)', fontWeight: 700 }}>
                <td colSpan={3} style={{ color: '#52d1a0' }}>总计（实测测试集空间问答准确率 100%）</td>
                <td className="mono" style={{ textAlign: 'right', color: '#52d1a0' }}>1,352</td>
              </tr>
            </tbody>
          </table>
        </div>
      </MathDeepDive>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">什么是「混合注意力掩码」（Hybrid Mask）？</div>
          4 块图片是一张早已拍好的静态照片，彼此开<strong>双向互看</strong>（右上角 <code>图→问</code> 打叉，防止提前偷看问题）；文字问题放在队尾按因果规则往回看全部图像，既保留视觉全局理解，又兼容 LLM 逐字续写。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">注意：这里 4 块是按正常阅读顺序编号</div>
          <code>P0</code> 左上、<code>P1</code> 右上、<code>P2</code> 左下、<code>P3</code> 右下，与你平时看书、切拼图的直觉完全一致——问左边时模型自动亮起 <code>P0 + P2</code>，问右边亮起 <code>P1 + P3</code>。
        </div>
      </div>
    </div>
  );
}
