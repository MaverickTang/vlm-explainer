import { useMemo, useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import VitFormulaLadder from './VitFormulaLadder.jsx';
import { SCENES, rgbCss } from '../../../data/scenes.js';
import { compute2DPosEmbedding, computeSelfAttention, extractPatches, projectPatch } from '../../../utils/vlmMath.js';

/**
 * Step 4: Plain-language refresher of Q/K/V + 4×4 mask diagram + 3-stage live row math + full formula deep dive.
 */
export default function BidirAttnStep() {
  const [causal, setCausal] = useState(false);
  const [attnQuery, setAttnQuery] = useState(0);
  const catCup = SCENES[0];
  const patches = useMemo(() => extractPatches(catCup.grid8, 2), [catCup]);
  const tokens = useMemo(() => patches.map((p) => projectPatch(p.vec)), [patches]);

  // Exact same pos-encoded vectors z_0..z_15 used inside computeSelfAttention
  const posTokens = useMemo(
    () =>
      tokens.map((t, idx) => {
        const pe = compute2DPosEmbedding(Math.floor(idx / 4), idx % 4, 4);
        return t.map((v, k) => v + 0.55 * pe[k]);
      }),
    [tokens],
  );

  const rawRes = useMemo(
    () => computeSelfAttention(tokens, attnQuery, { causal: false, usePos: true, gridSize: 4 }),
    [tokens, attnQuery],
  );
  const res = useMemo(
    () => computeSelfAttention(tokens, attnQuery, { causal, usePos: true, gridSize: 4 }),
    [tokens, attnQuery, causal],
  );

  const topIdx = useMemo(() => res.weights.indexOf(Math.max(...res.weights)), [res]);

  // Real updated output vector: z'_i = Σ A_{ij} * v_j (here V = Z directly for transparent hand verification)
  const updatedVec = useMemo(() => {
    const out = [0, 0, 0, 0];
    res.weights.forEach((w, j) => {
      for (let d = 0; d < 4; d += 1) out[d] += w * posTokens[j][d];
    });
    return out;
  }, [res, posTokens]);

  const qVec = posTokens[attnQuery];
  const kTop = posTokens[topIdx];
  const dotProducts = [0, 1, 2, 3].map((d) => qVec[d] * kTop[d]);
  const dotSum = dotProducts.reduce((a, b) => a + b, 0);

  // Live Softmax denominator & numerator matching computeSelfAttention (exp(score), masked => 0)
  const expVals = useMemo(
    () =>
      rawRes.rawLogits.map((s, j) => {
        if (causal && j > attnQuery) return 0;
        return Math.exp(s);
      }),
    [rawRes, causal, attnQuery],
  );
  const expSum = useMemo(() => expVals.reduce((a, b) => a + b, 0), [expVals]);

  // Dimension-0 weighted-copy breakdown: top 3 contributors + remaining 13 blocks
  const dim0Breakdown = useMemo(() => {
    const items = res.weights
      .map((w, j) => ({ j, w, v0: posTokens[j][0], contrib: w * posTokens[j][0] }))
      .sort((a, b) => b.w - a.w);
    const top3 = items.slice(0, 3);
    const restSum = items.slice(3).reduce((s, it) => s + it.contrib, 0);
    return { top3, restSum, restCount: items.length - 3 };
  }, [res, posTokens]);

  // Pick 4 representative columns (corners or query row) for compact readout
  const previewCols = useMemo(() => {
    const base = [0, 3, 12, 15];
    if (!base.includes(attnQuery)) base[1] = attnQuery;
    return base.sort((a, b) => a - b);
  }, [attnQuery]);

  return (
    <div>
      <VitFormulaLadder activeStage={4} />

      <div className="editorial-callout" style={{ marginBottom: 12 }}>
        <strong>极简前情回顾（零基础版）：</strong>
        自注意力就像去图书馆查资料：每块 Patch 都会变出三个角色——
        <strong>Query（我此刻想找什么）</strong>、<strong>Key（我身上贴着什么标签）</strong>、<strong>Value（我肚子里的实际内容）</strong>。
        拿当前块的 <code>Q</code> 和所有块的 <code>K</code> 做点积打分，分数越高权重越大，再把各块的 <code>Value</code> 按比例抄回来。
      </div>

      <div className="sub-toolbar" style={{ alignItems: 'center' }}>
        <button type="button" className={`seg-btn ${!causal ? 'active' : ''}`} onClick={() => setCausal(false)}>
          ViT 双向全局（无掩码）
        </button>
        <button type="button" className={`seg-btn ${causal ? 'active' : ''}`} onClick={() => setCausal(true)}>
          LLM 因果掩码（挡住身后块）
        </button>
        <span className="mono" style={{ fontSize: 11, color: 'var(--ink-subtle)' }}>
          点任意方块切换 Query（当前 P{attnQuery}）
        </span>
      </div>

      <div className="stage-grid-2">
        <div className="panel-box">
          <div className="panel-label">
            <span>{`P${attnQuery} 在看哪些块？（橙越浓 = 抄得越多）`}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', padding: '6px 0' }}>
            <div className="patch-grid-overlay" style={{ width: 224 }}>
              {patches.map((p, j) => {
                const w = res.weights[j];
                const masked = causal && j > attnQuery;
                return (
                  <button
                    key={p.idx}
                    type="button"
                    className={`patch-overlay-btn ${attnQuery === j ? 'selected' : ''} ${masked ? 'masked-out' : ''}`}
                    style={{ height: 52 }}
                    onClick={() => setAttnQuery(j)}
                  >
                    {p.cells.map((rgb, k) => (
                      <span key={k} style={{ background: rgbCss(rgb), width: '100%', height: '100%' }} />
                    ))}
                    <span
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background: masked ? 'rgba(11,11,12,0.82)' : `rgba(212,115,94,${Math.min(0.85, w * 2.4).toFixed(2)})`,
                        pointerEvents: 'none',
                      }}
                    />
                    <span className="patch-heat-badge">{masked ? '遮住' : `${Math.round(w * 100)}%`}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="vlm-kpi-grid" style={{ marginTop: 8 }}>
            <div className="vlm-kpi">
              <div className="vlm-kpi-label">可见块数</div>
              <div className="vlm-kpi-val">{causal ? `${attnQuery + 1} / 16` : '16 / 16'}</div>
            </div>
            <div className="vlm-kpi">
              <div className="vlm-kpi-label">最关注块</div>
              <div className="vlm-kpi-val">{`P${topIdx}`}</div>
            </div>
            <div className="vlm-kpi">
              <div className="vlm-kpi-label">视野方式</div>
              <div className="vlm-kpi-val">{causal ? '单向' : '全双向'}</div>
            </div>
          </div>
        </div>

        <div className="panel-box">
          <div className="panel-label"><span>简化 4×4 掩码矩阵对照（行=当前谁在看，列=看哪块）</span></div>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', justifyContent: 'center', marginBottom: 12 }}>
            <div style={{ textAlign: 'center' }}>
              <div className="mono" style={{ fontSize: '0.68rem', color: causal ? '#eab354' : 'var(--ink-subtle)', marginBottom: 4 }}>
                LLM 因果掩码（下三角）
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 24px)', gap: 2, padding: 4, border: `1px solid ${causal ? '#eab354' : 'var(--border)'}`, background: '#0b0b0c' }}>
                {Array.from({ length: 16 }, (_, idx) => {
                  const r = Math.floor(idx / 4);
                  const c = idx % 4;
                  const open = c <= r;
                  return (
                    <span
                      key={idx}
                      className="mono"
                      style={{
                        width: 24,
                        height: 24,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.62rem',
                        background: open ? 'rgba(234,179,84,0.3)' : '#141416',
                        color: open ? '#f2efe9' : '#555450',
                        border: open ? '1px solid rgba(234,179,84,0.5)' : '1px solid rgba(255,255,255,0.04)',
                      }}
                    >
                      {open ? '✓' : '×'}
                    </span>
                  );
                })}
              </div>
            </div>

            <div style={{ textAlign: 'center' }}>
              <div className="mono" style={{ fontSize: '0.68rem', color: !causal ? '#7ab3f8' : 'var(--ink-subtle)', marginBottom: 4 }}>
                ViT 双向全局（全矩阵）
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 24px)', gap: 2, padding: 4, border: `1px solid ${!causal ? '#7ab3f8' : 'var(--border)'}`, background: '#0b0b0c' }}>
                {Array.from({ length: 16 }, (_, idx) => (
                  <span
                    key={idx}
                    className="mono"
                    style={{
                      width: 24,
                      height: 24,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.62rem',
                      background: 'rgba(122,179,248,0.28)',
                      color: '#f2efe9',
                      border: '1px solid rgba(122,179,248,0.45)',
                    }}
                  >
                    ✓
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div style={{ background: '#0b0b0c', border: '1px solid var(--border)', padding: 10 }}>
            <div className="mono" style={{ fontSize: '0.68rem', color: 'var(--ink-muted)', marginBottom: 6 }}>
              {`P${attnQuery} 这一行的 3 步真实算账（抽 4 个代表块展示，总分母含全部 16 块）：`}
            </div>
            <div className="attn-matrix-scroll">
              <table className="vlm-compare-table is-compact" style={{ fontSize: '0.7rem' }}>
                <thead>
                  <tr>
                    <th>算到哪一步</th>
                    {previewCols.map((c) => (
                      <th key={c} className="mono">{`P${c}`}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ color: 'var(--q-color)' }}>① 原始 Q·K/√d</td>
                    {previewCols.map((c) => (
                      <td key={c} className="mono">{rawRes.rawLogits[c].toFixed(2)}</td>
                    ))}
                  </tr>
                  <tr>
                    <td style={{ color: 'var(--w-color)' }}>② 盖掩码</td>
                    {previewCols.map((c) => {
                      const masked = causal && c > attnQuery;
                      return (
                        <td key={c} className="mono" style={{ color: masked ? 'var(--hot-color)' : 'var(--ink-muted)' }}>
                          {masked ? '-∞' : rawRes.rawLogits[c].toFixed(2)}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td style={{ color: 'var(--ok-color)' }}>③ Softmax %</td>
                    {previewCols.map((c) => {
                      const masked = causal && c > attnQuery;
                      return (
                        <td key={c} className="mono" style={{ color: masked ? '#6c6a66' : 'var(--ok-color)' }}>
                          {masked ? '0%' : `${(res.weights[c] * 100).toFixed(1)}%`}
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <p style={{ margin: '10px 0 0', fontSize: '0.8rem', color: 'var(--ink-muted)', lineHeight: 1.68 }}>
            {causal
              ? attnQuery === 0
                ? '戴上因果掩码后，P0 身后 15 块全被改成 -∞，Softmax 后归 0。它只能 100% 盯着自己——根本看不到右边的蓝杯！'
                : `现在 P${attnQuery} 只能看编号 ≤ ${attnQuery} 的块，右下角 ${15 - attnQuery} 块被黑幕遮住。`
              : `摘掉因果掩码后，16 块同时摊在桌上。P${attnQuery} 第 1 层就把左上猫与右下杯直接连上。`}
          </p>
        </div>
      </div>

      {/* Complete Attention Formula Deep Dive — Publication-grade KaTeX Flow Prototype */}
      <MathDeepDive
        title="逐步数学式解析：Q/K/V 投影 → 点积打分 → 掩码 → Softmax → 加权抄写"
        badge="KaTeX 范例 · 5 步公式链"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            全貌总式：
            <MathTex tex={String.raw`\operatorname{Attention}(Q,K,V) = \operatorname{Softmax}\!\left(\frac{Q K^\top}{\sqrt{d}} + M\right) V`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            点击上方任意图像块可同步更新每张卡片里的实时数字；细部原理按需展开。
          </span>
        </div>

        <div className="formula-flow">
          {/* Step 1: Q, K, V */}
          <FormulaStepCard
            step={1}
            total={5}
            title="生成三个角色（查询 Q、标签 K、内容 V）"
            tone="#b497f8"
            shapeTex={String.raw`Q,K,V \in \mathbb{R}^{16\times 4}`}
            tex={String.raw`Q = Z W_Q, \qquad K = Z W_K, \qquad V = Z W_V`}
            summary="把上一节带好 2D 门牌的 16 块图像特征矩阵，分别乘上三张可学习的投影矩阵，为每块像素豆腐块变出「我想找什么（Q）」「我贴着什么标签（K）」「我肚子里装啥料（V）」三个分身。"
            liveStrip={
              <>
                <span style={{ color: '#b497f8', fontWeight: 600 }}>{`当前块 P${attnQuery}（本页简化取 `}</span>
                <MathTex tex={String.raw`W_Q=W_K=W_V=I`} />
                <span style={{ color: '#b497f8', fontWeight: 600 }}>）：</span>
                <MathTex
                  tex={String.raw`q_{P_{${attnQuery}}} = k_{P_{${attnQuery}}} = v_{P_{${attnQuery}}} = \begin{bmatrix} ${qVec.map((v) => v.toFixed(2)).join(' & ')} \end{bmatrix}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="矩阵与乘法含义" title="Z 和三张 W 矩阵分别代表什么？“矩阵相乘”怎么变出 3 个角色？" tone="#b497f8">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    <MathTex tex={String.raw`Z \in \mathbb{R}^{16\times 4}`} />（输入图像矩阵）
                  </div>
                  第 3 步算好的 16 块向量竖着摞成一张表：<strong>16 行 = 16 个图像块</strong>，每行 4 个数，同时装着颜色特征和 2D 位置门牌。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#b497f8' }}>
                    <MathTex tex={String.raw`W_Q, W_K, W_V \in \mathbb{R}^{4\times 4}`} />（3 张滤镜表）
                  </div>
                  真实 ViT 在训练中学出的 3 张可学习方阵。每张负责从同一份像素特征里抽出不同侧重：想搜寻的特征（Q）、供别人匹配的特征（K）、准备分享出去的内容（V）。
                </div>
              </div>
              <p>
                <strong>“矩阵乘权重矩阵”的物理意义：</strong>拿某一块的 4 个原数，按 <MathTex tex="W" /> 每一列的系数重新加权组合，得到 4 个新数。就像同一张原照片，分别戴上 3 副不同颜色的滤镜——<strong>原图没丢，只是看问题的角度换了</strong>。
              </p>
              <p style={{ color: 'var(--ink-subtle)' }}>
                （说明：为了让你可以直接对照心算，本页交互把 <MathTex tex={String.raw`W_Q = W_K = W_V = I`} /> 取成单位阵，因此 <MathTex tex="Q=K=V=Z" />；第 6 节的真实 PyTorch 模型会使用学出来的非单位矩阵。）
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：16 块各自的三份分身 Q, K, V"
            to="下一步要做：两两配对计算相关性打分 S"
          >
            现在每块都知道自己「想找什么（<MathTex tex="Q" />）」和「贴着什么标签（<MathTex tex="K" />）」，但 16 块彼此还素未谋面。下一步要把每一块的 <MathTex tex="Q" /> 和全部 16 块的 <MathTex tex="K" /> 挨个配对，算出整张图的相似度打分表。
          </FormulaBridge>

          {/* Step 2: Scaled Dot-Product */}
          <FormulaStepCard
            step={2}
            total={5}
            title="两两匹配打分与方差缩放"
            tone="#eab354"
            shapeTex={String.raw`S \in \mathbb{R}^{16\times 16}`}
            tex={String.raw`\begin{aligned}
S_{ij} &= \frac{q_i \cdot k_j}{\sqrt{d}} \\
S &= \frac{Q K^\top}{\sqrt{d}}
\end{aligned}`}
            summary="用向量点积衡量第 i 块与第 j 块的投缘程度，再除以 √d 防止维度变大后分数失控，一次算出整张 16×16 = 256 格的原始打分表。"
            liveStrip={
              <>
                <span style={{ color: '#eab354', fontWeight: 600 }}>{`当前 P${attnQuery} 与最关注块 P${topIdx}：`}</span>
                <MathTex
                  tex={String.raw`S_{${attnQuery},${topIdx}} = \frac{q_{P_{${attnQuery}}} \cdot k_{P_{${topIdx}}}}{\sqrt{4}} = \frac{${dotSum.toFixed(3)}}{2} = ${rawRes.rawLogits[topIdx].toFixed(4)}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="矩阵与乘法含义" title="为什么 K 要转置成 Kᵀ？矩阵乘法 QKᵀ 和向量点积是什么关系？" tone="#eab354">
              <p>
                因为 <MathTex tex={String.raw`Q \in \mathbb{R}^{16\times 4}`} />、<MathTex tex={String.raw`K \in \mathbb{R}^{16\times 4}`} /> 形状相同，直接相乘维度对不上；把 <MathTex tex="K" /> 转置成 <MathTex tex={String.raw`K^\top \in \mathbb{R}^{4\times 16}`} /> 后，
                <MathTex tex={String.raw`[16\times 4] \times [4\times 16] = [16\times 16]`} />，正好一次性装下所有「第 <MathTex tex="i" /> 块看第 <MathTex tex="j" /> 块」的 256 个分数。
              </p>
              <p>
                其中每一格都是两个 4 维向量的<strong>点积</strong>：
                <MathTex tex={String.raw`q_i \cdot k_j = \sum_{m=1}^{d} q_{i,m}\, k_{j,m}`} />
                。两向量指的方向越一致，对应位置同号相乘为正、总分越高；互相垂直（无关）接近 0；方向相反则为负数。
              </p>
            </FormulaDetailFold>
            <FormulaDetailFold tag="实时手算 & 缩放原因" title={`展开 P${attnQuery}·P${topIdx} 逐项乘加 + 为什么要除以 √d？`} tone="#eab354">
              <MathTex
                display
                tex={String.raw`\begin{aligned}
q_{P_{${attnQuery}}} \cdot k_{P_{${topIdx}}}
  &= (${qVec[0].toFixed(2)} \times ${kTop[0].toFixed(2)}) + (${qVec[1].toFixed(2)} \times ${kTop[1].toFixed(2)}) \\
  &\quad + (${qVec[2].toFixed(2)} \times ${kTop[2].toFixed(2)}) + (${qVec[3].toFixed(2)} \times ${kTop[3].toFixed(2)}) = ${dotSum.toFixed(3)}
\end{aligned}`}
              />
              <MathTex
                display
                tex={String.raw`\begin{aligned}
S_{${attnQuery},${topIdx}} &= \frac{${dotSum.toFixed(3)}}{\sqrt{4}} \\
&= \frac{${dotSum.toFixed(3)}}{2} = ${rawRes.rawLogits[topIdx].toFixed(4)}
\end{aligned}`}
              />
              <p>
                <strong>为什么要除以 <MathTex tex={String.raw`\sqrt{d}`} />？</strong>
                在真实 ViT 的 <MathTex tex="d = 768" /> 维里，如果分量方差约 1，768 项相加会让点积方差放大 768 倍，分数很容易冲到 <MathTex tex={String.raw`\pm 30`} /> 以上。直接喂给下一步的 <MathTex tex="e^x" />，最大值会瞬间垄断近 100%、其余归 0，梯度几乎卡死。除以 <MathTex tex={String.raw`\sqrt{d}`} /> 就能把方差稳稳拉回 1 附近。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：16×16 原始匹配分表 S"
            to="下一步要做：盖上视野掩码开关 M"
          >
            所有块两两之间的原始分数已经算好，但不同任务有不同的「偷看纪律」——看照片能一眼扫全图，写文章却不能偷看未来的字。下一步用逐格相加决定哪些位置放行、哪些彻底封死。
          </FormulaBridge>

          {/* Step 3: Mask */}
          <FormulaStepCard
            step={3}
            total={5}
            title="叠加视野掩码（ViT 全局 vs LLM 因果）"
            tone="#d4735e"
            shapeTex={String.raw`\tilde{S} \in \mathbb{R}^{16\times 16}`}
            tex={String.raw`\begin{aligned}
\tilde{S}_{ij} &= S_{ij} + M_{ij} \\
M_{ij} &= \begin{cases} 0, & \text{允许看见} \\ -\infty, & \text{遮蔽禁止} \end{cases}
\end{aligned}`}
            summary="在原始打分表上逐格叠加掩码矩阵：允许互看的格子加 0（分数原样保留），禁止偷看的格子加 −∞（打入冷宫）——这就是 ViT 双向全局与 LLM 因果单向的唯一数学差别。"
            liveStrip={
              causal ? (
                <>
                  <span style={{ color: '#d4735e', fontWeight: 600 }}>当前模式（LLM 因果掩码）：</span>
                  对 <MathTex tex={`P_{${attnQuery}}`} /> 而言，位置 <MathTex tex={`j \\le ${attnQuery}`} /> 取 <MathTex tex="M_{ij}=0" />（保留 <MathTex tex={`${attnQuery + 1}`} /> 块）；
                  身后 <MathTex tex={`${15 - attnQuery}`} /> 块（<MathTex tex={`j > ${attnQuery}`} />）设为 <MathTex tex={String.raw`M_{ij}=-\infty`} />。
                </>
              ) : (
                <>
                  <span style={{ color: '#7ab3f8', fontWeight: 600 }}>当前模式（ViT 双向全局）：</span>
                  掩码矩阵 <MathTex tex={String.raw`M_{ij} \equiv 0`} />，全部 <strong>16 / 16</strong> 块放行互看，
                  <MathTex tex={String.raw`\tilde{S}_{ij} = S_{ij}`} />。
                </>
              )
            }
          >
            <FormulaDetailFold tag="掩码含义 & 为何填 −∞" title="为什么遮蔽要填 −∞ 而不是直接填 0？" tone="#d4735e">
              <p>
                掩码矩阵 <MathTex tex={String.raw`M \in \mathbb{R}^{16\times 16}`} /> 就像盖在打分表上的透明黑幕：<strong>ViT 整张照片早已拍好</strong>，没有“未来”可言，所以 <MathTex tex="M" /> 全是 <MathTex tex="0" />；<strong>LLM 按顺序预测下一个词</strong>，为了防止偷看答案，上三角（<MathTex tex="j > i" />）全部填成 <MathTex tex={String.raw`-\infty`} />。
              </p>
              <p>
                <strong>反直觉关键：为什么不能直接把不想看的格子填成 0？</strong>
                因为下一步要套自然指数 <MathTex tex="e^x" />！如果填 <MathTex tex="0" />，会算出 <MathTex tex="e^0 = 1" />，它仍然会分走一大块百分比权重（甚至比负数分数还大！）。只有填成 <MathTex tex={String.raw`-\infty`} />，才能在下一步得到 <MathTex tex={String.raw`e^{-\infty} = 0`} />，让未来块从分子和分母里彻底消失。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：带视野开关的分数表 S̃"
            to="下一步要做：Softmax 逐行压成 100% 配方表 A"
          >
            现在的 <MathTex tex={String.raw`\tilde{S}`} /> 里既有正数、负数，还混着 <MathTex tex={String.raw`-\infty`} />，根本没法直接当成「从每块抄多少比例」的权重。下一步把每一行单独送进 <strong>Softmax</strong>，统一折算成非负且相加严格等于 <MathTex tex="100\%" /> 的百分比。
          </FormulaBridge>

          {/* Step 4: Softmax */}
          <FormulaStepCard
            step={4}
            total={5}
            title="Softmax：逐行归一化成百分比配方"
            tone="#63d48c"
            shapeTex={String.raw`A \in \mathbb{R}^{16\times 16},\ \sum_{j=0}^{15} A_{ij}=1`}
            tex={String.raw`\begin{aligned}
A_{ij} &= \operatorname{Softmax}(\tilde{S}_i)_j \\
       &= \frac{e^{\tilde{S}_{ij}}}{\sum_{k=0}^{15} e^{\tilde{S}_{ik}}}
\end{aligned}`}
            summary="对打分表的每一行单独做指数归一化：把负分转正、拉开领先差距、把 −∞ 彻底清零，算出每一块「该从 16 块里各舀多少比例」的注意力分配表。"
            liveStrip={
              <>
                <span style={{ color: '#63d48c', fontWeight: 600 }}>{`当前 P${attnQuery} 最关注 P${topIdx}：`}</span>
                <MathTex
                  tex={String.raw`A_{${attnQuery},${topIdx}} = \frac{e^{${rawRes.rawLogits[topIdx].toFixed(3)}}}{\sum_{k=0}^{15} e^{\tilde{S}_{${attnQuery},k}}} = \frac{${expVals[topIdx].toFixed(3)}}{${expSum.toFixed(3)}} = ${(res.weights[topIdx] * 100).toFixed(2)}\%`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="Softmax 详拆" title="回顾 LLM：Softmax 到底在干嘛？（3 个子算式 + 现场验算）" tone="#63d48c">
              <p>
                你之前在 <strong>LLM</strong> 里一定见过它：模型预测下一个词时，先对词表算出几万个正负乱跳的原始分（<code>logits</code>），再用 <strong>Softmax</strong> 挤成「加起来刚好 100%」的概率。<strong>视觉自注意力里的 Softmax 是完全同一个公式</strong>，只不过竞争的对象从「词表里的下一个字」换成了「图片里的 16 个方块」。
              </p>
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#eab354' }}>
                    ① 指数放大：<MathTex tex={String.raw`u_{ij} = e^{\tilde{S}_{ij}}`} />
                  </div>
                  自然指数把所有实数都变成严格正数（负分也能参与分配），同时顺便放大高分块的领先优势；而被掩码改成 <MathTex tex={String.raw`-\infty`} /> 的格子得到 <MathTex tex={String.raw`e^{-\infty} = 0`} />，彻底出局。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    ② 按行算总分母：<MathTex tex={String.raw`D_i = \sum_{k=0}^{15} u_{ik}`} />
                  </div>
                  <strong>为什么是按行求和，不是整张 16×16 表一起除？</strong> 因为第 <MathTex tex="i" /> 行代表「第 <MathTex tex="i" /> 块自己手头那 100% 注意力预算」，每一行各分各的蛋糕、互不抢预算。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#63d48c' }}>
                    ③ 各自除以总分母：<MathTex tex={String.raw`A_{ij} = \frac{u_{ij}}{D_i}`} />
                  </div>
                  每个权重都落在 <MathTex tex="[0, 1]" /> 之间，而且整行加起来严丝合缝满足 <MathTex tex={String.raw`\sum_{j=0}^{15} A_{ij} = 1`} />（100%），可以直接当作下一步混合原料的配方比例。
                </div>
              </div>
              <MathTex
                display
                tex={String.raw`\begin{aligned}
u_{${attnQuery},${topIdx}} &= e^{${rawRes.rawLogits[topIdx].toFixed(3)}} = ${expVals[topIdx].toFixed(3)}, \qquad D_{${attnQuery}} = ${expSum.toFixed(3)} \\
\Longrightarrow\quad A_{${attnQuery},${topIdx}} &= \frac{${expVals[topIdx].toFixed(3)}}{${expSum.toFixed(3)}} = ${(res.weights[topIdx] * 100).toFixed(2)}\%
\end{aligned}`}
              />
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：16×16 百分比配方表 A"
            to="下一步要做：按配方从 V 里加权抄写出新特征 Z'"
          >
            前面 4 步费劲算出的 <MathTex tex="A" /> 还只是一张「各舀多少比例」的配方单，并没有真正搬运任何图像信息。最后一步按这张配方去内容库 <MathTex tex="V" /> 里把各块特征抄回来混合，才算完成一次完整的自注意力更新。
          </FormulaBridge>

          {/* Step 5: Weighted copy Z' = AV */}
          <FormulaStepCard
            step={5}
            total={5}
            title="加权抄写：合成融进全图上下文的新向量"
            tone="#7ab3f8"
            shapeTex={String.raw`Z' \in \mathbb{R}^{16\times 4}`}
            tex={String.raw`\begin{aligned}
z'_i &= \sum_{j=0}^{15} A_{ij}\, v_j \\
Z' &= A V
\end{aligned}`}
            summary="像用 16 种果汁按配方调一杯混合饮：拿第 i 行的 16 个百分比去乘 16 块的内容向量 vⱼ 再加总，得到融进全图上下文的新向量 z'ᵢ——而且整张矩阵维度依然保持 16×4！"
            liveStrip={
              <div className="stage-grid-2" style={{ gap: 10 }}>
                <div style={{ background: '#111116', border: '1px solid var(--border)', padding: '9px 10px' }}>
                  <div className="mono" style={{ fontSize: '0.73rem', color: 'var(--w-color)', marginBottom: 6 }}>
                    {`更新前：P${attnQuery} 自己的向量 z`}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5 }}>
                    {qVec.map((v, d) => (
                      <div key={d} className="matrix-cell q" style={{ minWidth: 0, height: 32, fontSize: '0.78rem' }}>{v.toFixed(2)}</div>
                    ))}
                  </div>
                </div>
                <div style={{ background: '#111116', border: '1px solid var(--ok-border)', padding: '9px 10px' }}>
                  <div className="mono" style={{ fontSize: '0.73rem', color: 'var(--ok-color)', marginBottom: 6 }}>
                    {`抄回全图后：新向量 z' = Σ Aⱼ·vⱼ`}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5 }}>
                    {updatedVec.map((v, d) => (
                      <div key={d} className="matrix-cell ok active" style={{ minWidth: 0, height: 32, fontSize: '0.78rem' }}>{v.toFixed(2)}</div>
                    ))}
                  </div>
                </div>
              </div>
            }
          >
            <FormulaDetailFold tag="矩阵乘法 AV 含义 & 实时手算" title={`什么叫“加权抄写”？展开 P${attnQuery} 第 1 维 z'[0] 完整算式`} tone="#7ab3f8">
              <p>
                看矩阵维度：<MathTex tex={String.raw`A \in \mathbb{R}^{16\times 16}`} /> 乘以 <MathTex tex={String.raw`V \in \mathbb{R}^{16\times 4}`} />，结果依然是 <MathTex tex={String.raw`Z' \in \mathbb{R}^{16\times 4}`} />！
                输出矩阵的第 <MathTex tex="i" /> 行，就是把 <MathTex tex="V" /> 全部 16 行内容向量按第 <MathTex tex="i" /> 行配方比例做<strong>加权平均</strong>——你关心的块权重高就多抄一点，无关的块权重近 0 就几乎不抄。
              </p>
              <p>
                正因为「进 <MathTex tex={String.raw`16\times 4`} />、出 <MathTex tex={String.raw`16\times 4`} />」形状完全不变，Transformer 才能像乐高积木一样直接叠 12 层甚至 96 层，逐层把局部像素信息滚雪球成全局语义。
              </p>
              <MathTex
                display
                tex={String.raw`\begin{aligned}
z'_{P_{${attnQuery}}}[0]
  &= ${(dim0Breakdown.top3[0].w * 100).toFixed(1)}\% \times (${dim0Breakdown.top3[0].v0.toFixed(2)})_{P_{${dim0Breakdown.top3[0].j}}}
   + ${(dim0Breakdown.top3[1].w * 100).toFixed(1)}\% \times (${dim0Breakdown.top3[1].v0.toFixed(2)})_{P_{${dim0Breakdown.top3[1].j}}} \\
  &\quad + ${(dim0Breakdown.top3[2].w * 100).toFixed(1)}\% \times (${dim0Breakdown.top3[2].v0.toFixed(2)})_{P_{${dim0Breakdown.top3[2].j}}}
   + \underbrace{${dim0Breakdown.restSum.toFixed(3)}}_{\text{其余 }${dim0Breakdown.restCount}\text{ 块}}
   = ${updatedVec[0].toFixed(4)}
\end{aligned}`}
              />
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">为什么文字必须盖住未来，而图片不需要？</div>
          写小说预测下一个词时，如果允许模型偷看后面的词，训练就变成“抄答案”了，所以 LLM 必须用下三角因果掩码。但理解一张照片时，整张图早已拍好摆在眼前，没有“过去与未来”之分，直接开全双向才能一眼看清物体之间的空间关系。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">双向全连接的代价：O(N²) 显存墙</div>
          <code>16</code> 块互看只要算 <code>16×16 = 256</code> 个分数；标准 <code>224×224</code>（<code>196</code> 块）是 <code>3.8 万</code>；但如果直接把 <code>1024×1024</code> 原图切块（<code>4096</code> 块），注意力矩阵会暴涨到 <strong>1677 万格</strong>——这正是后面第 3 章引入高分辨率切窗、第 4 章要先做 VAE 压缩的原因。
        </div>
      </div>
    </div>
  );
}
