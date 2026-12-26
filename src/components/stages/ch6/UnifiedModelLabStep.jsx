import { useId, useMemo, useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import uniData from '../../../data/trained/ch6_unified.json';
import { runCh6UnifiedForward, softmax } from '../../../utils/demoInference.js';
import UnifiedFormulaLadder from './UnifiedFormulaLadder.jsx';

const TINY_LEDGER = [
  { name: 'emb', spec: '[26, 16]', count: 416, pct: '14.20%' },
  { name: 'pos', spec: '[1, 10, 16]', count: 160, pct: '5.46%' },
  { name: 'ln1 (w+b)', spec: '[16] + [16]', count: 32, pct: '1.09%' },
  { name: 'wq, wk, wv', spec: '3 × [16, 16]', count: 768, pct: '26.21%' },
  { name: 'wo (w+b)', spec: '[16, 16] + [16]', count: 272, pct: '9.28%' },
  { name: 'ln2 (w+b)', spec: '[16] + [16]', count: 32, pct: '1.09%' },
  { name: 'ff1 (w+b)', spec: '[24, 16] + [24]', count: 408, pct: '13.92%' },
  { name: 'ff2 (w+b)', spec: '[16, 24] + [16]', count: 400, pct: '13.65%' },
  { name: 'head (w+b)', spec: '[26, 16] + [26]', count: 442, pct: '15.09%' },
  { name: 'TinyUnified 总计', spec: 'L=1, d=16, d_ff=24, V=26', count: 2930, pct: '100.00%', focus: true },
];

function rgbStr(rgb) {
  return `rgb(${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v * 255)))).join(',')})`;
}

function topKProbs(logits, start, end, vocab) {
  const slice = logits.slice(start, end);
  const probs = softmax(slice);
  return probs
    .map((p, i) => ({ id: start + i, tok: vocab[start + i], prob: p }))
    .sort((a, b) => b.prob - a.prob)
    .slice(0, 3);
}

export default function UnifiedModelLabStep({ iconIdx, setIconIdx }) {
  const uid = useId().replace(/:/g, '');
  const arrowId = `${uid}-ar`;
  const [task, setTask] = useState('understand'); // 'understand' | 'generate'
  const [tokStep, setTokStep] = useState(0);

  const icon = uniData.icons[iconIdx] || uniData.icons[0];
  const maxSteps = task === 'understand' ? 2 : 4;
  const safeStep = Math.min(tokStep, maxSteps - 1);

  const trace = useMemo(() => {
    const out = [];
    if (task === 'understand') {
      const ctx = [16, ...icon.vqIds, 18]; // <看图> vq0..vq3 <答:>
      for (let i = 0; i < 2; i += 1) {
        const { logits, attn } = runCh6UnifiedForward(uniData.unified.weights, ctx);
        const last = logits[logits.length - 1];
        const lastAttn = attn[attn.length - 1];
        const top3 = topKProbs(last, 0, last.length, uniData.vocab);
        out.push({ ctx: [...ctx], picked: top3[0].id, pickedTok: top3[0].tok, top3, lastLogits: last, lastAttn });
        ctx.push(top3[0].id);
      }
    } else {
      const ctx = [17, icon.timeTok, icon.sceneTok, 19]; // <画图> 白天/黑夜 海面/雪山/沙漠 <开画>
      for (let i = 0; i < 4; i += 1) {
        const { logits, attn } = runCh6UnifiedForward(uniData.unified.weights, ctx);
        const last = logits[logits.length - 1];
        const lastAttn = attn[attn.length - 1];
        const top3 = topKProbs(last, 0, 16, uniData.vocab);
        out.push({ ctx: [...ctx], picked: top3[0].id, pickedTok: top3[0].tok, top3, lastLogits: last, lastAttn });
        ctx.push(top3[0].id);
      }
    }
    return out;
  }, [icon, task]);

  // Decode generated VQ IDs up to current step
  const genRgb = useMemo(() => {
    const cb16 = uniData.codebooks['16'];
    const g = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => [0.08, 0.08, 0.1]));
    if (task !== 'generate') return g;
    trace.slice(0, safeStep + 1).forEach((t, pi) => {
      const entry = cb16[t.picked];
      const pr = Math.floor(pi / 2);
      const pc = pi % 2;
      for (let dr = 0; dr < 2; dr += 1) {
        for (let dc = 0; dc < 2; dc += 1) {
          const base = (dr * 2 + dc) * 3;
          g[pr * 2 + dr][pc * 2 + dc] = [entry[base], entry[base + 1], entry[base + 2]];
        }
      }
    });
    return g;
  }, [task, trace, safeStep]);

  const active = trace[safeStep] || trace[0];
  const top1 = active.top3[0];
  const top2 = active.top3[1] || top1;
  const logit1 = active.lastLogits[top1.id];
  const logit2 = active.lastLogits[top2.id];
  const logitMargin = logit1 - logit2;

  let bestJ = 0;
  let maxW = -1;
  active.lastAttn.forEach((w, j) => {
    if (w > maxW) {
      maxW = w;
      bestJ = j;
    }
  });

  return (
    <div>
      <UnifiedFormulaLadder activeStage={2} />

      {/* Explicit single-backbone SVG */}
      <div className="panel-box" style={{ marginBottom: 12 }}>
        <div className="panel-label">
          <span>{`共享单骨干 TinyUnified（仅 ${uniData.metrics.unifiedParams} 参数 · 一套权重通吃看图和画图）`}</span>
          <span className="mono" style={{ color: 'var(--ok-color)' }}>看图 100% · 画图 100%</span>
        </div>
        <div className="svg-wrap wide-scroll">
          <svg viewBox="0 0 740 76" role="img" aria-label="单骨干统一 Transformer 结构">
            <defs>
              <marker id={arrowId} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                <path d="M0,0 L6,3 L0,6 z" fill="rgba(255,255,255,0.42)" />
              </marker>
            </defs>
            {[
              { x: 14, w: 162, t: '统一词表查向量', s: '26 词(色块+中文+口令)', c: '#eab354' },
              { x: 202, w: 186, t: '1 层因果 Transformer', s: '拉齐尺度 + 注意力 + 小网络', c: '#d4735e' },
              { x: 414, w: 142, t: '共享预测头', s: '输出 26 词原始打分', c: '#7ab3f8' },
              { x: 582, w: 144, t: task === 'understand' ? '写出中文描述' : '吐出 4 块 VQ 拼图', s: task === 'understand' ? '白天/黑夜 + 风景名' : '逐块查表拼出 4×4', c: '#52d1a0' },
            ].map((b, i, arr) => (
              <g key={b.t}>
                <rect x={b.x} y="12" width={b.w} height="52" fill="#131316" stroke={b.c} strokeWidth="1.2" />
                <text x={b.x + b.w / 2} y="34" textAnchor="middle" fill="#f2efe9" fontSize="10">{b.t}</text>
                <text x={b.x + b.w / 2} y="50" textAnchor="middle" fill={b.c} fontSize="8.3" fontFamily="monospace">{b.s}</text>
                {i < arr.length - 1 && (
                  <line x1={b.x + b.w} y1="38" x2={arr[i + 1].x - 2} y2="38" stroke="rgba(255,255,255,0.42)" markerEnd={`url(#${arrowId})`} />
                )}
              </g>
            ))}
          </svg>
        </div>
      </div>

      <div className="panel-box">
        <div className="sub-toolbar" style={{ alignItems: 'center' }}>
          <div className="mode-switch-pill">
            <button type="button" className={task === 'understand' ? 'active' : ''} onClick={() => { setTask('understand'); setTokStep(0); }}>
              任务 A：看图写字（图 → 文）
            </button>
            <button type="button" className={task === 'generate' ? 'active' : ''} onClick={() => { setTask('generate'); setTokStep(0); }}>
              任务 B：照字画图（文 → 图）
            </button>
          </div>
          {uniData.icons.map((ic, i) => (
            <button key={ic.id} type="button" className={`locator-chip ${iconIdx === i ? 'active' : ''}`} onClick={() => { setIconIdx(i); setTokStep(0); }}>
              {ic.name}
            </button>
          ))}
        </div>

        {/* Autoregressive stepper buttons */}
        <div className="sub-toolbar">
          <span className="mono" style={{ fontSize: 10.5, color: 'var(--ink-subtle)' }}>逐步吐出下一个词元：</span>
          {Array.from({ length: maxSteps }, (_, i) => (
            <button key={i} type="button" className={`seg-btn ${safeStep === i ? 'active' : ''}`} onClick={() => setTokStep(i)}>
              {`第 ${i + 1} 步 → ${trace[i].pickedTok}`}
            </button>
          ))}
        </div>

        <div className="stage-grid-2" style={{ alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
            {/* ALWAYS display the real 4x4 landscape picture in BOTH Understand & Generate modes! */}
            <div style={{ textAlign: 'center', flexShrink: 0 }}>
              <div className="mono" style={{ fontSize: 9.8, color: task === 'understand' ? '#eab354' : 'var(--ok-color)', marginBottom: 4 }}>
                {task === 'understand' ? `输入原图「${icon.name}」` : `逐块画出 (${safeStep + 1}/4)`}
              </div>
              <div
                style={{
                  display: 'inline-grid',
                  gridTemplateColumns: 'repeat(4, 23px)',
                  gap: 1,
                  padding: 4,
                  background: '#070708',
                  border: `1.5px solid ${task === 'understand' ? '#eab354' : 'var(--ok-border)'}`,
                }}
              >
                {(task === 'understand' ? icon.rgb : genRgb).flat().map((rgb, idx) => (
                  <span key={idx} style={{ width: 23, height: 23, background: rgbStr(rgb) }} />
                ))}
              </div>
            </div>

            <div style={{ flex: 1, minWidth: 160 }}>
              <div className="mono" style={{ fontSize: '0.68rem', color: 'var(--ink-muted)', marginBottom: 5 }}>
                {`第 ${safeStep + 1} 步喂进大脑的完整序列：`}
              </div>
              <div className="seq-token-strip" style={{ marginBottom: 8 }}>
                {active.ctx.map((id, i) => (
                  <span key={`${id}-${i}`} className={`seq-token-chip ${id >= 16 && id <= 19 ? 'cls' : id < 16 ? 'img' : 'txt'}`}>
                    {uniData.vocab[id]}
                  </span>
                ))}
                <span className="mono" style={{ color: 'var(--ink-subtle)' }}>→</span>
                <span className="seq-token-chip img active">{active.pickedTok}</span>
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', lineHeight: 1.6 }}>
                {task === 'understand'
                  ? <>左边这张 <code>4×4</code> 风景图先查字典变成 4 个编号，模型看完立刻用大白话答出「<strong>{trace[0].pickedTok}{trace[1].pickedTok}</strong>」！</>
                  : <>给出提示词「<strong>{icon.name}</strong>」，完全同一套权重就会一块一块吐出 4 个 VQ 编号，拼出对应的 <code>4×4</code> 昼夜风景画！</>}
              </div>
            </div>
          </div>

          {/* Live Top-3 Softmax probabilities */}
          <div style={{ background: '#0b0b0c', border: '1px solid var(--border)', padding: 12 }}>
            <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--accent)', marginBottom: 8 }}>
              {`真实候选概率 Top-3（第 ${safeStep + 1} 步）：`}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {active.top3.map((cand, rank) => (
                <div key={cand.id} className="vlm-bar-row" style={{ gridTemplateColumns: '84px 1fr 48px' }}>
                  <span className="mono" style={{ fontSize: '0.72rem', color: rank === 0 ? '#52d1a0' : 'var(--ink-muted)', fontWeight: rank === 0 ? 700 : 400 }}>
                    {`${rank === 0 ? '★ ' : ''}${cand.tok}`}
                  </span>
                  <div className="vlm-bar-track">
                    <div className="vlm-bar-fill" style={{ width: `${Math.round(cand.prob * 100)}%`, background: rank === 0 ? '#52d1a0' : '#7ab3f8' }} />
                  </div>
                  <span className="mono" style={{ fontSize: '0.72rem', textAlign: 'right', color: rank === 0 ? '#52d1a0' : 'var(--ink-muted)' }}>
                    {`${(cand.prob * 100).toFixed(1)}%`}
                  </span>
                </div>
              ))}
            </div>
            <div style={{ fontSize: '0.71rem', color: 'var(--ink-subtle)', marginTop: 10 }}>
              {task === 'understand'
                ? '从全部 26 个词（含 16 图像块 + 6 中文词 + 4 口令）里挑出最高分！'
                : '从 16 个图像色块字典原型里挑出最匹配的一块！'}
            </div>
          </div>
        </div>
      </div>

      <MathDeepDive
        title="逐步数学式解析：26 词统一词表自回归公式、当前步 Logit/注意力读数与 2,930 参数总账"
        badge="4 步公式链 + 参数账本"
      >
        <div className="formula-flow-intro">
          <span>
            统一目标：
            <MathTex tex={String.raw`\mathcal{L}_{\text{AR}} = -\frac{1}{T}\sum_t \log P_\theta(u_t \mid u_{<t})`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            切换任务、风景或生成步数可实时更新每张卡片的推理读数。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={4}
            title="统一词表拼接（三类符号住进同一本字典）"
            tone="#eab354"
            shapeTex={String.raw`|V_{\text{uni}}| = 26`}
            tex={String.raw`\begin{aligned}
V_{\text{uni}} &= V_{\text{img}}(0..15) \cup V_{\text{ctrl}}(16..19) \cup V_{\text{txt}}(20..25) \\
|V_{\text{uni}}| &= 16 + 4 + 6 = 26
\end{aligned}`}
            summary="把 16 个 VQ 图像色块、4 个任务控制口令（<看图>/<画图>/<答:>/<开画>）和 6 个中文词并排编进同一张 26 词词表，彻底消除模态隔阂。"
            liveStrip={
              <>
                <span style={{ color: '#eab354', fontWeight: 600 }}>{`当前任务 · ${task === 'understand' ? '看图写字' : '照字画图'}：`}</span>
                第 <code>{safeStep + 1}</code> 步序列长度 <MathTex tex={String.raw`L = ${active.ctx.length}`} />，
                末位词元已进入共享 16 维嵌入空间（<code>emb [26,16] = 416</code> 参）。
              </>
            }
          >
            <FormulaDetailFold tag="反直觉追问" title="同一套权重怎么知道现在该吐中文词还是该吐 VQ 图像块？" tone="#eab354">
              <p>
                关键就在开头的控制口令：<code>&lt;看图&gt; ... &lt;答:&gt;</code> vs <code>&lt;画图&gt; ... &lt;开画&gt;</code>。末位词元通过因果注意力读到前面的口令 Token，隐向量立刻被切进完全不同的输出子空间；在画图生成阶段，还会配合词表切片/约束解码（只对 <code>0..15</code> 的 VQ 图像块做 Softmax），确保吐出的每一格都能稳稳查字典拼回画面。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：26 词统一 ID 序列 u"
            to="下一步要做：查向量 + 叠位置 + 1 层因果注意力"
          >
            不论输入是色块编号还是汉字，现在都只是 0..25 的整数。下一步查嵌入表变成 16 维向量，加上位置门牌，再送进唯一的一层因果注意力互看。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={4}
            title="1 层因果 Pre-LN Transformer 注意力块"
            tone="#d4735e"
            shapeTex={String.raw`d = 16,\ \sqrt{d} = 4`}
            tex={String.raw`\begin{aligned}
H_0 &= E_{\text{tok}}[u] + E_{\text{pos}}[0..L-1] \\
H_1 &= H_0 + \operatorname{Attn}_{\text{causal}}\!\bigl(\operatorname{LN}_1(H_0)\bigr)
\end{aligned}`}
            summary="先做层归一化（Pre-LN）稳住数值，再算带因果掩码（j > i ⇒ −∞）的自注意力并加回残差——无论是看图还是画图，全都经过同一套注意力权重。"
            liveStrip={
              <>
                <span style={{ color: '#d4735e', fontWeight: 600 }}>实时注意力聚焦：</span>
                当前末位词元最关注序列第 <code>{bestJ}</code> 位「<strong>{uniData.vocab[active.ctx[bestJ]]}</strong>」（权重{' '}
                <strong>{(maxW * 100).toFixed(1)}%</strong>）。
              </>
            }
          >
            <FormulaDetailFold tag="缩放与掩码" title="这里的缩放因子 √d 与掩码规则是什么？" tone="#d4735e">
              <p>
                本实验维度 <MathTex tex="d = 16" />，因此点积缩放因子 <MathTex tex={String.raw`\sqrt{d} = 4`} />；因果掩码将所有未来位置 <MathTex tex="j > i" /> 设为 <MathTex tex={String.raw`-\infty`} />，确保逐词预测时不偷看答案。
              </p>
              <p>
                注意力子层参数量：<code>ln1 (32) + wq,wk,wv (768) + wo (272) = 1,072</code> 参。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：融进上下文的隐状态 H₁"
            to="下一步要做：逐位置经过前馈残差网络 H₂"
          >
            注意力负责“从前面的词元里搬运信息”，但还没对每个位置自己的向量做非线性加工。下一步过一层 16 → 24 → 16 的 ReLU 前馈网络。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={4}
            title="前馈残差网络（FFN）"
            tone="#7ab3f8"
            shapeTex={String.raw`16 \to 24 \to 16`}
            tex={String.raw`H_2 = H_1 + \operatorname{ReLU}\!\bigl(\operatorname{LN}_2(H_1)W_1 + b_1\bigr)W_2 + b_2`}
            summary="先把 16 维特征升维到 24 维做 ReLU 非线性筛选，再压回 16 维加回残差，负责记忆“白天海面对应哪几块蓝色 VQ”等映射规则。"
            liveStrip={
              <>
                <span style={{ color: '#7ab3f8', fontWeight: 600 }}>FFN 参数量：</span>
                <code>ln2 (32) + ff1 (408) + ff2 (400) = 840</code> 参（与注意力 <code>1,072</code> 合占 <code>1,912</code> 参）。
              </>
            }
          >
            <FormulaDetailFold tag="结构含义" title="为什么升维到 24 维再压回 16 维？" tone="#7ab3f8">
              <p>
                升维给 ReLU 留出更多线性组合通道来区分任务口令与场景特征；压回 16 维才能和输入 <MathTex tex="H_1" /> 直接相加构成残差通路，让梯度顺畅回传。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：末位隐藏状态 H₂[-1] ∈ ℝ¹⁶"
            to="下一步要做：投影回 26 词概率并算自回归损失"
          >
            整套计算走到最后一步：把末位 16 维向量映射回 26 词原始打分（logits），经 Softmax 选出概率最高的下一个词元——不管是中文词还是图像块！
          </FormulaBridge>

          <FormulaStepCard
            step={4}
            total={4}
            title="共享预测头与自回归损失"
            tone="#52d1a0"
            shapeTex={String.raw`\ell \in \mathbb{R}^{26}`}
            tex={String.raw`\begin{aligned}
\ell &= H_2[-1]W_{\text{head}} + b_{\text{head}}, \quad P(u_t{=}v \mid u_{<t}) = \frac{e^{\ell_v}}{\sum_j e^{\ell_j}} \\
\mathcal{L}_{\text{AR}} &= -\frac{1}{T}\sum_t \log P_\theta(u_t \mid u_{<t})
\end{aligned}`}
            summary="同一个 16×26 线性预测头 + 交叉熵损失同时监督看图问答与照字画图，实现真正意义上的统一 Next-Token 建模。"
            liveStrip={
              <>
                <span style={{ color: '#52d1a0', fontWeight: 600 }}>{`实时读数（第 ${safeStep + 1} 步）：`}</span>
                Top-1「<strong>{top1.tok}</strong>」logit <code>{logit1.toFixed(2)}</code>（<code>{(top1.prob * 100).toFixed(1)}%</code>）·
                Top-2「{top2.tok}」logit <code>{logit2.toFixed(2)}</code>（<code>{(top2.prob * 100).toFixed(1)}%</code>）·
                领先差 <MathTex tex={String.raw`\Delta\ell = ${logitMargin.toFixed(2)}`} />。
              </>
            }
          >
            <FormulaDetailFold tag="符号字典" title="ℓ_v、P(u_t=v|u_{<t}) 与约束解码怎么对应？" tone="#52d1a0">
              <p>
                <MathTex tex={String.raw`\ell_v`} /> 是预测头给第 <MathTex tex="v" /> 号词元的未归一化打分；在「看图写字」模式下分母覆盖全部 26 词，在「照字画图」模式下约束解码只在 <code>0..15</code> 这 16 个 VQ 图像块内做 Softmax 归一化。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>

        <div className="attn-matrix-scroll" style={{ marginTop: 14 }}>
          <table className="vlm-compare-table">
            <thead>
              <tr><th>TinyUnified 权重张量</th><th>形状</th><th>参数量</th><th>占比</th></tr>
            </thead>
            <tbody>
              {TINY_LEDGER.map((r) => (
                <tr key={r.name} className={r.focus ? 'is-focus' : ''}>
                  <td className="mono" style={{ color: r.focus ? '#eab354' : '#f2efe9', fontWeight: r.focus ? 700 : 400 }}>{r.name}</td>
                  <td className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>{r.spec}</td>
                  <td className="mono" style={{ color: r.focus ? '#52d1a0' : '#f2efe9', fontWeight: r.focus ? 700 : 400 }}>{r.count.toLocaleString()}</td>
                  <td className="mono">{r.pct}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ fontSize: '0.82rem', color: 'var(--ink-subtle)', lineHeight: 1.6, marginTop: 6 }}>
          注：外部静态 <code>K=16</code> K-Means 码本占 <code>16 × 12 = 192</code> 个浮点数，不计入上面 2,930 个可训练 Transformer 参数。
        </div>
      </MathDeepDive>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">真的没换模型权重吗？</div>
          真的没有！切换「看图写字」和「照字画图」，只是把开头的任务口令从 <code>&lt;看图&gt;</code> 换成了 <code>&lt;画图&gt;</code>，后面算的全是同一份 <code>ch6_unified.json</code> 参数！
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">为什么真实大模型还嫌纯 VQ 不够好？</div>
          让同一套编码器同时干“抽象认风景”和“保住每朵浪花像素”，两件事天生打架（还受字典大小限制易糊）——所以才催生了下一步的 <strong>Transfusion</strong> 与 <strong>Janus-Pro</strong> 两条改良路线。
        </div>
      </div>
    </div>
  );
}
