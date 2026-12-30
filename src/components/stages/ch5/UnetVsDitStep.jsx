import { useId, useMemo } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import DitFormulaLadder from './DitFormulaLadder.jsx';
import { SCENES, rgbCss } from '../../../data/scenes.js';
import { computeDitPatchStats } from '../../../utils/vlmMath.js';

export default function UnetVsDitStep({ patchP, setPatchP }) {
  const uid = useId().replace(/:/g, '');
  const arG = `${uid}-g`;
  const arR = `${uid}-r`;
  const ditStats = useMemo(() => computeDitPatchStats(64, patchP, 1152, 28), [patchP]);
  const gridDim = 64 / patchP;

  // REAL distinct visual grid density across p=2 (16x16 preview), p=4 (8x8), p=8 (4x4)!
  const visDim = patchP === 2 ? 16 : patchP === 4 ? 8 : 4;
  const baseGrid = SCENES[0].grid8;
  const boxSize = 144;
  const stepPx = boxSize / visDim;

  return (
    <div>
      <DitFormulaLadder activeStage={1} />

      <div className="editorial-callout" style={{ marginBottom: 12 }}>
        <strong>承接第 4 章：</strong>
        老一代 Stable Diffusion 用的是长得像字母 <strong>U</strong> 的卷积 <strong>U-Net</strong> 当去噪器——先一路把图缩成 16×16 抓大轮廓，再一路放大回 64×64 补细节（怕缩糊了还架两条“跳跃连线 Skip”抄原稿）。
        <strong>DiT（Diffusion Transformer）</strong>干脆抛弃了这套复杂缩胀，直接把第 1 章的 <strong>ViT 切块法</strong>搬进了潜空间！
      </div>

      <div className="panel-box" style={{ marginBottom: 12 }}>
        <div className="panel-label"><span>架构演进对照：卷积 U-Net（U 形缩胀） vs 纯 Transformer DiT</span></div>
        <div className="svg-wrap wide-scroll">
          <svg viewBox="0 0 760 162" role="img" aria-label="U-Net 分辨率标签跳跃连接 vs DiT 潜空间切块对比">
            <defs>
              <marker id={arR} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                <path d="M0,0 L6,3 L0,6 z" fill="#d4735e" />
              </marker>
              <marker id={arG} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                <path d="M0,0 L6,3 L0,6 z" fill="#63d48c" />
              </marker>
            </defs>

            <text x="16" y="18" fill="#d4735e" fontSize="10.2" fontFamily="monospace">旧：卷积 U-Net（先缩小抓全局 + 再放大补细节）</text>
            {[
              { x: 18, y: 36, w: 46, h: 90, lbl: '64×64', sub: '压缩' },
              { x: 78, y: 56, w: 42, h: 70, lbl: '32×32', sub: '压缩' },
              { x: 134, y: 78, w: 46, h: 48, lbl: '16×16', sub: '瓶颈' },
              { x: 194, y: 56, w: 42, h: 70, lbl: '32×32', sub: '还原' },
              { x: 250, y: 36, w: 46, h: 90, lbl: '64×64', sub: '还原' },
            ].map((b) => (
              <g key={`${b.x}-${b.lbl}`}>
                <rect x={b.x} y={b.y} width={b.w} height={b.h} fill={b.sub === '瓶颈' ? '#2c1716' : '#181518'} stroke="#d4735e" strokeWidth={b.sub === '瓶颈' ? 1.8 : 1.1} />
                <text x={b.x + b.w / 2} y={b.y + b.h / 2 - 2} textAnchor="middle" fill="#f2efe9" fontSize="8.8" fontFamily="monospace">{b.lbl}</text>
                <text x={b.x + b.w / 2} y={b.y + b.h / 2 + 12} textAnchor="middle" fill="#d4735e" fontSize="8">{b.sub}</text>
              </g>
            ))}
            <path d="M64,44 L248,44" stroke="rgba(212,115,94,0.75)" strokeWidth="1.3" strokeDasharray="4 2" markerEnd={`url(#${arR})`} />
            <text x="156" y="40" textAnchor="middle" fill="#d4735e" fontSize="7.8" fontFamily="monospace">跳跃抄原稿（保清晰边缘）</text>
            <path d="M120,64 L192,64" stroke="rgba(212,115,94,0.65)" strokeWidth="1.2" strokeDasharray="3 2" markerEnd={`url(#${arR})`} />
            <text x="156" y="148" textAnchor="middle" fill="#a19f9a" fontSize="9">各层宽高各异，堆参数收益越来越慢</text>

            <line x1="330" y1="16" x2="330" y2="152" stroke="rgba(255,255,255,0.12)" strokeDasharray="4 4" />

            <text x="358" y="18" fill="#63d48c" fontSize="10.2" fontFamily="monospace">新：DiT（潜空间切 Patch + 等宽 Transformer）</text>
            <rect x="358" y="46" width="84" height="72" fill="#111824" stroke="#7ab3f8" strokeWidth="1.2" />
            <text x="400" y="76" textAnchor="middle" fill="#7ab3f8" fontSize="9.5" fontFamily="monospace">64×64×4</text>
            <text x="400" y="92" textAnchor="middle" fill="#a19f9a" fontSize="8.5">{`切 p=${patchP} 块`}</text>
            <text x="400" y="106" textAnchor="middle" fill="#eab354" fontSize="8" fontFamily="monospace">{`${ditStats.tokens} Tok`}</text>

            <line x1="442" y1="82" x2="474" y2="82" stroke="#63d48c" strokeWidth="1.8" markerEnd={`url(#${arG})`} />

            {[0, 1, 2, 3].map((i) => (
              <g key={i}>
                <rect x={478 + i * 62} y="46" width="52" height="72" fill="#131c16" stroke="#63d48c" strokeWidth="1.2" />
                <text x={504 + i * 62} y="78" textAnchor="middle" fill="#f2efe9" fontSize="8.5" fontFamily="monospace">DiT</text>
                <text x={504 + i * 62} y="94" textAnchor="middle" fill="#63d48c" fontSize="8" fontFamily="monospace">{`#${i + 1}`}</text>
              </g>
            ))}
            <text x="602" y="39" textAnchor="middle" fill="#63d48c" fontSize="8.4" fontFamily="monospace">28 层一模一样 · 像搭乐高一样好扩算力</text>
            <text x="556" y="148" textAnchor="middle" fill="#63d48c" fontSize="9">直接复用 LLM 缩放规律（加大加宽稳步变强）</text>
          </svg>
        </div>
      </div>

      {/* Live Latent Patch Grid that VISIBLY changes density across p=2 / 4 / 8! */}
      <div className="panel-box">
        <div className="panel-label">
          <span>切换切块大小 p：左边猫图网格疏密实时同步变化</span>
          <span className="mono" style={{ color: 'var(--q-color)' }}>{`真实 64×64 切法：${gridDim}×${gridDim} = ${ditStats.tokens} 块`}</span>
        </div>
        <div className="sub-toolbar" style={{ marginBottom: 10 }}>
          {[2, 4, 8].map((p) => (
            <button key={p} type="button" className={`seg-btn ${patchP === p ? 'active' : ''}`} onClick={() => setPatchP(p)}>
              {`DiT/${p}（${p === 2 ? '极细 1024 块' : p === 4 ? '适中 256 块' : '粗块 64 块'}）`}
            </button>
          ))}
        </div>

        <div className="stage-grid-2" style={{ alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <svg width={boxSize + 8} height={boxSize + 8} viewBox={`0 0 ${boxSize + 8} ${boxSize + 8}`} style={{ background: '#070708', border: '1px solid var(--q-border)' }}>
              {/* Underlying 8x8 cat-cup scene */}
              {baseGrid.map((row, r) =>
                row.map((rgb, c) => (
                  <rect key={`${r}-${c}`} x={4 + c * 18} y={4 + r * 18} width="18" height="18" fill={rgbCss(rgb)} />
                )),
              )}
              {/* Dynamic cut lines: 16x16 vs 8x8 vs 4x4! */}
              {Array.from({ length: visDim + 1 }, (_, i) => (
                <g key={i}>
                  <line x1={4 + i * stepPx} y1={4} x2={4 + i * stepPx} y2={4 + boxSize} stroke="#eab354" strokeWidth={patchP === 2 ? 0.65 : 1.15} opacity="0.88" />
                  <line x1={4} y1={4 + i * stepPx} x2={4 + boxSize} y2={4 + i * stepPx} stroke="#eab354" strokeWidth={patchP === 2 ? 0.65 : 1.15} opacity="0.88" />
                </g>
              ))}
            </svg>
            <span className="mono" style={{ fontSize: '0.67rem', color: 'var(--ink-subtle)' }}>
              {patchP === 2 ? '示意切细至 16×16（真实为 32×32 = 1024 块 · 最锐利）' : patchP === 4 ? '示意 8×8（真实为 16×16 = 256 块 · 速度画质平衡）' : '示意 4×4（真实为 8×8 = 64 块 · 飞快但偏糙）'}
            </span>
          </div>

          <div className="vlm-kpi-grid" style={{ gridTemplateColumns: '1fr' }}>
            <div className="vlm-kpi"><div className="vlm-kpi-label">Token 数量 = (64 / p)²</div><div className="vlm-kpi-val">{ditStats.tokens}</div></div>
            <div className="vlm-kpi" style={{ borderColor: patchP === 2 ? 'var(--hot-border)' : 'var(--ok-border)' }}>
              <div className="vlm-kpi-label">相对注意力算力（∝ Token²）</div>
              <div className="vlm-kpi-val" style={{ color: patchP === 2 ? 'var(--hot-color)' : 'var(--ok-color)' }}>{`${(ditStats.relAttnFlops * 100).toFixed(2)}%`}</div>
            </div>
            <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', lineHeight: 1.6 }}>
              切块边长 <code>p</code> 每砍一半，块数翻 <strong>4 倍</strong>，注意力矩阵（<code>Token × Token</code>）直接暴涨 <strong>16 倍</strong>！
            </div>
          </div>
        </div>
      </div>

      <MathDeepDive
        title="逐步数学式解析：潜空间 Patchify → 序列总数 → 16× 注意力放缩律"
        badge="N = (64/p)² · Attn ∝ N²"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            全貌总式：
            <MathTex tex={String.raw`N = \left(\frac{64}{p}\right)^2, \qquad \text{Attn Pairs} = N^2 \propto p^{-4}`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            点击上方 DiT/2、DiT/4、DiT/8 可同步刷新每张卡片里的实时数值。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={2}
            title="潜空间 Patchify 线性切块与位置嵌入"
            tone="#7ab3f8"
            shapeTex={String.raw`z_{\text{tok}} \in \mathbb{R}^{${ditStats.tokens}\times 1152}`}
            tex={String.raw`z_{\text{tok}} = \operatorname{Conv2d}_{k=p,\,s=p}(z) + E_{\text{pos}}`}
            summary="用步长等于核大小的二维卷积直接把 VAE 潜特征图切成不重叠的方格，同时把每格展平并线性投影到等宽的 Transformer 隐藏维度 D，再叠加位置编码。"
            liveStrip={
              <>
                <span style={{ color: '#7ab3f8', fontWeight: 600 }}>{`当前 p = ${patchP}：`}</span>
                单块展平维度{' '}
                <MathTex tex={String.raw`${patchP}\times ${patchP}\times 4 = ${patchP * patchP * 4}`} />
                {' '}→ 线性投影至{' '}
                <MathTex tex={String.raw`D = 1{,}152`} />
                {' '}（输出{' '}
                <MathTex tex={String.raw`${ditStats.tokens}\times 1{,}152`} />
                ）
              </>
            }
          >
            <FormulaDetailFold tag="等价含义 & 感受野" title="Conv2d 切块和展平+线性层是什么关系？p=2 对应原图多大像素？" tone="#7ab3f8">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    <MathTex tex={String.raw`p=2 \iff 8\times 2 = 16`} />（原图等效像素块）
                  </div>
                  第 4 章的 VAE 先把原图长宽各缩 <strong>8 倍</strong>，DiT 再按 <code>p=2</code> 切潜块——两者叠加后，每个 Token 刚好负责原图里 <strong>16×16</strong> 像素的区域。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#63d48c' }}>
                    为何 DiT 能取代 U-Net？（Scaling Law）
                  </div>
                  抛弃手工多尺度缩胀与跳跃连线后，每一层都是完全同构的 Transformer 积木——实验证明只需堆高 FLOPs，画质指标 <code>FID</code> 就会呈单调稳定下降。
                </div>
              </div>
              <p>
                因为卷积核大小 <MathTex tex="k=p" /> 且步长 <MathTex tex="s=p" />（互不重叠），对每格做一次输出通道为 <MathTex tex="D" /> 的卷积，在数学上<strong>严格等价于</strong>把 <MathTex tex={String.raw`p\times p\times C`} /> 个数拉直成向量再乘权重矩阵投影到 <MathTex tex="D" /> 维，但 GPU 算起来更快。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：N 个等宽潜空间 Token"
            to="下一步要算：p 砍半为何让注意力暴涨 16 倍？"
          >
            序列切好后就要送进双向自注意力两两互看。切块边长 <MathTex tex="p" /> 越小，画质越锐利，但 Token 数 <MathTex tex="N" /> 和注意力矩阵 <MathTex tex={String.raw`N\times N`} /> 会按四次方爆炸。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={2}
            title="Token 总数与 16× 算力放缩律"
            tone="#eab354"
            shapeTex={String.raw`\text{Attn} \in \mathbb{R}^{${ditStats.tokens}\times ${ditStats.tokens}}`}
            tex={String.raw`\begin{aligned}
N &= \frac{H_{\text{lat}}}{p}\times\frac{W_{\text{lat}}}{p} = \left(\frac{64}{p}\right)^2 \\
p \to \tfrac{p}{2} &\implies N \to 4N,\quad N^2 \to (4N)^2 = 16 N^2
\end{aligned}`}
            summary="空间边长 p 每缩小一半，纵横两轴的块数同时翻倍，Token 总数翻 4 倍；而自注意力要计算全部 N×N 两两打分，算力与显存直接飙升 16 倍。"
            liveStrip={
              <>
                <span style={{ color: patchP === 2 ? '#f4a896' : '#63d48c', fontWeight: 600 }}>{`当前 p = ${patchP}：`}</span>
                <MathTex tex={String.raw`N = \left(\frac{64}{${patchP}}\right)^2 = ${gridDim}\times ${gridDim} = ${ditStats.tokens}`} />
                {' ，'}单层注意力{' '}
                <MathTex tex={String.raw`N^2 = ${(ditStats.tokens * ditStats.tokens).toLocaleString()}`} />
                {' 格（相对 p=2 为 '}
                <strong>{`${(ditStats.relAttnFlops * 100).toFixed(2)}%`}</strong>
                {'）'}
              </>
            }
          >
            <FormulaDetailFold tag="实时对比 & 工程权衡" title="展开 p = 2 / 4 / 8 三档注意力矩阵格数完整对照" tone="#eab354">
              <MathTex
                display
                tex={String.raw`\begin{aligned}
p=8:\quad N &= 8^2 = 64 &\implies N^2 &= 4{,}096\ \ (0.39\%) \\
p=4:\quad N &= 16^2 = 256 &\implies N^2 &= 65{,}536\ \ (6.25\%) \\
p=2:\quad N &= 32^2 = 1{,}024 &\implies N^2 &= 1{,}048{,}576\ \ (100.00\%)
\end{aligned}`}
              />
              <p>
                <strong>反直觉问答：为什么不干脆用 <MathTex tex="p=1" /> 最清晰？</strong>
                因为潜空间是 <MathTex tex="64\times 64" />，若 <MathTex tex="p=1" /> 则 <MathTex tex="N=4{,}096" />，单层注意力矩阵立刻暴涨到 <strong>1,677 万格</strong>（是 <MathTex tex="p=2" /> 的 16 倍），训练与推理成本直接翻十几倍。因此论文实验里 <code>DiT/2</code> 成了画质与成本的黄金平衡点。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="panel-box" style={{ marginTop: 12 }}>
        <div className="panel-label">
          <span>卷积 U-Net vs 纯 Transformer DiT 原理对照表</span>
          <span className="mono" style={{ color: 'var(--q-color)' }}>骨干范式切换</span>
        </div>
        <div className="attn-matrix-scroll">
          <table className="vlm-compare-table" style={{ fontSize: '0.8rem' }}>
            <thead>
              <tr>
                <th>对比维度</th>
                <th style={{ color: '#d4735e' }}>卷积 U-Net（SD 1.5 / SDXL）</th>
                <th style={{ color: '#7ab3f8' }}>纯 Transformer DiT（SD3 / Flux / Sora）</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>网络结构形态</td>
                <td>先逐级缩小、再逐级放大的沙漏型 + 跳跃连线</td>
                <td>28+ 层完全同构的等宽积木直接堆叠</td>
              </tr>
              <tr>
                <td>多尺度感受野</td>
                <td>靠下采样金字塔逐步扩大视野</td>
                <td>切 Patch 后第 1 层即可全图双向互看</td>
              </tr>
              <tr>
                <td>条件注入方式</td>
                <td>ResBlock 加时间偏置 + Cross-Attention 读文字</td>
                <td>adaLN-Zero 6 旋钮统一调音（或 MM-DiT 双流联合）</td>
              </tr>
              <tr>
                <td>Scaling Law 规律</td>
                <td>堆深堆宽易遇卷积结构瓶颈</td>
                <td>与 LLM 高度一致：加宽加层，FID 指标单调下降</td>
              </tr>
              <tr>
                <td>代表模型</td>
                <td>Stable Diffusion 1.5 · SDXL</td>
                <td>DiT-XL/2 · PixArt · SD3 · Flux · Sora</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">为什么 DiT 敢扔掉 U-Net 的跳跃连线？</div>
          U-Net 需要跳跃连线是因为下采样压缩时丢了高频空间细节；而 DiT 始终在同一个 <MathTex tex="N" /> 行序列宽度上原地更新，每一层都用残差直连 <code>+x</code> 保底，信息从不经过“缩到 8×8 再放大”的折损。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">下一步衔接：怎么把时间步 t 告诉全部 Token？</div>
          切好 Patch 之后，每个方块只知道自己的潜空间数值，还不知道当前是“刚撒满雪花”还是“快画完收尾”。下一步请出 DiT 的核心调音电路 <strong>adaLN-Zero</strong>！
        </div>
      </div>
    </div>
  );
}
