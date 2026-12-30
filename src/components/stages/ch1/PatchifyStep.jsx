import { useMemo, useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import VitFormulaLadder from './VitFormulaLadder.jsx';
import { SCENES, rgbCss } from '../../../data/scenes.js';
import { PATCH_B_E, PATCH_W_E, computeVitStats, extractPatches, projectPatch } from '../../../utils/vlmMath.js';

const PIX_LABELS = ['①', '②', '③', '④'];
const CHAN_META = [
  { name: 'R', color: '#d4735e', bg: 'rgba(212,115,94,0.16)' },
  { name: 'G', color: '#63d48c', bg: 'rgba(99,212,140,0.15)' },
  { name: 'B', color: '#7ab3f8', bg: 'rgba(122,179,248,0.16)' },
];

// Actual semantic roles matching the exact signs inside PATCH_W_E (vlmMath.js)
const DIM_META = [
  { short: '维 1', role: '偏暖红', hint: 'R 全正(+0.24~0.28) / B 全负(-0.16~-0.21)', color: '#d4735e' },
  { short: '维 2', role: '偏绿亮', hint: 'G 全正(+0.25~0.29)', color: '#63d48c' },
  { short: '维 3', role: '明暗对比', hint: '像素 ①③ 偏正、②④ 的 R/G 偏负，B 全正', color: '#eab354' },
  { short: '维 4', role: '偏冷蓝', hint: 'B 全正(+0.26~0.29) / R、G 全负', color: '#7ab3f8' },
];

/**
 * Step 2: Crystal-clear 3-stage color-coded pipeline + KaTeX formula flow demystifying W_E.
 */
export default function PatchifyStep() {
  const [sceneId, setSceneId] = useState('cat-cup');
  const [selPatch, setSelPatch] = useState(5);
  const [selOutDim, setSelOutDim] = useState(0);
  const [engView, setEngView] = useState('demo');

  const scene = SCENES.find((s) => s.id === sceneId) || SCENES[0];
  const patches = useMemo(() => extractPatches(scene.grid8, 2), [scene]);
  const active = patches[selPatch] || patches[0];
  const proj4 = useMemo(() => projectPatch(active.vec), [active]);

  const demoStats = useMemo(() => computeVitStats(8, 2, 4, 2), []);
  const baseStats = useMemo(() => computeVitStats(224, 16, 768, 12), []);

  // Exact 12-term dot product breakdown for the selected output dimension
  const terms = active.vec.map((x, idx) => ({
    idx,
    pix: PIX_LABELS[Math.floor(idx / 3)],
    chan: CHAN_META[idx % 3],
    x,
    w: PATCH_W_E[idx][selOutDim],
    prod: x * PATCH_W_E[idx][selOutDim],
  }));
  const dotSum = terms.reduce((s, t) => s + t.prod, 0);
  const activeDim = DIM_META[selOutDim];

  return (
    <div>
      <VitFormulaLadder activeStage={2} />

      <div className="sub-toolbar" style={{ alignItems: 'center', marginBottom: 10 }}>
        {SCENES.slice(0, 2).map((s) => (
          <button key={s.id} type="button" className={`seg-btn ${sceneId === s.id ? 'active' : ''}`} onClick={() => setSceneId(s.id)}>
            {s.name}
          </button>
        ))}
        <div className="mode-switch-pill">
          <button type="button" className={engView === 'demo' ? 'active' : ''} onClick={() => setEngView('demo')}>演示 8×8 (P=2)</button>
          <button type="button" className={engView === 'base' ? 'active' : ''} onClick={() => setEngView('base')}>ViT-B/16 (224×224)</button>
        </div>
      </div>

      {/* 3-Column Color-Matched Visual Pipeline */}
      <div className="stage-grid-3">
        {/* Column 1: Pick a 2x2 patch */}
        <div className="panel-box">
          <div className="panel-label">
            <span>① 像切豆腐块一样切成 16 块</span>
            <span className="mono" style={{ color: '#eab354' }}>{`选中 P${selPatch}`}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
            <div className="patch-grid-overlay" style={{ width: 176 }}>
              {patches.map((p) => (
                <button
                  key={p.idx}
                  type="button"
                  className={`patch-overlay-btn ${selPatch === p.idx ? 'selected' : ''}`}
                  style={{ height: 40 }}
                  onClick={() => setSelPatch(p.idx)}
                >
                  {p.cells.map((rgb, k) => (
                    <span key={k} style={{ background: rgbCss(rgb), width: '100%', height: '100%' }} />
                  ))}
                  <span className="patch-heat-badge">{`P${p.idx}`}</span>
                </button>
              ))}
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 42px)', gap: 3, padding: 4, border: '1.5px solid #eab354', background: '#070708' }}>
              {active.cells.map((rgb, k) => (
                <div
                  key={k}
                  style={{
                    width: 42,
                    height: 42,
                    background: rgbCss(rgb),
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#f2efe9',
                    fontSize: '0.88rem',
                    fontWeight: 600,
                    textShadow: '0 1px 3px rgba(0,0,0,0.95)',
                  }}
                >
                  {PIX_LABELS[k]}
                </div>
              ))}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', lineHeight: 1.5 }}>
              点放大镜：<br />
              每块含 <strong>4 颗像素</strong><br />
              （编号 ①②③④）
            </div>
          </div>
        </div>

        {/* Column 2: Color-tagged unrolled 12 RGB numbers */}
        <div className="panel-box">
          <div className="panel-label">
            <span>② 拆成红/绿/蓝排成 12 个数</span>
            <span className="mono" style={{ color: 'var(--q-color)' }}>x_p ∈ ℝ¹²</span>
          </div>
          <div style={{ fontSize: '0.74rem', color: 'var(--ink-subtle)', marginBottom: 8 }}>
            颜色已归一化到 [-1, 1]（<code>rgb/127.5 - 1</code>，黑=-1，白=+1），标明来自哪颗像素、哪个颜色通道：
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 4 }}>
            {active.vec.map((v, i) => {
              const pix = PIX_LABELS[Math.floor(i / 3)];
              const ch = CHAN_META[i % 3];
              return (
                <div
                  key={i}
                  style={{
                    padding: '4px 6px',
                    background: ch.bg,
                    border: `1px solid ${ch.color}55`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontFamily: 'var(--mono)',
                    fontSize: '0.68rem',
                  }}
                >
                  <span style={{ color: ch.color }}>{`${pix}${ch.name}`}</span>
                  <span style={{ color: '#f2efe9' }}>{v.toFixed(2)}</span>
                </div>
              );
            })}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--ink-subtle)', marginTop: 8 }}>
            对照左图：第 1 行是 <strong>①</strong> 号像素的红/绿/蓝，第 4 行是 <strong>④</strong> 号像素的红/绿/蓝。
          </div>
        </div>

        {/* Column 3: Linear projection W_E into Token vector — ALL 12 terms visible! */}
        <div className="panel-box">
          <div className="panel-label">
            <span>③ 乘权重表 W_E 译成特征向量</span>
            <span className="mono" style={{ color: 'var(--ok-color)' }}>e_p ∈ ℝ⁴</span>
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', marginBottom: 6 }}>
            点任意输出维（每维 = 1 把“颜色/明暗尺子”），看全部 12 项逐一相乘相加：
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 4, marginBottom: 8 }}>
            {proj4.map((val, d) => (
              <button
                key={d}
                type="button"
                onClick={() => setSelOutDim(d)}
                style={{
                  padding: '5px 2px',
                  background: selOutDim === d ? 'var(--accent-bg)' : '#0b0b0c',
                  border: `1.5px solid ${selOutDim === d ? DIM_META[d].color : 'var(--q-border)'}`,
                  color: '#f2efe9',
                  fontFamily: 'var(--mono)',
                  fontSize: '0.7rem',
                  cursor: 'pointer',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: '0.56rem', color: DIM_META[d].color }}>{DIM_META[d].short}</div>
                <div style={{ fontSize: '0.54rem', color: 'var(--ink-subtle)' }}>{DIM_META[d].role}</div>
                <div style={{ fontWeight: 700 }}>{val.toFixed(2)}</div>
              </button>
            ))}
          </div>

          <div
            className="mono"
            style={{
              fontSize: '0.62rem',
              color: activeDim.color,
              marginBottom: 4,
              background: 'rgba(255,255,255,0.03)',
              padding: '3px 6px',
              border: '1px solid var(--border)',
            }}
          >
            {`e_p[${selOutDim + 1}] = Σ(x_i × W_E[i,${selOutDim + 1}]) + b_E[${selOutDim + 1}]`}
          </div>

          <div style={{ maxHeight: 210, overflowY: 'auto', background: '#0b0b0c', border: '1px solid var(--border)', padding: '7px 9px', fontFamily: 'var(--mono)', fontSize: '0.74rem', color: 'var(--ink-muted)', lineHeight: 1.66 }}>
            {terms.map((t) => (
              <div key={t.idx} style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                <span>
                  <span style={{ color: t.chan.color }}>{`${t.pix}${t.chan.name}`}</span>
                  {` ${t.x.toFixed(2)} × (${t.w >= 0 ? '+' : ''}${t.w.toFixed(2)})`}
                </span>
                <span style={{ color: t.prod >= 0 ? '#63d48c' : '#d4735e' }}>{`= ${t.prod >= 0 ? '+' : ''}${t.prod.toFixed(3)}`}</span>
              </div>
            ))}
            <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', marginTop: 4, paddingTop: 4, display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--ink-subtle)' }}>{`12 项之和 ${dotSum.toFixed(3)} + 偏置 b=${PATCH_B_E[selOutDim].toFixed(2)}`}</span>
              <span style={{ color: 'var(--ok-color)', fontWeight: 700 }}>{`= ${proj4[selOutDim].toFixed(3)}`}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Deep-Dive Math Breakdown — KaTeX Formula Flow */}
      <MathDeepDive
        title="展开逐步数学解析：权重表 W_E 到底怎么乘、数字哪来的？"
        badge="[1×12] × [12×4] = [1×4]"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            全貌总式：
            <MathTex tex={String.raw`E = X W_E + b_E \quad \Longleftrightarrow \quad e_p = x_p W_E + b_E`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            点上方任意 Patch 或输出维度，卡片里的实算数字会同步刷新；细部推导按需展开。
          </span>
        </div>

        <div className="formula-flow">
          {/* Step 1: Flatten & Normalize */}
          <FormulaStepCard
            step={1}
            total={4}
            title="切块并归一化展平成 12 维像素向量"
            tone="#7ab3f8"
            shapeTex={String.raw`x_p \in \mathbb{R}^{1\times 12}`}
            tex={String.raw`\begin{aligned}
x_p &= \operatorname{Flatten}(P_{r,c}) \\
    &= \frac{\mathrm{RGB}_{2\times 2\times 3}}{127.5} - 1 \in [-1, 1]^{12}
\end{aligned}`}
            summary="把 1 块 2×2 豆腐块里的 4 颗像素 × 红绿蓝 3 通道摊平排成一横排 12 个数，并线性缩放到 [-1, 1]（黑 = −1，白 = +1），方便后面与权重表稳定做点积。"
            liveStrip={
              <>
                <span style={{ color: '#7ab3f8', fontWeight: 600 }}>{`当前 P${selPatch} 前 6 项（像素 ①② RGB）：`}</span>
                <MathTex
                  tex={String.raw`x_{P_{${selPatch}}}[1..6] = \begin{bmatrix} ${active.vec.slice(0, 6).map((v) => v.toFixed(2)).join(' & ')} \end{bmatrix}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="为何切块 & 归一化" title="为什么不把每颗像素当 1 个 Token，而要切成 Patch？" tone="#7ab3f8">
              <p>
                一张标准 <MathTex tex={String.raw`224\times 224`} /> 照片共有 <MathTex tex={String.raw`50{,}176`} /> 颗像素；若让所有像素两两做自注意力，矩阵规模会飙到
                <MathTex tex={String.raw`50{,}176^2 \approx 2.5\times 10^9`} /> 格。切成 <MathTex tex={String.raw`16\times 16`} /> 的不重叠方块后，Token 数骤降到
                <MathTex tex="N = 196" />，注意力格数降为 <MathTex tex={String.raw`196^2 = 38{,}416`} />，算力开销下降约 <strong>65,000 倍</strong>。
              </p>
              <p>
                而把 <MathTex tex="[0, 255]" /> 映射到 <MathTex tex="[-1, 1]" />（零均值对称区间），能让亮暗像素天然产生正负抵消，避免点积分数一上来就全为正数、梯度偏斜。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：单块展平像素向量 x_p [1×12]"
            to="下一步要做：乘共享权重表 W_E 并加偏置 b_E"
          >
            这 12 个原始亮度值还只是孤立的 RGB 颜料，模型需要一套统一的“翻译尺子”把它们压成有语义倾向的 4 维特征分数（暖红 / 绿亮 / 明暗对比 / 冷蓝）。
          </FormulaBridge>

          {/* Step 2: Single Patch Linear Projection */}
          <FormulaStepCard
            step={2}
            total={4}
            title="乘权重表 W_E（做 4 次点积）并加偏置 b_E"
            tone="#eab354"
            shapeTex={String.raw`W_E \in \mathbb{R}^{12\times 4},\ b_E \in \mathbb{R}^{1\times 4}`}
            tex={String.raw`\begin{aligned}
e_p &= x_p W_E + b_E \in \mathbb{R}^{1\times 4} \\
e_p[d] &= \sum_{i=1}^{12} x_{p,i}\, W_E[i,d] + b_E[d]
\end{aligned}`}
            summary="拿 12 个像素数分别与 W_E 的 4 列逐项相乘再相加（一共 4 次加权打分），最后加上每列的零点偏移 b_E，得到这块豆腐块的 4 维“视觉单词”向量 e_p。"
            liveStrip={
              <>
                <span style={{ color: activeDim.color, fontWeight: 600 }}>{`P${selPatch} · ${activeDim.short}（${activeDim.role}）：`}</span>
                <MathTex
                  tex={String.raw`e_{P_{${selPatch}}}[${selOutDim + 1}] = ${dotSum.toFixed(3)} + (${PATCH_B_E[selOutDim] >= 0 ? '+' : ''}${PATCH_B_E[selOutDim].toFixed(2)}) = ${proj4[selOutDim].toFixed(3)}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="矩阵与乘法含义" title="先认人：x_p、W_E、b_E、e_p 各是什么？矩阵相乘在干嘛？" tone="#eab354">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    <MathTex tex={String.raw`x_p \in \mathbb{R}^{1\times 12}`} />（单块像素向量）
                  </div>
                  把 1 块 2×2 豆腐块里的 4 颗像素 × RGB 3 通道摊平排成一行 12 个数。整图 16 块叠成 <MathTex tex={String.raw`X \in \mathbb{R}^{16\times 12}`} />。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#eab354' }}>
                    <MathTex tex={String.raw`W_E \in \mathbb{R}^{12\times 4}`} />（共享特征权重表）
                  </div>
                  <strong>12 行对齐 12 个 RGB 输入，4 列代表 4 把特征尺子</strong>（暖红 / 绿亮 / 明暗对比 / 冷蓝）。表里正数 = 加分，负数 = 扣分。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#d4735e' }}>
                    <MathTex tex={String.raw`x_p W_E`} />（一行 × 一列）
                  </div>
                  把这 12 个像素值分别和 <MathTex tex="W_E" /> 的第 1、2、3、4 列<strong>对应相乘再全加起来</strong>，一口气算出 4 个特征分数！
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#63d48c' }}>
                    <MathTex tex={String.raw`b_E,\ e_p \in \mathbb{R}^{1\times 4}`} />（偏置与输出）
                  </div>
                  <MathTex tex="b_E" /> 是每列尺子的基础零点偏移（4 个数）；加上它就得到 4 维“视觉单词” <MathTex tex="e_p" />。
                </div>
              </div>
              <p>
                <strong>表里的正负小数从哪来的？</strong>真实训练里它们一开始全是随机数，靠反向传播自动调出来。点「维 4·偏冷蓝」，表里 <MathTex tex="B" /> 全是 <MathTex tex={String.raw`+0.26 \sim +0.29`} />、<MathTex tex="R/G" /> 全是负——去左图点一下蓝杯块 vs 橘猫块，输出会立刻一正一负！
              </p>
            </FormulaDetailFold>

            <FormulaDetailFold tag="完整 12×4 权重表" title={`展开 W_E 透视表（当前高亮「${activeDim.short} · ${activeDim.role}」，点列头切换）`} tone="#eab354">
              <div className="attn-matrix-scroll">
                <table className="vlm-compare-table" style={{ fontSize: '0.76rem', textAlign: 'center' }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign: 'left' }}>输入项</th>
                      <th className="mono">{`P${selPatch} x_i`}</th>
                      {DIM_META.map((dm, colIdx) => (
                        <th key={dm.short} style={{ padding: '5px 7px' }}>
                          <button
                            type="button"
                            onClick={() => setSelOutDim(colIdx)}
                            className="mono"
                            style={{
                              background: selOutDim === colIdx ? 'rgba(255,255,255,0.1)' : 'transparent',
                              border: selOutDim === colIdx ? `1px solid ${dm.color}` : '1px solid transparent',
                              color: selOutDim === colIdx ? dm.color : 'var(--ink-muted)',
                              cursor: 'pointer',
                              padding: '3px 7px',
                              fontSize: '0.72rem',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {`${dm.short}·${dm.role}`}
                          </button>
                        </th>
                      ))}
                      <th className="mono" style={{ color: activeDim.color }}>{`乘积 x_i·W[,${selOutDim + 1}]`}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {terms.map((t) => (
                      <tr key={t.idx}>
                        <td style={{ textAlign: 'left', color: t.chan.color, fontFamily: 'var(--mono)', whiteSpace: 'nowrap' }}>
                          {`${t.pix}${t.chan.name} (行${t.idx + 1})`}
                        </td>
                        <td className="mono" style={{ color: '#f2efe9' }}>{t.x.toFixed(2)}</td>
                        {PATCH_W_E[t.idx].map((wv, c) => {
                          const isCol = c === selOutDim;
                          return (
                            <td
                              key={c}
                              onClick={() => setSelOutDim(c)}
                              className="mono"
                              style={{
                                cursor: 'pointer',
                                background: isCol ? (wv >= 0 ? 'rgba(99,212,140,0.16)' : 'rgba(212,115,94,0.16)') : 'transparent',
                                color: isCol ? (wv >= 0 ? '#63d48c' : '#f4a896') : 'var(--ink-subtle)',
                                fontWeight: isCol ? 700 : 400,
                              }}
                            >
                              {`${wv >= 0 ? '+' : ''}${wv.toFixed(2)}`}
                            </td>
                          );
                        })}
                        <td className="mono" style={{ color: t.prod >= 0 ? '#63d48c' : '#d4735e', fontWeight: 600 }}>
                          {`${t.prod >= 0 ? '+' : ''}${t.prod.toFixed(3)}`}
                        </td>
                      </tr>
                    ))}
                    <tr style={{ background: 'rgba(255,255,255,0.03)' }}>
                      <td colSpan={2} style={{ textAlign: 'left', color: 'var(--ink-muted)' }}>偏置 b_E（基础起评分）</td>
                      {PATCH_B_E.map((bv, c) => (
                        <td key={c} className="mono" style={{ color: c === selOutDim ? '#eab354' : 'var(--ink-subtle)', fontWeight: c === selOutDim ? 700 : 400 }}>
                          {`${bv >= 0 ? '+' : ''}${bv.toFixed(2)}`}
                        </td>
                      ))}
                      <td className="mono" style={{ color: '#eab354', fontWeight: 700 }}>
                        {`+${PATCH_B_E[selOutDim].toFixed(2)}`}
                      </td>
                    </tr>
                    <tr style={{ background: 'rgba(99,212,140,0.08)' }}>
                      <td colSpan={2} style={{ textAlign: 'left', color: '#63d48c', fontWeight: 700 }}>
                        输出 e_p（列之和 + 偏置）
                      </td>
                      {proj4.map((outVal, c) => (
                        <td key={c} className="mono" style={{ color: c === selOutDim ? '#63d48c' : 'var(--ink-muted)', fontWeight: c === selOutDim ? 700 : 400 }}>
                          {outVal.toFixed(3)}
                        </td>
                      ))}
                      <td className="mono" style={{ color: '#63d48c', fontWeight: 700 }}>
                        {`= ${proj4[selOutDim].toFixed(3)}`}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：单块翻译结果 e_p [1×4]"
            to="下一步要做：整图 16 块一次打包成矩阵 E"
          >
            真实 GPU 不会傻傻地用 <code>for</code> 循环算 16 次，而是把 16 块竖着摞成一张 <MathTex tex={String.raw`16\times 12`} /> 大表 <MathTex tex="X" />，共用同一张 <MathTex tex="W_E" /> 一次矩阵乘法全算完。
          </FormulaBridge>

          {/* Step 3: Batch matrix packing & Conv2d equivalence */}
          <FormulaStepCard
            step={3}
            total={4}
            title="整图打包成矩阵 E（等价于不重叠卷积）"
            tone="#63d48c"
            shapeTex={String.raw`E \in \mathbb{R}^{16\times 4}`}
            tex={String.raw`\begin{aligned}
E &= X W_E + \mathbf{1}_{16} b_E \\
[16\times 4] &= [16\times 12]\times[12\times 4] + [1\times 4]
\end{aligned}`}
            summary="16 块共用同一张权重表（12×4 + 4 = 52 个参数），保证左上角的橘色和右下角的橘色译成同一种“视觉语言”，一次矩阵乘法直接得到 16 行视觉单词矩阵 E。"
            liveStrip={
              <>
                <span style={{ color: '#63d48c', fontWeight: 600 }}>{`当前 P${selPatch} 的 4 维输出向量：`}</span>
                <MathTex
                  tex={String.raw`e_{P_{${selPatch}}} = \begin{bmatrix} ${proj4.map((v) => v.toFixed(2)).join(' & ')} \end{bmatrix}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="参数量 & 等价 Conv2d" title="为什么 16 块共用同一张 W_E？𝟏₁₆ 和 Conv2d 又是什么？" tone="#63d48c">
              <p>
                <strong><MathTex tex={String.raw`\mathbf{1}_{16}`} /> 是什么？</strong>它是一根竖着排了 16 个 <MathTex tex="1" /> 的列向量（形状 <MathTex tex={String.raw`16\times 1`} />），乘在行向量 <MathTex tex={String.raw`b_E\ [1\times 4]`} /> 前面，作用仅仅是把同一组偏置“复印 16 份”加到每一行上（代码里叫广播 Broadcast，<strong>不增加任何参数</strong>）。
              </p>
              <p>
                <strong>总参数只有 52 个：</strong><MathTex tex={String.raw`12\times 4\ (\text{权重}) + 4\ (\text{偏置 } b_E) = 52`} />。如果每块各配一张不同的表，参数会暴涨 16 倍，而且同一只橘猫挪到右边模型就不认识了。
              </p>
              <p>
                在 PyTorch 工程代码里，这整步“不重叠切块 + 摊平 + 乘 <MathTex tex="W_E" />”等价于一层步长等于核大小的卷积：
                <code>Conv2d(in=3, out=d, kernel_size=P, stride=P)</code>。它不是传统重叠滑窗提取局部纹理，只是为了 GPU 并行加速的一步写法。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：演示版 16×4 特征表（52 参）"
            to="下一步要做：映射到工业标准 ViT-B/16"
          >
            公式本身一字未变，只是把玩具图尺寸和特征宽度等比例放大，就立刻得到论文里的工业级 Patch Embedding 层。
          </FormulaBridge>

          {/* Step 4: Industrial Scale ViT-B/16 */}
          <FormulaStepCard
            step={4}
            total={4}
            title="等比例放大到工业版 ViT-B/16（224×224, P=16）"
            tone="#b497f8"
            shapeTex={String.raw`E_{\mathrm{base}} \in \mathbb{R}^{196\times 768}`}
            tex={String.raw`\begin{aligned}
[196\times 768] &= [196\times 768]\times[768\times 768] + [1\times 768] \\
\text{参数量} &= 768\times 768 + 768 = 590{,}592 \approx 591\text{K}
\end{aligned}`}
            summary="标准 224×224 图像按 16×16 切成 14×14 = 196 块，每块含 16×16×3 = 768 个 RGB 值；巧合的是特征宽度也选 D=768，所以工业版 W_E 正好是一张 768×768 方阵。"
            liveStrip={
              <>
                <span style={{ color: '#b497f8', fontWeight: 600 }}>尺寸对照：</span>
                <MathTex
                  tex={String.raw`\text{演示版 } 12\times 4\ (52\text{ 参}) \quad\longrightarrow\quad \text{ViT-B/16 } 768\times 768\ (590{,}592\text{ 参})`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="反直觉问答" title="为什么 W_E 的行数必须等于展平像素数，而列数可以随便选？" tone="#b497f8">
              <p>
                <strong>行数必须严格对齐输入长度：</strong>演示版每块有 <MathTex tex={String.raw`2\times 2\times 3 = 12`} /> 个数，所以 <MathTex tex="W_E" /> 必有 12 行；工业版每块有 <MathTex tex={String.raw`16\times 16\times 3 = 768`} /> 个数，所以必有 768 行。
              </p>
              <p>
                <strong>列数是工程师自由决定的特征宽度 <MathTex tex="D" />：</strong>演示版只挑 4 把尺子（暖红 / 绿亮 / 明暗 / 冷蓝）；ViT-B/16 选 768、ViT-L/16 选 1024、ViT-H/14 选 1280，宽度越宽能同时记录的视觉属性越丰富。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      {/* Scaling comparison: demo vs real ViT-B/16 */}
      <div className="vlm-kpi-grid" style={{ marginTop: 12 }}>
        <div className="vlm-kpi">
          <div className="vlm-kpi-label">{engView === 'demo' ? '演示版 Patch 数' : 'ViT-B/16 Patch 数'}</div>
          <div className="vlm-kpi-val">{engView === 'demo' ? demoStats.numPatches : baseStats.numPatches}</div>
        </div>
        <div className="vlm-kpi">
          <div className="vlm-kpi-label">单块展平像素维</div>
          <div className="vlm-kpi-val">{engView === 'demo' ? `${demoStats.patchDim} (2×2×3)` : `${baseStats.patchDim} (16×16×3)`}</div>
        </div>
        <div className="vlm-kpi">
          <div className="vlm-kpi-label">权重表 W_E 形状</div>
          <div className="vlm-kpi-val">{engView === 'demo' ? '12 × 4 (52 参)' : '768 × 768 (591K)'}</div>
        </div>
      </div>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">为什么要切块，不把每颗像素当 1 个词？</div>
          一张标准 <code>224×224</code> 照片有 <strong>50,176 颗像素</strong>；如果直接算像素两两注意力，计算量是 <code>50,176² ≈ 25 亿</code> 格！切成 <code>16×16</code> 方块后瞬间只剩 <strong>196 个视觉单词（Patch）</strong>，算力骤降 <strong>65,000 倍</strong>。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">偏置 b_E 是干嘛的？</div>
          就像称重前先调一下秤的零点，给每一列特征加一个固定基础偏移（<code>+0.05 / -0.02 / +0.03 / +0.01</code>），即使整块像素全为 0 也能给出合理起点。
        </div>
      </div>
    </div>
  );
}
