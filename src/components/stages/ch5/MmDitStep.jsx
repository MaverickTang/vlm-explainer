import { useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import DitFormulaLadder from './DitFormulaLadder.jsx';

const TOKS = ['图1', '图2', '图3', '文:红', '文:猫'];

// Realistic illustrative weights comparing 1-way Cross-Attention vs bidirectional MM-DiT
const MM_WEIGHTS = [
  [0.34, 0.22, 0.16, 0.12, 0.16],
  [0.18, 0.36, 0.18, 0.10, 0.18],
  [0.12, 0.20, 0.38, 0.20, 0.10],
  [0.24, 0.12, 0.26, 0.28, 0.10], // Text "红" ALSO attends back to image patches!
  [0.22, 0.28, 0.12, 0.14, 0.24], // Text "猫" ALSO attends back to image patches!
];

const CROSS_WEIGHTS = [
  [0.35, 0.20, 0.15, 0.14, 0.16],
  [0.18, 0.38, 0.18, 0.10, 0.16],
  [0.14, 0.18, 0.40, 0.18, 0.10],
  [0.0, 0.0, 0.0, 0.65, 0.35], // Text frozen / cannot see image!
  [0.0, 0.0, 0.0, 0.38, 0.62],
];

export default function MmDitStep() {
  const [arch, setArch] = useState('mmdit'); // 'cross' | 'mmdit'
  const matrix = arch === 'mmdit' ? MM_WEIGHTS : CROSS_WEIGHTS;

  return (
    <div>
      <DitFormulaLadder activeStage={4} />

      <div className="editorial-callout" style={{ marginBottom: 12 }}>
        <strong>画画时怎么让文字和画面“边画边商量”？</strong>
        老一代 SD1.5 用的是<strong>单向 Cross-Attention</strong>：文字像站在台上的导演，从头到尾只会喊口令，看不见画布长啥样；
        <strong>SD3 / Flux 的 MM-DiT（多模态双流 DiT）</strong>把图像和文字拼成一条队伍做<strong>联合双向注意力</strong>——文字也能反过来看画布实时微调语义，写英文海报拼写准确率大幅飞跃！
      </div>

      <div className="panel-box">
        <div className="sub-toolbar" style={{ marginBottom: 10 }}>
          <button type="button" className={`seg-btn ${arch === 'cross' ? 'active' : ''}`} onClick={() => setArch('cross')}>
            老式：单向 Cross-Attention（文看不到图）
          </button>
          <button type="button" className={`seg-btn ${arch === 'mmdit' ? 'active' : ''}`} onClick={() => setArch('mmdit')}>
            新式：MM-DiT 联合注意力（图文互看!）
          </button>
        </div>

        <div className="stage-grid-2" style={{ alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div className="mono" style={{ fontSize: '0.68rem', color: 'var(--ink-muted)', marginBottom: 6 }}>
              5×5 注意力矩阵（行=谁在看，列=看谁）
            </div>
            <div className="attn-matrix-scroll">
              <div style={{ display: 'inline-grid', gridTemplateColumns: '48px repeat(5, 44px)', gap: 3 }}>
                <span />
                {TOKS.map((t, j) => (
                  <span key={t} className="mono" style={{ fontSize: '0.6rem', color: j < 3 ? '#7ab3f8' : '#eab354', textAlign: 'center' }}>{t}</span>
                ))}
                {matrix.map((row, r) => (
                  <div key={r} style={{ display: 'contents' }}>
                    <span className="mono" style={{ fontSize: '0.6rem', color: r < 3 ? '#7ab3f8' : '#eab354', alignSelf: 'center' }}>{TOKS[r]}</span>
                    {row.map((val, c) => {
                      const blocked = arch === 'cross' && r >= 3 && c < 3;
                      const isCrossZone = (r < 3 && c >= 3) || (r >= 3 && c < 3);
                      const bg = blocked
                        ? '#131316'
                        : isCrossZone
                          ? `rgba(99,212,140,${Math.min(0.92, val * 2.2).toFixed(2)})`
                          : `rgba(122,179,248,${Math.min(0.85, val * 1.6).toFixed(2)})`;
                      return (
                        <span
                          key={c}
                          className="mono"
                          style={{
                            height: 30,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '0.6rem',
                            background: bg,
                            color: blocked ? '#555450' : val > 0.25 ? '#0b0b0c' : '#f2efe9',
                            fontWeight: val > 0.25 ? 700 : 400,
                            border: blocked
                              ? '1px dashed rgba(212,115,94,0.45)'
                              : r >= 3 && c < 3
                                ? '1.5px solid #63d48c'
                                : '1px solid rgba(255,255,255,0.08)',
                          }}
                        >
                          {blocked ? '×' : `${Math.round(val * 100)}%`}
                        </span>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className={`insight-note ${arch === 'mmdit' ? 'ok' : 'hot'}`}>
              {arch === 'mmdit'
                ? '✅ 看左下角绿色亮框（文:红/文:猫 → 图1..3）：在 MM-DiT 里，文字 Token 也能盯着当前画出来的猫和背景一起更新！就像导演亲自蹲在画架旁边跟着改草稿。'
                : '⚠️ 看左下角虚线黑框（文 → 图 全打叉 ×）：老式单向引导下，文字从第 1 步到第 50 步一成不变，根本不知道画布左边已经挤不下了，所以常画错物体位置或拼错单词！'}
            </div>
            <div className="vlm-note-card">
              <div className="vlm-note-card-title">为什么要保留两套独立的线性层权重？</div>
              虽然图像和文字拼在一起互看（共享 Attention），但像素统计特征和语言语法差异太大——所以进出注意力前，MM-DiT 仍给图像和文字各自配了独立的投影和 FFN（双流权重），各说擅长的话、只在会议室握手交流。
            </div>
          </div>
        </div>
      </div>

      <MathDeepDive
        title="逐步数学式解析：单向 Cross-Attention → 双流独立投影 → MM-DiT 联合注意力"
        badge="SD3 / Flux Joint Attention"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            核心升级：
            <MathTex tex={String.raw`\operatorname{Softmax}\!\left(\frac{[Q_i;Q_t][K_i;K_t]^\top}{\sqrt{d}}\right)[V_i;V_t]`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            切换上方「老式单向 / 新式 MM-DiT」，观察矩阵左下角绿色反馈区的变化。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={3}
            title="旧方案：SD 1.5 单向 Cross-Attention"
            tone="#d4735e"
            shapeTex={String.raw`H_{\text{txt}} \text{ 全程冻结}`}
            tex={String.raw`\begin{aligned}
Q &= H_{\text{img}} W_Q,\quad K = H_{\text{txt}} W_K,\quad V = H_{\text{txt}} W_V \\
H'_{\text{img}} &= \operatorname{Softmax}\!\left(\frac{Q K^\top}{\sqrt{d}}\right) V
\end{aligned}`}
            summary="图像当 Query 去查文字的 Key 和 Value，但文字从来不拿图像当 Key/Value——从去噪第 1 步到最后一步，文本表示完全静止，看不见当前画布已经画成了什么样。"
            liveStrip={
              <>
                <span style={{ color: arch === 'cross' ? '#d4735e' : 'var(--ink-subtle)', fontWeight: 600 }}>
                  {arch === 'cross' ? '当前正处于旧方案：' : '对比旧方案：'}
                </span>
                矩阵左下角（文→图）严格为{' '}
                <MathTex tex="0" />
                ，文字 Token 只能自言自语。
              </>
            }
          >
            <FormulaDetailFold tag="痛点剖析" title="单向引导为什么总把英文单词拼错或摆错左右位置？" tone="#d4735e">
              <p>
                因为导演（文字）蒙着眼睛背台词：哪怕第 20 步画布左边已经挤满了红杯子、或者招牌字母少了一笔，文字向量 <MathTex tex={String.raw`H_{\text{txt}}`} /> 也没有通道感知画布反馈，更没法在中途协调各个词的布局权重。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="旧方案瓶颈：文字蒙眼、无法根据画布实时纠偏"
            to="MM-DiT 破局：先各自投影，再拼队握手"
          >
            想让图文互看，最直接的想法是拼成同一条序列跑自注意力；但像素特征和语言语法分布差得太远，直接共用同一套权重会互相拖后腿——因此先各自投影。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={3}
            title="双流独立投影（专属视觉权重 vs 专属语言权重）"
            tone="#eab354"
            shapeTex={String.raw`N = N_{\text{img}} + N_{\text{txt}}`}
            tex={String.raw`\begin{aligned}
(Q_i, K_i, V_i) &= H_{\text{img}}\, W_{\text{img}}^{QKV} \\
(Q_t, K_t, V_t) &= H_{\text{txt}}\, W_{\text{txt}}^{QKV}
\end{aligned}`}
            summary="图像流和文本流保留完全独立的 Q/K/V 线性投影权重（以及后续独立的 FFN 与 adaLN 旋钮），让两类模态各自用最擅长的坐标系准备查询与标签。"
            liveStrip={
              <>
                <span style={{ color: '#eab354', fontWeight: 600 }}>本页 5×5 示意：</span>
                <MathTex tex={String.raw`N_{\text{img}} = 3`} />
                （图1～图3）+{' '}
                <MathTex tex={String.raw`N_{\text{txt}} = 2`} />
                （文:红、文:猫）→ 拼接成{' '}
                <strong>5 个 Token</strong>
              </>
            }
          >
            <FormulaDetailFold tag="双流权重设计" title="既然最后要拼在一起算注意力，为何不共用一套 W_QKV？" tone="#eab354">
              <p>
                图像 Patch 的数值代表局部高频纹理与色彩分布，T5/CLIP 文本向量代表抽象语法与概念。MM-DiT 的实验证明：<strong>“分投影、合注意力”</strong>既允许跨模态在注意力会议室自由交换信息，又避免了强行共用参数导致的模态干扰。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：各自备好的 (Q_i, K_i, V_i) 与 (Q_t, K_t, V_t)"
            to="下一步要做：拼接双向互看 + 拆回两流各自更新"
          >
            两支队伍已经在同一维度空间准备好查询与标签，现在把它们沿序列维拼接 <MathTex tex="[Q_i; Q_t]" />，一次 Softmax 同时完成「图看图、图看文、文看文、文看图」四种交互！
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={3}
            title="拼接联合双向注意力与分流残差更新"
            tone="#63d48c"
            shapeTex={String.raw`A \in \mathbb{R}^{(N_i+N_t)\times(N_i+N_t)}`}
            tex={String.raw`\begin{aligned}
[O_i;\, O_t] &= \operatorname{Softmax}\!\left(\frac{[Q_i;Q_t][K_i;K_t]^\top}{\sqrt{d}}\right)[V_i;\,V_t] \\
H'_{\text{img}} &= H_{\text{img}} + \alpha_i \odot O_i W_{\text{img}}^O \\
H'_{\text{txt}} &= H_{\text{txt}} + \alpha_t \odot O_t W_{\text{txt}}^O
\end{aligned}`}
            summary="在完整 (Nᵢ+Nₜ)×(Nᵢ+Nₜ) 注意力矩阵里，左下角「文→图」通路正式打通；算完后沿序列维切回 Oᵢ 与 Oₜ，各自乘上专属输出投影与门控 α 写回对应主路。"
            liveStrip={
              <>
                <span style={{ color: arch === 'mmdit' ? '#63d48c' : '#d4735e', fontWeight: 600 }}>
                  {arch === 'mmdit' ? '✅ 当前已开启联合注意力：' : '⚠️ 当前左下角被封锁：'}
                </span>
                「文:红 → 图1」权重 ={' '}
                <strong>{`${Math.round(matrix[3][0] * 100)}%`}</strong>
                ，{'「文:猫 → 图2」权重 = '}
                <strong>{`${Math.round(matrix[4][1] * 100)}%`}</strong>
              </>
            }
          >
            <FormulaDetailFold tag="海报拼写飞跃原因" title="为什么打通左下角「文→图」能让海报英文写得这么准？" tone="#63d48c">
              <p>
                以本页矩阵为例，在 MM-DiT 模式下 <code>文:红</code> 把 <strong>24% + 12% + 26% = 62%</strong> 的注意力分给了画布上的 3 个图像块。当画布上某个字母正在成形时，文本流能实时回头确认“这个词写到第几个字母了”，从而显著减少 SD 1.5 常见的重复字母与“鬼画符”错字。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="panel-box" style={{ marginTop: 12 }}>
        <div className="panel-label">
          <span>单向 Cross-Attention vs MM-DiT 双流联合注意力对照表</span>
          <span className="mono" style={{ color: 'var(--ok-color)' }}>SD 3 / Flux 关键升级</span>
        </div>
        <div className="attn-matrix-scroll">
          <table className="vlm-compare-table" style={{ fontSize: '0.8rem' }}>
            <thead>
              <tr>
                <th>对比维度</th>
                <th style={{ color: '#d4735e' }}>单向 Cross-Attention（SD 1.5）</th>
                <th style={{ color: '#63d48c' }}>MM-DiT 双流联合（SD 3 / Flux）</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>文本特征是否更新</td>
                <td>否（文本编码全程冻结，只单向当 K/V）</td>
                <td>是（每层与图像一起演化更新）</td>
              </tr>
              <tr>
                <td>注意力矩阵左下角</td>
                <td>封锁（文无法回头看画布进度）</td>
                <td>打通（完整 (N_i+N_t)² 双向互看）</td>
              </tr>
              <tr>
                <td>权重配置方式</td>
                <td>独立 Cross-Attn 子层</td>
                <td>分投影（独立 QKV/FFN）+ 合注意力（共享 Softmax）</td>
              </tr>
              <tr>
                <td>复杂构图与写字能力</td>
                <td>长句易漏词、海报英文易错拼/重字</td>
                <td>显著改善多物体关系与准确英文排版</td>
              </tr>
              <tr>
                <td>代表模型</td>
                <td>SD 1.5 · SDXL · PixArt-α</td>
                <td>Stable Diffusion 3 · Flux.1</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">“分投影 + 合注意力”到底高明在哪？</div>
          图像特征和文字特征的统计分布差异很大，强行共用同一张 <code>W_QKV</code> 会互相打架；MM-DiT 让两支队伍各自用专属矩阵准备 <code>Q/K/V</code>，只在开会互看的 Softmax 阶段站进同一个大厅，既互通情报又不串台。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">从画照片迈向拍视频</div>
          静态图已经可以用纯 Transformer 双流画得很准了；下一节只要把 2D 潜特征网格再沿时间轴 <code>T</code> 叠起来切成 3D 立方体，同一个 DiT 架构就直接演进到 Sora 级视频生成！
        </div>
      </div>
    </div>
  );
}
