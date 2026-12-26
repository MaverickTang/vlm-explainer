import { useMemo, useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import VlmFormulaLadder from './VlmFormulaLadder.jsx';
import PixelGrid from '../../PixelGrid.jsx';
import vlmData from '../../../data/trained/ch3_tiny_vlm.json';
import { buildCh3SceneRgb, runCh3ClsBaseline, runCh3TinyVlm } from '../../../utils/demoInference.js';

function rgb01To255(grid) {
  return grid.map((row) => row.map((px) => px.map((v) => Math.round(v * 255))));
}

function extractPatches4x48(rgb8x8) {
  const patches = [];
  for (let pr = 0; pr < 2; pr += 1) {
    for (let pc = 0; pc < 2; pc += 1) {
      const vec = [];
      for (let dr = 0; dr < 4; dr += 1) {
        for (let dc = 0; dc < 4; dc += 1) {
          const px = rgb8x8[pr * 4 + dr][pc * 4 + dc];
          vec.push(px[0], px[1], px[2]);
        }
      }
      patches.push(vec);
    }
  }
  return patches;
}

export default function ClsBlindspotStep() {
  const [swapped, setSwapped] = useState(false);

  const leftId = swapped ? 1 : 0;
  const rightId = swapped ? 0 : 1;
  const leftName = vlmData.objects[leftId].name;
  const rightName = vlmData.objects[rightId].name;

  const proof = useMemo(() => {
    const rgbA = buildCh3SceneRgb(0, 1, vlmData.sprites);
    const rgbB = buildCh3SceneRgb(1, 0, vlmData.sprites);
    const pA = extractPatches4x48(rgbA);
    const pB = extractPatches4x48(rgbB);
    const clsA = runCh3ClsBaseline(vlmData.clsBaseline.weights, pA, 0);
    const clsB = runCh3ClsBaseline(vlmData.clsBaseline.weights, pB, 0);
    const vlmA = runCh3TinyVlm(vlmData.tinyVlm.weights, pA, 0);
    const vlmB = runCh3TinyVlm(vlmData.tinyVlm.weights, pB, 0);
    const maxClsDiff = Math.max(...clsA.cls.map((v, i) => Math.abs(v - clsB.cls[i])));
    return {
      gridA: rgb01To255(rgbA),
      gridB: rgb01To255(rgbB),
      clsA,
      clsB,
      vlmA,
      vlmB,
      maxClsDiff,
    };
  }, []);

  const activeGrid = swapped ? proof.gridB : proof.gridA;
  const clsPredA = proof.clsA.probs.indexOf(Math.max(...proof.clsA.probs));
  const clsPredB = proof.clsB.probs.indexOf(Math.max(...proof.clsB.probs));
  const vlmPredA = proof.vlmA.probs.indexOf(Math.max(...proof.vlmA.probs));
  const vlmPredB = proof.vlmB.probs.indexOf(Math.max(...proof.vlmB.probs));
  const clsDiffExp = proof.maxClsDiff.toExponential(2);
  const [clsDiffMantissa, clsDiffPow] = clsDiffExp.split('e');

  return (
    <div>
      <VlmFormulaLadder activeStage={1} />

      <div className="editorial-callout" style={{ marginBottom: 12 }}>
        <strong>从第 2 章接过来：</strong>
        CLIP / SigLIP 非常擅长用 <strong>1 个全局汇总向量</strong>判断“图里有没有猫和杯子”。
        但一旦你要像聊天机器人那样追问<strong>「左边是谁、右边是谁？」</strong>，只把这 1 个浓缩向量扔给 LLM 会瞬间翻车——点下面按钮亲手对调试试：
      </div>

      <div className="sub-toolbar" style={{ marginBottom: 10 }}>
        <button type="button" className={`seg-btn ${!swapped ? 'active' : ''}`} onClick={() => setSwapped(false)}>
          原图：左橘猫 · 右蓝杯
        </button>
        <button type="button" className={`seg-btn ${swapped ? 'active' : ''}`} onClick={() => setSwapped(true)}>
          左右对调：左蓝杯 · 右橘猫
        </button>
      </div>

      <div className="stage-grid-2">
        <div className="panel-box">
          <div className="panel-label">
            <span>{`当前场景：左${leftName} · 右${rightName}（8×8 像素）`}</span>
            <span className="mono" style={{ color: 'var(--hot-color)' }}>均值纹丝不动！</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, flexWrap: 'wrap', padding: '10px 0' }}>
            <div style={{ textAlign: 'center' }}>
              <PixelGrid grid={activeGrid} size="sm" />
              <div className="mono" style={{ fontSize: '0.68rem', color: 'var(--ink-muted)', marginTop: 6 }}>
                {`左边=${leftName} | 右边=${rightName}`}
              </div>
            </div>
            <span className="mono" style={{ fontSize: '1.2rem', color: 'var(--hot-color)' }}>→</span>
            <div style={{ minWidth: 160, padding: 10, background: '#0b0b0c', border: '1px solid var(--hot-border)' }}>
              <div className="mono" style={{ fontSize: '0.68rem', color: 'var(--hot-color)', marginBottom: 6 }}>
                平均池化后的 1 个 [CLS]：
              </div>
              {[['橘猫分量', 50, '#e88d4f'], ['蓝杯分量', 50, '#4f8fe6']].map(([lbl, pct, col]) => (
                <div key={lbl} className="vlm-bar-row" style={{ gridTemplateColumns: '56px 1fr 34px', marginBottom: 4 }}>
                  <span className="mono" style={{ fontSize: '0.64rem' }}>{lbl}</span>
                  <div className="vlm-bar-track"><div className="vlm-bar-fill" style={{ width: `${pct}%`, background: col }} /></div>
                  <span className="mono" style={{ fontSize: '0.64rem', textAlign: 'right' }}>0.50</span>
                </div>
              ))}
              <div className="mono" style={{ fontSize: '0.62rem', color: 'var(--ink-subtle)', marginTop: 6 }}>
                {`无论你怎么点对调，(猫+杯)/2 === (杯+猫)/2`}
              </div>
            </div>
          </div>

          <div className="insight-note hot" style={{ marginTop: 8 }}>
            两张图肉眼完全相反，但求平均后变成<strong>一模一样的数字</strong>——“谁在左、谁在右”的位置信息在压缩那一刻被彻底销毁了。
          </div>
        </div>

        <div className="panel-box">
          <div className="panel-label"><span>真实 PyTorch 8×8 实测：问「左边是什么？」</span></div>
          <div className="vlm-kpi-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)', marginBottom: 12 }}>
            <div className="vlm-kpi" style={{ borderColor: 'var(--hot-border)' }}>
              <div className="vlm-kpi-label">{`单 [CLS] 基线 (${vlmData.metrics.clsParams}参)`}</div>
              <div className="vlm-kpi-val" style={{ color: 'var(--hot-color)' }}>{`${Math.round(vlmData.metrics.clsTestAcc * 100)}%`}</div>
              <div className="mono" style={{ fontSize: '0.65rem', color: 'var(--ink-subtle)' }}>左右颠倒，只能瞎猜</div>
            </div>
            <div className="vlm-kpi" style={{ borderColor: 'var(--ok-border)' }}>
              <div className="vlm-kpi-label">{`Tiny VLM (${vlmData.metrics.vlmParams}参)`}</div>
              <div className="vlm-kpi-val" style={{ color: 'var(--ok-color)' }}>{`${Math.round(vlmData.metrics.vlmTestAcc * 100)}%`}</div>
              <div className="mono" style={{ fontSize: '0.65rem', color: 'var(--ok-color)' }}>保留 4 块空间 Patch</div>
            </div>
          </div>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-muted)', lineHeight: 1.72 }}>
            所以像 <strong>LLaVA / Qwen2-VL</strong> 这类真正会“看图答空间题”的模型，一律扔掉孤零零的 <code>[CLS]</code>，直接把 ViT 倒数第二层的<strong>全部空间网格 Patch</strong> 原封不动排成一排视觉词元送进 LLM！
          </p>
        </div>
      </div>

      <MathDeepDive
        title="逐步数学解析：为什么平均池化会让两张相反的图变成同一串数字？"
        badge={`‖cls_A − cls_B‖∞ = ${clsDiffExp}`}
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            核心对照：
            <MathTex tex={String.raw`v_{\text{GAP}} = \frac{1}{N}\sum_i h_i \quad\text{vs}\quad H_{\text{vis}} = \operatorname{ViT}_{L-1}(X)`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            点击上方切换原图 / 左右对调，对照 3 步公式链看位置信息如何丢掉又如何救回。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={3}
            title="保留空间网格：把整张图拆成带编号的 Patch 队列"
            tone="#7ab3f8"
            shapeTex={String.raw`H_{\text{vis}} \in \mathbb{R}^{N\times d_v}`}
            tex={String.raw`H_{\text{vis}} = \operatorname{ViT}_{L-1}(X) = \begin{bmatrix} h_0 \\ h_1 \\ \vdots \\ h_{N-1} \end{bmatrix}`}
            summary="现代 VLM 不取单行全局汇总向量，而是保留倒数第 2 层的全部 N 块空间特征——每个块各自占据一行，左右上下次序天然锁在行号里。"
            liveStrip={
              <>
                <span style={{ color: '#7ab3f8', fontWeight: 600 }}>{`当前场景（左${leftName} · 右${rightName}）：`}</span>
                <MathTex
                  tex={swapped
                    ? String.raw`H_{\text{vis}}(B) = [P_1(\text{杯上}),\; P_0(\text{猫上}),\; P_3(\text{杯下}),\; P_2(\text{猫下})]`
                    : String.raw`H_{\text{vis}}(A) = [P_0(\text{猫上}),\; P_1(\text{杯上}),\; P_2(\text{猫下}),\; P_3(\text{杯下})]`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="符号字典" title="H_vis、N、d_v 和倒数第 2 层 ViT_{L−1} 分别指什么？" tone="#7ab3f8">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    <MathTex tex={String.raw`H_{\text{vis}} \in \mathbb{R}^{N\times d_v}`} />（空间特征网格）
                  </div>
                  ViT 吐出的 <code>N</code> 块空间特征矩阵。本节 8×8 图按 4×4 切出 <code>N=4</code> 块，每块展开为 <code>4×4×3 = 48</code> 维（即 <MathTex tex={String.raw`d_v = 48`} />）。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#63d48c' }}>
                    <MathTex tex={String.raw`\operatorname{ViT}_{L-1}`} />（倒数第 2 层）
                  </div>
                  工业界常截断在 ViT 倒数第 2 层提取 <MathTex tex={String.raw`H_{\text{vis}}`} />：它既已经过深层自注意力积累了语义，又没被最后一层为了分类任务过度压扁丢掉局部笔画与边角细节。
                </div>
              </div>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：按行号排好左右顺序的 H_vis"
            to="下一步踩坑：如果强行做全局平均池化 (GAP) 会发生什么？"
          >
            第 2 章做图文检索时，我们会把整张 <MathTex tex={String.raw`N\times d_v`} /> 矩阵压缩成 1 个 <MathTex tex="[1\times d_v]" /> 向量。来看看一旦套上全局平均池化，加法交换律怎么在数学上瞬间抹除“左”与“右”。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={3}
            title="置换不变性证明：全局平均池化（GAP）严格抹杀左右顺序"
            tone="#d4735e"
            shapeTex={String.raw`v_{\text{GAP}} \in \mathbb{R}^{1\times d_v}`}
            tex={String.raw`\begin{aligned}
v_{\text{GAP}}(A) &= \tfrac{1}{4}(P_0 + P_1 + P_2 + P_3) \\
                  &\equiv \tfrac{1}{4}(P_1 + P_0 + P_3 + P_2) = v_{\text{GAP}}(B)
\end{aligned}`}
            summary="因为向量加法严格满足交换律（a + b = b + a），不管你把左右两半图像怎么对调，平均池化后的 48 维向量在数学上分毫不差完全相等。"
            liveStrip={
              <>
                <span style={{ color: '#d4735e', fontWeight: 600 }}>实测最大逐位差：</span>
                <MathTex
                  tex={String.raw`\max_k \left|v_{\text{GAP}}(A)_k - v_{\text{GAP}}(B)_k\right| = ${clsDiffMantissa}\times 10^{${Number(clsDiffPow)}} \approx ${proof.maxClsDiff.toFixed(6)}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="置换不变性 & 浮点误差" title="为什么实测差值是 1.11×10⁻¹⁶ 而不是绝对的 0？能靠它区分左右吗？" tone="#d4735e">
              <p>
                在实数数学里，任意置换矩阵 <MathTex tex="\Pi" /> 作用于 Patch 序列都不会改变均值：
                <MathTex tex={String.raw`\frac{1}{N}\sum_{i=0}^{N-1} (\Pi H_{\text{vis}})_i = \frac{1}{N}\sum_{i=0}^{N-1} h_i`} />。
                这叫做<strong>置换不变性（Permutation Invariance）</strong>——做“图里有没有猫”时它是优点，但做“猫在不在左边”时它是致命盲点。
              </p>
              <p>
                <strong>反直觉 Q&A：实测差 <MathTex tex={String.raw`1.11\times 10^{-16}`} />，模型难道不能利用这丁点差值学会区分左右吗？</strong>
                绝对不能！这只是 IEEE-754 双精度浮点数改变加法顺序时产生的机器舍入噪声（machine epsilon），和图像内容毫无关系；在单精度 <code>fp32</code> 或 <code>bf16</code> 训练与反向传播里，它完全淹没在梯度噪声之下，模型只能靠瞎猜（实测测试集准确率仅 <strong>{Math.round(vlmData.metrics.clsTestAcc * 100)}%</strong>）。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步验证：单 [CLS] 对图 A 和图 B 输出完全一致"
            to="下一步实测：对比 PyTorch 实训的单 [CLS] 基线与保留网格的 TinyVLM"
          >
            理论证明摆在这了，现在直接把两套真实 PyTorch 权重跑在同一对左右翻转图 <MathTex tex="(A, B)" /> 上，统一提问「左边是什么？」。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={3}
            title="真实 PyTorch 权重实算对照：单 [CLS] vs 空间网格 TinyVLM"
            tone="#63d48c"
            shapeTex={String.raw`476\text{ 参}\ \text{vs}\ 1{,}352\text{ 参}`}
            tex={String.raw`\begin{aligned}
\text{CLS 基线}(476\text{ 参}):&\quad P(A) \equiv P(B) \quad (\text{测试集 } ${Math.round(vlmData.metrics.clsTestAcc * 100)}\%) \\
\text{TinyVLM}(1{,}352\text{ 参}):&\quad P(A) \neq P(B) \quad (\text{测试集 } ${Math.round(vlmData.metrics.vlmTestAcc * 100)}\%)
\end{aligned}`}
            summary="同一个问题「左边是什么？」：单 [CLS] 基线在图 A 与图 B 上给出分毫不差的概率分布，彻底失去分辨能力；TinyVLM 靠保留 4 块独立 Patch 网格与位置门牌，左右一翻转立刻切换答案。"
            liveStrip={
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ color: '#eab354' }}>
                  {`单 [CLS]（${vlmData.metrics.clsParams} 参）：图 A 答「${vlmData.objects[clsPredA].name}」${(proof.clsA.probs[clsPredA] * 100).toFixed(1)}% ｜ 图 B 答「${vlmData.objects[clsPredB].name}」${(proof.clsB.probs[clsPredB] * 100).toFixed(1)}%（概率一模一样！）`}
                </div>
                <div style={{ color: '#63d48c', fontWeight: 700 }}>
                  {`TinyVLM（${vlmData.metrics.vlmParams.toLocaleString()} 参）：图 A 答「${vlmData.objects[vlmPredA].name}」${(proof.vlmA.probs[vlmPredA] * 100).toFixed(1)}% ｜ 图 B 答「${vlmData.objects[vlmPredB].name}」${(proof.vlmB.probs[vlmPredB] * 100).toFixed(1)}%（左右翻转瞬间答对！）`}
                </div>
              </div>
            }
          >
            <FormulaDetailFold tag="为何还需下一步" title="保留全部 N 块 Patch 后，为什么还不能直接塞进 LLM？" tone="#63d48c">
              <p>
                真实 ViT（如 CLIP-ViT-L/14）输出的是 <MathTex tex={String.raw`N=256`} /> 块、每块 <MathTex tex={String.raw`d_v=1024`} /> 维的视觉向量；而 7B LLM 的词向量宽度通常是 <MathTex tex={String.raw`d_L=4096`} />。
                不仅维度对不上，256 个视觉 Token 还会把注意力矩阵拉大到平方级开销——所以第 2 节必须引入一座跨模态翻译桥 <strong>Projector</strong>。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">CLIP 的 [CLS] 不是废物，只是分工不同</div>
          做“搜图 / 零样本分类”只需知道“图里有啥概念”，单个汇总向量省内存又快；但做“OCR（识别图里文字）/ 哪边是蓝杯”这种细粒度空间问答，就必须保留整张特征网格。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">为什么常拿 ViT 的「倒数第二层」？</div>
          最末一层刚为了分类任务做完极致抽象压缩，容易丢掉笔画、边角等细节；倒数第二层刚好既有“这是猫”的语义，又还留着丰富的局部位置信息。
        </div>
      </div>
    </div>
  );
}
