import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import DitFormulaLadder from './DitFormulaLadder.jsx';

export default function Video3dStep({ framesT, setFramesT }) {
  const numLayers = Math.ceil(framesT / 4); // 2 .. 16 temporal latent slices!
  const videoTokens = numLayers * 1024;
  const baseTokens = Math.ceil(16 / 4) * 1024;
  const relAttn = (videoTokens / baseTokens) ** 2;
  const globalPairs = videoTokens * videoTokens;
  const factorizedPairs = numLayers * 1024 * 1024 + 1024 * numLayers * numLayers;
  const speedup = globalPairs / factorizedPairs;

  // Dynamic visual cube geometry scaling smoothly with numLayers (2..16)!
  const dxStep = numLayers > 8 ? 8 : 13;
  const dyStep = numLayers > 8 ? 4.5 : 7.5;
  const startX = 28;
  const startY = 98;
  const w = 78;
  const h = 58;

  return (
    <div>
      <DitFormulaLadder activeStage={4} />

      <div className="editorial-callout" style={{ marginBottom: 12 }}>
        <strong>从静态照片走向动态视频（Sora 等）：</strong>
        一张照片是一张 2D 方块网格（<code>H × W</code>）；一段视频就是把好多张照片沿时间轴 <strong>T</strong> 一层层摞起来变成一盒扑克牌！
        把 2D 切块扩成 <strong>3D 时空小方块（T × H × W）</strong>，同一套 DiT 就能直接拍视频——拖动下面帧数滑块，感受一下算力为什么炸得这么快：
      </div>

      <div className="panel-box">
        <div className="panel-label">
          <span>{`拖动视频帧数 T = ${framesT} 帧（每 4 帧压成 1 层潜空间切片）`}</span>
          <span className="mono" style={{ color: 'var(--w-color)' }}>{`${numLayers} 层 · ${videoTokens.toLocaleString()} Tokens`}</span>
        </div>

        <div className="vlm-slider-row" style={{ marginBottom: 12 }}>
          <span className="mono">{`T = ${framesT} 帧`}</span>
          <input type="range" min={8} max={64} step={4} value={framesT} onChange={(e) => setFramesT(Number(e.target.value))} />
          <button type="button" className="seg-btn" onClick={() => setFramesT(8)}>短片 8帧</button>
          <button type="button" className="seg-btn" onClick={() => setFramesT(16)}>标准 16帧</button>
          <button type="button" className="seg-btn" onClick={() => setFramesT(64)}>长片 64帧</button>
        </div>

        <div className="stage-grid-2" style={{ alignItems: 'center' }}>
          <div className="svg-wrap">
            <svg viewBox="0 0 280 174" role="img" aria-label="随帧数 T 动态拉长的 3D 视频时空立方体">
              {/* Dynamically draw numLayers (2..16!) stacked frames receding in depth */}
              {Array.from({ length: numLayers }, (_, i) => {
                const idx = numLayers - 1 - i; // draw back-to-front
                const tx = startX + idx * dxStep;
                const ty = startY - idx * dyStep;
                const isFront = idx === 0;
                return (
                  <g key={idx} transform={`translate(${tx}, ${ty})`}>
                    <rect
                      width={w}
                      height={h}
                      fill={isFront ? '#192434' : '#101620'}
                      fillOpacity={isFront ? 0.96 : 0.78}
                      stroke={isFront ? '#eab354' : '#7ab3f8'}
                      strokeWidth={isFront ? 1.5 : 0.85}
                    />
                    {isFront && (
                      <>
                        <line x1={w / 2} y1="0" x2={w / 2} y2={h} stroke="rgba(234,179,84,0.45)" />
                        <line x1="0" y1={h / 2} x2={w} y2={h / 2} stroke="rgba(234,179,84,0.45)" />
                      </>
                    )}
                  </g>
                );
              })}

              {/* Axes labels */}
              <text x="16" y="132" fill="#a19f9a" fontSize="9" fontFamily="monospace">H</text>
              <text x="64" y="168" fill="#a19f9a" fontSize="9" fontFamily="monospace">W</text>
              <text x={Math.min(248, startX + numLayers * dxStep + 18)} y={Math.max(16, startY - numLayers * dyStep + 8)} fill="#eab354" fontSize="9" fontFamily="monospace">
                {`时间 T (${numLayers}层)`}
              </text>
            </svg>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="vlm-kpi-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
              <div className="vlm-kpi"><div className="vlm-kpi-label">时间潜层数 (T/4)</div><div className="vlm-kpi-val">{numLayers}</div></div>
              <div className="vlm-kpi"><div className="vlm-kpi-label">总 3D Patch 数</div><div className="vlm-kpi-val" style={{ fontSize: '0.96rem' }}>{videoTokens.toLocaleString()}</div></div>
            </div>

            <div>
              <div className="vlm-bar-row" style={{ gridTemplateColumns: '92px 1fr 56px' }}>
                <span className="mono" style={{ fontSize: '0.7rem' }}>Attention 算力</span>
                <div className="vlm-bar-track">
                  <div className="vlm-bar-fill" style={{ width: `${Math.min(100, (relAttn / 16) * 100)}%`, background: relAttn > 4 ? '#d4735e' : '#eab354' }} />
                </div>
                <span className="mono" style={{ fontSize: '0.7rem', textAlign: 'right', color: relAttn > 4 ? 'var(--hot-color)' : 'var(--ok-color)' }}>
                  {`${relAttn.toFixed(1)}×`}
                </span>
              </div>
              <div style={{ fontSize: '0.74rem', color: 'var(--ink-subtle)', marginTop: 6 }}>
                相比 16 帧短片，帧数翻 <strong>4 倍</strong>到 64 帧时，全局注意力两两互看的计算量直接飙升 <strong>16 倍（O(T²)）</strong>！
              </div>
            </div>
          </div>
        </div>
      </div>

      <MathDeepDive
        title="逐步数学式解析：3D 潜视频压缩 → 时空切块 → O(T²) 显存墙 → 分离加速"
        badge="N_3D = (T/4)·(H/p)·(W/p)"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            全貌总式：
            <MathTex tex={String.raw`N_{\text{3D}} = \frac{T}{4}\cdot\frac{H_{\text{lat}}}{p}\cdot\frac{W_{\text{lat}}}{p}, \qquad \text{Pairs} = N_{\text{3D}}^2 \propto T^2`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            拖动上方视频帧数滑块 T（8～64 帧），实时验算分离注意力省下的倍数。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={4}
            title="3D VAE 潜视频时空压缩"
            tone="#7ab3f8"
            shapeTex={String.raw`z_{\text{vid}} \in \mathbb{R}^{${numLayers}\times H_{\text{lat}}\times W_{\text{lat}}\times C}`}
            tex={String.raw`z_{\text{vid}} = \operatorname{VAE}_{\text{3D}}(X_{\text{vid}}), \qquad T_{\text{lat}} = \frac{T}{4}`}
            summary="在把视频喂给 DiT 前，先用 3D 自编码器在时间维压缩 4 倍、空间长宽各压缩 8 倍（整体体积压缩 4×8×8 = 256 倍），把冗长视频压成紧凑的时空草稿砖。"
            liveStrip={
              <>
                <span style={{ color: '#7ab3f8', fontWeight: 600 }}>{`当前 T = ${framesT} 帧：`}</span>
                <MathTex tex={String.raw`T_{\text{lat}} = \left\lceil\frac{${framesT}}{4}\right\rceil = ${numLayers}`} />
                {' 层时间潜切片'}
              </>
            }
          >
            <FormulaDetailFold tag="长视频规模感" title="为什么 1 分钟视频就算压完 256 倍还是算不动？" tone="#7ab3f8">
              <p>
                1 分钟 <code>24fps</code> 视频共有 <strong>1,440 帧</strong>；即使时间维压缩 4 倍仍剩 <MathTex tex={String.raw`T_{\text{lat}} = 360`} /> 层潜切片。若每层空间切成 <code>1,024</code> 块，总序列就突破 <strong>36.8 万个 Token</strong>，远超一般 LLM 的上下文长度。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：T_lat 层紧凑 3D 潜切片"
            to="下一步要算：拉直成 1 条超长 3D Token 序列"
          >
            Transformer 只认一维排队序列，把每层切片的 <MathTex tex="1{,}024" /> 个空间块按时间先后首尾相接，就得到了总长度 <MathTex tex={String.raw`N_{\text{3D}}`} /> 的视频 Token 队伍。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={4}
            title="3D 时空切块与 Token 总数"
            tone="#eab354"
            shapeTex={String.raw`N_{\text{3D}} = ${videoTokens.toLocaleString()}`}
            tex={String.raw`N_{\text{3D}} = T_{\text{lat}} \cdot \frac{H_{\text{lat}}}{p}\cdot\frac{W_{\text{lat}}}{p} = \frac{T}{4} \times 1{,}024`}
            summary="单帧潜图按 DiT/2 规则切出 S = 1,024 个空间块，再沿时间轴乘上潜层数 T_lat，得到视频 Transformer 需要同时处理的 Token 总数。"
            liveStrip={
              <>
                <span style={{ color: '#eab354', fontWeight: 600 }}>实时计算：</span>
                <MathTex tex={String.raw`N_{\text{3D}} = ${numLayers} \times 1{,}024 = ${videoTokens.toLocaleString()}`} />
              </>
            }
          >
            <FormulaDetailFold tag="2D → 3D 对应" title="Sora 的时空 Patchify 和第 5.1 节的 2D Patchify 是一回事吗？" tone="#eab354">
              <p>
                本质上完全同构：2D 切块是正方形小片 <MathTex tex={String.raw`p\times p`} />，3D 切块只是给它补上了时间厚度（<code>tubelet</code> 立方体）。所有时空块统一排成一条长序列后，同一个 DiT 骨架既能生照片也能生视频，甚至支持任意分辨率与宽高比。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：随 T 线性增长的 N_3D 个 Token"
            to="下一步暴露：两两全局互看的 O(T²) 显存爆炸"
          >
            Token 数本身只是随帧数线性变长，但自注意力矩阵必须把「第 1 帧左上角」和「第 64 帧右下角」也两两配对——计算量按平方飞飙。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={4}
            title="全局 3D 注意力 O(T²) 算力墙"
            tone="#d4735e"
            shapeTex={String.raw`\text{Pairs} \propto T^2`}
            tex={String.raw`\begin{aligned}
\text{Pairs}_{\text{global}} &= N_{\text{3D}}^2 = \left(T_{\text{lat}} \cdot S\right)^2 \\
&= T_{\text{lat}}^2 \cdot S^2 \propto T^2
\end{aligned}`}
            summary="全局注意力不区分空间与时间，每加长一倍视频时长，注意力格数就暴涨 4 倍；从 16 帧拉长到 64 帧（×4），算力直接飙升 16 倍！"
            liveStrip={
              <>
                <span style={{ color: relAttn > 4 ? '#f4a896' : '#eab354', fontWeight: 600 }}>{`当前 T = ${framesT} 帧：`}</span>
                <MathTex tex={String.raw`N_{\text{3D}}^2 = ${globalPairs.toLocaleString()}`} />
                {' 格（相对 16 帧为 '}
                <strong>{`${relAttn.toFixed(1)}×`}</strong>
                {'）'}
              </>
            }
          >
            <FormulaDetailFold tag="为什么昂贵" title="为什么 64 帧视频的全局注意力算力是 16 帧的 16 倍？" tone="#d4735e">
              <MathTex
                display
                tex={String.raw`\frac{\text{Pairs}(64)}{\text{Pairs}(16)} = \left(\frac{16 \times 1{,}024}{4 \times 1{,}024}\right)^2 = 4^2 = 16\times`}
              />
              <p>
                因为每帧空间块数 <MathTex tex="S = 1{,}024" /> 固定，改变帧数 <MathTex tex="T" /> 会让总 Token 等比例缩放，平方后直接形成最棘手的 <MathTex tex={String.raw`O(T^2)`} /> 显存墙。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="瓶颈定位：所有帧 × 所有空间位置强行全连接"
            to="工程破局：拆成「帧内空间互看 + 跨帧时间互看」"
          >
            真有必要让第 1 帧左上角的白云和第 64 帧右下角的草地直接连线吗？工业界把 3D 注意力一刀拆成两步小矩阵，立刻省下十几倍算力！
          </FormulaBridge>

          <FormulaStepCard
            step={4}
            total={4}
            title="时空分离注意力（Factorized Attention）省算力"
            tone="#63d48c"
            shapeTex={String.raw`\text{省下 } ${speedup.toFixed(1)}\times`}
            tex={String.raw`\begin{aligned}
\text{Pairs}_{\text{sep}}
  &= \underbrace{T_{\text{lat}} \cdot S^2}_{\text{帧内空间互看}}
   + \underbrace{S \cdot T_{\text{lat}}^2}_{\text{同位置跨帧互看}}
\end{aligned}`}
            summary="先把注意力限制在同一帧内部（把构图画对），再只沿着相同空间位置跨时间轴互看（把运动连贯起来）。两部分相加仍远小于全局平方！"
            liveStrip={
              <>
                <span style={{ color: '#63d48c', fontWeight: 600 }}>实时省算力验证：</span>
                <MathTex tex={String.raw`\text{Pairs}_{\text{sep}} = ${factorizedPairs.toLocaleString()}`} />
                {' 格（比全局当场省下 '}
                <strong>{`${speedup.toFixed(1)}×`}</strong>
                {' ！）'}
              </>
            }
          >
            <FormulaDetailFold tag="实时代入验算" title={`展开 T = ${framesT} 帧分离注意力算式与加速比推导`} tone="#63d48c">
              <MathTex
                display
                tex={String.raw`\begin{aligned}
\text{Pairs}_{\text{sep}}
  &= ${numLayers} \times 1{,}024^2 + 1{,}024 \times ${numLayers}^2 = ${factorizedPairs.toLocaleString()} \\
\text{加速比}
  &= \frac{${globalPairs.toLocaleString()}}{${factorizedPairs.toLocaleString()}} \approx ${speedup.toFixed(1)}\times
\end{aligned}`}
              />
              <p>
                当 <MathTex tex="S = 1{,}024 \gg T_{\text{lat}}" /> 时，加速比近似等于时间切片数 <MathTex tex={String.raw`T_{\text{lat}}`} />——视频越长，时空分离省下的倍数越夸张（如 64 帧时直接省下 <strong>15.8×</strong>）！
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">为什么长视频生成至今比生图贵那么多？</div>
          1 分钟 24fps 视频有 <code>1,440</code> 帧，就算先用 3D VAE 把时间维压 4 倍仍剩数万个 Token——如果每帧每块全两两互看，显存和显卡时间都会原地爆炸。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">工业界怎么省算力？</div>
          常见绝招包括：先只在同一帧里互看再跨帧互看（<strong>时空分离注意力</strong>）、只盯前后几帧的滑动窗口、以及分块一段一段接续生成。
        </div>
      </div>
    </div>
  );
}
