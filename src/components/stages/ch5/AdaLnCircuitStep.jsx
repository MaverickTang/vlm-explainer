import { useMemo, useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import DitFormulaLadder from './DitFormulaLadder.jsx';
import ditData from '../../../data/trained/ch5_dit_flow.json';
import { layerNormVec, runCh5AdaLn } from '../../../utils/demoInference.js';

const H_IN = [0.8, -0.4, 1.2, -0.6];
const MICRO_LABELS = [
  '① 输入 h_in',
  '② LN 拉齐尺度',
  '③ ×(1+γ)+β 调音',
  '④ Self-Attn',
  '⑤ ×α 汇入主路',
];

function fmtVec(v) {
  return `[${v.map((x) => x.toFixed(2)).join(', ')}]`;
}

export default function AdaLnCircuitStep({ tNorm, setTNorm, zeroInit, setZeroInit }) {
  const [micro, setMicro] = useState(4);
  const adaln = useMemo(() => runCh5AdaLn(ditData.adalnDemo, tNorm, zeroInit), [tNorm, zeroInit]);

  const hLn = useMemo(() => layerNormVec(H_IN), []);
  const hMod = useMemo(() => hLn.map((v, i) => (1 + adaln.gamma[i]) * v + adaln.beta[i]), [hLn, adaln]);
  const hAttn = useMemo(
    () => [
      0.5 * hMod[0] + 0.5 * hMod[2],
      0.4 * hMod[1] - 0.3 * hMod[3],
      0.5 * hMod[2] + 0.2 * hMod[0],
      0.6 * hMod[3] + 0.3 * hMod[1],
    ],
    [hMod],
  );
  const hGated = useMemo(() => hAttn.map((v, i) => adaln.alpha[i] * v), [hAttn, adaln]);
  const hOut = useMemo(() => H_IN.map((v, i) => v + hGated[i]), [hGated]);

  const activeVecs = [H_IN, hLn, hMod, hAttn, hOut];
  const isIdentity = hOut.every((v, i) => Math.abs(v - H_IN[i]) < 1e-4);

  return (
    <div>
      <DitFormulaLadder activeStage={2} />

      <div className="editorial-callout" style={{ marginBottom: 12 }}>
        <strong>痛点引子：</strong>
        现在 1024 块潜空间 Patch 全排进了一个标准 Transformer，但我们得把<strong>“当前噪声还剩多少（t）”</strong>和<strong>“要画什么字”</strong>同时告诉每一层！
        <strong>adaLN-Zero（零初始化自适应层归一化）</strong>的办法像调音台：拿一个小网络把 <code>t</code> 变出 3 颗旋钮——<code>γ</code>（调音量/缩放）、<code>β</code>（调高低/平移）、<code>α</code>（总开关），直接旋拧每层的输出。
      </div>

      <div className="panel-box">
        <div className="vlm-slider-row" style={{ marginBottom: 10 }}>
          <span className="mono">{`时间步 t = ${tNorm.toFixed(2)}`}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={tNorm}
            onChange={(e) => {
              if (zeroInit) setZeroInit(false); // Auto-switch to live mode if user drags!
              setTNorm(Number(e.target.value));
            }}
          />
          <button type="button" className={`seg-btn ${zeroInit ? 'active' : ''}`} onClick={() => setZeroInit((z) => !z)}>
            {zeroInit ? '✓ 第 0 步初始化 (α=0)' : '点此验算第 0 步 (α=0)'}
          </button>
        </div>

        <div className="sub-toolbar" style={{ marginBottom: 10 }}>
          {MICRO_LABELS.map((lbl, i) => (
            <button key={lbl} type="button" className={`locator-chip ${micro === i ? 'active' : ''}`} onClick={() => setMicro(i)}>
              {lbl}
            </button>
          ))}
        </div>

        <div className="svg-wrap wide-scroll">
          <svg viewBox="0 0 740 198" role="img" aria-label="DiT Block adaLN-Zero 残差旁路电路图">
            {/* Time conditioning MLP (bottom left) */}
            <rect x="20" y="138" width="248" height="48" fill="#1d1826" stroke="#b497f8" />
            <text x="144" y="158" textAnchor="middle" fill="#b497f8" fontSize="9.6" fontFamily="monospace">{`t=${tNorm.toFixed(2)} + 文本 → 小 MLP 吐 3 旋钮`}</text>
            <text x="144" y="175" textAnchor="middle" fill="#f2efe9" fontSize="9" fontFamily="monospace">
              {`γ₀=${adaln.gamma[0].toFixed(2)} · β₀=${adaln.beta[0].toFixed(2)} · α₀=${adaln.alpha[0].toFixed(2)}`}
            </text>
            {/* Dashed knob wires from bottom MLP to Modulation & Alpha Gate */}
            <path d="M268,154 L288,154 L288,118" fill="none" stroke="#b497f8" strokeWidth="1.5" strokeDasharray="3 2" />
            <path d="M268,168 L544,168 L544,118" fill="none" stroke="#eab354" strokeWidth="1.5" strokeDasharray="3 2" />

            {/* TRUE RESIDUAL BYPASS ARC cleanly routed ABOVE all circuit blocks! */}
            <path
              d="M 88 90 L 88 26 L 642 26 L 642 74"
              fill="none"
              stroke="#63d48c"
              strokeWidth="2.5"
            />
            <rect x="276" y="14" width="206" height="20" rx="3" fill="#0b0b0c" stroke="#63d48c" strokeWidth="1" />
            <text x="379" y="27.5" textAnchor="middle" fill="#63d48c" fontSize="9.2" fontFamily="monospace">
              残差直通高速路 +h_in（绕开主干直达终点!）
            </text>

            {/* Input stem */}
            <line x1="20" y1="90" x2="210" y2="90" stroke="#63d48c" strokeWidth="2.2" />
            <text x="48" y="81" textAnchor="middle" fill="#63d48c" fontSize="9.2" fontFamily="monospace">h_in</text>
            <circle cx="88" cy="90" r="3.6" fill="#63d48c" />

            {/* Main branch blocks (no green line slicing through them!) */}
            <rect x="210" y="62" width="152" height="56" fill={micro === 1 || micro === 2 ? '#1e1928' : '#0b0b0c'} stroke="#b497f8" strokeWidth={micro === 1 || micro === 2 ? 2.2 : 1.1} />
            <text x="286" y="86" textAnchor="middle" fill="#f2efe9" fontSize="10.2">LN → ×(1+γ)+β</text>
            <text x="286" y="104" textAnchor="middle" fill="#b497f8" fontSize="8.8" fontFamily="monospace">{`[0]=${hMod[0].toFixed(2)}`}</text>
            <line x1="362" y1="90" x2="380" y2="90" stroke="rgba(255,255,255,0.45)" strokeWidth="1.6" />

            <rect x="380" y="62" width="96" height="56" fill={micro === 3 ? '#141d29' : '#0b0b0c'} stroke="#7ab3f8" strokeWidth={micro === 3 ? 2.2 : 1.1} />
            <text x="428" y="86" textAnchor="middle" fill="#7ab3f8" fontSize="10.2">Self-Attn</text>
            <text x="428" y="104" textAnchor="middle" fill="#a19f9a" fontSize="8.8" fontFamily="monospace">{`[0]=${hAttn[0].toFixed(2)}`}</text>
            <line x1="476" y1="90" x2="494" y2="90" stroke="rgba(255,255,255,0.45)" strokeWidth="1.6" />

            <rect x="494" y="62" width="102" height="56" fill={zeroInit ? '#131c16' : micro === 4 ? '#221a14' : '#0b0b0c'} stroke="#eab354" strokeWidth={micro === 4 ? 2.2 : 1.3} />
            <text x="545" y="86" textAnchor="middle" fill="#eab354" fontSize="10.5" fontFamily="monospace">{`× α (${adaln.alpha[0].toFixed(2)})`}</text>
            <text x="545" y="104" textAnchor="middle" fill="#a19f9a" fontSize="8.5">{zeroInit ? '整支静音 = 0' : `混入=${hGated[0].toFixed(2)}`}</text>
            <line x1="596" y1="90" x2="626" y2="90" stroke="rgba(255,255,255,0.45)" strokeWidth="1.6" />

            {/* Sum node + output */}
            <circle cx="642" cy="90" r="16" fill="#0b0b0c" stroke="#63d48c" strokeWidth="2" />
            <text x="642" y="95" textAnchor="middle" fill="#63d48c" fontSize="14">+</text>
            <line x1="658" y1="90" x2="720" y2="90" stroke="#63d48c" strokeWidth="2.2" />
            <text x="692" y="80" textAnchor="middle" fill="#63d48c" fontSize="9.5" fontFamily="monospace">h_out</text>
          </svg>
        </div>

        {/* Live 4D arithmetic verification table */}
        <div style={{ marginTop: 10, padding: 10, background: '#0b0b0c', border: `1px solid ${isIdentity ? 'var(--ok-border)' : 'var(--border)'}` }}>
          <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--ink-muted)', marginBottom: 6 }}>
            实时算账（跟踪同一条 4 维向量 <code>h_in</code> 走完 5 个节点）：
          </div>
          <div className="attn-matrix-scroll">
            <table className="vlm-compare-table" style={{ fontSize: '0.72rem' }}>
              <thead>
                <tr><th>节点</th><th>4 维真实数值</th><th>物理意义</th></tr>
              </thead>
              <tbody>
                {[
                  { i: 0, n: '① h_in', v: H_IN, d: '上一层送来的残差向量' },
                  { i: 1, n: '② LN(h_in)', v: hLn, d: '拉回均值=0、方差=1' },
                  { i: 2, n: '③ (1+γ)·LN+β', v: hMod, d: '按时间步 t 动态缩放平移' },
                  { i: 3, n: '④ Self-Attn', v: hAttn, d: '全局互看后的候选更新量' },
                  { i: 4, n: '⑤ h_in + α·Attn', v: hOut, d: isIdentity ? '✅ 严格等于 h_in（恒等直通！）' : '已按时间步门控混入主路' },
                ].map((row) => (
                  <tr key={row.n} className={micro === row.i ? 'is-focus' : ''}>
                    <td className="mono" style={{ fontWeight: micro === row.i ? 700 : 400 }}>{row.n}</td>
                    <td className="mono" style={{ color: row.i === 4 && isIdentity ? '#52d1a0' : '#f2efe9' }}>{fmtVec(activeVecs[row.i])}</td>
                    <td style={{ color: row.i === 4 && isIdentity ? '#52d1a0' : 'var(--ink-muted)' }}>{row.d}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <MathDeepDive
        title="逐步数学式解析：6 旋钮生成 → 双子层调制 → 零初始化恒等证明"
        badge="(γ₁,β₁,α₁,γ₂,β₂,α₂) = MLP(t+c)"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            全貌总式：
            <MathTex tex={String.raw`h_{\text{out}} = h' + \alpha_2 \odot \operatorname{MLP}\!\big((1+\gamma_2)\odot\operatorname{LN}(h')+\beta_2\big)`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            拖动时间步滑块 t 或切换第 0 步 α=0，可同步验算下面第 0 维实算条。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={3}
            title="从时间步与文本条件生成 6 颗调音旋钮"
            tone="#b497f8"
            shapeTex={String.raw`(\gamma,\beta,\alpha) \in \mathbb{R}^{6D}`}
            tex={String.raw`\begin{aligned}
(\gamma_1, \beta_1, \alpha_1,\; \gamma_2, \beta_2, \alpha_2)
  &= \operatorname{Linear}\!\big(\operatorname{SiLU}(t_{\text{emb}} + c_{\text{emb}})\big)
\end{aligned}`}
            summary="把当前去噪时刻 t 与类别/文本条件向量相加，经过 SiLU 激活与一层线性投影，一次性切出 6 份 D 维向量，分别管注意力子层（下标 1）和 MLP 子层（下标 2）的缩放、平移与残差门控。"
            liveStrip={
              <>
                <span style={{ color: '#b497f8', fontWeight: 600 }}>{`当前 t = ${tNorm.toFixed(2)}${zeroInit ? '（零初始化）' : ''}：`}</span>
                <MathTex tex={String.raw`\gamma_0 = ${adaln.gamma[0].toFixed(2)},\quad \beta_0 = ${adaln.beta[0].toFixed(2)},\quad \alpha_0 = ${adaln.alpha[0].toFixed(2)}`} />
              </>
            }
          >
            <FormulaDetailFold tag="参数揭秘 & 算力优势" title="为什么这一个 Linear 竟吃掉 DiT-XL/2 总参数的 33.1%？" tone="#b497f8">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#eab354' }}>
                    参数揭秘：223.1M 参（占 33.07%）
                  </div>
                  每层 1 个 <code>Linear(1152→6912)</code> 就占 <code>7.97M</code> 参，28 层合计 <strong>223.1M 参</strong>——比全部自注意力权重（148.8M）还多！
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    为何不把 t 当成 Token 拼进序列？
                  </div>
                  拼 Token 会让每层注意力矩阵多算一行一列；而 adaLN-Zero 只在通道维做逐元素乘加（<code>O(N·D)</code>），算力极省且实验 <code>FID</code> 最优。
                </div>
              </div>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：6 颗 D 维动态旋钮"
            to="下一步要做：逐元素旋拧注意力与 MLP 两个子层"
          >
            旋钮已经根据当前噪声进度 <MathTex tex="t" /> 调好位置。下一步用 <MathTex tex={String.raw`\odot`} />（逐元素相乘）把它们接到 LayerNorm 之后与残差汇合点之前。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={3}
            title="双子层 adaLN 调制与残差门控"
            tone="#7ab3f8"
            shapeTex={String.raw`h,\, h',\, h_{\text{out}} \in \mathbb{R}^{N\times D}`}
            tex={String.raw`\begin{aligned}
h' &= h + \alpha_1 \odot \operatorname{MSA}\!\big((1+\gamma_1)\odot\operatorname{LN}(h) + \beta_1\big) \\
h_{\text{out}} &= h' + \alpha_2 \odot \operatorname{MLP}\!\big((1+\gamma_2)\odot\operatorname{LN}(h') + \beta_2\big)
\end{aligned}`}
            summary="先把主路特征 LN 拉齐均值与方差，再用 (1+γ) 缩放、+β 平移后送入自注意力 / MLP 计算候选更新量，最后乘上总开关 α 才加回残差高速路。"
            liveStrip={
              <>
                <span style={{ color: '#7ab3f8', fontWeight: 600 }}>第 0 维实算：</span>
                <MathTex tex={String.raw`${H_IN[0].toFixed(2)} \xrightarrow{\text{LN}} ${hLn[0].toFixed(3)} \xrightarrow{\text{mod}} ${hMod[0].toFixed(3)} \xrightarrow{\text{Attn}} ${hAttn[0].toFixed(3)} \xrightarrow{\times\alpha_0} ${hGated[0].toFixed(3)}`} />
              </>
            }
          >
            <FormulaDetailFold tag="关键设计细节" title="为什么要写 (1 + γ) 而不是直接写 γ · LN(h)？" tone="#7ab3f8">
              <p>
                <strong>反直觉关键：</strong>如果直接写 <MathTex tex={String.raw`\gamma \odot \operatorname{LN}(h)`} />，当第 0 步把投影层权重全部置 0（<MathTex tex="\gamma = 0" />）时，特征会被 <MathTex tex={String.raw`\times 0`} /> 彻底清空，自注意力连初始信号都收不到！
              </p>
              <p>
                改写成 <MathTex tex={String.raw`(1 + \gamma) \odot \operatorname{LN}(h)`} /> 后，当 <MathTex tex="\gamma = 0" /> 时恰好有 <MathTex tex="1 + 0 = 1" />，让归一化后的特征原样保留进入主干。符号 <MathTex tex={String.raw`\odot`} /> 表示按通道逐元素相乘（Hadamard 积）。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：完整残差更新方程"
            to="下一步验证：为什么 α = 0 让 28 层深网稳如老狗？"
          >
            如果 28 层网络在第 0 步随机吐出噪声更新量，信号经过 28 层叠加会迅速炸裂。看看把输出投影层全置 0 后，公式会发生什么魔法坍缩。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={3}
            title="零初始化恒等直通证明（Identity Start）"
            tone="#63d48c"
            shapeTex={String.raw`h_{\text{out}} = h`}
            tex={String.raw`\begin{aligned}
W_{\text{mod}} = 0,\ b_{\text{mod}} = 0 &\implies \gamma = \beta = \alpha = 0 \\
&\implies h_{\text{out}} = h + 0 \odot \operatorname{Attn}(\cdot) = h
\end{aligned}`}
            summary="训练第 0 步把 6 旋钮 Linear 层的权重与偏置全置 0，所有 α 归零，28 层 DiT 在起步瞬间退化成一条无损恒等高速公路，反向传播梯度直达最底层。"
            liveStrip={
              <>
                <span style={{ color: isIdentity ? '#63d48c' : '#eab354', fontWeight: 600 }}>
                  {isIdentity ? '✅ 严格恒等验算通过：' : '动态调音中：'}
                </span>
                <MathTex
                  tex={String.raw`h_{\text{out}}[0] = ${H_IN[0].toFixed(2)} + (${adaln.alpha[0].toFixed(2)} \times ${hAttn[0].toFixed(3)}) = ${hOut[0].toFixed(3)}`}
                />
                {isIdentity && <strong style={{ color: '#63d48c', marginLeft: 6 }}>=== h_in[0]</strong>}
              </>
            }
          >
            <FormulaDetailFold tag="实时手算 & 4D 对照" title="展开当前 t 下第 0 维从 h_in 到 h_out 的完整代入算式" tone="#63d48c">
              <MathTex
                display
                tex={String.raw`\begin{aligned}
\text{mod}[0] &= (1 + ${adaln.gamma[0].toFixed(2)}) \times (${hLn[0].toFixed(3)}) + (${adaln.beta[0].toFixed(2)}) = ${hMod[0].toFixed(3)} \\
h_{\text{out}}[0] &= ${H_IN[0].toFixed(2)} + (${adaln.alpha[0].toFixed(2)}) \times (${hAttn[0].toFixed(3)}) = ${hOut[0].toFixed(3)}
\end{aligned}`}
              />
              <p>
                随训练推进，优化器从 <MathTex tex="0" /> 开始慢慢把各层的 <MathTex tex="\alpha_1, \alpha_2" /> 拧开——先学最容易的全局轮廓，再逐层打开精细纹理，彻底避开深层扩散网络早期梯度震荡。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">为什么要把 α 在第 0 步初始化成 0？</div>
          试着点右上角「点此验算第 0 步 (α=0)」：公式立刻退化成 <code>h_out = h_in + 0 = h_in</code>！刚起步时 28 层网络不会把随机噪音层层放大，就像一条畅通无阻的高速公路，训练稳定度飙升。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">为什么比老式拼接更省算力？</div>
          把时间步 <code>t</code> 当成普通 Token 塞进序列，每层都要多算一遍注意力矩阵；而 adaLN-Zero 只用 3 颗轻量旋钮直接拧，算力更省、画质指标（论文里常用 <code>FID</code>，分数越低越像真照片）也是最好的。
        </div>
      </div>
    </div>
  );
}
