import { useMemo, useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import ClipFormulaLadder from './ClipFormulaLadder.jsx';
import clipData from '../../../data/trained/ch2_clip_siglip.json';

function sigmoid(x) {
  const c = Math.max(-30, Math.min(30, x));
  return 1 / (1 + Math.exp(-c));
}

const ROW_LABELS = ['橘猫', '杯子', '雪山', '帆船'];

export default function ClipVsSiglipStep() {
  const [cell, setCell] = useState([1, 2]); // [row, col]
  const [bias, setBias] = useState(Number(clipData.siglip.weights.bias.toFixed(1)));
  const scale = 12; // matches trained SigLIP scale scale (~10..16)

  // Sample cos values for a matched pair vs unmatched pair
  const posCos = 0.85;
  const negCos = 0.05;
  const posLogit = scale * posCos + bias;
  const negLogit = scale * negCos + bias;
  const posProb = sigmoid(posLogit);
  const negProb = sigmoid(negLogit);
  const posLoss = -Math.log(Math.max(1e-6, posProb));
  const negLoss = -Math.log(Math.max(1e-6, 1 - negProb));
  // With N=32 batch, each row has 1 positive + 31 negatives
  const negShare = (31 * negLoss) / (posLoss + 31 * negLoss);

  // Interactive Sigmoid S-curve SVG across cosine similarity x in [-1, 1]
  const curvePts = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 40; i += 1) {
      const c = -1 + (i / 40) * 2;
      const p = sigmoid(scale * c + bias);
      const sx = 38 + ((c + 1) / 2) * 280;
      const sy = 104 - p * 82;
      pts.push(`${sx.toFixed(1)},${sy.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [bias, scale]);

  const xOfCos = (c) => 38 + ((c + 1) / 2) * 280;
  const yOfProb = (p) => 104 - p * 82;
  const [selR, selC] = cell;

  return (
    <div>
      <ClipFormulaLadder activeStage={3} />

      <div className="editorial-callout" style={{ marginBottom: 12 }}>
        <strong>先看懂两个名字：</strong>
        <strong>CLIP</strong> 用的是 <strong>Softmax 对比损失（论文叫 InfoNCE）</strong>——每张图要在整批句子里 pk 选唯一冠军；
        <strong>SigLIP</strong> 把整批 pk 改成了 <strong>Sigmoid 逐对打分</strong>——每个格子单独判“像不像同一对”（0%～100%）。
        点下方任意格子对比一下：
      </div>

      <div className="stage-grid-2">
        {/* CLIP 4x4 coupling grid with clear row/col labels */}
        <div className="panel-box" style={{ borderColor: 'var(--hot-border)' }}>
          <div className="panel-label">
            <span>CLIP · 全局 Softmax（牵一发动全身）</span>
            <span className="mono" style={{ color: 'var(--hot-color)' }}>牵连 7 格/4×4</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', margin: '8px 0 10px' }}>
            <div style={{ display: 'inline-grid', gridTemplateColumns: '38px repeat(4, 38px)', gap: 4, alignItems: 'center' }}>
              <span />
              {ROW_LABELS.map((lbl) => (
                <span key={lbl} className="mono" style={{ fontSize: '0.62rem', color: 'var(--ink-subtle)', textAlign: 'center' }}>{lbl}</span>
              ))}
              {ROW_LABELS.map((rLbl, r) => (
                <div key={rLbl} style={{ display: 'contents' }}>
                  <span className="mono" style={{ fontSize: '0.62rem', color: 'var(--ink-muted)', textAlign: 'right', paddingRight: 4 }}>{rLbl}</span>
                  {ROW_LABELS.map((_, c) => {
                    const isTarget = r === selR && c === selC;
                    const coupled = r === selR || c === selC;
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCell([r, c])}
                        className="mono"
                        style={{
                          width: 38,
                          height: 32,
                          cursor: 'pointer',
                          fontSize: '0.7rem',
                          color: isTarget ? '#f2efe9' : coupled ? '#f4a896' : '#6c6a66',
                          background: isTarget ? 'rgba(212,115,94,0.68)' : coupled ? 'rgba(212,115,94,0.22)' : '#121214',
                          border: isTarget ? '2px solid #f2efe9' : coupled ? '1px solid rgba(212,115,94,0.65)' : '1px solid rgba(255,255,255,0.08)',
                        }}
                      >
                        {r === c ? '✓' : '·'}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
          <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--ink-muted)', lineHeight: 1.65 }}>
            算 <code>({ROW_LABELS[selR]}图, {ROW_LABELS[selC]}文)</code> 时，分母必须凑齐<strong>整行 + 整列</strong>所有得分！大批训练（如 32,768 张）时，每张显卡都得把向量传给所有其他卡拼大表（工程叫 <code>All-Gather 全局汇总</code>），非常费带宽。
          </p>
        </div>

        {/* SigLIP 4x4 independent grid */}
        <div className="panel-box" style={{ borderColor: 'var(--ok-border)' }}>
          <div className="panel-label">
            <span>SigLIP · 逐对 Sigmoid（每格完全独立）</span>
            <span className="mono" style={{ color: 'var(--ok-color)' }}>只看 1 格</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', margin: '8px 0 10px' }}>
            <div style={{ display: 'inline-grid', gridTemplateColumns: '38px repeat(4, 38px)', gap: 4, alignItems: 'center' }}>
              <span />
              {ROW_LABELS.map((lbl) => (
                <span key={lbl} className="mono" style={{ fontSize: '0.62rem', color: 'var(--ink-subtle)', textAlign: 'center' }}>{lbl}</span>
              ))}
              {ROW_LABELS.map((rLbl, r) => (
                <div key={rLbl} style={{ display: 'contents' }}>
                  <span className="mono" style={{ fontSize: '0.62rem', color: 'var(--ink-muted)', textAlign: 'right', paddingRight: 4 }}>{rLbl}</span>
                  {ROW_LABELS.map((_, c) => {
                    const isTarget = r === selR && c === selC;
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCell([r, c])}
                        className="mono"
                        style={{
                          width: 38,
                          height: 32,
                          cursor: 'pointer',
                          fontSize: '0.7rem',
                          color: isTarget ? '#0b0b0c' : '#6c6a66',
                          background: isTarget ? '#63d48c' : '#121214',
                          border: isTarget ? '2px solid #f2efe9' : '1px solid rgba(255,255,255,0.08)',
                        }}
                      >
                        {r === c ? '✓' : '·'}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
          <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--ink-muted)', lineHeight: 1.65 }}>
            每格 <code>(图, 文)</code> 单独回答一道判断题：“是不是同一对？”不需要算整行 Softmax 分母，每块显卡只管算自己手头那一小块，通信量骤降，中小 Batch 也能稳定训出强视觉塔。
          </p>
        </div>
      </div>

      {/* Interactive Sigmoid S-Curve shifted live by negative bias b */}
      <div className="panel-box" style={{ marginTop: 12 }}>
        <div className="panel-label">
          <span>{`拖动负偏置 b：亲眼看 Sigmoid S 形曲线怎样把负样本压进安全区`}</span>
          <span className="mono" style={{ color: 'var(--w-color)' }}>{`缩放 s=${scale}, 偏置 b=${bias.toFixed(1)}`}</span>
        </div>

        <div className="vlm-slider-row" style={{ marginBottom: 8 }}>
          <span className="mono">{`b = ${bias.toFixed(1)}`}</span>
          <input type="range" min={-12} max={0} step={0.5} value={bias} onChange={(e) => setBias(Number(e.target.value))} />
          <button type="button" className="seg-btn" onClick={() => setBias(-0.5)}>b=-0.5（失衡）</button>
          <button type="button" className="seg-btn" onClick={() => setBias(-6.5)}>b=-6.5（适中）</button>
          <button type="button" className="seg-btn" onClick={() => setBias(-10)}>b=-10（常用）</button>
        </div>

        <div className="stage-grid-2" style={{ alignItems: 'center' }}>
          <div className="svg-wrap">
            <svg viewBox="0 0 344 128" role="img" aria-label="Sigmoid 曲线随负偏置 b 左右平移">
              <rect x="38" y="16" width="280" height="88" fill="#0b0b0c" stroke="rgba(255,255,255,0.08)" />
              <line x1="38" y1="60" x2="318" y2="60" stroke="rgba(255,255,255,0.1)" strokeDasharray="3 3" />
              <text x="32" y="24" textAnchor="end" fill="#8a8884" fontSize="8" fontFamily="monospace">100%</text>
              <text x="32" y="63" textAnchor="end" fill="#8a8884" fontSize="8" fontFamily="monospace">50%</text>
              <text x="32" y="106" textAnchor="end" fill="#8a8884" fontSize="8" fontFamily="monospace">0%</text>
              <text x="38" y="120" fill="#8a8884" fontSize="8" fontFamily="monospace">cos=-1</text>
              <text x="178" y="120" textAnchor="middle" fill="#8a8884" fontSize="8" fontFamily="monospace">cos=0 (无关)</text>
              <text x="318" y="120" textAnchor="end" fill="#8a8884" fontSize="8" fontFamily="monospace">cos=+1 (相同)</text>

              {/* Shifted Sigmoid S-curve */}
              <polyline points={curvePts} fill="none" stroke="#b497f8" strokeWidth="2.4" />

              {/* Negative sample dot (cos=0.05) */}
              <circle cx={xOfCos(negCos)} cy={yOfProb(negProb)} r="5" fill="#d4735e" stroke="#f2efe9" strokeWidth="1.2" />
              <text x={xOfCos(negCos) - 6} y={Math.max(26, yOfProb(negProb) - 9)} textAnchor="end" fill="#d4735e" fontSize="8.4" fontFamily="monospace">
                {`负样本 ${(negProb * 100).toFixed(0)}%`}
              </text>

              {/* Positive sample dot (cos=0.85) */}
              <circle cx={xOfCos(posCos)} cy={yOfProb(posProb)} r="5" fill="#63d48c" stroke="#f2efe9" strokeWidth="1.2" />
              <text x={xOfCos(posCos) - 6} y={Math.min(96, yOfProb(posProb) + 14)} textAnchor="end" fill="#63d48c" fontSize="8.4" fontFamily="monospace">
                {`正样本 ${(posProb * 100).toFixed(0)}%`}
              </text>
            </svg>
          </div>

          <div>
            <div className="vlm-kpi-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)', marginBottom: 8 }}>
              <div className="vlm-kpi" style={{ borderColor: negProb < 0.2 ? 'var(--ok-border)' : 'var(--hot-border)' }}>
                <div className="vlm-kpi-label">负样本误报概率</div>
                <div className="vlm-kpi-val" style={{ color: negProb < 0.2 ? 'var(--ok-color)' : 'var(--hot-color)' }}>{`${(negProb * 100).toFixed(1)}%`}</div>
              </div>
              <div className="vlm-kpi" style={{ borderColor: negShare > 0.9 ? 'var(--hot-border)' : 'var(--ok-border)' }}>
                <div className="vlm-kpi-label">31个负样本梯度占比</div>
                <div className="vlm-kpi-val" style={{ color: negShare > 0.9 ? 'var(--hot-color)' : 'var(--ok-color)' }}>{`${(negShare * 100).toFixed(1)}%`}</div>
              </div>
            </div>
            <div className={`insight-note ${bias > -3 ? 'hot' : 'ok'}`}>
              {bias > -3
                ? '⚠️ b 靠近 0 时，曲线没往右推：红点（无关负样本）默认就被判成 ~50% 匹配，几十上百个负样本群攻下来，正样本几乎没机会说话！'
                : '✅ b 往负方向拉（右移整条 S 曲线）后，红点滑进了平缓低谷（误报 < 2%），模型只专心区分正样本和最容易混淆的“长得像但其实不是”的样本。'}
            </div>
          </div>
        </div>
      </div>

      <MathDeepDive
        title="逐步数学式解析：CLIP 双向对称 InfoNCE vs SigLIP 逐对 Sigmoid 损失"
        badge="InfoNCE vs Sigmoid BCE · 4 步公式链"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            共用起点：
            <MathTex tex={String.raw`S_{ij} = (\hat{i}_i\cdot\hat{t}_j)\cdot e^{t}`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            {`拖动上方负偏置 b 滑块（当前 b = ${bias.toFixed(1)}）实时联动第 3、4 步损失数字。`}
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={4}
            title="共同起点：温度放大后的相似度矩阵 S"
            tone="#eab354"
            shapeTex={String.raw`S \in \mathbb{R}^{B\times B}`}
            tex={String.raw`S_{ij} = (\hat{i}_i\cdot\hat{t}_j)\cdot e^{t} = s\cos\theta_{ij}`}
            summary="CLIP 与 SigLIP 前向阶段完全相同，都是先把双塔向量 L2 归一化后算出 B×B 矩阵并乘上正温度倍率 s。两者的分水岭只在下一步如何量误差。"
            liveStrip={
              <>
                <span style={{ color: '#eab354', fontWeight: 600 }}>{`演示采样（s = ${scale}）：`}</span>
                <MathTex
                  tex={String.raw`\text{正 } s\cdot c_+ = ${scale}\times ${posCos} = ${(scale * posCos).toFixed(2)},\qquad \text{负 } s\cdot c_- = ${scale}\times ${negCos} = ${(scale * negCos).toFixed(2)}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="对照要点" title="为什么对比学习两派共用同一张矩阵 S？" tone="#eab354">
              <p>
                无论是哪种损失，推理时用到的都是同一套双塔编码器与余弦打分几何；改变的只是训练期“拿什么尺子罚错配”。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：温度矩阵 S"
            to="路线 A（CLIP）：整行整列抢唯一冠军"
          >
            OpenAI 的 <strong>CLIP (ICML 2021)</strong> 沿用经典的 Softmax 交叉熵——把每一行（看图选句）和每一列（看句选图）各自做成一场 <MathTex tex="B" /> 选 1 比赛。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={4}
            title="CLIP：双向对称 InfoNCE 交叉熵"
            tone="#d4735e"
            shapeTex={String.raw`\text{All-Gather } O(B^2)`}
            tex={String.raw`\begin{aligned} L_{i\to t} &= -\frac{1}{B}\sum_{i=1}^{B}\log\frac{e^{S_{ii}}}{\sum_{j=1}^{B} e^{S_{ij}}} \\ L_{t\to i} &= -\frac{1}{B}\sum_{j=1}^{B}\log\frac{e^{S_{jj}}}{\sum_{i=1}^{B} e^{S_{ij}}} \\ L_{\text{CLIP}} &= \tfrac{1}{2}(L_{i\to t} + L_{t\to i}) \end{aligned}`}
            summary="既考“看图选句”，也考“看句选图”。因为分母必须收齐整行与整列，多卡大 Batch 训练时被迫执行昂贵的 All-Gather 全局汇总。"
            liveStrip={
              <>
                <span style={{ color: '#d4735e', fontWeight: 600 }}>当前选中格：</span>
                <MathTex
                  tex={String.raw`(${ROW_LABELS[selR]}\text{图},\,${ROW_LABELS[selC]}\text{文})\ \Longrightarrow\ \text{4×4 网格中牵连 } 7\text{ 格（整行 + 整列）}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="双向对称 & All-Gather 墙" title="为什么必须同时算 L_i2t 和 L_t2i？通信墙卡在哪里？" tone="#d4735e">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#eab354' }}>
                    <MathTex tex={String.raw`L_{i\to t} + L_{t\to i}`} />（双向对称）
                  </div>
                  只做单向时，多张不同图片可能偷懒全挤向同一句泛泛描述。对称双向强迫图找句、句找图两头都唯一对齐。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#d4735e' }}>
                    <MathTex tex={String.raw`\sum_j e^{S_{ij}}`} />（All-Gather 通信墙）
                  </div>
                  和 Ch1/LLM 的 Softmax 一样，分母必须先收齐整行所有分数。在多卡超大 Batch（如 32K）下，跨卡汇总通信开销高达 <code>O(B²)</code>。
                </div>
              </div>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="撞出瓶颈：Softmax 分母强耦合整行整列"
            to="路线 B（SigLIP）：拆成逐格独立判断题"
          >
            Google 的 <strong>SigLIP (ICCV 2023)</strong> 干脆砍掉 Softmax 分母，把整批排位赛拆成 <MathTex tex="B^2" /> 道互不牵连的是非判断题：每个格子单独过 Sigmoid！
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={4}
            title="SigLIP：逐对 Sigmoid 二元损失"
            tone="#63d48c"
            shapeTex={String.raw`y_{ij} \in \{+1, -1\}`}
            tex={String.raw`\begin{aligned} \ell_{ij} &= -\log\sigma\!\big(y_{ij}\,(S_{ij} + b)\big) \\ L_{\text{SigLIP}} &= \frac{1}{B}\sum_{i=1}^{B}\sum_{j=1}^{B} \ell_{ij} \end{aligned}`}
            summary="对角线匹配对打标签 y=+1（希望概率逼近 100%），其余错配对打标签 y=−1（希望概率逼近 0%）。每格彻底解耦，只看自己这一格。"
            liveStrip={
              <>
                <span style={{ color: '#63d48c', fontWeight: 600 }}>{`当前滑块（s=${scale}, b=${bias.toFixed(1)}）：`}</span>
                <MathTex
                  tex={String.raw`\ell_+ = ${posLoss.toFixed(3)},\qquad \ell_- = ${negLoss.toFixed(3)}\ \text{（当前只看 } 1 \text{ 格）}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="逐符号字典 & 并行优势" title="σ(z)、y_ij、S_ij、s、b 各代表什么？为何省下巨量通信？" tone="#63d48c">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#63d48c' }}>
                    <MathTex tex={String.raw`y_{ij} \in \{+1, -1\}`} />（配对标签）
                  </div>
                  第 <MathTex tex="i" /> 张图配第 <MathTex tex="j" /> 句文本：对角线真匹配取 <MathTex tex="+1" />，其余错配格取 <MathTex tex="-1" />。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#eab354' }}>
                    <MathTex tex={String.raw`S_{ij} = s\cos\theta_{ij}`} />（缩放相似度）
                  </div>
                  先算单位向量余弦 <MathTex tex={String.raw`\cos\theta_{ij}`} />，再乘可学习温度倍率 <MathTex tex="s = e^t" /> 拉开分差。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#b497f8' }}>
                    <MathTex tex="b" />（全局负偏置）
                  </div>
                  可学习平移项（通常初始化在 <MathTex tex="-10" /> 左右），负责把整条 Sigmoid 曲线右移，抑制大量负样本误报。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    <MathTex tex={String.raw`\sigma(z)`} />（Sigmoid 压缩）
                  </div>
                  把任意实数 logit <MathTex tex="z" /> 光滑压进 <MathTex tex="(0,1)" /> 概率区间，无需像 Softmax 那样等整行其他格算完。
                </div>
              </div>
              <MathTex display tex={String.raw`\sigma(z) = \frac{1}{1 + e^{-z}} \in (0, 1)`} />
              <p>
                因为不再需要整行 Softmax 分母，多张显卡不必同步整张 <MathTex tex="B\times B" /> 大表，只需接力轮转少量特征块（Chunked）即可完成计算，中小 Batch 也能稳定训出强视觉塔。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="新问题出现：1 个正样本 vs B−1 个负样本极度失衡"
            to="解决办法：加可学习负偏置 b ≈ −10 右移曲线"
          >
            逐格独立虽然解放了通信，但每一行有 <MathTex tex="B-1" /> 个负样本、只有 1 个正样本。若不加偏置 <MathTex tex="b" />，无关负样本开局默认被判成 ~50% 匹配，梯度瞬间被负样本淹没。
          </FormulaBridge>

          <FormulaStepCard
            step={4}
            total={4}
            title="负偏置 b：防负样本淹没的平衡阀"
            tone="#b497f8"
            shapeTex={String.raw`b \approx -10,\ 1:(B-1)`}
            tex={String.raw`\begin{aligned} z_+ &= s\cdot c_+ + b,\quad \ell_+ = -\ln\sigma(z_+) \\ z_- &= s\cdot c_- + b,\quad \ell_- = -\ln\!\big(1-\sigma(z_-)\big) \end{aligned}`}
            summary="把 b 初始化在 −10 左右，等价于将整条 Sigmoid 曲线大幅右移：无关负样本初始误报概率压到 σ(−10) ≈ 0.0045%，把梯度预算留给正样本与难负样本。"
            liveStrip={
              <>
                <span style={{ color: negShare > 0.9 ? '#f4a896' : '#b497f8', fontWeight: 600 }}>模拟 Batch=32（1 正 vs 31 负）：</span>
                <MathTex
                  tex={String.raw`31\ell_- = ${(31 * negLoss).toFixed(3)}\ \text{vs}\ \ell_+ = ${posLoss.toFixed(3)}\ \Longrightarrow\ \text{负样本占比 } ${(negShare * 100).toFixed(1)}\%`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="实时手算明细" title={`展开当前 s = ${scale}, b = ${bias.toFixed(1)} 下的正负双路验算`} tone="#b497f8">
              <MathTex
                display
                tex={String.raw`\begin{aligned}
\text{正 } (\cos=${posCos},\,y=+1):&\ z_+ = ${scale}\times ${posCos} + (${bias.toFixed(1)}) = ${posLogit.toFixed(2)} \\
&\ \sigma(z_+) = ${(posProb * 100).toFixed(2)}\% \implies \ell_+ = -\ln\sigma(z_+) = ${posLoss.toFixed(3)} \\[4pt]
\text{负 } (\cos=${negCos},\,y=-1):&\ z_- = ${scale}\times ${negCos} + (${bias.toFixed(1)}) = ${negLogit.toFixed(2)} \\
&\ \sigma(z_-) = ${(negProb * 100).toFixed(2)}\% \implies \ell_- = -\ln(1-\sigma(z_-)) = ${negLoss.toFixed(3)}
\end{aligned}`}
              />
              <p>
                拖动上方滑块对比 <code>b=-0.5</code> 与 <code>b=-10</code>：当 <code>b</code> 接近 0 时，31 个无关负样本就能抢走绝大部分梯度；把 <code>b</code> 拉向负方向后，负样本误报迅速归零。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="panel-box" style={{ marginTop: 12 }}>
        <div className="panel-label">
          <span>CLIP（对称 InfoNCE）vs SigLIP（逐对 Sigmoid）原理对照表</span>
          <span className="mono" style={{ color: 'var(--ok-color)' }}>双塔训练范式演进</span>
        </div>
        <div className="attn-matrix-scroll">
          <table className="vlm-compare-table" style={{ fontSize: '0.8rem' }}>
            <thead>
              <tr>
                <th>对比维度</th>
                <th style={{ color: '#7ab3f8' }}>CLIP（对称 InfoNCE）</th>
                <th style={{ color: '#63d48c' }}>SigLIP（逐对 Sigmoid）</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>损失函数形式</td>
                <td>行列双向全局 Softmax（1 对正 vs 整行/整列负竞争）</td>
                <td>每个 <MathTex tex="(i,j)" /> 对独立做二元 Sigmoid 分类</td>
              </tr>
              <tr>
                <td>Batch 规模依赖</td>
                <td>强依赖超大 Batch（常见 32K）凑够高质量负样本</td>
                <td>中小 Batch（如 4K～16K）也能保持稳健收敛</td>
              </tr>
              <tr>
                <td>跨卡通信开销</td>
                <td>需全局 <code>all-gather</code> 同步整张相似度矩阵分母</td>
                <td>支持分块轮转（Chunked），显存与带宽开销更低</td>
              </tr>
              <tr>
                <td>负样本平衡机制</td>
                <td>仅靠温度系数 <MathTex tex="s = e^t" /> 控制尖锐度</td>
                <td>除 <MathTex tex="s" /> 外引入可学习负偏置 <MathTex tex="b \approx -10" /> 右移曲线</td>
              </tr>
              <tr>
                <td>代表模型</td>
                <td>OpenAI CLIP-ViT-B/32 · OpenCLIP</td>
                <td>Google SigLIP-SO400M · PaliGemma · Janus-Pro 视觉塔</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">SigLIP 公式的白话翻译</div>
          <code>L = -log σ(y · (s·cosθ + b))</code>：匹配对记 <code>y=+1</code>（希望概率越接近 100% 越好），错配对记 <code>y=-1</code>（希望概率越接近 0% 越好）；<code>s</code> 是把余弦分数拉开的放大倍数（下一步实验室会亲眼看到它）。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">准备好真训一遍看看了！</div>
          现在你已经认识了 L2 归一化、拉近推远力、以及 CLIP（Softmax）和 SigLIP（Sigmoid）两种尺子——下一步直接点进真实 PyTorch 训出来的 <strong>8×8 像素双塔实验室</strong>，亲眼看 8 对图文怎么沿圆环排开！
        </div>
      </div>
    </div>
  );
}
