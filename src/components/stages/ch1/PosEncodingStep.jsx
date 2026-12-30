import { useMemo, useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import VitFormulaLadder from './VitFormulaLadder.jsx';
import { SCENES, rgbCss } from '../../../data/scenes.js';
import {
  compute2DPosEmbedding,
  computePosCosineMap,
  cosine,
  extractPatches,
  projectPatch,
} from '../../../utils/vlmMath.js';

const POS_SCALE = 0.55;
const POS_DIM_LABELS = ['sin(θ_r)', 'cos(θ_r)', 'sin(θ_c)', 'cos(θ_c)'];
const POS_DIM_ROLE = ['管行 r（正弦）', '管行 r（余弦）', '管列 c（正弦）', '管列 c（余弦）'];

/**
 * Step 3 (Dedicated): 2D Positional Encoding (二维位置编码)
 * Directly continues from Step 2's 16 patch vectors e_0..e_15 and adds KaTeX formula flow.
 */
export default function PosEncodingStep() {
  const [shuffled, setShuffled] = useState(false);
  const [usePos, setUsePos] = useState(true);
  const [selSlot, setSelSlot] = useState(0);

  const catCup = SCENES[0];
  const patches = useMemo(() => extractPatches(catCup.grid8, 2), [catCup]);
  const baseVectors = useMemo(() => patches.map((p) => projectPatch(p.vec)), [patches]);

  // Swap slot 0 (cat ear) and slot 15 (bottom-right floor) when shuffled
  const slotted = useMemo(() => {
    const arr = patches.map((p, origIdx) => ({ ...p, origIdx, contentVec: baseVectors[origIdx] }));
    if (shuffled) {
      const tmp = arr[0];
      arr[0] = arr[15];
      arr[15] = tmp;
    }
    return arr.map((item, slotIdx) => {
      const r = Math.floor(slotIdx / 4);
      const c = slotIdx % 4;
      const pe = compute2DPosEmbedding(r, c, 4);
      const scaledPe = pe.map((v) => v * POS_SCALE);
      const finalVec = item.contentVec.map((v, d) => (usePos ? v + scaledPe[d] : v));
      return {
        ...item,
        slotIdx,
        r,
        c,
        pe,
        scaledPe,
        finalVec,
      };
    });
  }, [patches, baseVectors, shuffled, usePos]);

  // Real numeric proof: cosine similarity between Cat Ear (origIdx=0) and Blue Cup (origIdx=11 at slot 11)
  const proof = useMemo(() => {
    const cupSlot = 11; // (row 2, col 3)
    const cupBase = baseVectors[cupSlot];
    const catBase = baseVectors[0];
    const peAt0 = compute2DPosEmbedding(0, 0, 4).map((v) => v * POS_SCALE);
    const peAt15 = compute2DPosEmbedding(3, 3, 4).map((v) => v * POS_SCALE);
    const peAt11 = compute2DPosEmbedding(2, 3, 4).map((v) => v * POS_SCALE);

    const catPos0 = catBase.map((v, d) => v + peAt0[d]);
    const catPos15 = catBase.map((v, d) => v + peAt15[d]);
    const cupPos11 = cupBase.map((v, d) => v + peAt11[d]);

    return {
      beforeNoPos: cosine(catBase, cupBase),
      afterNoPos: cosine(catBase, cupBase),
      beforeWithPos: cosine(catPos0, cupPos11),
      afterWithPos: cosine(catPos15, cupPos11),
    };
  }, [baseVectors]);

  const active = slotted[selSlot] || slotted[0];
  const posMap = useMemo(() => computePosCosineMap(active.r, active.c, 4), [active.r, active.c]);

  const activeSimBefore = usePos ? proof.beforeWithPos : proof.beforeNoPos;
  const activeSimAfter = usePos ? proof.afterWithPos : proof.afterNoPos;
  const simDelta = Math.abs(activeSimAfter - activeSimBefore);

  const thetaR = (active.r / 3) * Math.PI * 0.9;
  const thetaC = (active.c / 3) * Math.PI * 0.9;

  return (
    <div>
      <VitFormulaLadder activeStage={3} />

      {/* Controls */}
      <div className="sub-toolbar" style={{ alignItems: 'center', marginBottom: 12 }}>
        <button type="button" className={`seg-btn ${shuffled ? 'active' : ''}`} onClick={() => setShuffled((s) => !s)}>
          {shuffled ? '恢复原序（猫耳回左上）' : '对调左上(猫耳)与右下(地面)'}
        </button>
        <button type="button" className={`seg-btn ${usePos ? 'active' : ''}`} onClick={() => setUsePos((u) => !u)}>
          {usePos ? '+ 2D 位置编码（已开启）' : '+ 2D 位置编码（已关闭）'}
        </button>
        <span className="mono" style={{ fontSize: 11, color: 'var(--ink-subtle)' }}>
          {`点左图任意块查看加法明细（当前位置 (${active.r},${active.c})）`}
        </span>
      </div>

      <div className="stage-grid-2">
        {/* Left: Visual Grid + 1D Sequence + Real Cat-vs-Cup Similarity Proof */}
        <div className="panel-box">
          <div className="panel-label">
            <span>{shuffled ? '对调后：猫耳搬到右下 (3,3) 紧挨蓝杯！' : '原图：猫耳在左上 (0,0)，蓝杯在右侧 (2,3)'}</span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
            <div className="patch-grid-overlay" style={{ width: 204 }}>
              {slotted.map((item) => {
                const isCat = item.origIdx === 0;
                const isCup = item.origIdx === 11;
                const isSel = item.slotIdx === selSlot;
                return (
                  <button
                    key={`${item.origIdx}-${item.slotIdx}`}
                    type="button"
                    className={`patch-overlay-btn ${isSel ? 'selected' : ''}`}
                    style={{
                      height: 46,
                      borderColor: isSel ? '#eab354' : isCat ? '#e88d4f' : isCup ? '#7ab3f8' : 'rgba(255,255,255,0.14)',
                    }}
                    onClick={() => setSelSlot(item.slotIdx)}
                  >
                    {item.cells.map((rgb, k) => (
                      <span key={k} style={{ background: rgbCss(rgb), width: '100%', height: '100%' }} />
                    ))}
                    <span className="patch-heat-badge">
                      {isCat ? '猫耳' : isCup ? '蓝杯' : `(${item.r},${item.c})`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ fontSize: '0.71rem', color: 'var(--ink-subtle)', marginBottom: 4 }}>
            拉成一排喂给模型（关注<strong style={{ color: '#e88d4f' }}>猫耳</strong>和<strong style={{ color: '#7ab3f8' }}>蓝杯</strong>）：
          </div>
          <div className="seq-token-strip" style={{ marginBottom: 10, padding: '7px 8px', gap: 4 }}>
            {slotted.map((item) => {
              const isCat = item.origIdx === 0;
              const isCup = item.origIdx === 11;
              if (!isCat && !isCup && item.slotIdx !== 1 && item.slotIdx !== 14) {
                return item.slotIdx === 2 ? (
                  <span key={item.slotIdx} className="mono" style={{ fontSize: 10, color: 'var(--ink-subtle)' }}>…</span>
                ) : null;
              }
              return (
                <button
                  key={item.slotIdx}
                  type="button"
                  className={`seq-token-chip ${isCat || isCup ? 'active' : 'img'}`}
                  style={{
                    padding: '2px 6px',
                    fontSize: '0.66rem',
                    borderColor: isCat ? '#e88d4f' : isCup ? '#7ab3f8' : undefined,
                  }}
                  onClick={() => setSelSlot(item.slotIdx)}
                >
                  {`${isCat ? '猫耳' : isCup ? '蓝杯' : `P${item.origIdx}`}${usePos ? `@(${item.r},${item.c})` : ''}`}
                </button>
              );
            })}
          </div>

          <div className={`insight-note ${!usePos ? 'hot' : 'ok'}`}>
            <div className="mono" style={{ fontSize: '0.72rem', marginBottom: 4 }}>
              真实余弦相似度：cos(猫耳向量, 蓝杯向量)
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: '0.8rem', alignItems: 'center' }}>
              <span>原序（隔对角）: <strong className="mono">{activeSimBefore.toFixed(3)}</strong></span>
              <span>对调后（紧挨着）: <strong className="mono">{activeSimAfter.toFixed(3)}</strong></span>
              <span className="mono" style={{ color: simDelta < 1e-4 ? '#d4735e' : '#63d48c' }}>
                {simDelta < 1e-4 ? '变化量 = 0.000（盲序！）' : `变化量 = ${simDelta.toFixed(3)}（感知到挪位！）`}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Element-wise Addition Breakdown + 2D Cosine Map */}
        <div className="panel-box">
          <div className="panel-label">
            <span>{`逐元素相加：z = e + 0.55 × E_pos(${active.r}, ${active.c})`}</span>
            <span className="mono" style={{ color: 'var(--w-color)' }}>
              {active.origIdx === 0 ? '猫耳' : active.origIdx === 11 ? '蓝杯' : `P${active.origIdx}`}
            </span>
          </div>

          <div style={{ fontSize: '0.72rem', color: 'var(--q-color)', marginBottom: 3 }}>
            ① 内容向量 <code>e</code>（来自第 2 步 <code>x_p·W_E + b_E</code>）：
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 4, marginBottom: 8 }}>
            {active.contentVec.map((v, d) => (
              <div key={d} className="matrix-cell q" style={{ minWidth: 0, height: 30, fontSize: '0.72rem' }}>
                {v.toFixed(2)}
              </div>
            ))}
          </div>

          <div style={{ fontSize: '0.72rem', color: 'var(--w-color)', marginBottom: 3 }}>
            {`② + 位置门牌 0.55 × E_pos(${active.r}, ${active.c})（前2维管行，后2维管列）：`}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 4, marginBottom: 8 }}>
            {active.scaledPe.map((v, d) => (
              <div
                key={d}
                style={{
                  padding: '3px 2px',
                  background: usePos ? 'rgba(180,151,248,0.16)' : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${usePos ? 'rgba(180,151,248,0.45)' : 'var(--border)'}`,
                  textAlign: 'center',
                  fontFamily: 'var(--mono)',
                  color: usePos ? '#f2efe9' : 'var(--ink-subtle)',
                }}
              >
                <div style={{ fontSize: '0.56rem', color: 'var(--w-color)' }}>{POS_DIM_LABELS[d]}</div>
                <div style={{ fontSize: '0.72rem' }}>{usePos ? (v >= 0 ? `+${v.toFixed(2)}` : v.toFixed(2)) : '0.00'}</div>
              </div>
            ))}
          </div>

          <div style={{ fontSize: '0.72rem', color: 'var(--ok-color)', marginBottom: 3 }}>
            ③ = 融合向量 <code>z</code>（同时带着“是什么”和“在哪儿”）：
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 4, marginBottom: 12 }}>
            {active.finalVec.map((v, d) => (
              <div key={d} className="matrix-cell ok active" style={{ minWidth: 0, height: 30, fontSize: '0.72rem' }}>
                {v.toFixed(2)}
              </div>
            ))}
          </div>

          <div style={{ fontSize: '0.72rem', color: 'var(--ink-subtle)', marginBottom: 5 }}>
            {`所有格子与 (${active.r},${active.c}) 的位置指纹相似度（紫越亮=位置越近）：`}
          </div>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <div className="patch-grid-overlay" style={{ width: 176 }}>
              {patches.map((p, idx) => {
                const sim = usePos ? posMap[idx] : 1;
                const t = Math.max(0, Math.min(1, (sim + 1) / 2));
                return (
                  <button
                    key={p.idx}
                    type="button"
                    className={`patch-overlay-btn ${active.slotIdx === idx ? 'selected' : ''}`}
                    style={{
                      height: 36,
                      background: usePos ? `rgba(180,151,248,${(0.14 + t * 0.72).toFixed(2)})` : 'rgba(212,115,94,0.25)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                    onClick={() => setSelSlot(idx)}
                  >
                    <span className="mono" style={{ fontSize: '0.68rem', color: '#f2efe9' }}>
                      {usePos ? sim.toFixed(2) : '1.00'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Step-by-step KaTeX Formula Flow */}
      <MathDeepDive
        title="展开逐步数学解析：2D 正弦坐标公式、符号含义 & 为什么能直接相加？"
        badge={`z = e + 0.55·E_pos(${active.r},${active.c})`}
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            全貌总式：
            <MathTex tex={String.raw`z_p = e_p + 0.55\,E_{\mathrm{pos}}(r, c)`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            点击左图任意格子或开关位置编码，每张公式卡里的实时数字同步更新。
          </span>
        </div>

        <div className="formula-flow">
          {/* Step 1: Angles */}
          <FormulaStepCard
            step={1}
            total={4}
            title="保留内容向量，把行列坐标转成角度"
            tone="#7ab3f8"
            shapeTex={String.raw`\theta_r,\ \theta_c \in [0,\ 0.9\pi]`}
            tex={String.raw`\begin{aligned}
e_p &= x_p W_E + b_E \in \mathbb{R}^{4} \\
\theta_r &= \frac{r}{3} \times 0.9\pi, \qquad \theta_c = \frac{c}{3} \times 0.9\pi
\end{aligned}`}
            summary="原封不动保留第 2 步的内容向量 e_p，同时把格子所在的离散行号 r ∈ {0,1,2,3} 与列号 c ∈ {0,1,2,3} 各自线性映射到弧度角。"
            liveStrip={
              <>
                <span style={{ color: '#7ab3f8', fontWeight: 600 }}>{`当前格子 (${active.r}, ${active.c})：`}</span>
                <MathTex
                  tex={String.raw`\theta_r = \frac{${active.r}}{3}\times 0.9\pi = ${thetaR.toFixed(2)}\,\text{rad}, \qquad \theta_c = \frac{${active.c}}{3}\times 0.9\pi = ${thetaC.toFixed(2)}\,\text{rad}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="符号含义 & 0.9π 细节" title="为什么只转到 0.9π，不转满一圈 2π？" tone="#7ab3f8">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    <MathTex tex={String.raw`e_p \in \mathbb{R}^{4}`} />（内容向量）
                  </div>
                  第 2 步算出的“这块颜色长什么样”，完全不知道自己排在左上角还是右下角。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#b497f8' }}>
                    <MathTex tex={String.raw`r,\ c \in \{0,1,2,3\}`} />（行列坐标）
                  </div>
                  整图 16 块排成 4×4 网格，<code>r</code> 代表从上数第几行，<code>c</code> 代表从左数第几列。
                </div>
              </div>
              <p>
                如果转满一圈 <MathTex tex="2\pi" />，最底行（<MathTex tex="r=3" />）的 <MathTex tex="\sin/\cos" /> 会绕回和最顶行（<MathTex tex="r=0" />）完全重合，模型会把“顶边”和“底边”当成邻居！卡在 <MathTex tex="0.9\pi" /> 可以保证每一行、每一列在圆弧上都有独一无二的指纹，且单调递变。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：行角 θ_r 与列角 θ_c"
            to="下一步要做：生成有界 2D 正余弦位置门牌"
          >
            有了两个角度后，我们用正弦和余弦把它们变成 4 个永远落在 <MathTex tex="[-1, 1]" /> 里的光滑坐标数，既不会淹没颜色，又能让相邻格子的指纹天然接近。
          </FormulaBridge>

          {/* Step 2: 2D Pos Embedding */}
          <FormulaStepCard
            step={2}
            total={4}
            title="构造 4 维 2D 正余弦位置门牌"
            tone="#b497f8"
            shapeTex={String.raw`E_{\mathrm{pos}}(r,c) \in [-1, 1]^4`}
            tex={String.raw`\begin{aligned}
E_{\mathrm{pos}}(r, c) = \big[&\sin(\theta_r),\ \cos(\theta_r), \\
                              &\sin(\theta_c),\ \cos(\theta_c)\big] \in \mathbb{R}^{4}
\end{aligned}`}
            summary="前 2 维只记录行号 r，后 2 维只记录列号 c。相邻两格的角度只差一小步，它们的正余弦点积自然最高；离得越远指纹差异越大。"
            liveStrip={
              <>
                <span style={{ color: '#b497f8', fontWeight: 600 }}>{`E_pos(${active.r}, ${active.c})：`}</span>
                <MathTex
                  tex={String.raw`\begin{bmatrix} ${active.pe.map((v) => v.toFixed(3)).join(' & ')} \end{bmatrix}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="为何不用整数 0,1,2,3" title="直接把坐标写成 [r, c] 整数相加不行吗？" tone="#b497f8">
              <p>
                不行。第 2 步算出的像素内容特征 <MathTex tex="e_p" /> 大多落在温和的小区间（如 <MathTex tex="[-0.8, +0.8]" />）。如果直接把行号/列号整数 <MathTex tex="0, 1, 2, 3" />（工业大图甚至是 <MathTex tex="0 \sim 13" />）加进去，数值会瞬间比颜色大几倍甚至十几倍，把“猫是什么颜色”彻底盖死。
              </p>
              <p>
                用 <MathTex tex="\sin" /> 和 <MathTex tex="\cos" /> 配合不仅值域严格有界于 <MathTex tex="[-1, 1]" />，而且任意两个位置的向量长度（模长）恒为 <MathTex tex={String.raw`\sqrt{\sin^2\theta_r + \cos^2\theta_r + \sin^2\theta_c + \cos^2\theta_c} = \sqrt{2}`} />，绝对公平。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：内容向量 e_p 与门牌 E_pos(r,c)"
            to="下一步要做：缩放后逐元素相加得到 z_p"
          >
            现在手里有两份长度都是 4 的向量。直接把门牌音量调小到 <MathTex tex="0.55" /> 倍再逐位相加，就能在不增加一列宽度的前提下把位置写进特征里。
          </FormulaBridge>

          {/* Step 3: Scaled element-wise addition */}
          <FormulaStepCard
            step={3}
            total={4}
            title="温和缩放并逐元素相加（维度不变）"
            tone="#63d48c"
            shapeTex={String.raw`Z \in \mathbb{R}^{16\times 4}`}
            tex={String.raw`\begin{aligned}
z_p &= e_p + 0.55 \cdot E_{\mathrm{pos}}(r, c) \\
Z &= E + 0.55 \cdot E_{\mathrm{pos}} \in \mathbb{R}^{16\times 4}
\end{aligned}`}
            summary="系数 0.55 压低门牌音量，既听得出“在哪儿”又不盖过原本的颜色信息。真实 ViT 直接把 E_pos 设为可学习小表，让反向传播自己学出最合适的比例与编码。"
            liveStrip={
              <>
                <span style={{ color: usePos ? '#63d48c' : '#d4735e', fontWeight: 600 }}>
                  {usePos ? `当前开启 PE · z(${active.r},${active.c}) =` : `当前关闭 PE · z(${active.r},${active.c}) = e =`}
                </span>
                <MathTex
                  tex={String.raw`\begin{bmatrix} ${active.finalVec.map((v) => v.toFixed(2)).join(' & ')} \end{bmatrix}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="逐维实时手算表" title={`展开当前格子 (${active.r}, ${active.c}) 的 4 维加法明细`} tone="#63d48c">
              <div className="attn-matrix-scroll">
                <table className="vlm-compare-table" style={{ fontSize: '0.8rem' }}>
                  <thead>
                    <tr>
                      <th>维度与职责</th>
                      <th className="mono">上一步 e[d]</th>
                      <th className="mono">原始三角值</th>
                      <th className="mono">× 0.55 门牌</th>
                      <th className="mono">= 相加结果 z[d]</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[0, 1, 2, 3].map((d) => (
                      <tr key={d}>
                        <td>
                          <span className="mono" style={{ color: 'var(--w-color)' }}>{POS_DIM_LABELS[d]}</span>
                          {` · ${POS_DIM_ROLE[d]}`}
                        </td>
                        <td className="mono" style={{ color: 'var(--q-color)' }}>{active.contentVec[d].toFixed(3)}</td>
                        <td className="mono">{active.pe[d].toFixed(3)}</td>
                        <td className="mono" style={{ color: usePos ? 'var(--w-color)' : 'var(--ink-subtle)' }}>
                          {usePos ? `${active.scaledPe[d] >= 0 ? '+' : ''}${active.scaledPe[d].toFixed(3)}` : '0.000 (关闭)'}
                        </td>
                        <td className="mono" style={{ color: 'var(--ok-color)', fontWeight: 700 }}>
                          {active.finalVec[d].toFixed(3)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </FormulaDetailFold>

            <FormulaDetailFold tag="反直觉核心：相加 vs 拼接" title="直接相加 z = e + E_pos 不会把内容搅乱吗？为什么不拼成 [e | E_pos]？" tone="#eab354">
              <p>
                其实在数学上，<strong>“拼接”就是“相加”的一个特例！</strong>只要把向量前一半留给内容、后一半留给位置，另一半填 0：
              </p>
              <div className="svg-wrap" style={{ marginBottom: 10 }}>
                <svg viewBox="0 0 640 120" role="img" aria-label="高维正交子空间中相加等价于拼接示意图">
                  <rect x="0" y="0" width="640" height="120" fill="#0c0c0e" stroke="rgba(255,255,255,0.08)" />
                  {/* Vector 1: Content */}
                  <text x="12" y="25" fill="#7ab3f8" fontSize="11.5" fontFamily="monospace">内容 ẽ :</text>
                  <rect x="86" y="10" width="230" height="24" fill="rgba(122,179,248,0.22)" stroke="#7ab3f8" strokeWidth="1.2" />
                  <text x="201" y="26" textAnchor="middle" fill="#f2efe9" fontSize="11" fontFamily="monospace">e₁, e₂, … , e₃₈₄ (有值)</text>
                  <rect x="316" y="10" width="230" height="24" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.2)" strokeDasharray="3 2" />
                  <text x="431" y="26" textAnchor="middle" fill="#777672" fontSize="11" fontFamily="monospace">0, 0, … , 0 (全零)</text>

                  {/* Plus sign */}
                  <text x="58" y="64" textAnchor="middle" fill="#eab354" fontSize="18" fontFamily="monospace" fontWeight="700">+</text>

                  {/* Vector 2: Position */}
                  <text x="12" y="64" fill="#b497f8" fontSize="11.5" fontFamily="monospace">位置 p̃ :</text>
                  <rect x="86" y="49" width="230" height="24" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.2)" strokeDasharray="3 2" />
                  <text x="201" y="65" textAnchor="middle" fill="#777672" fontSize="11" fontFamily="monospace">0, 0, … , 0 (全零)</text>
                  <rect x="316" y="49" width="230" height="24" fill="rgba(180,151,248,0.24)" stroke="#b497f8" strokeWidth="1.2" />
                  <text x="431" y="65" textAnchor="middle" fill="#f2efe9" fontSize="11" fontFamily="monospace">p₁, p₂, … , p₃₈₄ (有值)</text>

                  {/* Divider / Equals */}
                  <line x1="86" y1="81" x2="546" y2="81" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
                  <text x="58" y="103" textAnchor="middle" fill="#63d48c" fontSize="18" fontFamily="monospace" fontWeight="700">=</text>

                  {/* Vector 3: Sum */}
                  <text x="12" y="103" fill="#63d48c" fontSize="11.5" fontFamily="monospace">相加 z :</text>
                  <rect x="86" y="88" width="230" height="24" fill="rgba(122,179,248,0.22)" stroke="#63d48c" strokeWidth="1.2" />
                  <text x="201" y="104" textAnchor="middle" fill="#f2efe9" fontSize="11" fontFamily="monospace">内容区 e₁…e₃₈₄</text>
                  <rect x="316" y="88" width="230" height="24" fill="rgba(180,151,248,0.24)" stroke="#63d48c" strokeWidth="1.2" />
                  <text x="431" y="104" textAnchor="middle" fill="#f2efe9" fontSize="11" fontFamily="monospace">位置区 p₁…p₃₈₄</text>

                  <text x="592" y="65" textAnchor="middle" fill="#a19f9a" fontSize="10.5" fontFamily="monospace">完全无损</text>
                  <text x="592" y="80" textAnchor="middle" fill="#63d48c" fontSize="10.5" fontFamily="monospace">互不串扰</text>
                </svg>
              </div>
              <p>
                <strong>1. 真实 768 维空间宽敞得很：</strong>4 维玩具确实会“混”，但真实 ViT 有 <MathTex tex="D=768" /> 维，能轻松划分出互不干扰的近似正交子方向，甚至允许反向传播自己决定“分多少维给位置、分多少维给颜色”。
              </p>
              <p>
                <strong>2. 靠乘法分配律直接拆开读：</strong>下一层刚进门就乘 <MathTex tex="W_Q" />：
                <MathTex tex={String.raw`(e + E_{\mathrm{pos}}) W_Q = e W_Q + E_{\mathrm{pos}} W_Q`} />
                。模型把不同列学成分别对内容敏感或对位置敏感，无需把 <MathTex tex="z" /> 还原回原始像素。
              </p>
              <p>
                <strong>3. 硬拼成新列会让整网参数暴涨：</strong>若 <MathTex tex="768" /> 维再拼 <MathTex tex="256" /> 维变成 <MathTex tex="1024" /> 维，后续每层 <MathTex tex={String.raw`W_Q, W_K, W_V, W_O`} /> 都会从 <MathTex tex={String.raw`768\times 768`} />（59 万参）膨胀到 <MathTex tex={String.raw`1024\times 1024`} />（105 万参，<strong>+78%</strong>）！直接相加免费保持维度不变。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：融合向量 Z [16×4]"
            to="下一步要做：用余弦相似度验证它是否破除了盲序"
          >
            口说无凭，我们用刚才“对调左上猫耳与右下地面”的实验，直接算猫耳与蓝杯的余弦相似度，看看有没有真的感应到挪位。
          </FormulaBridge>

          {/* Step 4: Cosine verification */}
          <FormulaStepCard
            step={4}
            total={4}
            title="余弦验算：盲序 vs 位置感知"
            tone="#eab354"
            shapeTex={String.raw`\cos(a,b) \in [-1, 1]`}
            tex={String.raw`\cos(a, b) = \frac{a \cdot b}{\|a\|\,\|b\|}`}
            summary="衡量两个向量夹角的余弦值：越接近 1 代表越像。通过开关位置编码并挪动猫耳，可以现场验证 Transformer 是否真正具备了二维空间感。"
            liveStrip={
              <>
                <span style={{ color: simDelta < 1e-4 ? '#d4735e' : '#63d48c', fontWeight: 600 }}>
                  {usePos ? '开启 PE：' : '关闭 PE：'}
                </span>
                <MathTex
                  tex={String.raw`\cos_{\text{原序}} = ${activeSimBefore.toFixed(3)}, \quad \cos_{\text{对调后}} = ${activeSimAfter.toFixed(3)}, \quad \Delta = ${simDelta.toFixed(3)}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="符号含义 & 实时推导" title="a·b、‖a‖ 分别是什么？为什么关掉 PE 时变化严格为 0.000？" tone="#eab354">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#eab354' }}>
                    <MathTex tex={String.raw`a \cdot b`} />（分子：向量点积）
                  </div>
                  把两个向量对应维度相乘再求和：<MathTex tex={String.raw`\sum_{d=1}^{4} a_d b_d`} />。同向越多总分越高，垂直接近 0。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    <MathTex tex={String.raw`\|a\|,\ \|b\|`} />（分母：L2 模长）
                  </div>
                  向量自身长度 <MathTex tex={String.raw`\sqrt{\sum_d a_d^2}`} />。除掉长度后只剩下纯粹的方向夹角 <MathTex tex={String.raw`\cos\theta \in [-1,1]`} />。
                </div>
              </div>
              <p>
                看公式：<MathTex tex={String.raw`\cos(a,b)`} /> 只跟向量本身那 4 个数值有关，跟“排在第几行”毫无关系。关掉 PE 时，对调只是换了排队顺序，
                <MathTex tex={String.raw`e_{\text{猫耳}}`} /> 与 <MathTex tex={String.raw`e_{\text{蓝杯}}`} /> 一分没变，差值严格等于 <MathTex tex="0.000" />。
              </p>
              <p>
                开启 PE 后，猫耳搬到 <MathTex tex="(3,3)" /> 会叠加 <MathTex tex={String.raw`E_{\mathrm{pos}}(3,3)`} />——它和蓝杯 <MathTex tex="(2,3)" /> 处于<strong>同一列（<MathTex tex="c=3" />）</strong>，列角 <MathTex tex="\theta_c" /> 完全相同，相似度立刻跳变！
              </p>
              <MathTex
                display
                tex={String.raw`\begin{aligned}
\text{关闭 PE：}\quad \cos_{\text{原序}} &= ${proof.beforeNoPos.toFixed(3)} \;\to\; \cos_{\text{对调}} = ${proof.afterNoPos.toFixed(3)} \quad (\Delta = 0.000) \\
\text{开启 PE：}\quad \cos_{\text{原序}} &= ${proof.beforeWithPos.toFixed(3)} \;\to\; \cos_{\text{对调}} = ${proof.afterWithPos.toFixed(3)} \quad (\Delta = ${Math.abs(proof.afterWithPos - proof.beforeWithPos).toFixed(3)})
\end{aligned}`}
              />
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      {/* Bottom Conceptual Note Cards */}
      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">为什么要直接「相加」，不把坐标拼在后面？</div>
          如果把 4 维位置拼在后面，向量立刻翻倍变宽，后面所有权重矩阵都要跟着膨胀。在高维空间（如真实 ViT 的 <code>d=768</code>）里，内容特征与位置特征可以轻松挤在同一个向量里互不打架，<strong>维度不变、零额外参数负担</strong>。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">为什么前面要乘 0.55，且不用整数 0, 1, 2, 3？</div>
          像素特征已经落在温和的小数值区间，要是硬加整数 <code>3</code>，坐标瞬间把颜色信息彻底淹没！用有界在 <code>[-1, 1]</code> 的正余弦再乘 <code>0.55</code>（真实 ViT 里是可学习的 <code>E_pos</code> 小表），既温和又能让相邻格子的指纹天然接近。
        </div>
      </div>
    </div>
  );
}
