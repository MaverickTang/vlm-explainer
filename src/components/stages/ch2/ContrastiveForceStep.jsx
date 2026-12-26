import { useMemo } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import ClipFormulaLadder from './ClipFormulaLadder.jsx';
import PixelGrid from '../../PixelGrid.jsx';
import { SCENES } from '../../../data/scenes.js';

function norm2(p) {
  const l = Math.hypot(p[0], p[1]) || 1;
  return [p[0] / l, p[1] / l];
}
function cos2(a, b) {
  return a[0] * b[0] + a[1] * b[1];
}

const PHASE_PTS = [
  { ci: norm2([-0.68, 0.73]), ct: norm2([0.86, -0.5]), bi: norm2([-0.88, -0.47]), bt: norm2([0.81, 0.58]) },
  { ci: norm2([-0.79, 0.61]), ct: norm2([0.16, 0.99]), bi: norm2([-0.24, -0.97]), bt: norm2([0.94, -0.34]) },
  { ci: norm2([-0.72, 0.69]), ct: norm2([-0.64, 0.77]), bi: norm2([0.72, -0.69]), bt: norm2([0.64, -0.77]) },
];
const COLLAPSE_PT = norm2([0.7, 0.71]);

export default function ContrastiveForceStep({ forcePhase, setForcePhase }) {
  const isCollapse = forcePhase === 3;
  const pts = isCollapse
    ? { ci: COLLAPSE_PT, ct: COLLAPSE_PT, bi: COLLAPSE_PT, bt: COLLAPSE_PT }
    : PHASE_PTS[forcePhase];

  const scores = useMemo(() => ({
    cc: cos2(pts.ci, pts.ct),
    cb: cos2(pts.ci, pts.bt),
    bc: cos2(pts.bi, pts.ct),
    bb: cos2(pts.bi, pts.bt),
  }), [pts]);

  const ox = 132;
  const oy = 104;
  const r = 74;
  const P = (v) => [ox + v[0] * r, oy - v[1] * r];
  const pCi = P(pts.ci);
  const pCt = P(pts.ct);
  const pBi = P(pts.bi);
  const pBt = P(pts.bt);

  const avgPos = (scores.cc + scores.bb) / 2;
  const avgNeg = (scores.cb + scores.bc) / 2;

  // Live 2-way symmetric InfoNCE (with s = 10) vs naive cosine-only loss (no negatives)
  const tempS = 10;
  const pCat = Math.exp(tempS * scores.cc) / (Math.exp(tempS * scores.cc) + Math.exp(tempS * scores.cb));
  const pCup = Math.exp(tempS * scores.bb) / (Math.exp(tempS * scores.bc) + Math.exp(tempS * scores.bb));
  const pCatT = Math.exp(tempS * scores.cc) / (Math.exp(tempS * scores.cc) + Math.exp(tempS * scores.bc));
  const pCupT = Math.exp(tempS * scores.bb) / (Math.exp(tempS * scores.cb) + Math.exp(tempS * scores.bb));
  const infoNceI2t = 0.5 * (-Math.log(Math.max(1e-12, pCat)) - Math.log(Math.max(1e-12, pCup)));
  const infoNceT2i = 0.5 * (-Math.log(Math.max(1e-12, pCatT)) - Math.log(Math.max(1e-12, pCupT)));
  const infoNce = 0.5 * (infoNceI2t + infoNceT2i);
  const naiveLoss = 1 - avgPos;

  return (
    <div>
      <ClipFormulaLadder activeStage={2} />

      <div className="sub-toolbar" style={{ marginBottom: 10, alignItems: 'center' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginRight: 6 }}>
          <PixelGrid grid={SCENES[0].grid8} size="xs" />
          <span className="mono" style={{ fontSize: 10.5, color: '#eab354' }}>猫图 ●</span>
        </div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginRight: 10 }}>
          <PixelGrid grid={SCENES[2].grid8} size="xs" />
          <span className="mono" style={{ fontSize: 10.5, color: '#7ab3f8' }}>杯图 ●</span>
        </div>
        {['① 随机出发', '② 加拉近+推远力', '③ 各归其位'].map((lbl, i) => (
          <button key={lbl} type="button" className={`seg-btn ${forcePhase === i ? 'active' : ''}`} onClick={() => setForcePhase(i)}>
            {lbl}
          </button>
        ))}
        <button
          type="button"
          className={`seg-btn ${isCollapse ? 'active' : ''}`}
          style={{ borderColor: isCollapse ? '#d4735e' : 'rgba(212,115,94,0.5)', color: isCollapse ? '#f2efe9' : '#d4735e', background: isCollapse ? 'rgba(212,115,94,0.28)' : undefined }}
          onClick={() => setForcePhase(3)}
        >
          关掉负样本推远力（看坍缩！）
        </button>
      </div>

      <div className="stage-grid-2">
        <div className="panel-box">
          <div className="panel-label"><span>只有 2 对样本的单位圆力学实验（● 图 / △ 文）</span></div>
          <div className="svg-wrap">
            <svg viewBox="0 0 264 210" role="img" aria-label="2 对样本对比学习力学图">
              <circle cx={ox} cy={oy} r={r} fill="none" stroke="rgba(255,255,255,0.18)" strokeDasharray="3 3" />
              <line x1="40" y1={oy} x2="224" y2={oy} stroke="rgba(255,255,255,0.08)" />
              <line x1={ox} y1="16" x2={ox} y2="192" stroke="rgba(255,255,255,0.08)" />

              {forcePhase === 1 && (
                <>
                  <line x1={pCi[0]} y1={pCi[1]} x2={pCt[0]} y2={pCt[1]} stroke="#63d48c" strokeWidth="2.3" strokeDasharray="4 2" />
                  <line x1={pBi[0]} y1={pBi[1]} x2={pBt[0]} y2={pBt[1]} stroke="#63d48c" strokeWidth="2.3" strokeDasharray="4 2" />
                  <line x1={pCi[0]} y1={pCi[1]} x2={pBt[0]} y2={pBt[1]} stroke="#d4735e" strokeWidth="1.6" opacity="0.7" />
                  <line x1={pBi[0]} y1={pBi[1]} x2={pCt[0]} y2={pCt[1]} stroke="#d4735e" strokeWidth="1.6" opacity="0.7" />
                </>
              )}

              {isCollapse ? (
                <g>
                  <circle cx={pCi[0]} cy={pCi[1]} r="16" fill="rgba(212,115,94,0.22)" stroke="#d4735e" strokeWidth="1.4" strokeDasharray="3 2" />
                  <circle cx={pCi[0]} cy={pCi[1]} r="6.5" fill="#d4735e" />
                  <text x={pCi[0] - 46} y={pCi[1] - 24} fill="#d4735e" fontSize="9.5" fontFamily="monospace">4个点全挤死在这里！</text>
                  <text x={pCi[0] - 32} y={pCi[1] + 30} fill="#a19f9a" fontSize="8.8" fontFamily="monospace">猫图=猫文=杯图=杯文</text>
                </g>
              ) : (
                <g>
                  <circle cx={pCi[0]} cy={pCi[1]} r="6" fill="#eab354" />
                  <text x={pCi[0] - 18} y={pCi[1] - 10} fill="#eab354" fontSize="9.5">猫图</text>

                  <polygon points={`${pCt[0]},${pCt[1] - 6} ${pCt[0] - 5.2},${pCt[1] + 5} ${pCt[0] + 5.2},${pCt[1] + 5}`} fill="#0b0b0c" stroke="#eab354" strokeWidth="1.8" />
                  <text x={pCt[0] + 8} y={pCt[1] + 4} fill="#eab354" fontSize="9.5">猫文</text>

                  <circle cx={pBi[0]} cy={pBi[1]} r="6" fill="#7ab3f8" />
                  <text x={pBi[0] - 18} y={pBi[1] + 15} fill="#7ab3f8" fontSize="9.5">杯图</text>

                  <polygon points={`${pBt[0]},${pBt[1] - 6} ${pBt[0] - 5.2},${pBt[1] + 5} ${pBt[0] + 5.2},${pBt[1] + 5}`} fill="#0b0b0c" stroke="#7ab3f8" strokeWidth="1.8" />
                  <text x={pBt[0] + 8} y={pBt[1] + 4} fill="#7ab3f8" fontSize="9.5">杯文</text>
                </g>
              )}
            </svg>
          </div>
        </div>

        <div className="panel-box">
          <div className="panel-label"><span>实时 2×2 余弦得分矩阵（对角线=正，反对角=负）</span></div>
          <div className="attn-matrix-scroll">
            <table className="vlm-compare-table">
              <thead>
                <tr>
                  <th>图 \ 文</th>
                  <th style={{ color: '#eab354' }}>猫文 △</th>
                  <th style={{ color: '#7ab3f8' }}>杯文 △</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ color: '#eab354' }}>猫图 ●</td>
                  <td className="mono" style={{ background: 'rgba(99,212,140,0.16)', color: '#63d48c', fontWeight: 700 }}>
                    {scores.cc.toFixed(2)}（正）
                  </td>
                  <td className="mono" style={{ background: scores.cb > 0.3 ? 'rgba(212,115,94,0.28)' : 'rgba(255,255,255,0.03)', color: scores.cb > 0.3 ? '#d4735e' : 'var(--ink-muted)' }}>
                    {scores.cb.toFixed(2)}（负）
                  </td>
                </tr>
                <tr>
                  <td style={{ color: '#7ab3f8' }}>杯图 ●</td>
                  <td className="mono" style={{ background: scores.bc > 0.3 ? 'rgba(212,115,94,0.28)' : 'rgba(255,255,255,0.03)', color: scores.bc > 0.3 ? '#d4735e' : 'var(--ink-muted)' }}>
                    {scores.bc.toFixed(2)}（负）
                  </td>
                  <td className="mono" style={{ background: 'rgba(99,212,140,0.16)', color: '#63d48c', fontWeight: 700 }}>
                    {scores.bb.toFixed(2)}（正）
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="vlm-kpi-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)', marginTop: 10 }}>
            <div className="vlm-kpi" style={{ borderColor: 'var(--ok-border)' }}>
              <div className="vlm-kpi-label">正样本平均 cos</div>
              <div className="vlm-kpi-val" style={{ color: 'var(--ok-color)' }}>{avgPos.toFixed(2)}</div>
            </div>
            <div className="vlm-kpi" style={{ borderColor: avgNeg > 0.2 ? 'var(--hot-border)' : 'var(--border)' }}>
              <div className="vlm-kpi-label">负样本平均 cos</div>
              <div className="vlm-kpi-val" style={{ color: avgNeg > 0.2 ? 'var(--hot-color)' : 'var(--ink-muted)' }}>{avgNeg.toFixed(2)}</div>
            </div>
          </div>

          <div className={`insight-note ${isCollapse ? 'hot' : forcePhase === 2 ? 'ok' : ''}`} style={{ marginTop: 10 }}>
            {isCollapse
              ? '❌ 完蛋了！关掉负样本推远力后，最偷懒的作弊解是让所有编码器输出同一个常数向量：正样本 cos = 1.00，可负样本也 = 1.00！模型完全丧失分辨能力（表示坍缩）。'
              : forcePhase === 2
                ? '✅ 理想终态：对角线正样本拉到 +0.99，反对角线负样本被远远推开到 -0.99，圆环空间被充分利用。'
                : '绿虚线把匹配的一对拉近，红线把错配的一对推开；两股力必须同时存在，才能撑出有分辨力的特征空间。'}
          </div>
        </div>
      </div>

      <MathDeepDive
        title="逐步数学式解析：余弦矩阵 → 温度倍率 → 坍缩证伪 → 对称 InfoNCE"
        badge="S = (Î·T̂ᵀ)·e^t · 4 步公式链"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            全貌总式：
            <MathTex tex={String.raw`S = (\hat{I}\,\hat{T}^\top)\,e^{t} \in \mathbb{R}^{B\times B}`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            {`点击上方 4 个阶段按钮（含「关掉负样本」）同步更新全部数字；当前温度倍率 s = ${tempS}。`}
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={4}
            title="一次矩阵乘算出 B×B 余弦表"
            tone="#eab354"
            shapeTex={String.raw`C \in \mathbb{R}^{B\times B}`}
            tex={String.raw`C_{ij} = \hat{i}_i\cdot\hat{t}_j = \cos\theta_{ij}, \qquad C = \hat{I}\,\hat{T}^\top`}
            summary="把一个 Batch 里 B 张图与 B 句文叠成两张矩阵，一次矩阵乘法算出所有配对的余弦值：对角线 B 格是正样本，其余 B²−B 格全是负样本。"
            liveStrip={
              <>
                <span style={{ color: '#eab354', fontWeight: 600 }}>当前点坐标（B = 2）：</span>
                <MathTex
                  tex={String.raw`\hat{i}_{\text{猫}}=[${pts.ci.map((v) => v.toFixed(2)).join(',')}],\ \hat{t}_{\text{猫}}=[${pts.ct.map((v) => v.toFixed(2)).join(',')}],\ \hat{t}_{\text{杯}}=[${pts.bt.map((v) => v.toFixed(2)).join(',')}]`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="矩阵与正负样本字典" title="Î 和 T̂ 的形状是什么？为什么对角线是正、其余全是负？" tone="#eab354">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#eab354' }}>
                    <MathTex tex={String.raw`\hat{I}, \hat{T} \in \mathbb{R}^{B\times d}`} />（批次矩阵）
                  </div>
                  一个 Batch 里 <MathTex tex="B" /> 张图、<MathTex tex="B" /> 句描述各自的单位向量，叠成两张 <MathTex tex="B" /> 行 × <MathTex tex="d" /> 列的矩阵。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    <MathTex tex={String.raw`C = \hat{I}\,\hat{T}^\top \in \mathbb{R}^{B\times B}`} />（两两余弦表）
                  </div>
                  第 <MathTex tex="i" /> 张图配第 <MathTex tex="i" /> 句文是真实图文对（对角线 <MathTex tex="B" /> 格 = 正样本），错位配对的 <MathTex tex="B^2-B" /> 格全部天然充当负样本（本页 <MathTex tex="B=2" />：2 正 2 负）。
                </div>
              </div>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：锁在 [-1, +1] 的余弦矩阵 C"
            to="下一步要做：乘上可学习温度倍率 s = e^t"
          >
            余弦值最多从 −1 到 +1，差值实在太小——直接喂进 Softmax 根本不敢下重注。下一步给整张表乘一个永远为正的“放大镜倍率” <MathTex tex={String.raw`s = e^t`} />。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={4}
            title="温度放大：把微弱余弦拉开成 logits"
            tone="#7ab3f8"
            shapeTex={String.raw`S \in \mathbb{R}^{B\times B},\ s > 0`}
            tex={String.raw`S_{ij} = C_{ij}\cdot e^{t} = \frac{\hat{i}_i\cdot\hat{t}_j}{\tau}, \qquad s = e^{t} = \frac{1}{\tau}`}
            summary="工程代码里保存对数参数 t = logit_scale，前向取 e^t 保证放大倍率永远严格大于 0；s 越大（温度 τ 越小），Softmax 概率分布越尖锐。"
            liveStrip={
              <>
                <span style={{ color: '#7ab3f8', fontWeight: 600 }}>{`第 0 行 logits（取 s = ${tempS}）：`}</span>
                <MathTex
                  tex={String.raw`S_{00} = ${tempS}\times(${scores.cc.toFixed(2)}) = ${(tempS * scores.cc).toFixed(2)}\text{（正）},\quad S_{01} = ${tempS}\times(${scores.cb.toFixed(2)}) = ${(tempS * scores.cb).toFixed(2)}\text{（负）}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="工程技巧" title="为什么代码里存 t = logit_scale 再取 e^t，不直接存 τ？" tone="#7ab3f8">
              <p>
                梯度下降时，如果直接优化 <MathTex tex="\tau" />，一不小心就可能更新成 0 或负数导致除零崩溃。改存无约束实数 <MathTex tex="t" /> 并取指数 <MathTex tex={String.raw`s = e^t > 0`} />，倍率天生恒正，而且在乘性尺度上梯度更平稳。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：温度放大后的矩阵 S"
            to="下一步要做：先看看关掉负样本会怎样翻车"
          >
            在给出正式损失之前，先做一次反证实验：如果我们偷懒只追求“正样本尽量靠近”，不罚负样本，优化器会不会钻一个离谱的空子？
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={4}
            title="反例证伪：无负样本的朴素损失（会坍缩！）"
            tone="#d4735e"
            shapeTex={String.raw`L_{\text{naive}} \in [0, 2]`}
            tex={String.raw`L_{\text{naive}} = 1 - \frac{1}{B}\sum_{i=1}^{B} C_{ii}`}
            summary="如果损失函数里只出现正样本对角线 C_ii，没有任何负样本斥力项，最省力的作弊解就是让所有图片和文字全输出同一个常数向量。"
            liveStrip={
              <>
                <span style={{ color: isCollapse ? '#f4a896' : '#eab354', fontWeight: 600 }}>
                  {isCollapse ? '坍缩作弊中：' : '当前朴素损失：'}
                </span>
                <MathTex
                  tex={String.raw`L_{\text{naive}} = 1 - ${avgPos.toFixed(3)} = ${naiveLoss.toFixed(3)}${isCollapse ? String.raw`\ \leftarrow\ \text{作弊拿到 0.000 满分！}` : ''}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="坍缩数学证明" title="为什么全挤在同一点能让 L_naive 严格等于 0？" tone="#d4735e">
              <p>
                假设图像塔和文本塔不管输入是什么，全都吐出同一个常数单位向量 <MathTex tex={String.raw`c \in \mathbb{R}^{d}\ (\|c\|_2=1)`} />。那么所有正样本余弦 <MathTex tex={String.raw`C_{ii} = c\cdot c = 1`} />，立刻得到：
              </p>
              <MathTex display tex={String.raw`L_{\text{naive}} = 1 - \frac{1}{B}\sum_{i=1}^{B} 1 = 0`} />
              <p>
                但此时所有负样本 <MathTex tex={String.raw`C_{ij}\ (i\ne j)`} /> 也全等于 1！模型根本分不清猫和杯子，特征空间彻底坍缩成了一个点。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="撞出瓶颈：无负样本 → 常数坍缩作弊拿 0 分"
            to="逼出工具：加入负样本分母的对称 InfoNCE"
          >
            要堵死这条作弊捷径，必须在分母里塞进全部 <MathTex tex="B" /> 个候选分数——正样本变大的同时，如果负样本也跟着一样大，分子分母一约分就立刻暴露！
          </FormulaBridge>

          <FormulaStepCard
            step={4}
            total={4}
            title="对称 InfoNCE 损失（拉近 + 推远双力合一）"
            tone="#63d48c"
            shapeTex={String.raw`L_{\text{NCE}} \ge 0`}
            tex={String.raw`\begin{aligned} L_{\text{NCE}} &= -\frac{1}{B}\sum_{i=1}^{B}\log\frac{e^{S_{ii}}}{\sum_{j=1}^{B} e^{S_{ij}}} \\ L_{\text{sym}} &= \tfrac{1}{2}\big(L_{i\to t} + L_{t\to i}\big) \end{aligned}`}
            summary="对角线正样本贡献“绿线拉力”（余弦往 +1 凑），分母里的 B−1 个负样本贡献“红线斥力”（余弦往 −1 或 0 推），两股力共同撑开语义圆环。"
            liveStrip={
              <>
                <span style={{ color: isCollapse ? '#f4a896' : '#63d48c', fontWeight: 600 }}>
                  {isCollapse ? '坍缩已被堵死：' : `当前对称 InfoNCE（s=${tempS}）：`}
                </span>
                <MathTex
                  tex={String.raw`p_{\text{猫}}=${(pCat * 100).toFixed(1)}\%,\quad L_{\text{sym}} = ${infoNce.toFixed(3)}${isCollapse ? String.raw`\ =\ \ln 2\ \text{（死卡下界！）}` : ''}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="实时手算 & 坍缩下界证明" title="展开对称 InfoNCE 实时数值 + 坍缩为何卡死在 ln(B)？" tone="#63d48c">
              <MathTex
                display
                tex={String.raw`\begin{aligned}
p_{\text{猫}\to\text{猫}} &= \operatorname{Softmax}(${(tempS * scores.cc).toFixed(1)},\, ${(tempS * scores.cb).toFixed(1)})_0 = ${(pCat * 100).toFixed(1)}\% \\
L_{i\to t} &= \tfrac{1}{2}\big(-\ln ${pCat.toFixed(3)} - \ln ${pCup.toFixed(3)}\big) = ${infoNceI2t.toFixed(3)} \\
L_{t\to i} &= \tfrac{1}{2}\big(-\ln ${pCatT.toFixed(3)} - \ln ${pCupT.toFixed(3)}\big) = ${infoNceT2i.toFixed(3)} \\
L_{\text{sym}} &= \tfrac{1}{2}(${infoNceI2t.toFixed(3)} + ${infoNceT2i.toFixed(3)}) = ${infoNce.toFixed(3)}
\end{aligned}`}
              />
              <p>
                <strong>反证坍缩：</strong>一旦全员输出同一常数向量，所有 <MathTex tex={String.raw`S_{ij} = s`} />，分子分母里 <MathTex tex={String.raw`e^s`} /> 直接消掉：
                <MathTex tex={String.raw`\frac{e^s}{B e^s} = \frac{1}{B} \implies L_{\text{NCE}} = \ln B`} />。
                本页 <MathTex tex="B=2" /> 时死卡在 <MathTex tex={String.raw`\ln 2 \approx 0.693`} />，再也降不到 0！
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">没有负样本就一定会「坍缩」吗？</div>
          在最朴素的余弦回归里是的，因为全员重合也能让距离归 0。正是对比学习里成百上千个错配负样本（红线）像斥力弹簧一样顶住，才逼出真正抓语义的向量。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">一批样本（Batch）越大，推远力越精细</div>
          <code>Batch</code> 就是训练时“一次同时塞进来比较的一批图文对”。本页只放了 2 对，猫图只需要跟“蓝杯”分开。如果一批里有 <strong>32,768 对</strong>图文，里面既有橘猫也有虎斑猫、黑猫，模型就被迫学会区分毛色、姿态和背景等细腻特征。
        </div>
      </div>
    </div>
  );
}
