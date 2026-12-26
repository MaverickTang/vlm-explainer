import { useMemo, useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import ClipFormulaLadder from './ClipFormulaLadder.jsx';
import PixelGrid from '../../PixelGrid.jsx';
import clipData from '../../../data/trained/ch2_clip_siglip.json';
import { runCh2EncodeImg, runCh2EncodeTxt } from '../../../utils/demoInference.js';

function grid01To255(rgb01) {
  return rgb01.map((row) => row.map((px) => px.map((v) => Math.round(v * 255))));
}

export default function ZeroShotLabStep({ zsTower, setZsTower, zsPairId, setZsPairId, tauScale, setTauScale }) {
  const [candMode, setCandMode] = useState('all8'); // 'all8' | 'subset4'

  const zsWeights = zsTower === 'clip' ? clipData.clip.weights : clipData.siglip.weights;
  const zsImgVec = useMemo(
    () => runCh2EncodeImg(zsWeights, clipData.features.img[zsPairId], clipData.features.imgMean),
    [zsWeights, zsPairId],
  );
  const selectedGrid = useMemo(() => grid01To255(clipData.images[zsPairId]), [zsPairId]);
  const selPair = clipData.pairs[zsPairId];

  // Candidate subset: keep selected item + 3 contrasting ones when subset4 is active
  const candidateIds = useMemo(() => {
    if (candMode === 'all8') return clipData.pairs.map((p) => p.id);
    const pool = [zsPairId, (zsPairId + 1) % 8, (zsPairId + 2) % 8, (zsPairId + 5) % 8];
    return [...new Set(pool)].sort((a, b) => a - b);
  }, [candMode, zsPairId]);

  const zsResults = useMemo(() => {
    const sims = candidateIds.map((idx) => {
      const p = clipData.pairs[idx];
      const tv = runCh2EncodeTxt(zsWeights, clipData.features.txt[idx]);
      const sim = zsImgVec[0] * tv[0] + zsImgVec[1] * tv[1];
      return { ...p, tv, sim };
    });
    const maxLogit = Math.max(...sims.map((s) => s.sim * tauScale));
    const exps = sims.map((s) => Math.exp(s.sim * tauScale - maxLogit));
    const sum = exps.reduce((a, b) => a + b, 0) || 1;
    return sims.map((s, i) => ({ ...s, prob: exps[i] / sum }));
  }, [candidateIds, zsWeights, zsImgVec, tauScale]);

  const ranked = useMemo(() => [...zsResults].sort((a, b) => b.sim - a.sim), [zsResults]);
  const top1 = ranked[0];
  const top2 = ranked[1] || ranked[0];
  const probRatio = Math.exp(Math.min(50, (top1.sim - top2.sim) * tauScale));

  return (
    <div>
      <ClipFormulaLadder activeStage={4} />

      {/* Matrix multiplication intuition: text embeddings act as classifier W */}
      <div className="panel-box" style={{ marginBottom: 12 }}>
        <div className="panel-label"><span>零样本秘密：文本向量拼起来，就是传统分类头的权重矩阵 W</span></div>
        <div className="svg-wrap wide-scroll">
          <svg viewBox="0 0 700 84" role="img" aria-label="零样本矩阵乘法示意图">
            <rect x="14" y="20" width="136" height="44" fill="#181612" stroke="#eab354" strokeWidth="1.2" />
            <text x="82" y="39" textAnchor="middle" fill="#eab354" fontSize="10.5" fontFamily="monospace">图像向量 I [1, 2]</text>
            <text x="82" y="55" textAnchor="middle" fill="#a19f9a" fontSize="9" fontFamily="monospace">
              {`[${zsImgVec[0].toFixed(2)}, ${zsImgVec[1].toFixed(2)}]`}
            </text>

            <text x="172" y="47" textAnchor="middle" fill="#f2efe9" fontSize="16" fontFamily="monospace">×</text>

            <rect x="194" y="12" width="194" height="60" fill="#12161d" stroke="#7ab3f8" strokeWidth="1.2" />
            <text x="291" y="33" textAnchor="middle" fill="#7ab3f8" fontSize="10.5" fontFamily="monospace">
              {`${candidateIds.length} 条候选文本 W [2, ${candidateIds.length}]`}
            </text>
            <text x="291" y="50" textAnchor="middle" fill="#a19f9a" fontSize="8.8">每列 = 文本塔现算的单位向量</text>
            <text x="291" y="64" textAnchor="middle" fill="#63d48c" fontSize="8.2" fontFamily="monospace">增删新类别？改句子就行，不用重训！</text>

            <text x="410" y="47" textAnchor="middle" fill="#f2efe9" fontSize="16" fontFamily="monospace">=</text>

            <rect x="432" y="20" width="128" height="44" fill="#141916" stroke="#63d48c" strokeWidth="1.2" />
            <text x="496" y="39" textAnchor="middle" fill="#63d48c" fontSize="10.5" fontFamily="monospace">
              {`${candidateIds.length} 个余弦分`}
            </text>
            <text x="496" y="55" textAnchor="middle" fill="#a19f9a" fontSize="9" fontFamily="monospace">{`× 放大 ${tauScale} 倍`}</text>

            <text x="580" y="47" textAnchor="middle" fill="#a19f9a" fontSize="12" fontFamily="monospace">→</text>

            <rect x="600" y="20" width="88" height="44" fill="#0b0b0c" stroke="#d4735e" strokeWidth="1.2" />
            <text x="644" y="39" textAnchor="middle" fill="#f2efe9" fontSize="10">Softmax</text>
            <text x="644" y="55" textAnchor="middle" fill="#d4735e" fontSize="9" fontFamily="monospace">{`${candidateIds.length} 类概率`}</text>
          </svg>
        </div>
      </div>

      <div className="stage-grid-2">
        <div className="panel-box">
          <div className="panel-label">
            <span>选 1 张 8×8 测试图（真实前向推理）</span>
            {selPair.isZeroShot && (
              <span className="mono" style={{ color: '#63d48c' }}>★ 训练从未见过</span>
            )}
          </div>

          <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 10 }}>
            <div style={{ padding: 6, background: '#070708', border: `2px solid ${selPair.isZeroShot ? '#63d48c' : 'var(--border-strong)'}` }}>
              <PixelGrid grid={selectedGrid} size="sm" />
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', lineHeight: 1.6 }}>
              <strong style={{ color: '#f2efe9' }}>{selPair.text}</strong>
              <br />
              {selPair.isZeroShot ? (
                <span style={{ color: '#63d48c' }}>这张组合图<strong>不在训练集里</strong>，模型靠拼合“天气+物体”两个方向直接认出它！</span>
              ) : (
                <span>切换带有「★」标的<strong>夜晚雪山 / 白天帆船</strong>，实测真正的未见组合零样本识别。</span>
              )}
            </div>
          </div>

          <div className="sub-toolbar" style={{ marginBottom: 8 }}>
            <div className="mode-switch-pill">
              <button type="button" className={zsTower === 'clip' ? 'active' : ''} onClick={() => setZsTower('clip')}>CLIP 塔</button>
              <button type="button" className={zsTower === 'siglip' ? 'active' : ''} onClick={() => setZsTower('siglip')}>SigLIP 塔</button>
            </div>
            <div className="mode-switch-pill">
              <button type="button" className={candMode === 'all8' ? 'active' : ''} onClick={() => setCandMode('all8')}>比 8 个候选</button>
              <button type="button" className={candMode === 'subset4' ? 'active' : ''} onClick={() => setCandMode('subset4')}>只比 4 个候选</button>
            </div>
          </div>

          <div className="sub-toolbar">
            {clipData.pairs.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`locator-chip ${zsPairId === p.id ? 'active' : ''}`}
                style={{ borderColor: p.isZeroShot ? '#63d48c' : undefined }}
                onClick={() => setZsPairId(p.id)}
              >
                {`${p.isZeroShot ? '★ ' : ''}${p.label}`}
              </button>
            ))}
          </div>

          <div className="vlm-slider-row" style={{ marginTop: 10 }}>
            <span className="mono">{`放大倍数 1/τ = ${tauScale}`}</span>
            <input type="range" min={2} max={18} step={1} value={tauScale} onChange={(e) => setTauScale(Number(e.target.value))} />
          </div>
        </div>

        <div className="panel-box">
          <div className="panel-label"><span>{`真实双塔打分 Softmax(cos × ${tauScale})`}</span></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {zsResults.map((item) => {
              const win = item.id === zsPairId;
              return (
                <div key={item.id} className="vlm-bar-row" style={{ gridTemplateColumns: '104px minmax(0, 1fr) 46px' }}>
                  <span style={{ fontSize: '0.72rem', color: win ? 'var(--ok-color)' : 'var(--ink-muted)' }}>
                    {`${item.isZeroShot ? '★ ' : ''}${item.label}`}
                  </span>
                  <div className="vlm-bar-track">
                    <div className="vlm-bar-fill" style={{ width: `${Math.round(item.prob * 100)}%`, background: win ? '#63d48c' : '#7ab3f8' }} />
                  </div>
                  <span className="mono" style={{ textAlign: 'right', fontSize: '0.7rem', color: win ? 'var(--ok-color)' : 'var(--ink-muted)' }}>
                    {`${Math.round(item.prob * 100)}%`}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="insight-note" style={{ marginTop: 10 }}>
            余弦分被锁在 <code>[-1, +1]</code>，差距太小（哪怕满分 1.0 vs 错分 0.0，指数比也才 2.7 倍）。乘上可学习的“放大镜倍数” <code>1/τ</code>（工业 CLIP 通常学到 ≈100），才能把最高分稳稳推向高置信度。
          </div>
        </div>
      </div>

      <MathDeepDive
        title="逐步数学式解析：零样本分类 = 文本造权重 W_zs + 实时 Top-1 vs Top-2"
        badge="p = Softmax((î·W_zs)/τ) · 4 步公式链"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            全貌总式：
            <MathTex tex={String.raw`p = \operatorname{Softmax}\!\left(\frac{\hat{i}^\top W_{\text{zs}}}{\tau}\right) \in \mathbb{R}^{K}`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            {`当前图片「${selPair.label}」· ${zsTower.toUpperCase()} 塔 · K = ${candidateIds.length} 候选 · s = 1/τ = ${tauScale}`}
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={4}
            title="编码待测图片为单位向量 î"
            tone="#eab354"
            shapeTex={String.raw`\hat{i} \in \mathbb{R}^{d}`}
            tex={String.raw`\hat{i} = \operatorname{L2}\big(\operatorname{ImageEnc}(x)\big)`}
            summary="不管候选词表有 4 个还是 1000 个，待测图片只需跑 1 次图像塔，压成半径为 1 的特征向量。"
            liveStrip={
              <>
                <span style={{ color: '#eab354', fontWeight: 600 }}>{`当前「${selPair.label}」（${zsTower.toUpperCase()} 塔）：`}</span>
                <MathTex
                  tex={String.raw`\hat{i} = [${zsImgVec[0].toFixed(3)},\,${zsImgVec[1].toFixed(3)}]`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="对比 Ch1 传统分类头" title="传统 ViT 的分类头和零样本双塔本质差在哪？" tone="#eab354">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#d4735e' }}>
                    Ch1 传统 ViT 分类头（写死）
                  </div>
                  <MathTex tex={String.raw`\text{logits} = z_{\text{cls}}'\,W_{\text{head}} + b_{\text{head}}`} />。<MathTex tex={String.raw`W_{\text{head}}\in\mathbb{R}^{768\times 1000}`} /> 冻结在权重里，想加第 1001 个新类别必须重新收集标注数据并重训。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    CLIP / SigLIP 动态分类头（现算）
                  </div>
                  不再存储写死的分类头，改由文本塔按需现算每一列类别向量，改候选词表就能直接认全新概念，<strong>零重训成本</strong>。
                </div>
              </div>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：图像单位向量 î ∈ ℝ^d"
            to="下一步要做：把 K 条候选文本拼成权重矩阵 W_zs"
          >
            图片特征已经就绪，现在只需让文本塔把当前选中的 <MathTex tex={`K = ${candidateIds.length}`} /> 句候选描述逐个编码，竖着排成一张权重矩阵。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={4}
            title="动态构造分类权重阵 W_zs"
            tone="#7ab3f8"
            shapeTex={String.raw`W_{\text{zs}} \in \mathbb{R}^{d\times K}`}
            tex={String.raw`\begin{aligned}
W_{\text{zs}} &= \begin{bmatrix} \hat{t}_1 & \hat{t}_2 & \cdots & \hat{t}_K \end{bmatrix} \\
\hat{t}_k &= \operatorname{L2}\big(\operatorname{TextEnc}(c_k)\big)
\end{aligned}`}
            summary="每一列都是文本塔实时编码的单位向量；想新增或删减类别，只需改写候选文本列表即可。"
            liveStrip={
              <>
                <span style={{ color: '#7ab3f8', fontWeight: 600 }}>{`当前 K = ${candidateIds.length} 列中的前 2 名：`}</span>
                <MathTex
                  tex={String.raw`\hat{t}_1\text{(${top1.label})}=[${top1.tv.map((v) => v.toFixed(3)).join(',')}],\quad \hat{t}_2\text{(${top2.label})}=[${top2.tv.map((v) => v.toFixed(3)).join(',')}]`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="工程直觉" title="为什么这让搜图和开放词表分类极其划算？" tone="#7ab3f8">
              <p>
                因为双塔彼此独立，所有候选类别的文本向量（或 1 亿张图库里的图像向量）都可以提前离线算好存进向量库；线上查询时只需要跑一次前向编码并做矩阵点积，耗时毫秒级。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：图像向量 î 与动态权重阵 W_zs"
            to="下一步要做：矩阵乘算 K 个余弦分并乘 1/τ 放大"
          >
            一次行向量乘矩阵算出所有 <MathTex tex="K" /> 个候选的余弦分，再乘以“放大镜倍数” <MathTex tex={String.raw`s = 1/\tau`} /> 拉开领先差距。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={4}
            title="矩阵乘打分与温度倍率放大"
            tone="#b497f8"
            shapeTex={String.raw`\text{logits} \in \mathbb{R}^{K}`}
            tex={String.raw`\text{logits} = \big(\hat{i}^\top W_{\text{zs}}\big)\cdot\frac{1}{\tau},\qquad s = \frac{1}{\tau}`}
            summary="余弦分被锁在 [−1, +1] 之间；乘上温度倍率 s = 1/τ 后，微小方向差距会被线性放大成足够尖锐的 logits。"
            liveStrip={
              <>
                <span style={{ color: '#b497f8', fontWeight: 600 }}>{`当前放大倍数 s = ${tauScale}：`}</span>
                <MathTex
                  tex={String.raw`\text{Top-1: } ${top1.sim.toFixed(3)}\times ${tauScale} = ${(top1.sim * tauScale).toFixed(2)},\qquad \text{Top-2: } ${top2.sim.toFixed(3)}\times ${tauScale} = ${(top2.sim * tauScale).toFixed(2)}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="温度倍率作用" title="不乘 1/τ 会怎样？（1.0 vs 0.0 指数比实算）" tone="#b497f8">
              <p>
                如果不放大（即 <MathTex tex="s=1" />），哪怕第 1 名拿到满分 <code>cos = 1.0</code>、第 2 名完全无关 <code>cos = 0.0</code>，进入 Softmax 后两者概率比也只有 <MathTex tex={String.raw`e^{1.0 - 0.0} = e \approx 2.72`} /> 倍，面对 1000 类时最高置信度仍然低得离谱。工业 CLIP 学到 <MathTex tex={String.raw`s \approx 100`} /> 后，同样差距能拉开几个数量级。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：放大后的 K 个 logits"
            to="下一步要做：Softmax 出概率并验证 p₁/p₂ 倍率"
          >
            把放大后的分数送进 Softmax 归一化成总和 100% 的概率分布，立刻可以看到第 1 名比第 2 名领先多少倍。
          </FormulaBridge>

          <FormulaStepCard
            step={4}
            total={4}
            title="Softmax 输出概率与 p₁/p₂ 倍率验算"
            tone="#63d48c"
            shapeTex={String.raw`p \in \mathbb{R}^{K},\ \sum_{k=1}^{K} p_k = 1`}
            tex={String.raw`\begin{aligned} p &= \operatorname{Softmax}(\text{logits}) \\ \frac{p_1}{p_2} &= \exp\!\big((c_1 - c_2)\cdot s\big) \end{aligned}`}
            summary="Softmax 分母在两两求比值时刚好约掉！所以第 1 名相对第 2 名的胜出倍数，完全由「余弦差距 × 温度倍率」指数决定。"
            liveStrip={
              <>
                <span style={{ color: '#63d48c', fontWeight: 600 }}>实时倍率校验：</span>
                <MathTex
                  tex={String.raw`p_1 = ${(top1.prob * 100).toFixed(1)}\%,\quad p_2 = ${(top2.prob * 100).toFixed(1)}\%,\quad \frac{p_1}{p_2} = ${probRatio.toFixed(2)}\text{ 倍}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="实时手算验算" title={`展开「${selPair.label}」Top-1 vs Top-2 完整公式推导`} tone="#63d48c">
              <MathTex
                display
                tex={String.raw`\begin{aligned}
\text{第 1 名「${top1.label}」}:&\ \cos = ${top1.sim.toFixed(3)} \implies \text{logit}_1 = ${(top1.sim * tauScale).toFixed(2)} \implies p_1 = ${(top1.prob * 100).toFixed(1)}\% \\
\text{第 2 名「${top2.label}」}:&\ \cos = ${top2.sim.toFixed(3)} \implies \text{logit}_2 = ${(top2.sim * tauScale).toFixed(2)} \implies p_2 = ${(top2.prob * 100).toFixed(1)}\% \\[4pt]
\frac{p_1}{p_2} &= \exp\!\big((${top1.sim.toFixed(3)} - ${top2.sim.toFixed(3)})\times ${tauScale}\big) = ${probRatio.toFixed(2)}\text{ 倍}
\end{aligned}`}
              />
              <p style={{ color: 'var(--ink-subtle)' }}>
                左右拖动上方 <code>1/τ</code> 滑块（2 → 18），亲眼观察同样的余弦差如何被指数级放大成悬殊概率！
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">为什么换候选词表不用重训？</div>
          点上面的「只比 4 个候选 / 比 8 个候选」，本质只是往右边矩阵 <code>W</code> 里塞进 4 列或 8 列文本向量。现实中你想识别一种稀有新物种，只要写一句“一张 XX 的照片”现算一列向量就行！
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">双塔也很适合“搜图”</div>
          把 1 亿张照片提前用图像塔算成向量存进数据库，用户搜一句话时只跑 1 次文本塔算向量，毫秒级比对夹角就能找出最像的照片。
        </div>
      </div>
    </div>
  );
}
