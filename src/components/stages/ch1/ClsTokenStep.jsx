import { useMemo, useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import VitFormulaLadder from './VitFormulaLadder.jsx';
import { SCENES, rgbCss } from '../../../data/scenes.js';
import {
  compute2DPosEmbedding,
  dot,
  extractPatches,
  projectPatch,
  softmax,
} from '../../../utils/vlmMath.js';

const CLS_INIT = [0.08, -0.05, 0.12, -0.04]; // Neutral learnable parameter vector (zero pixels)
const CLS_QUERY = [0.85, 0.42, 0.35, -0.28]; // Fixed query vector standing in for q_cls

const MICRO_STEPS = [
  '① 排进队首（空白记录员）',
  '② 向全图 16 块打分提问',
  '③ 加权抄写成新 [CLS]',
];

/**
 * Step 5 (Dedicated): [CLS] Global Summary Token + Grand Ch1 ViT formula assembly.
 */
export default function ClsTokenStep() {
  const [micro, setMicro] = useState(1);
  const [sceneId, setSceneId] = useState('cat-cup');

  const scene = SCENES.find((s) => s.id === sceneId) || SCENES[0];
  const patches = useMemo(() => extractPatches(scene.grid8, 2), [scene]);

  const { patchToks, scores, weights, newCls, top4 } = useMemo(() => {
    const toks = patches.map((p, idx) => {
      const e = projectPatch(p.vec);
      const pe = compute2DPosEmbedding(Math.floor(idx / 4), idx % 4, 4);
      return e.map((v, d) => v + 0.55 * pe[d]);
    });
    const rawScores = toks.map((k) => dot(CLS_QUERY, k) / Math.sqrt(4));
    const ws = softmax(rawScores);
    const sumVec = [0, 0, 0, 0];
    toks.forEach((t, i) => {
      for (let d = 0; d < 4; d += 1) sumVec[d] += ws[i] * t[d];
    });
    const ranked = ws
      .map((w, idx) => ({ idx, w, r: Math.floor(idx / 4), c: idx % 4 }))
      .sort((a, b) => b.w - a.w)
      .slice(0, 4);
    return { patchToks: toks, scores: rawScores, weights: ws, newCls: sumVec, top4: ranked };
  }, [patches]);

  // Live side-by-side comparison across SCENES[0] (橘猫与蓝杯) vs SCENES[1] (海边日落) from the EXACT same CLS_INIT
  const sceneCompare = useMemo(
    () =>
      SCENES.slice(0, 2).map((sc) => {
        const scPatches = extractPatches(sc.grid8, 2);
        const toks = scPatches.map((p, idx) => {
          const e = projectPatch(p.vec);
          const pe = compute2DPosEmbedding(Math.floor(idx / 4), idx % 4, 4);
          return e.map((v, d) => v + 0.55 * pe[d]);
        });
        const ws = softmax(toks.map((k) => dot(CLS_QUERY, k) / Math.sqrt(4)));
        const sumVec = [0, 0, 0, 0];
        toks.forEach((t, i) => {
          for (let d = 0; d < 4; d += 1) sumVec[d] += ws[i] * t[d];
        });
        const maxIdx = ws.indexOf(Math.max(...ws));
        return { id: sc.id, name: sc.name, vec: sumVec, topPatch: maxIdx, topWeight: ws[maxIdx] };
      }),
    [],
  );

  // Exact numbers for the Top-1 patch & dimension-0 weighted sum walkthrough
  const top1 = top4[0];
  const top1Vec = patchToks[top1.idx];
  const top1Prods = [0, 1, 2, 3].map((d) => CLS_QUERY[d] * top1Vec[d]);
  const top1Dot = top1Prods.reduce((a, b) => a + b, 0);
  const top4IdxSet = new Set(top4.map((t) => t.idx));
  const restDim0 = patchToks.reduce((s, t, idx) => (top4IdxSet.has(idx) ? s : s + weights[idx] * t[0]), 0);

  // SVG patch grid coordinates inside viewBox="0 0 340 206"
  const gridX = 166;
  const gridY = 26;
  const cell = 38;
  const clsX = 64;
  const clsY = 102;

  return (
    <div>
      <VitFormulaLadder activeStage={5} />

      <div className="sub-toolbar" style={{ alignItems: 'center', marginBottom: 10 }}>
        {SCENES.slice(0, 2).map((s) => (
          <button key={s.id} type="button" className={`seg-btn ${sceneId === s.id ? 'active' : ''}`} onClick={() => setSceneId(s.id)}>
            {s.name}
          </button>
        ))}
      </div>
      <div className="sub-toolbar" style={{ marginBottom: 12 }}>
        {MICRO_STEPS.map((lbl, idx) => (
          <button key={lbl} type="button" className={`locator-chip ${micro === idx ? 'active' : ''}`} onClick={() => setMicro(idx)}>
            {lbl}
          </button>
        ))}
      </div>

      {/* 17-Row Sequence Strip */}
      <div className="seq-token-strip" style={{ marginBottom: 12 }}>
        <span className="seq-token-chip cls active">0: [CLS] 记录员</span>
        {['P0', 'P1', 'P2'].map((lbl, i) => (
          <span key={lbl} className="seq-token-chip img">{`${i + 1}: ${lbl}`}</span>
        ))}
        <span className="mono" style={{ fontSize: 11, color: 'var(--ink-subtle)' }}>…</span>
        <span className="seq-token-chip img">16: P15</span>
        <span className="mono" style={{ fontSize: 11, color: 'var(--w-color)', marginLeft: 'auto' }}>16 块 → 17 行</span>
      </div>

      <div className="stage-grid-2">
        <div className="panel-box">
          <div className="panel-label">
            <span>{micro === 0 ? '[CLS] 刚入队：不装任何像素' : micro === 1 ? '按相关性给全部 16 块分配注意力比例' : '按比例把各块向量加权汇总进 [CLS]'}</span>
          </div>
          <div className="svg-wrap">
            <svg viewBox="0 0 340 206" role="img" aria-label="CLS token 加权汇聚全图示意图">
              <rect x="4" y="4" width="332" height="198" fill="#0b0b0c" stroke="rgba(255,255,255,0.08)" />

              {micro >= 1 &&
                patches.map((p, idx) => {
                  const pr = Math.floor(idx / 4);
                  const pc = idx % 4;
                  const px = gridX + pc * cell + 2;
                  const py = gridY + pr * cell + cell / 2;
                  const w = weights[idx];
                  const isTop = top4.some((t) => t.idx === idx);
                  if (!isTop && w < 0.055) return null;
                  return (
                    <line
                      key={`beam-${idx}`}
                      x1={clsX + 44}
                      y1={clsY}
                      x2={px}
                      y2={py}
                      stroke={micro === 2 ? '#63d48c' : '#b497f8'}
                      strokeWidth={Math.max(0.8, w * 22)}
                      strokeOpacity={Math.min(0.92, 0.25 + w * 4.5)}
                      strokeDasharray={micro === 1 ? '3 2' : undefined}
                    />
                  );
                })}

              {patches.map((p, idx) => {
                const pr = Math.floor(idx / 4);
                const pc = idx % 4;
                const x = gridX + pc * cell;
                const y = gridY + pr * cell;
                const avg = p.cells.reduce((acc, rgb) => [acc[0] + rgb[0] / 4, acc[1] + rgb[1] / 4, acc[2] + rgb[2] / 4], [0, 0, 0]);
                const w = weights[idx];
                const isTop = top4.some((t) => t.idx === idx);
                return (
                  <g key={p.idx}>
                    <rect
                      x={x}
                      y={y}
                      width={cell - 2}
                      height={cell - 2}
                      fill={rgbCss(avg)}
                      stroke={micro >= 1 && isTop ? (micro === 2 ? '#63d48c' : '#eab354') : 'rgba(255,255,255,0.16)'}
                      strokeWidth={micro >= 1 && isTop ? 1.8 : 0.8}
                    />
                    {micro >= 1 && (
                      <rect
                        x={x}
                        y={y}
                        width={cell - 2}
                        height={cell - 2}
                        fill={micro === 2 ? 'rgba(99,212,140,0.22)' : 'rgba(180,151,248,0.22)'}
                        opacity={Math.min(1, w * 7)}
                      />
                    )}
                    <text
                      x={x + (cell - 2) / 2}
                      y={y + (cell - 2) / 2 + 3.5}
                      textAnchor="middle"
                      fill="#f2efe9"
                      fontSize="9.2"
                      fontFamily="monospace"
                      style={{ textShadow: '0 1px 3px rgba(0,0,0,0.95)' }}
                    >
                      {micro === 0 ? `P${idx}` : `${Math.round(w * 100)}%`}
                    </text>
                  </g>
                );
              })}

              <rect
                x={clsX - 44}
                y={clsY - 38}
                width="88"
                height="76"
                fill={micro === 2 ? '#131c16' : '#1b1824'}
                stroke={micro === 2 ? '#63d48c' : '#b497f8'}
                strokeWidth="2"
              />
              <text x={clsX} y={clsY - 10} textAnchor="middle" fill={micro === 2 ? '#63d48c' : '#b497f8'} fontSize="11.5" fontFamily="monospace" fontWeight="600">
                [CLS]
              </text>
              <text x={clsX} y={clsY + 10} textAnchor="middle" fill="#f2efe9" fontSize="9.2">
                {micro === 0 ? '空白出发' : micro === 1 ? '全图打分中' : '已抄完笔记!'}
              </text>
              <text x={clsX} y={clsY + 26} textAnchor="middle" fill="#a19f9a" fontSize="8.2" fontFamily="monospace">
                {micro === 2 ? '→ 分类头' : 'd = 4'}
              </text>

              <text x="166" y="193" fill="#a19f9a" fontSize="8.6" fontFamily="monospace">
                {micro === 0 ? '先排在 16 块最前面' : micro === 1 ? '线越粗 = 注意力权重越大' : '汇总权重总和 = 100%'}
              </text>
            </svg>
          </div>
        </div>

        <div className="panel-box">
          <div className="panel-label">
            <span>{micro === 0 ? '① [CLS] 初始数值（出发前）' : micro === 1 ? '② 权重最高的 4 块 Patch' : '③ 抄写前后向量对比（真加权求和）'}</span>
          </div>

          {micro === 0 && (
            <div>
              <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginBottom: 8, lineHeight: 1.68 }}>
                这是一个与照片完全无关的<strong>可学习 4 维向量</strong>（训练开始随机初始化，随反向传播慢慢学会“应该提什么问题”）：
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 5, marginBottom: 12 }}>
                {CLS_INIT.map((v, d) => (
                  <div key={d} className="matrix-cell w" style={{ minWidth: 0, height: 34, fontSize: '0.76rem' }}>
                    {v.toFixed(2)}
                  </div>
                ))}
              </div>
              <div className="insight-note">
                它此刻还<strong>没看过任何像素</strong>。点击下一步 <code>② 向全图 16 块打分提问</code>，看看它怎么扫视整张图。
              </div>
            </div>
          )}

          {micro === 1 && (
            <div>
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginBottom: 8 }}>
                真实计算 <code>softmax(Q_cls · K_i / √4)</code>，全部 16 块权重之和 = 100%，前 4 高分如下：
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginBottom: 12 }}>
                {top4.map((item) => (
                  <div key={item.idx} className="vlm-bar-row" style={{ gridTemplateColumns: '94px minmax(0, 1fr) 48px' }}>
                    <span className="mono" style={{ fontSize: '0.72rem', color: '#eab354' }}>
                      {`P${item.idx} (${item.r},${item.c})`}
                    </span>
                    <div className="vlm-bar-track">
                      <div className="vlm-bar-fill" style={{ width: `${Math.min(100, Math.round(item.w * 420))}%`, background: '#b497f8' }} />
                    </div>
                    <span className="mono" style={{ textAlign: 'right', fontSize: '0.72rem' }}>{`${Math.round(item.w * 100)}%`}</span>
                  </div>
                ))}
              </div>
              <div className="insight-note">
                重点区域分到的权重更高，背景分得少。下一步看看把 16 块按这些比例加权求和，<code>[CLS]</code> 会变成什么数。
              </div>
            </div>
          )}

          {micro === 2 && (
            <div>
              <div style={{ fontSize: '0.72rem', color: 'var(--w-color)', marginBottom: 3 }}>出发前的 [CLS]（零像素信息）：</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 4, marginBottom: 8 }}>
                {CLS_INIT.map((v, d) => (
                  <div key={d} className="matrix-cell w" style={{ minWidth: 0, height: 30, fontSize: '0.72rem' }}>{v.toFixed(2)}</div>
                ))}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--ok-color)', marginBottom: 3 }}>
                抄写后的新 [CLS] = Σ w_i · z_i（已融进全图关键信息）：
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 4, marginBottom: 10 }}>
                {newCls.map((v, d) => (
                  <div key={d} className="matrix-cell ok active" style={{ minWidth: 0, height: 32, fontSize: '0.72rem' }}>{v.toFixed(2)}</div>
                ))}
              </div>
              <div className="insight-note ok">
                <strong>任务达成！</strong>经过多层这样的汇总，最后只需把这<strong>单独 1 行</strong>（<code>[CLS]</code>）喂给末尾的 <code>Linear 分类头</code>，就能代表整张图判断“是猫还是狗”。
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Complete [CLS] math + Grand Ch1 formula assembly */}
      <MathDeepDive
        title="逐步数学式解析：[CLS] 插入队首 → 打分提问 → 加权汇总 → 分类输出"
        badge="KaTeX · 16行 → 17行"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            汇总总式：
            <MathTex tex={String.raw`Z_0 = [x_{\text{cls}};\, Z] \;\longrightarrow\; z'_{\text{cls}} = \sum_{i=0}^{15} w_i z_i \;\longrightarrow\; y = z'_{\text{cls}} W_{\text{head}} + b_{\text{head}}`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            切换上方场景可实时对照同一白纸向量抄出的不同摘要。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={4}
            title="队首插入空白汇总员 [CLS]"
            tone="#b497f8"
            shapeTex={String.raw`Z_0 \in \mathbb{R}^{17\times 4}`}
            tex={String.raw`Z_0 = \begin{bmatrix} x_{\text{cls}} \\ z_0 \\ \vdots \\ z_{15} \end{bmatrix} \in \mathbb{R}^{17\times 4}`}
            summary="在 16 块图像向量之前拼接 1 行与任何像素都无关的可学习空白向量 x_cls，把序列从 16 行变成 17 行，充当不偏不倚的“班长记录员”。"
            liveStrip={
              <>
                <span style={{ color: '#b497f8', fontWeight: 600 }}>出发前两张图共用的初始 [CLS]：</span>
                <MathTex tex={String.raw`x_{\text{cls}} = \begin{bmatrix} ${CLS_INIT.map((v) => v.toFixed(2)).join(' & ')} \end{bmatrix}`} />
              </>
            }
          >
            <FormulaDetailFold tag="为什么多加一行" title="不能直接挑第 0 块图片或取平均吗？为什么非要插一个空白行？" tone="#b497f8">
              <p>
                第 4 步出来是 <strong>16 行向量</strong>（猫耳、蓝杯、背景各占一行）。但最后的分类器只想问一个问题：“<strong>整张图是什么？</strong>”——它只需要 <strong>1 行总结报告</strong>，不能偏心拿“猫耳那一行”或“背景地板那一行”去代表整张图。
              </p>
              <p>
                把谁也不偏心的空白向量 <MathTex tex={String.raw`x_{\text{cls}}`} /> 插进第 0 行后，它初始不包含任何像素，而是靠反向传播学会「该向全图哪些特征多提问」。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge from="上一步拿到：17 行序列 Z₀（第 0 行是空白 [CLS]）" to="下一步要做：用 [CLS] 给全部 16 块打分">
            [CLS] 刚入队时两手空空，一点像素都没看过。下一步它直接复用第 4 步的缩放点积与 Softmax，向 16 个图像块一一打分提问。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={4}
            title="向全图 16 块打分并分配比例"
            tone="#eab354"
            shapeTex={String.raw`w \in \mathbb{R}^{16},\ \sum_{i=0}^{15} w_i = 1`}
            tex={String.raw`\begin{aligned}
s_i &= \frac{q_{\text{cls}} \cdot z_i}{\sqrt{4}} \\
w_i &= \frac{e^{s_i}}{\sum_{j=0}^{15} e^{s_j}}
\end{aligned}`}
            summary="这不是新魔法，就是直接蹭第 4 步的注意力打分：算出第 i 块与 [CLS] 的投缘度，再用 Softmax 压成总和严格为 100% 的关注比例。"
            liveStrip={
              <>
                <span style={{ color: '#eab354', fontWeight: 600 }}>{`当前最关注块 P${top1.idx}：`}</span>
                <MathTex
                  tex={String.raw`s_{${top1.idx}} = \frac{${top1Dot.toFixed(3)}}{2} = ${scores[top1.idx].toFixed(3)} \;\Longrightarrow\; w_{${top1.idx}} = ${(top1.w * 100).toFixed(1)}\%`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="实时手算" title={`展开 q_cls 与 Top-1 块 P${top1.idx} 的逐项点积`} tone="#eab354">
              <MathTex
                display
                tex={String.raw`\begin{aligned}
q_{\text{cls}} \cdot z_{P_{${top1.idx}}}
  &= (${CLS_QUERY[0].toFixed(2)}\times${top1Vec[0].toFixed(2)}) + (${CLS_QUERY[1].toFixed(2)}\times${top1Vec[1].toFixed(2)}) \\
  &\quad + (${CLS_QUERY[2].toFixed(2)}\times${top1Vec[2].toFixed(2)}) + (${CLS_QUERY[3].toFixed(2)}\times${top1Vec[3].toFixed(2)}) = ${top1Dot.toFixed(3)}
\end{aligned}`}
              />
              <MathTex
                display
                tex={String.raw`\begin{aligned}
s_{${top1.idx}} &= \frac{${top1Dot.toFixed(3)}}{\sqrt{4}} = ${scores[top1.idx].toFixed(3)} \\
\Longrightarrow\quad w_{${top1.idx}} &= ${(top1.w * 100).toFixed(1)}\%
\end{aligned}`}
              />
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge from="上一步拿到：16 块的注意力百分比 w" to="下一步要做：按比例抄成 1 行新摘要 z'_cls">
            打分权重已经告诉 [CLS] 该重点抄谁、少抄谁。下一步把 16 块向量按这些比例加权求和，融合成代表整张图的 1 行总结报告。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={4}
            title="加权抄成新 [CLS] 摘要向量"
            tone="#63d48c"
            shapeTex={String.raw`z'_{\text{cls}} \in \mathbb{R}^{4}`}
            tex={String.raw`z'_{\text{cls}} = \sum_{i=0}^{15} w_i\, z_i`}
            summary="把全部 16 块向量按权重百分比混合相加，得到只占 1 行却已经装下全图关键信息的总结向量 z'_cls。"
            liveStrip={
              <div className="stage-grid-2" style={{ gap: 10 }}>
                {sceneCompare.map((item) => {
                  const isCur = item.id === sceneId;
                  return (
                    <div
                      key={item.id}
                      style={{
                        background: '#0e0e12',
                        border: `1px solid ${isCur ? '#63d48c' : 'var(--border)'}`,
                        padding: '8px 10px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5, gap: 6, flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '0.8rem', color: isCur ? '#63d48c' : '#f2efe9' }}>
                          {`${item.name}${isCur ? '（当前）' : ''}`}
                        </strong>
                        <span className="mono" style={{ fontSize: '0.7rem', color: '#eab354' }}>
                          {`最盯 P${item.topPatch} (${(item.topWeight * 100).toFixed(1)}%)`}
                        </span>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 4 }}>
                        {item.vec.map((v, d) => (
                          <div key={d} className={`matrix-cell ok ${isCur ? 'active' : ''}`} style={{ minWidth: 0, height: 28, fontSize: '0.74rem' }}>
                            {v.toFixed(2)}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            }
          >
            <FormulaDetailFold tag="实时手算 & 对照" title={`展开新 [CLS] 第 1 维加权求和 + 为什么两张图会抄出不同数字？`} tone="#63d48c">
              <p>
                出发前「橘猫与蓝杯」和「海边日落」用的 <strong>[CLS] 初始值一模一样</strong>，只是各自扫了一遍图，手上就记下了截然不同的 4 个数字——后面分类头只要读这 4 个数，就能稳稳区分两张照片。
              </p>
              <MathTex
                display
                tex={String.raw`\begin{aligned}
z'_{\text{cls}}[0]
  &= ${top4[0].w.toFixed(3)}\times(${patchToks[top4[0].idx][0].toFixed(2)})
   + ${top4[1].w.toFixed(3)}\times(${patchToks[top4[1].idx][0].toFixed(2)}) \\
  &\quad + ${top4[2].w.toFixed(3)}\times(${patchToks[top4[2].idx][0].toFixed(2)})
   + ${top4[3].w.toFixed(3)}\times(${patchToks[top4[3].idx][0].toFixed(2)})
   + \underbrace{${restDim0.toFixed(3)}}_{\text{其余 }12\text{ 块}} = ${newCls[0].toFixed(3)}
\end{aligned}`}
              />
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge from="上一步拿到：单独 1 行全图摘要 z'_cls" to="下一步要做：过分类头并收官拼装第 2～5 步总公式">
            其余 16 行图像块任务已完成，放到一边；最后只需把第 0 行摘要递给极小的线性分类头，就输出整张图的类别分数。
          </FormulaBridge>

          <FormulaStepCard
            step={4}
            total={4}
            title="末尾分类头与 Ch1 全公式总拼装"
            tone="#7ab3f8"
            shapeTex={String.raw`\text{logits} \in \mathbb{R}^{K}`}
            tex={String.raw`\begin{aligned}
Z_0 &= \bigl[\,\underbrace{x_{\text{cls}}}_{\text{第5步}};\ \underbrace{X W_E + b_E}_{\text{第2步}}\,\bigr] + \underbrace{E_{\text{pos}}}_{\text{第3步}} \\
Z_1 &= \underbrace{\operatorname{Softmax}\!\left(\frac{Q K^\top}{\sqrt{d}}\right) V}_{\text{第4步 · 全双向}},\quad y = Z_1[0]\, W_{\text{head}} + b_{\text{head}}
\end{aligned}`}
            summary="把第 2～5 步拼在一起，就是经典 ViT 论文的核心骨架：切块投影 → 拼上 [CLS] 与位置门牌 → 无掩码双向注意力 → 只取第 0 行进分类头。"
          >
            <FormulaDetailFold tag="总式符号词典 & 为何只读第 0 行" title="逐符号认全拼装总式 + 那 16 行图像块丢掉不可惜吗？" tone="#7ab3f8">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#b497f8' }}>
                    <MathTex tex={String.raw`x_{\text{cls}},\ Z_0`} />
                  </div>
                  可学习的空白记录员行向量，拼在 <MathTex tex="X W_E + b_E" /> 之前构成 <MathTex tex={String.raw`17\times 4`} /> 输入队列。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#eab354' }}>
                    <MathTex tex={String.raw`E_{\text{pos}}`} />
                  </div>
                  与 <MathTex tex="Z_0" /> 同形状的 2D 位置门牌矩阵（包含给 <code>[CLS]</code> 预留的第 0 行位置编码）。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#52d1a0' }}>
                    <MathTex tex={String.raw`Z_1[0]`} />
                  </div>
                  经双向注意力更新后的第 0 行输出（即汇总完 16 块关键情报的新 <code>[CLS]</code> 摘要向量）。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    <MathTex tex={String.raw`W_{\text{head}},\ b_{\text{head}}`} />
                  </div>
                  末尾线性分类头的权重与偏置，把 1 行摘要向量映射为 <MathTex tex="K" /> 个类别得分 logits。
                </div>
              </div>
              <p>
                一点也不可惜——在前面多层双向注意力里，第 0 行 <MathTex tex={String.raw`z'_{\text{cls}}`} /> 已经把 16 块里所有对分类有用的关键信息都加权抄进自己肚子了。分类头就像校长听汇报：<strong>只看班长递上来的那 1 张总结纸</strong>，乘上极小的矩阵 <MathTex tex={String.raw`W_{\text{head}}`} /> 就能输出类别分数。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="panel-box" style={{ marginTop: 12 }}>
        <div className="panel-label">
          <span>三种全图汇聚方案原理对照（为什么整图分类能用，空间问答却要改？）</span>
          <span className="mono" style={{ color: 'var(--w-color)' }}>预告：连接第 3 章</span>
        </div>
        <div className="attn-matrix-scroll">
          <table className="vlm-compare-table" style={{ fontSize: '0.8rem' }}>
            <thead>
              <tr>
                <th>汇聚方式</th>
                <th>代表模型</th>
                <th>额外参数</th>
                <th>是否偏心某块</th>
                <th>在 VLM 空间问答中的局限</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ color: '#b497f8', fontWeight: 600, whiteSpace: 'nowrap' }}>[CLS] 汇总 Token</td>
                <td>ViT-B/16 · OpenAI CLIP</td>
                <td className="mono">1 × D</td>
                <td>否（空白起步学提问）</td>
                <td>把全图压成 1 行摘要，丢失“左猫右杯”精确坐标</td>
              </tr>
              <tr>
                <td style={{ color: '#63d48c', fontWeight: 600, whiteSpace: 'nowrap' }}>全局平均池化 GAP</td>
                <td>ResNet · ConvNeXt · ViT-GAP</td>
                <td className="mono">0</td>
                <td>否（全部 Patch 等权平均）</td>
                <td>直接对调左右像素，均值一字不变（左右盲）</td>
              </tr>
              <tr>
                <td style={{ color: '#eab354', fontWeight: 600, whiteSpace: 'nowrap' }}>注意力池化 MAP</td>
                <td>SigLIP · CoCa · Q-Former</td>
                <td className="mono">1 层 Cross-Attn</td>
                <td>按相关性动态挑重点</td>
                <td>比 GAP 灵活，但单向量仍难以精细定位多物体</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">[CLS] 的初始数字从哪来？</div>
          它不是手工填死的常数，而是跟权重矩阵一样放进模型里的<strong>可学习参数</strong>。训练时反向传播会自动调整它，让它慢慢学会“该向图片哪类特征多提问”——就像把一位实习生练成了抓重点高手。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">除了 [CLS]，还有另一种做法：全局平均池化（GAP）</div>
          后来的 SigLIP、DINOv2 等视觉模型常省掉 <code>[CLS]</code>，直接把注意力交换完的所有 Patch 向量取平均再去分类——两者核心目标一致，都是公平汇总全局信息。而下一步第 6 步里的真实 PyTorch <code>TinyViT</code> 仍采用带 <code>[CLS]</code> 的 10-Token 写法，方便你亲眼看到汇总员怎样分头盯住猫和鱼。
        </div>
      </div>
    </div>
  );
}
