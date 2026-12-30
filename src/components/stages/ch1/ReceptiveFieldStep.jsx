import { useId, useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';

const GRID = 8;

/**
 * Step 1: Zero-background visual explanation of Receptive Field (感受野).
 * Horizontal 4-layer diagram: 原图 8x8 -> Conv L1 (8x8) -> Conv L2 (8x8) -> Conv L3 (8x8).
 * Shows step-by-step why stacking 3x3 convolutions only expands the view by 1 pixel per layer!
 */
export default function ReceptiveFieldStep() {
  const [layer, setLayer] = useState(1); // 1, 2, or 3
  const [target, setTarget] = useState([3, 3]); // neuron clicked inside active layer
  const arrowId = useId();

  const [tr, tc] = target;
  const rfSpan = (lvl) => {
    const r = lvl; // 3x3 conv stack expands radius by 1 each layer backwards
    return {
      r0: Math.max(0, tr - r),
      r1: Math.min(GRID - 1, tr + r),
      c0: Math.max(0, tc - r),
      c1: Math.min(GRID - 1, tc + r),
    };
  };

  // Show the orange cat block at (0..1, 0..1) and blue cup block at (6..7, 6..7)
  const pixelColor = (r, c) => {
    if (r <= 1 && c <= 1) return '#e88d4f'; // TL orange
    if (r >= 6 && c >= 6) return '#4f8fe6'; // BR blue
    if (r <= 1 && c >= 6) return '#4f8fe6'; // TR blue
    if (r >= 6 && c <= 1) return '#e88d4f'; // BL orange
    return '#181920';
  };

  const rfInput = rfSpan(layer);
  const coversTL = rfInput.r0 <= 1 && rfInput.c0 <= 1;
  const coversBR = rfInput.r1 >= 6 && rfInput.c1 >= 6;
  const theoreticalSize = 2 * layer + 1;

  // Compute grid box coordinates inside viewBox="0 0 880 264"
  const cell = 17;
  const gw = cell * GRID; // 136
  const xPos = [24, 246, 468, 690]; // Input, L1, L2, L3
  const gy = 54;

  const spanRect = (lvlIdx, radius) => {
    const r0 = Math.max(0, tr - radius);
    const r1 = Math.min(GRID - 1, tr + radius);
    const c0 = Math.max(0, tc - radius);
    const c1 = Math.min(GRID - 1, tc + radius);
    return {
      x: xPos[lvlIdx] + c0 * cell,
      y: gy + r0 * cell,
      w: (c1 - c0 + 1) * cell,
      h: (r1 - r0 + 1) * cell,
    };
  };

  return (
    <div>
      <div className="sub-toolbar" style={{ alignItems: 'center', marginBottom: 12 }}>
        <span className="mono" style={{ fontSize: 11, color: 'var(--ink-subtle)' }}>选择你在第几层观察 1 个格子：</span>
        {[1, 2, 3].map((l) => (
          <button
            key={l}
            type="button"
            className={`seg-btn ${layer === l ? 'active' : ''}`}
            onClick={() => setLayer(l)}
          >
            {`Conv 第 ${l} 层（看原图 ${2 * l + 1}×${2 * l + 1}）`}
          </button>
        ))}
        <button type="button" className="locator-chip" onClick={() => setTarget([3, 3])}>看中心 (3,3)</button>
        <button type="button" className="locator-chip" onClick={() => setTarget([1, 1])}>看左上 (1,1)</button>
      </div>

      <div className="panel-box">
        <div className="panel-label">
          <span>{`接力透视图：Conv L${layer} 的 1 个黄格，顺着 3×3 窗口倒推回了原图哪一片？`}</span>
          <span className="mono" style={{ color: coversTL && coversBR ? 'var(--ok-color)' : 'var(--hot-color)' }}>
            {coversTL && coversBR ? '同时看见左上与右下' : '还没看全两个对角'}
          </span>
        </div>

        <div className="svg-wrap wide-scroll">
          <svg viewBox="0 0 860 250" role="img" aria-label="感受野逐层展开透视图">
            <defs>
              <marker id={arrowId} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                <path d="M0,0 L6,3 L0,6 Z" fill="rgba(255,255,255,0.34)" />
              </marker>
            </defs>

            {/* Cone rays connecting adjacent active layers */}
            {Array.from({ length: layer }, (_, k) => {
              const dstLvl = k + 1; // 1..layer
              const srcLvl = k;
              const dstRad = layer - dstLvl;
              const srcRad = layer - srcLvl;
              const dR = spanRect(dstLvl, dstRad);
              const sR = spanRect(srcLvl, srcRad);
              return (
                <g key={`cone-${k}`}>
                  <polygon
                    points={`${sR.x + sR.w},${sR.y} ${dR.x},${dR.y} ${dR.x},${dR.y + dR.h} ${sR.x + sR.w},${sR.y + sR.h}`}
                    fill={srcLvl === 0 ? 'rgba(212,115,94,0.16)' : 'rgba(234,179,84,0.14)'}
                    stroke={srcLvl === 0 ? 'rgba(212,115,94,0.52)' : 'rgba(234,179,84,0.45)'}
                    strokeWidth="1"
                    strokeDasharray="3 2"
                  />
                </g>
              );
            })}

            {/* Forward tiny arrows between layer titles */}
            {[0, 1, 2].map((i) => (
              <g key={`arr-${i}`}>
                <line
                  x1={xPos[i] + gw + 8}
                  y1={gy + gw / 2}
                  x2={xPos[i + 1] - 10}
                  y2={gy + gw / 2}
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="1.2"
                  markerEnd={`url(#${arrowId})`}
                />
                <text x={xPos[i] + gw + 43} y={gy + gw / 2 - 8} textAnchor="middle" fill="#a19f9a" fontSize="9" fontFamily="monospace">
                  3×3 卷积
                </text>
              </g>
            ))}

            {/* 4 Layer Grids */}
            {[0, 1, 2, 3].map((lvl) => {
              const isActive = lvl <= layer;
              const isFocus = lvl === layer;
              const rad = isActive ? layer - lvl : -1;
              const sr = isActive ? spanRect(lvl, rad) : null;
              const title = lvl === 0 ? '原图输入 8×8' : `Conv 第 ${lvl} 层`;
              const sub =
                lvl === 0
                  ? `被看到 ${rfInput.r1 - rfInput.r0 + 1}×${rfInput.c1 - rfInput.c0 + 1} 格`
                  : isFocus
                    ? `1 格观察点 (${tr},${tc})`
                    : isActive
                      ? `中间 ${2 * rad + 1}×${2 * rad + 1} 格`
                      : '暂未叠加到这层';

              return (
                <g key={`lvl-${lvl}`} opacity={isActive ? 1 : 0.3}>
                  <text x={xPos[lvl]} y={28} fill={isFocus ? '#eab354' : lvl === 0 ? '#d4735e' : '#f2efe9'} fontSize="11.5" fontWeight="500">
                    {title}
                  </text>
                  <text x={xPos[lvl]} y={44} fill="#a19f9a" fontSize="9.5" fontFamily="monospace">
                    {sub}
                  </text>

                  {/* Cells */}
                  {Array.from({ length: GRID }, (_, r) =>
                    Array.from({ length: GRID }, (__, c) => {
                      const inSpan =
                        isActive &&
                        r >= tr - rad &&
                        r <= tr + rad &&
                        c >= tc - rad &&
                        c <= tc + rad;
                      const isTarget = isFocus && r === tr && c === tc;
                      const fill =
                        lvl === 0
                          ? pixelColor(r, c)
                          : isTarget
                            ? '#eab354'
                            : inSpan
                              ? 'rgba(234,179,84,0.34)'
                              : '#111216';
                      return (
                        <rect
                          key={`${r}-${c}`}
                          x={xPos[lvl] + c * cell}
                          y={gy + r * cell}
                          width={cell - 1}
                          height={cell - 1}
                          fill={fill}
                          stroke={isTarget ? '#f2efe9' : 'rgba(255,255,255,0.08)'}
                          strokeWidth={isTarget ? 1.4 : 0.6}
                          opacity={lvl === 0 && !inSpan ? 0.38 : 1}
                          style={{ cursor: isFocus ? 'pointer' : 'default' }}
                          onClick={() => {
                            if (isFocus) setTarget([r, c]);
                          }}
                        />
                      );
                    }),
                  )}

                  {/* Highlight bounding box */}
                  {sr && (
                    <rect
                      x={sr.x}
                      y={sr.y}
                      width={sr.w}
                      height={sr.h}
                      fill="none"
                      stroke={lvl === 0 ? '#d4735e' : '#eab354'}
                      strokeWidth="2"
                      pointerEvents="none"
                    />
                  )}

                  {/* Corner markers on raw input */}
                  {lvl === 0 && (
                    <>
                      <text x={xPos[0] + 16} y={gy + gw + 18} textAnchor="middle" fill="#e88d4f" fontSize="9" fontFamily="monospace">左上</text>
                      <text x={xPos[0] + gw - 16} y={gy + gw + 18} textAnchor="middle" fill="#4f8fe6" fontSize="9" fontFamily="monospace">右下</text>
                    </>
                  )}
                </g>
              );
            })}

            <text x="24" y="232" fill="#a19f9a" fontSize="9.8">
              点击当前高亮层的任意小格移动观察点 · 3×3 卷积每叠 1 层，感受野边长只 +2（上下左右各多看 1 格）
            </text>
          </svg>
        </div>

        <div className="vlm-kpi-grid">
          <div className="vlm-kpi">
            <div className="vlm-kpi-label">当前理论感受野</div>
            <div className="vlm-kpi-val">{`${theoreticalSize}×${theoreticalSize}`}</div>
          </div>
          <div className="vlm-kpi">
            <div className="vlm-kpi-label">看见左上橙块？</div>
            <div className="vlm-kpi-val" style={{ color: coversTL ? 'var(--ok-color)' : 'var(--hot-color)' }}>{coversTL ? '能' : '不能'}</div>
          </div>
          <div className="vlm-kpi">
            <div className="vlm-kpi-label">看见右下蓝块？</div>
            <div className="vlm-kpi-val" style={{ color: coversBR ? 'var(--ok-color)' : 'var(--hot-color)' }}>{coversBR ? '能' : '不能'}</div>
          </div>
        </div>
      </div>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">什么是感受野（Receptive Field）？</div>
          就是网络深处某 <strong>1 个输出格子</strong>，顺着前面的连线一路回头追溯，最终一共“看”到了原始图片里的哪一片区域。就像人透过吸管看画，吸管能框住的范围越大，感受野越大。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">为什么叠层会让感受野变大？</div>
          第 1 层每个格只看原图 <strong>3×3</strong>。第 2 层的一个格看的是第 1 层里相邻的 3×3 个格，而边缘那几个格各自又往外多看了 1 圈像素——接力拼起来就变成了原图的 <strong>5×5</strong>。同理第 3 层是 <strong>7×7</strong>。
        </div>
      </div>

      <div className="insight-note hot" style={{ marginTop: 10 }}>
        <strong>痛点浮现：</strong>如果想让画面左上角的色块和右下角的色块直接比较“是不是同色”，局部 3×3 卷积得像传话筒一样叠很多层才能勉强碰面。那有没有办法<strong>不逐格传话，直接让全图各区域一步直接对话？</strong>——这就是下一步把图片切成“单词块（Patch）”的起因。
      </div>

      <MathDeepDive
        title="展开感受野递推公式与 CNN vs ViT 原理对照"
        badge="R_ℓ = 2ℓ + 1"
        defaultOpen={false}
      >
        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={1}
            title="标准 3×3 卷积（步长 s=1）的感受野递推"
            tone="#eab354"
            shapeTex={String.raw`R_0 = 1 \;\to\; R_\ell = 2\ell + 1`}
            tex={String.raw`\begin{aligned}
R_\ell &= R_{\ell-1} + (k - 1) \\
       &= 1 + 2\ell \quad (k = 3,\ s = 1)
\end{aligned}`}
            summary="第 0 层是原图单颗像素（边长 1）；每叠加 1 层 3×3 卷积，上下左右各多看 1 圈像素，所以边长线性增长 +2。"
            liveStrip={
              <>
                <span style={{ color: '#eab354', fontWeight: 600 }}>{`当前第 ${layer} 层代入：`}</span>
                <MathTex tex={String.raw`R_{${layer}} = 1 + 2\times ${layer} = ${theoreticalSize}\times ${theoreticalSize}`} />
              </>
            }
          >
            <FormulaDetailFold tag="逐符号含义" title="公式里 R_ℓ、ℓ、k、s 分别代表什么？" tone="#eab354">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#eab354' }}>
                    <MathTex tex={String.raw`R_\ell`} />（第 ℓ 层感受野边长）
                  </div>
                  第 <MathTex tex="\ell" /> 层输出特征图上 <strong>1 个格子</strong>，倒推回原图一共覆盖了 <MathTex tex={String.raw`R_\ell\times R_\ell`} /> 颗像素。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    <MathTex tex="k,\ s" />（卷积核边长与步长）
                  </div>
                  本节用最常见的 <MathTex tex="k = 3" />（3×3 滑窗）与 <MathTex tex="s = 1" />（每次挪 1 格），因此增量 <MathTex tex={String.raw`(k - 1) = 2`} />；若加步长 <MathTex tex="s>1" /> 下采样，乘积跨度会更快。
                </div>
              </div>
              <p>
                若一张高清图宽 <MathTex tex="224" /> 像素，在不靠池化/下采样缩图的前提下，纯 <MathTex tex={String.raw`3\times 3\ (s=1)`} /> 卷积得叠 <MathTex tex={String.raw`(224-1)/2 \approx 112`} /> 层才能让首尾两个角落碰上面。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>

        <div className="attn-matrix-scroll" style={{ marginTop: 12 }}>
          <table className="vlm-compare-table" style={{ fontSize: '0.8rem' }}>
            <thead>
              <tr>
                <th>对比维度</th>
                <th style={{ color: '#d4735e' }}>CNN 局部滑窗（Conv 3×3）</th>
                <th style={{ color: '#7ab3f8' }}>ViT 全局切块（Patch + Attention）</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>视野扩张方式</td>
                <td>靠叠层接力，每层边长线性 +2（或配下采样）</td>
                <td>第 1 层全双向两两互看，一步直达全图任意角落</td>
              </tr>
              <tr>
                <td>长距离对话层数</td>
                <td>需要很深的网络才能让对角物体间接碰面</td>
                <td>仅 1 层注意力即可直接比较左上与右下</td>
              </tr>
              <tr>
                <td>算力复杂度</td>
                <td>随像素数 <MathTex tex="O(H\cdot W\cdot k^2)" /> 线性增长</td>
                <td>随块数 <MathTex tex="O(N^2)" /> 平方增长（需切 Patch 控长度）</td>
              </tr>
              <tr>
                <td>天然归纳偏置</td>
                <td>强（自带局部相邻与平移等变“小抄”）</td>
                <td>弱（空间关系全靠从海量数据里自己学）</td>
              </tr>
              <tr>
                <td>适用数据门槛</td>
                <td>小～中等数据起步又快又稳</td>
                <td>千万～亿级数据下天花板更高、泛化更强</td>
              </tr>
            </tbody>
          </table>
        </div>
      </MathDeepDive>
    </div>
  );
}
