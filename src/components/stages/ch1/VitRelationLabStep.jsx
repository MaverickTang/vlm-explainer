import { useId, useMemo, useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import vitData from '../../../data/trained/ch1_vit_relation.json';
import { buildPetMealImageCHW, runCh1ShallowCnn, runCh1TinyVit } from '../../../utils/demoInference.js';

const MICRO_STEPS = [
  '① 输入 12×12 餐桌图',
  '② 切 9 块 (3×3) & W_E 投影',
  '③ 加 2D 位置 + [CLS]',
  '④ 真实 [CLS] 2头注意力连线',
  '⑤ [CLS] 输出端菜结果',
];

const ANIMAL_LABEL = { cat: '橘猫', dog: '蓝狗' };
const FOOD_LABEL = { fish: '小鱼', bone: '骨头' };
const CNN_WIN_COL = { left: 0, mid: 3, right: 7 };

function rgbStr(r, g, b) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}

/**
 * Ch1 Step 6: REAL PyTorch-trained ShallowCNN vs 2-Head TinyViT on 12x12 '给小动物端菜'.
 * Left 12x12 SVG canvas dynamically transforms across ALL 5 micro-steps.
 */
export default function VitRelationLabStep() {
  const uid = useId().replace(/:/g, '');
  const arrowMuted = `${uid}-ar-m`;
  const arrowAccent = `${uid}-ar-a`;
  const arrowOk = `${uid}-ar-o`;

  const [animal, setAnimal] = useState('cat');
  const [food, setFood] = useState('fish');
  const [micro, setMicro] = useState(1); // default to ② so user sees 3x3 slicing right away
  const [cnnWinPos, setCnnWinPos] = useState('left'); // 'left' | 'mid' | 'right'
  const [attnView, setAttnView] = useState('avg'); // 'avg' | 'h0' | 'h1'

  const imgCHW = useMemo(
    () => buildPetMealImageCHW(animal, food, vitData.sprites, vitData.colors),
    [animal, food],
  );

  const cnnOut = useMemo(() => runCh1ShallowCnn(vitData.cnn.weights, imgCHW), [imgCHW]);
  const vitOut = useMemo(() => runCh1TinyVit(vitData.vit.weights, imgCHW), [imgCHW]);

  const trueMatch = (animal === 'cat' && food === 'fish') || (animal === 'dog' && food === 'bone') ? 1 : 0;
  const cnnPred = cnnOut.probs[1] >= 0.5 ? 1 : 0;
  const vitPred = vitOut.probs[1] >= 0.5 ? 1 : 0;

  // [CLS] -> P0..P8 attention weights (indices 1..9)
  const clsAvg = vitOut.attn[0].slice(1);
  const h0ToP = vitOut.attnHeads[0][0].slice(1);
  const h1ToP = vitOut.attnHeads[1][0].slice(1);
  const activeWeights = attnView === 'h0' ? h0ToP : attnView === 'h1' ? h1ToP : clsAvg;
  const otherSum = activeWeights.reduce((s, v, idx) => (idx === 3 || idx === 5 ? s : s + v), 0);

  // Unified 12x12 canvas layout inside viewBox="0 0 216 254"
  const x0 = 18;
  const y0 = 42;
  const px = 15; // 12 * 15 = 180
  const tilePx = 60; // 4 * 15 = 60
  const patchBox = (idx) => {
    const r = Math.floor(idx / 3);
    const c = idx % 3;
    const x = x0 + c * tilePx;
    const y = y0 + r * tilePx;
    return { x, y, r, c, cx: x + tilePx / 2, cy: y + tilePx / 2 };
  };

  const p3Box = patchBox(3);
  const p5Box = patchBox(5);
  const winX = x0 + CNN_WIN_COL[cnnWinPos] * px;
  const winY = y0 + 3 * px; // rows 3..7 (5x5 covers animal/food row band)

  const archHi = (id) => {
    if (micro === 0) return id === 'in';
    if (micro === 1) return id === 'cnn1' || id === 'patch';
    if (micro === 2) return id === 'cnn2' || id === 'pos';
    if (micro === 3) return id === 'cnn2' || id === 'attn';
    return id === 'cnn_out' || id === 'vit_out';
  };

  const statusText = [
    `当前视图：12×12 原图 + CNN 5×5 滑窗`,
    `当前视图：已按 4×4 切成 9 块（3×3 = P0..P8）`,
    `当前视图：9 块已贴 (行,列) 门牌 + 队首 [CLS]`,
    `当前视图：[CLS] 正在向全图发射真实注意力`,
    `当前视图：[CLS] 对比 P3/P5 得出最终判断`,
  ][micro];

  return (
    <div>
      {/* 4 Quick Presets */}
      <div className="sub-toolbar" style={{ alignItems: 'center', marginBottom: 10 }}>
        <span className="mono" style={{ fontSize: 11, color: 'var(--ink-subtle)' }}>真实餐桌样本：</span>
        {vitData.samples.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`seg-btn ${animal === s.animal && food === s.food ? 'active' : ''}`}
            onClick={() => {
              setAnimal(s.animal);
              setFood(s.food);
            }}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Dual Architecture Comparison SVG synced to micro-steps */}
      <div className="panel-box" style={{ marginBottom: 12 }}>
        <div className="panel-label">
          <span>双网络结构同屏对照（高亮区随下方微步 ①→⑤ 同步移动）</span>
          <span className="mono" style={{ color: 'var(--ok-color)' }}>
            {`实测准确率：CNN ${Math.round(vitData.metrics.cnnTestAcc * 100)}% vs ViT ${Math.round(vitData.metrics.vitTestAcc * 100)}%`}
          </span>
        </div>
        <div className="svg-wrap wide-scroll">
          <svg viewBox="0 0 760 156" role="img" aria-label="ShallowCNN 与 2头 TinyViT 双架构对比图">
            <defs>
              <marker id={arrowMuted} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse">
                <path d="M0,1 L7,4 L0,7 z" fill="rgba(255,255,255,0.42)" />
              </marker>
              <marker id={arrowAccent} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse">
                <path d="M0,1 L7,4 L0,7 z" fill="#d4735e" />
              </marker>
              <marker id={arrowOk} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse">
                <path d="M0,1 L7,4 L0,7 z" fill="#52d1a0" />
              </marker>
            </defs>

            <rect x="8" y="40" width="94" height="76" fill={archHi('in') ? '#1e1917' : '#0b0b0c'} stroke={archHi('in') ? '#d4735e' : '#7ab3f8'} strokeWidth={archHi('in') ? 2 : 1.1} />
            <text x="55" y="64" textAnchor="middle" fill="#7ab3f8" fontSize="10" fontFamily="monospace">12×12×3</text>
            <text x="55" y="83" textAnchor="middle" fill="#f2efe9" fontSize="11">餐桌场景</text>
            <text x="55" y="101" textAnchor="middle" fill="#6c6a66" fontSize="9.2" fontFamily="monospace">左动物·右餐盘</text>

            <path d="M102,60 L134,40" fill="none" stroke="rgba(255,255,255,0.34)" strokeWidth="1.2" markerEnd={`url(#${arrowMuted})`} />
            <path d="M102,96 L134,118" fill="none" stroke="rgba(255,255,255,0.34)" strokeWidth="1.2" markerEnd={`url(#${arrowMuted})`} />

            {/* Top Row: ShallowCNN */}
            <text x="140" y="14" fill="#d4735e" fontSize="10" fontFamily="monospace">
              {`ShallowCNN · ${vitData.metrics.cnnParams} 参（感受野 5×5，跨不过中间 4 列空桌面）`}
            </text>
            <rect x="138" y="20" width="128" height="44" fill={archHi('cnn1') ? '#201614' : '#0b0b0c'} stroke={archHi('cnn1') ? '#d4735e' : 'rgba(212,115,94,0.45)'} strokeWidth={archHi('cnn1') ? 1.8 : 1} />
            <text x="202" y="38" textAnchor="middle" fill="#f2efe9" fontSize="10.2">Conv1 3×3 + ReLU</text>
            <text x="202" y="54" textAnchor="middle" fill="#a19f9a" fontSize="9.2" fontFamily="monospace">12×12×6 · RF=3×3</text>
            <path d="M266,42 L292,42" fill="none" stroke="rgba(255,255,255,0.34)" strokeWidth="1.2" markerEnd={`url(#${arrowMuted})`} />

            <rect x="296" y="20" width="136" height="44" fill={archHi('cnn2') ? '#201614' : '#0b0b0c'} stroke={archHi('cnn2') ? '#d4735e' : 'rgba(212,115,94,0.45)'} strokeWidth={archHi('cnn2') ? 1.8 : 1} />
            <text x="364" y="38" textAnchor="middle" fill="#f2efe9" fontSize="10.2">Conv2 3×3 + ReLU</text>
            <text x="364" y="54" textAnchor="middle" fill="#d4735e" fontSize="9.2" fontFamily="monospace">12×12×6 · RF=5×5 ✗</text>
            <path d="M432,42 L458,42" fill="none" stroke="rgba(255,255,255,0.34)" strokeWidth="1.2" markerEnd={`url(#${arrowMuted})`} />

            <rect x="462" y="20" width="124" height="44" fill={archHi('cnn_out') ? '#201614' : '#0b0b0c'} stroke={archHi('cnn_out') ? '#d4735e' : 'rgba(212,115,94,0.45)'} strokeWidth={archHi('cnn_out') ? 1.8 : 1} />
            <text x="524" y="38" textAnchor="middle" fill="#f2efe9" fontSize="10.2">全局均值 + 线性头</text>
            <text x="524" y="54" textAnchor="middle" fill="#a19f9a" fontSize="9.2" fontFamily="monospace">6 → 2 类</text>
            <path d="M586,42 L614,42" fill="none" stroke="#d4735e" strokeWidth="1.2" markerEnd={`url(#${arrowAccent})`} />

            <rect x="618" y="20" width="132" height="44" fill={cnnPred === trueMatch ? '#0d1a15' : '#241312'} stroke={cnnPred === trueMatch ? '#52d1a0' : '#d4735e'} strokeWidth="1.2" />
            <text x="684" y="39" textAnchor="middle" fill={cnnPred === trueMatch ? '#52d1a0' : '#d4735e'} fontSize="10.8" fontFamily="monospace">
              {`${cnnPred ? '端对了' : '端错了'} ${Math.round(cnnOut.probs[cnnPred] * 100)}%`}
            </text>
            <text x="684" y="55" textAnchor="middle" fill="#a19f9a" fontSize="9.2" fontFamily="monospace">
              {cnnPred === trueMatch ? '蒙对了' : '猜错了'}
            </text>

            {/* Bottom Row: 2-Head TinyViT */}
            <text x="140" y="88" fill="#52d1a0" fontSize="10" fontFamily="monospace">
              {`TinyViT · ${vitData.metrics.vitParams} 参（1层 2头双向互看 · [CLS] 同时盯住 P3 动物与 P5 餐盘）`}
            </text>
            <rect x="138" y="94" width="114" height="48" fill={archHi('patch') ? '#13201b' : '#0b0b0c'} stroke={archHi('patch') ? '#52d1a0' : 'rgba(82,209,160,0.45)'} strokeWidth={archHi('patch') ? 1.8 : 1} />
            <text x="195" y="114" textAnchor="middle" fill="#f2efe9" fontSize="10.2">Patchify W_E</text>
            <text x="195" y="131" textAnchor="middle" fill="#eab354" fontSize="9.2" fontFamily="monospace">9×48 → 9×8</text>
            <path d="M252,118 L272,118" fill="none" stroke="rgba(255,255,255,0.34)" strokeWidth="1.2" markerEnd={`url(#${arrowMuted})`} />

            <rect x="276" y="94" width="118" height="48" fill={archHi('pos') ? '#13201b' : '#0b0b0c'} stroke={archHi('pos') ? '#52d1a0' : 'rgba(82,209,160,0.45)'} strokeWidth={archHi('pos') ? 1.8 : 1} />
            <text x="335" y="114" textAnchor="middle" fill="#f2efe9" fontSize="10.2">+[CLS] + E_pos</text>
            <text x="335" y="131" textAnchor="middle" fill="#b497f8" fontSize="9.2" fontFamily="monospace">10 × 8 序列</text>
            <path d="M394,118 L414,118" fill="none" stroke="rgba(255,255,255,0.34)" strokeWidth="1.2" markerEnd={`url(#${arrowMuted})`} />

            <rect x="418" y="94" width="168" height="48" fill={archHi('attn') ? '#13201b' : '#0b0b0c'} stroke={archHi('attn') ? '#52d1a0' : 'rgba(82,209,160,0.45)'} strokeWidth={archHi('attn') ? 1.8 : 1} />
            <text x="502" y="114" textAnchor="middle" fill="#f2efe9" fontSize="10.2">1层 2头 Attn + FFN</text>
            <text x="502" y="131" textAnchor="middle" fill="#52d1a0" fontSize="9.2" fontFamily="monospace">10×10 全连接 · ReLU</text>
            <path d="M586,118 L614,118" fill="none" stroke="#52d1a0" strokeWidth="1.2" markerEnd={`url(#${arrowOk})`} />

            <rect x="618" y="94" width="132" height="48" fill={archHi('vit_out') ? '#13201b' : '#0b0b0c'} stroke={vitPred === trueMatch ? '#52d1a0' : '#d4735e'} strokeWidth={archHi('vit_out') ? 2 : 1.2} />
            <text x="684" y="114" textAnchor="middle" fill={vitPred === trueMatch ? '#52d1a0' : '#d4735e'} fontSize="10.8" fontFamily="monospace">
              {`${vitPred ? '端对了' : '端错了'} ${Math.round(vitOut.probs[vitPred] * 100)}%`}
            </text>
            <text x="684" y="131" textAnchor="middle" fill="#a19f9a" fontSize="9.2" fontFamily="monospace">
              {vitPred === trueMatch ? '[CLS] 判对 ✓' : '判错'}
            </text>
          </svg>
        </div>
      </div>

      {/* Micro-step Bar */}
      <div className="panel-box" style={{ marginBottom: 12 }}>
        <div className="panel-label">
          <span>{`Tiny ViT（${vitData.metrics.vitParams} 参数）微步透视 · 左边餐桌图随 5 步同步变形`}</span>
          <span className="mono" style={{ color: 'var(--w-color)' }}>{statusText}</span>
        </div>
        <div className="sub-toolbar" style={{ marginBottom: 10 }}>
          {MICRO_STEPS.map((lbl, i) => (
            <button key={lbl} type="button" className={`locator-chip ${micro === i ? 'active' : ''}`} onClick={() => setMicro(i)}>
              {lbl}
            </button>
          ))}
        </div>

        <div className="stage-grid-2" style={{ alignItems: 'start' }}>
          {/* Left: Reactive 12x12 Dining-Table SVG Canvas synced to ALL 5 micro-steps */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
            <svg
              viewBox="0 0 216 268"
              style={{ width: '100%', maxWidth: 248, display: 'block', background: '#0b0b0c', border: '1px solid var(--border-strong)' }}
              role="img"
              aria-label="随微步同步变化的 12x12 餐桌图"
            >
              {/* Floating Top Header per micro-step */}
              {micro === 0 && (
                <g>
                  <rect x="34" y="8" width="148" height="22" rx="3" fill="#231413" stroke="#d4735e" strokeWidth="1.1" />
                  <text x="108" y="22.5" textAnchor="middle" fill="#f4a896" fontSize="8.5" fontFamily="monospace">
                    红框 = CNN 最大视野 5×5
                  </text>
                </g>
              )}
              {micro === 1 && (
                <g>
                  <rect x="26" y="8" width="164" height="22" rx="3" fill="#181611" stroke="#eab354" strokeWidth="1.1" />
                  <text x="108" y="22.5" textAnchor="middle" fill="#f8df9c" fontSize="8.5" fontFamily="monospace">
                    ✂️ 按 4×4 切开 → 共 9 块 (P0..P8)
                  </text>
                </g>
              )}
              {micro === 2 && (
                <g>
                  <rect x="36" y="6" width="144" height="24" rx="3" fill="#1e172a" stroke="#b497f8" strokeWidth="1.5" />
                  <text x="108" y="21.5" textAnchor="middle" fill="#f2efe9" fontSize="9" fontFamily="monospace" fontWeight="700">
                    [CLS] 汇总员（第 0 号）
                  </text>
                  <line x1="108" y1="30" x2="108" y2="42" stroke="#b497f8" strokeWidth="1.2" strokeDasharray="2 2" />
                </g>
              )}
              {micro === 3 && (
                <g>
                  <rect x="52" y="6" width="112" height="24" rx="3" fill="#1e172a" stroke="#b497f8" strokeWidth="1.5" />
                  <text x="108" y="21.5" textAnchor="middle" fill="#f2efe9" fontSize="9.2" fontFamily="monospace" fontWeight="700">
                    {`[CLS] · ${attnView === 'h0' ? '头 1' : attnView === 'h1' ? '头 2' : '双头平均'}`}
                  </text>
                </g>
              )}
              {micro === 4 && (
                <g>
                  <rect
                    x="22"
                    y="6"
                    width="172"
                    height="24"
                    rx="3"
                    fill={vitPred ? '#0e2018' : '#2a1312'}
                    stroke={vitPred ? '#52d1a0' : '#d4735e'}
                    strokeWidth="1.5"
                  />
                  <text
                    x="108"
                    y="21.5"
                    textAnchor="middle"
                    fill={vitPred ? '#52d1a0' : '#f4a896'}
                    fontSize="9"
                    fontFamily="monospace"
                    fontWeight="700"
                  >
                    {`ViT [CLS]：${vitPred ? '端对了 ✓' : '端错了 ✗'} ${Math.round(vitOut.probs[vitPred] * 100)}%`}
                  </text>
                </g>
              )}

              {/* Base 12x12 RGB Dining-Table Pixel Art */}
              <g>
                {Array.from({ length: 12 }, (_, r) =>
                  Array.from({ length: 12 }, (__, c) => (
                    <rect
                      key={`${r}-${c}`}
                      x={x0 + c * px}
                      y={y0 + r * px}
                      width={px}
                      height={px}
                      fill={rgbStr(imgCHW[0][r][c], imgCHW[1][r][c], imgCHW[2][r][c])}
                      stroke="rgba(0,0,0,0.22)"
                      strokeWidth="0.4"
                    />
                  )),
                )}
                <rect x={x0} y={y0} width="180" height="180" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
              </g>

              {/* Micro-step ① Overlay: Moving Red 5x5 CNN Receptive Field Window + 4-col gap bracket */}
              {micro === 0 && (
                <g>
                  <rect x={winX} y={winY} width={5 * px} height={5 * px} fill="rgba(212,115,94,0.12)" stroke="#d4735e" strokeWidth="2.4" strokeDasharray="5 3" />
                  <rect x={winX + 2} y={winY - 14} width="52" height="13" rx="2" fill="#291412" stroke="#d4735e" strokeWidth="0.9" />
                  <text x={winX + 28} y={winY - 4.5} textAnchor="middle" fill="#f4a896" fontSize="7.4" fontFamily="monospace">5×5 窗</text>

                  {/* Bracket showing middle 4-column empty table gap */}
                  <line x1={x0 + 4 * px} y1={y0 + 186} x2={x0 + 8 * px} y2={y0 + 186} stroke="#eab354" strokeWidth="1.4" />
                  <line x1={x0 + 4 * px} y1={y0 + 182} x2={x0 + 4 * px} y2={y0 + 190} stroke="#eab354" strokeWidth="1.4" />
                  <line x1={x0 + 8 * px} y1={y0 + 182} x2={x0 + 8 * px} y2={y0 + 190} stroke="#eab354" strokeWidth="1.4" />
                  <text x={x0 + 6 * px} y={y0 + 201} textAnchor="middle" fill="#eab354" fontSize="8.2" fontFamily="monospace">4 列空桌面</text>
                </g>
              )}

              {/* Micro-steps ②..⑤ Overlay: 3x3 Patch Cut Grid */}
              {micro >= 1 && (
                <g>
                  {Array.from({ length: 9 }, (_, idx) => {
                    const b = patchBox(idx);
                    const isKey = idx === 3 || idx === 5;
                    const wt = activeWeights[idx];
                    // Dim non-key patches on ②, ④, ⑤ so P3/P5 pop visually
                    const dimAlpha =
                      micro === 1
                        ? isKey ? 0 : 0.42
                        : micro === 2
                          ? isKey ? 0 : 0.25
                          : micro === 3
                            ? Math.max(0, 0.56 - wt * 1.1)
                            : isKey ? 0 : 0.45;
                    const strokeCol =
                      idx === 3 ? '#f29440' : idx === 5 ? '#5ae0ea' : 'rgba(234,179,84,0.6)';
                    const strokeW = isKey ? 2.2 : micro === 1 ? 1.3 : 0.9;
                    return (
                      <g key={idx}>
                        {dimAlpha > 0.02 && (
                          <rect x={b.x} y={b.y} width={tilePx} height={tilePx} fill={`rgba(11,11,12,${dimAlpha.toFixed(2)})`} />
                        )}
                        <rect
                          x={b.x}
                          y={b.y}
                          width={tilePx}
                          height={tilePx}
                          fill="none"
                          stroke={strokeCol}
                          strokeWidth={strokeW}
                          strokeDasharray={!isKey && micro === 1 ? '4 2' : undefined}
                        />
                        {/* Patch index label (bottom corners for P3/P5 so beams never cross) */}
                        <text
                          x={idx === 5 ? b.x + tilePx - 4 : b.x + 4}
                          y={isKey ? b.y + tilePx - 4 : b.y + 11}
                          textAnchor={idx === 5 ? 'end' : 'start'}
                          fill={idx === 3 ? '#f29440' : idx === 5 ? '#5ae0ea' : '#c9c4bc'}
                          fontSize="8.2"
                          fontFamily="monospace"
                          fontWeight={isKey ? '700' : '400'}
                        >
                          {`P${idx}`}
                        </text>

                        {/* Micro-step ③: 2D Coordinate Doorplates */}
                        {micro === 2 && (
                          <g>
                            <rect
                              x={b.cx - 18}
                              y={b.cy - 9}
                              width="36"
                              height="16"
                              rx="2"
                              fill="rgba(11,11,12,0.86)"
                              stroke={idx === 3 ? '#f29440' : idx === 5 ? '#5ae0ea' : '#b497f8'}
                              strokeWidth={isKey ? 1.2 : 0.8}
                            />
                            <text
                              x={b.cx}
                              y={b.cy + 2}
                              textAnchor="middle"
                              fill={idx === 3 ? '#f29440' : idx === 5 ? '#5ae0ea' : '#d8cdf7'}
                              fontSize="8"
                              fontFamily="monospace"
                              fontWeight={isKey ? '700' : '400'}
                            >
                              {`(${b.r},${b.c})`}
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}
                </g>
              )}

              {/* Micro-step ④: Live [CLS] Attention Beams right on the 12x12 table */}
              {micro === 3 && (
                <g>
                  {activeWeights.map((wVal, idx) => {
                    if (idx !== 3 && idx !== 5 && wVal < 0.08) return null;
                    const dst = patchBox(idx);
                    const beamCol = idx === 3 ? '#f29440' : idx === 5 ? '#5ae0ea' : '#b497f8';
                    const sw = Math.max(1.2, wVal * 10);
                    const midX = (108 + dst.cx) / 2;
                    const midY = (30 + dst.cy) / 2 - 2;
                    return (
                      <g key={`beam-${idx}`}>
                        <line
                          x1="108"
                          y1="30"
                          x2={dst.cx}
                          y2={dst.cy}
                          stroke={beamCol}
                          strokeWidth={sw}
                          strokeOpacity={Math.min(0.95, 0.25 + wVal * 1.1)}
                          strokeLinecap="round"
                        />
                        {(idx === 3 || idx === 5) && (
                          <g>
                            <rect x={midX - 17} y={midY - 9} width="34" height="15" rx="2" fill="#0b0b0c" stroke={beamCol} strokeWidth="1" />
                            <text x={midX} y={midY + 2} textAnchor="middle" fill={beamCol} fontSize="8.4" fontFamily="monospace" fontWeight="700">
                              {`${Math.round(wVal * 100)}%`}
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}
                </g>
              )}

              {/* Micro-step ⑤: Direct comparison arc between P3 and P5 + CNN fail badge */}
              {micro === 4 && (
                <g>
                  <path
                    d={`M${p3Box.cx},${p3Box.y} C${p3Box.cx},${y0 + 18} ${p5Box.cx},${y0 + 18} ${p5Box.cx},${p5Box.y}`}
                    fill="none"
                    stroke={vitPred ? '#52d1a0' : '#d4735e'}
                    strokeWidth="2.4"
                    strokeDasharray="4 2"
                  />
                  <rect x="64" y={y0 + 22} width="88" height="16" rx="2" fill="#0b0b0c" stroke={vitPred ? '#52d1a0' : '#d4735e'} strokeWidth="1" />
                  <text x="108" y={y0 + 33} textAnchor="middle" fill={vitPred ? '#52d1a0' : '#f4a896'} fontSize="8" fontFamily="monospace">
                    {`${ANIMAL_LABEL[animal]} ↔ ${FOOD_LABEL[food]}`}
                  </text>
                </g>
              )}

              {/* Bottom caption inside SVG (spaced below 4-col gap bracket at y=243) */}
              <text x="108" y="259" textAnchor="middle" fill={trueMatch ? '#52d1a0' : '#f4a896'} fontSize="8.4" fontFamily="monospace">
                {`真实答案：${trueMatch ? '端对了 ✓（猫吃鱼 / 狗啃骨头）' : '端错了 ✗（拿反啦！）'}`}
              </text>
            </svg>

            {/* Swap animal / food buttons */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
              <button
                type="button"
                className="locator-chip"
                style={{ borderColor: animal === 'cat' ? '#f29440' : '#5698f0', color: animal === 'cat' ? '#f29440' : '#7ab3f8' }}
                onClick={() => setAnimal((a) => (a === 'cat' ? 'dog' : 'cat'))}
              >
                {`左侧：${ANIMAL_LABEL[animal]} ⇄ ${ANIMAL_LABEL[animal === 'cat' ? 'dog' : 'cat']}`}
              </button>
              <button
                type="button"
                className="locator-chip"
                style={{ borderColor: food === 'fish' ? '#38ccd6' : '#e6dfcc', color: food === 'fish' ? '#5ae0ea' : '#f2efe9' }}
                onClick={() => setFood((f) => (f === 'fish' ? 'bone' : 'fish'))}
              >
                {`右侧：${FOOD_LABEL[food]} ⇄ ${FOOD_LABEL[food === 'fish' ? 'bone' : 'fish']}`}
              </button>
            </div>
          </div>

          {/* Right: Live Micro-step Tensor Inspector */}
          <div style={{ background: '#0b0b0c', border: '1px solid var(--border)', padding: 12 }}>
            {micro === 0 && (
              <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', lineHeight: 1.72 }}>
                <MathTex
                  display
                  tex={String.raw`\begin{aligned}
\mathrm{RF}_1 &= 3\times 3 \;\longrightarrow\; \mathrm{RF}_2 = 5\times 5 \\
5 &< 12\text{ 列跨度}
\end{aligned}`}
                />
                <strong style={{ color: '#f2efe9' }}>先试着把 CNN 的 5×5 红框拖到左、中、右：</strong>
                <div className="sub-toolbar" style={{ margin: '8px 0' }}>
                  {[
                    ['left', '框左边'],
                    ['mid', '框中间'],
                    ['right', '框右边'],
                  ].map(([k, lbl]) => (
                    <button key={k} type="button" className={`seg-btn ${cnnWinPos === k ? 'active' : ''}`} onClick={() => setCnnWinPos(k)}>
                      {lbl}
                    </button>
                  ))}
                </div>
                <div style={{ padding: 8, background: '#141417', border: '1px solid var(--hot-border)', fontSize: '0.78rem', color: '#e6c6be', marginBottom: 8 }}>
                  {cnnWinPos === 'left' && `只看到左边的${ANIMAL_LABEL[animal]}，右边餐盘完全在红框外！`}
                  {cnnWinPos === 'mid' && `红框卡在中间 4 列空桌面上，动物和餐盘两边都看不全！`}
                  {cnnWinPos === 'right' && `只看到右边的${FOOD_LABEL[food]}，左边是谁坐着完全看不见！`}
                </div>
                • 规矩超简单：<strong>橘猫</strong>吃<strong>小鱼</strong>、<strong>蓝狗</strong>啃<strong>骨头</strong>（端对 ✓），拿反就端错 ✗。
                <br />
                点下一步 <strong>「② 切 9 块」</strong>，看 ViT 怎么一刀切开这张餐桌。
              </div>
            )}

            {micro === 1 && (
              <div>
                <MathTex
                  display
                  tex={String.raw`\begin{aligned}
E &= X_{\text{patch}} W_E + b_E \\
[9\times 48]\times[48\times 8] &\to [9\times 8]
\end{aligned}`}
                />
                <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--q-color)', marginBottom: 6 }}>
                  看左边餐桌被 3×3 虚线切成了 9 块（每块 4×4 像素 = 48 个 RGB 数）：
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginBottom: 8, lineHeight: 1.6 }}>
                  • 橙框 <strong style={{ color: '#f29440' }}>P3</strong> 刚好完整框住左边的<strong>{ANIMAL_LABEL[animal]}</strong>
                  <br />
                  • 青框 <strong style={{ color: '#5ae0ea' }}>P5</strong> 刚好完整框住右边的<strong>{FOOD_LABEL[food]}</strong>
                  <br />
                  • 其余 7 块是墙面和空桌面，先压暗方便对照。每块经 <code>W_E</code> 翻译成 8 维向量：
                </div>
                <div style={{ marginBottom: 8 }}>
                  <div className="mono" style={{ fontSize: '0.68rem', color: '#f29440', marginBottom: 4 }}>
                    {`P3（${ANIMAL_LABEL[animal]}）→ 8 维向量：`}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
                    {vitOut.projToks[3].map((v, i) => (
                      <span key={i} className="matrix-cell q" style={{ minWidth: 0, height: 24, fontSize: '0.65rem' }}>
                        {v.toFixed(2)}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mono" style={{ fontSize: '0.68rem', color: '#5ae0ea', marginBottom: 4 }}>
                    {`P5（${FOOD_LABEL[food]}）→ 8 维向量：`}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
                    {vitOut.projToks[5].map((v, i) => (
                      <span key={i} className="matrix-cell w" style={{ minWidth: 0, height: 24, fontSize: '0.65rem' }}>
                        {v.toFixed(2)}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {micro === 2 && (
              <div>
                <MathTex
                  display
                  tex={String.raw`\begin{aligned}
Z_0 &= [x_{\text{cls}};\, E] + E_{\text{pos}} \\
Z_0 &\in \mathbb{R}^{10\times 8}\quad (88\text{ 参})
\end{aligned}`}
                />
                <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--w-color)', marginBottom: 8 }}>
                  左图已把 9 块贴上 (行, 列) 坐标门牌，顶部请进 [CLS] 汇总员（9 → 10 行）：
                </div>
                <div className="seq-token-strip" style={{ marginBottom: 10 }}>
                  <span className="seq-token-chip cls active">[CLS]</span>
                  <span className="seq-token-chip img" style={{ opacity: 0.45 }}>P0..P2</span>
                  <span className="seq-token-chip img active">{`P3(1,0) ${ANIMAL_LABEL[animal]}`}</span>
                  <span className="seq-token-chip img" style={{ opacity: 0.45 }}>P4(1,1)</span>
                  <span className="seq-token-chip img active">{`P5(1,2) ${FOOD_LABEL[food]}`}</span>
                  <span className="seq-token-chip img" style={{ opacity: 0.45 }}>P6..P8</span>
                </div>
                <div className="formula-live-strip" style={{ marginBottom: 8 }}>
                  <div style={{ color: 'var(--ink-subtle)', fontSize: '0.74rem', marginBottom: 3 }}>
                    真实 P3 前 4 维实算（posSeq[0] 是 [CLS]，所以 P3 在第 4 行）：
                  </div>
                  <MathTex
                    tex={String.raw`\begin{aligned}
e_{P_3} &= [${vitOut.projToks[3].slice(0, 4).map((v) => v.toFixed(2)).join(', ')},\,\dots] \\
+\, E_{\text{pos}}[4] &= [${vitData.vit.weights.pos_emb[0][4].slice(0, 4).map((v) => (v >= 0 ? `+${v.toFixed(2)}` : v.toFixed(2))).join(', ')},\,\dots] \\
=\, z_{P_3} &= [${vitOut.posSeq[4].slice(0, 4).map((v) => v.toFixed(2)).join(', ')},\,\dots]
\end{aligned}`}
                  />
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', lineHeight: 1.68 }}>
                  这样一来，虽然 9 块被拉成了一排队伍，每块依然带着左图上的门牌号：<code>P3=(1,0)</code> 牢记自己在左边，<code>P5=(1,2)</code> 牢记自己在右边。
                </div>
              </div>
            )}

            {micro === 3 && (
              <div>
                <MathTex
                  display
                  tex={String.raw`\begin{aligned}
\text{head}_h &= \operatorname{Softmax}\!\left(\frac{Q_h K_h^\top}{\sqrt{4}}\right) V_h, \quad h \in \{1,2\} \\
Z_{\text{attn}} &= \operatorname{Concat}(\text{head}_1,\text{head}_2)\, W_O + Z_0
\end{aligned}`}
                />
                <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--accent)', marginBottom: 8 }}>
                  切换观察两个注意力头（左图光束实时重画）：
                </div>
                <div className="sub-toolbar" style={{ marginBottom: 10 }}>
                  {[
                    ['avg', '双头平均'],
                    ['h0', '只看头 1'],
                    ['h1', '只看头 2'],
                  ].map(([k, lbl]) => (
                    <button key={k} type="button" className={`seg-btn ${attnView === k ? 'active' : ''}`} onClick={() => setAttnView(k)}>
                      {lbl}
                    </button>
                  ))}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div className="vlm-bar-row" style={{ gridTemplateColumns: '78px 1fr 40px' }}>
                    <span className="mono" style={{ fontSize: '0.7rem', color: '#f29440' }}>{`P3 ${ANIMAL_LABEL[animal]}`}</span>
                    <div className="vlm-bar-track">
                      <div className="vlm-bar-fill" style={{ width: `${Math.min(100, Math.round(activeWeights[3] * 100))}%`, background: '#f29440' }} />
                    </div>
                    <span className="mono" style={{ textAlign: 'right', fontSize: '0.7rem' }}>{`${Math.round(activeWeights[3] * 100)}%`}</span>
                  </div>
                  <div className="vlm-bar-row" style={{ gridTemplateColumns: '78px 1fr 40px' }}>
                    <span className="mono" style={{ fontSize: '0.7rem', color: '#5ae0ea' }}>{`P5 ${FOOD_LABEL[food]}`}</span>
                    <div className="vlm-bar-track">
                      <div className="vlm-bar-fill" style={{ width: `${Math.min(100, Math.round(activeWeights[5] * 100))}%`, background: '#5ae0ea' }} />
                    </div>
                    <span className="mono" style={{ textAlign: 'right', fontSize: '0.7rem' }}>{`${Math.round(activeWeights[5] * 100)}%`}</span>
                  </div>
                  <div className="vlm-bar-row" style={{ gridTemplateColumns: '78px 1fr 40px' }}>
                    <span className="mono" style={{ fontSize: '0.7rem', color: '#a19f9a' }}>其余 7 块</span>
                    <div className="vlm-bar-track">
                      <div className="vlm-bar-fill" style={{ width: `${Math.min(100, Math.round(otherSum * 100))}%`, background: '#6c6a66' }} />
                    </div>
                    <span className="mono" style={{ textAlign: 'right', fontSize: '0.7rem' }}>{`${Math.round(otherSum * 100)}%`}</span>
                  </div>
                </div>

                <div className="insight-note" style={{ marginTop: 10, fontSize: '0.75rem' }}>
                  <strong>分工明细：</strong>
                  头 1 看 <code>P3={Math.round(h0ToP[3] * 100)}% / P5={Math.round(h0ToP[5] * 100)}%</code>；
                  头 2 看 <code>P3={Math.round(h1ToP[3] * 100)}% / P5={Math.round(h1ToP[5] * 100)}%</code>。
                  试着点「只看头 1」和「只看头 2」，你会亲眼看到两位小助手怎样跨过空桌面分头盯住动物和餐盘！
                </div>
              </div>
            )}

            {micro === 4 && (
              <div>
                <MathTex
                  display
                  tex={String.raw`\begin{aligned}
z'_{\text{cls}} &= Z_1[0] \in \mathbb{R}^8 \\
p &= \operatorname{Softmax}(z'_{\text{cls}} W_{\text{head}} + b_{\text{head}})
\end{aligned}`}
                />
                <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--ok-color)', marginBottom: 8 }}>
                  同一张餐桌图，两个真实 PyTorch 训练模型的最终判别：
                </div>
                <div className="vlm-kpi-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
                  <div className="vlm-kpi" style={{ borderColor: cnnPred === trueMatch ? 'var(--ok-border)' : 'var(--hot-border)' }}>
                    <div className="vlm-kpi-label">{`浅层 CNN (${vitData.metrics.cnnParams} 参)`}</div>
                    <div className="vlm-kpi-val" style={{ color: cnnPred === trueMatch ? 'var(--ok-color)' : 'var(--hot-color)' }}>
                      {`${cnnPred ? '端对了' : '端错了'} ${Math.round(cnnOut.probs[cnnPred] * 100)}%`}
                    </div>
                  </div>
                  <div className="vlm-kpi" style={{ borderColor: vitPred === trueMatch ? 'var(--ok-border)' : 'var(--hot-border)' }}>
                    <div className="vlm-kpi-label">{`Tiny ViT (${vitData.metrics.vitParams} 参)`}</div>
                    <div className="vlm-kpi-val" style={{ color: vitPred === trueMatch ? 'var(--ok-color)' : 'var(--hot-color)' }}>
                      {`${vitPred ? '端对了' : '端错了'} ${Math.round(vitOut.probs[vitPred] * 100)}%`}
                    </div>
                  </div>
                </div>
                <div className="formula-live-strip" style={{ marginTop: 10 }}>
                  <MathTex
                    tex={String.raw`\begin{aligned}
z'_{\text{cls}} &= [${vitOut.clsFinal.map((v) => v.toFixed(2)).join(', ')}] \\
\text{logits} &= [${vitOut.logits[0].toFixed(2)},\ ${vitOut.logits[1].toFixed(2)}] \;\Longrightarrow\; p = [${(vitOut.probs[0] * 100).toFixed(1)}\%,\ ${(vitOut.probs[1] * 100).toFixed(1)}\%]
\end{aligned}`}
                  />
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: 10, lineHeight: 1.65 }}>
                  左图顶部的绿/红拱线把 <code>P3</code> 与 <code>P5</code> 隔桌连了起来：1 层 2 头 ViT 直接读第 0 行 <code>[CLS]</code> 向量做二分类，4 种端菜组合全对（<strong>100%</strong>）；而 CNN 因为 <code>5×5</code> 窗永远框不全两边，只能停在 <strong>47.5%</strong>。
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <MathDeepDive
        title="融会贯通：第 2～5 步公式如何一字不差落进这颗真实 PyTorch TinyViT？"
        badge="KaTeX · 1,194 参真权重"
        defaultOpen
      >
        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={4}
            title="Patch 投影（4×4 彩色像素 → 8 维）"
            tone="#7ab3f8"
            shapeTex={String.raw`E \in \mathbb{R}^{9\times 8}`}
            tex={String.raw`E = X_{\text{patch}} W_E + b_E`}
            summary="9 块共用同一张 Linear(48→8) 投影表（48×8 + 8 = 392 参），把左动物 P3 和右餐盘 P5 各译成 8 维视觉单词。"
          >
            <FormulaDetailFold tag="对比玩具版" title="与第 2 步 4 维手算玩具的区别" tone="#7ab3f8">
              <p>第 2 步玩具是 <MathTex tex={String.raw`[16\times 12]\times[12\times 4]`} />，本节真模型是 <MathTex tex={String.raw`[9\times 48]\times[48\times 8] + 8`} />（共 <strong>392</strong> 参），数学结构完全一致。</p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge from="上一步拿到：9 行视觉单词 E" to="下一步要做：队首插 [CLS] 并叠可学习位置门牌">
            光有 9 块内容向量还不知道谁在左边 P3、谁在右边 P5，也缺少一个专门汇报总结果的班长行。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={4}
            title="拼入 [CLS] 与可学习位置门牌"
            tone="#b497f8"
            shapeTex={String.raw`Z_0 \in \mathbb{R}^{10\times 8}`}
            tex={String.raw`Z_0 = [x_{\text{cls}};\, E] + E_{\text{pos}}`}
            summary="队首插入 8 维空白 [CLS]（8 参），再逐行加上 10×8 的可学习位置矩阵（80 参），合计 88 参。"
          >
            <FormulaDetailFold tag="对比玩具版" title="为什么这里不再用第 3 步的固定正弦公式？" tone="#b497f8">
              <p>固定正弦波无需训练参数、适合直觉理解；真实 ViT 把 <MathTex tex={String.raw`E_{\text{pos}}`} /> 设为可学习参数，让模型在反向传播里自己给 P3 和 P5 分配最顺手的坐标编码。</p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge from="上一步拿到：带坐标的 10×8 序列 Z₀" to="下一步要做：2 头双向注意力 + FFN 跨桌交流">
            现在 P3 和 P5 都进了同一个 10×8 队列。下一步用 2 个独立注意力头跨过 4 列空桌同时盯住动物和餐盘。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={4}
            title="1 层 2 头双向注意力 + FFN"
            tone="#52d1a0"
            shapeTex={String.raw`Z_1 \in \mathbb{R}^{10\times 8}`}
            tex={String.raw`\begin{aligned}
H &= \operatorname{Concat}(\text{head}_1, \text{head}_2)\, W_O + Z_0 \\
Z_1 &= \operatorname{FFN}(\operatorname{LN}(H)) + H
\end{aligned}`}
            summary="总宽度 d=8 对半切给 2 个 4 维注意力头（264 参）+ LN（16 参）+ 3× ReLU FFN（8→24→8，416 参），共 696 参。"
          >
            <FormulaDetailFold tag="为什么 2 头不涨参" title="拆成 2 个注意力头为什么没有多花 1 个参数？" tone="#52d1a0">
              <p>总宽度 <MathTex tex="d=8" /> 刚好对半切给 <MathTex tex={String.raw`2\times 4`} />（头 1 用前 4 维、头 2 用后 4 维），<MathTex tex={String.raw`W_Q, W_K, W_V`} /> 矩阵形状依然是 <MathTex tex={String.raw`8\times 8`} />（各 64 参，一分没涨）。多出来的好处是有了<strong>两套独立的 Softmax 配方表</strong>，让 [CLS] 同一层就能分头盯住猫和鱼。</p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge from="上一步拿到：融合跨桌关系的 10×8 特征 Z₁" to="下一步要做：取第 0 行 [CLS] 送入分类头">
            经过跨桌比对后，第 0 行 [CLS] 已经同时记下了左边是谁、右边是什么菜，只需 18 个参数的线性头就能判决。
          </FormulaBridge>

          <FormulaStepCard
            step={4}
            total={4}
            title="分类头输出与 1,194 参数总账"
            tone="#d4735e"
            shapeTex={String.raw`p \in \mathbb{R}^{2}`}
            tex={String.raw`\begin{aligned}
\text{logits} &= Z_1[0]\, W_{\text{head}} + b_{\text{head}} \\
p &= \operatorname{Softmax}(\text{logits})
\end{aligned}`}
            summary="只取第 0 行 [CLS] 过 Linear(8→2)（18 参），4 种端菜组合全对（100%），而 CNN 停在 47.5%。"
          >
            <FormulaDetailFold tag="完整参数总账" title="查看玩具版 ↔ 真实 PyTorch TinyViT (1,194 参) 逐项对照表" tone="#d4735e">
              <div className="attn-matrix-scroll">
                <table className="vlm-compare-table" style={{ fontSize: '0.8rem' }}>
                  <thead>
                    <tr>
                      <th>对应步骤</th>
                      <th>核心公式</th>
                      <th>前文手算玩具</th>
                      <th>本节真模型 (1,194 参)</th>
                      <th>在这里解决什么问题</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td style={{ whiteSpace: 'nowrap', color: '#7ab3f8' }}>第 2 步 · Patch 投影</td>
                      <td className="mono">E = X·W_E + b_E</td>
                      <td className="mono">[16×12]×[12×4]</td>
                      <td className="mono" style={{ color: '#f2efe9' }}>[9×48]×[48×8] + 8 (392 参)</td>
                      <td>把每块 4×4 彩色像素译成 8 维视觉单词</td>
                    </tr>
                    <tr>
                      <td style={{ whiteSpace: 'nowrap', color: '#b497f8' }}>第 3 &amp; 5 步 · [CLS]+门牌</td>
                      <td className="mono">Z₀ = [x_cls ; E] + E_pos</td>
                      <td className="mono">17×4 (正弦固定)</td>
                      <td className="mono" style={{ color: '#f2efe9' }}>10×8 (可学习 8+80=88 参)</td>
                      <td>队首插汇总员，并记住 P3 在左、P5 在右</td>
                    </tr>
                    <tr>
                      <td style={{ whiteSpace: 'nowrap', color: '#52d1a0' }}>第 4 步 · 双向注意+FFN</td>
                      <td className="mono">Concat(h₁,h₂)·W_O + Z₀ → LN+FFN</td>
                      <td className="mono">1 头, W_Q=W_K=W_V=I</td>
                      <td className="mono" style={{ color: '#f2efe9' }}>2 头(d_h=4)+LN+FFN 8→24→8 (696 参)</td>
                      <td>头 1/头 2 分头跨过空桌盯住 P3 动物与 P5 餐盘</td>
                    </tr>
                    <tr>
                      <td style={{ whiteSpace: 'nowrap', color: '#d4735e' }}>第 5 步 · 分类头</td>
                      <td className="mono">logits = z_cls&apos;·W_head + b_head</td>
                      <td className="mono">概念演示</td>
                      <td className="mono" style={{ color: '#f2efe9' }}>Linear(8→2) (18 参) + Softmax</td>
                      <td>只读第 0 行 [CLS]，判出「端对 / 端错」</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p style={{ marginTop: 8 }}>
                核对总和：<MathTex tex="392 + 88 + 696 + 18 = 1{,}194" /> 参，与权重文件一分不差。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">浅层 CNN 明明能分别认出橘猫和小鱼，为什么还是只有 ~50%？</div>
          因为它的 <code>5×5</code> 小窗往左只能看到猫、往右只能看到鱼；最后全局平均（GAP）相当于只报出一份“采购清单”：有猫有狗各一半、有鱼有骨头各一半——<strong>谁和谁凑在一起端对了，它压根看不见</strong>。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">为什么用「2 个注意力头」，正好接回第 5 步的 [CLS]？</div>
          只有 1 个注意力头时，Softmax 容易“全押在一边”，盯住了猫就漏了鱼。拆成 <strong>2 个头（各 4 维，参数一分没多）</strong>后，<code>[CLS]</code> 就像同时派两位助手——一位盯动物、一位盯餐盘，第 1 层就把“猫配鱼 / 狗配骨头”一次查清。
        </div>
      </div>
    </div>
  );
}
