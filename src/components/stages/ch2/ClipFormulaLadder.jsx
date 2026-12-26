import MathTex from '../../MathTex.jsx';

const STAGES = [
  {
    id: 1,
    tag: '第 1 步',
    name: '投影 + L2 归一化',
    tex: String.raw`\hat{i}=\operatorname{L2}(I W_I),\ \hat{t}=\operatorname{L2}(T W_T)`,
    shape: '[B×d_I] → [B×d] (‖v‖₂=1)',
    tone: '#eab354',
    bg: 'rgba(234,179,84,0.12)',
    border: 'rgba(234,179,84,0.44)',
    delta: {
      kept: 'Ch1 ViT 输出的图像向量 I 与文本编码器输出的文字向量 T',
      added: '双塔线性投影 W_I / W_T 对齐公共维度 d，再除以各自 L2 长度 ‖v‖₂ 拉到单位超球面',
      outShape: 'î, t̂ ∈ ℝ^d（点积严格等于 cos θ ∈ [-1, +1]）',
    },
  },
  {
    id: 2,
    tag: '第 2 步',
    name: '余弦矩阵 + 温度',
    tex: String.raw`S = (\hat{I}\,\hat{T}^\top)\,e^{t}`,
    shape: '[B×d]×[d×B] → [B×B]',
    tone: '#7ab3f8',
    bg: 'rgba(122,179,248,0.12)',
    border: 'rgba(122,179,248,0.42)',
    delta: {
      kept: '单位球面上对齐后的图文向量批次 Î, T̂ ∈ ℝ^(B×d)',
      added: '一次矩阵乘算出 B×B 两两余弦，并乘可学习温度倍率 s = e^t = 1/τ 拉开分差（正拉近 + 负推远防坍缩）',
      outShape: 'S ∈ ℝ^(B×B)（B 个正对角 + B²−B 个负样本）',
    },
  },
  {
    id: 3,
    tag: '第 3 步',
    name: '对比 / Sigmoid 损失',
    tex: String.raw`\begin{aligned} \text{CLIP}:&\ \tfrac{1}{2}(\mathrm{CE}_r+\mathrm{CE}_c) \\ \text{SigLIP}:&\ -\log\sigma\big(y(S+b)\big) \end{aligned}`,
    shape: '[B×B] → 标量 Loss',
    tone: '#b497f8',
    bg: 'rgba(180,151,248,0.12)',
    border: 'rgba(180,151,248,0.44)',
    delta: {
      kept: '温度放大后的 B×B 相似度矩阵 S',
      added: 'CLIP 对行/列做双向对称 Softmax 交叉熵（InfoNCE）；SigLIP 改为逐格独立 Sigmoid + 负偏置 b',
      outShape: '标量 Loss → 反向传播同时更新图像塔与文本塔',
    },
  },
  {
    id: 4,
    tag: '第 5 步',
    name: '零样本动态分类',
    tex: String.raw`p = \operatorname{Softmax}\!\left(\frac{\hat{i}\,\hat{T}_{\text{cand}}^\top}{\tau}\right)`,
    shape: '[1×d]×[d×K] → [1×K]',
    tone: '#63d48c',
    bg: 'rgba(99,212,140,0.12)',
    border: 'rgba(99,212,140,0.44)',
    delta: {
      kept: '训练好、共享同一单位超球面的双塔编码器',
      added: '把 K 条候选文本向量拼成动态权重矩阵 W_zs = T̂_candᵀ 直接替换传统写死的分类头',
      outShape: 'p ∈ ℝ^K（改词表即可认全新类别，无需重训！）',
    },
  },
];

/**
 * Shared progressive formula ladder for Chapter 2 Steps 1, 2, 3, and 5.
 * Mirrors VitFormulaLadder.jsx typography and visual structure with KaTeX rendering.
 */
export default function ClipFormulaLadder({ activeStage }) {
  const current = STAGES.find((s) => s.id === activeStage) || STAGES[0];

  return (
    <div
      style={{
        background: '#0c0c0e',
        border: '1px solid var(--border-strong)',
        padding: '12px 14px',
        marginBottom: 14,
      }}
    >
      <div
        className="mono"
        style={{
          fontSize: '0.78rem',
          color: 'var(--ink-subtle)',
          marginBottom: 10,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 6,
        }}
      >
        <span>公式递进阶梯（Ch2 · L2 归一化 → 余弦矩阵 → 对比/Sigmoid 损失 → 零样本分类）</span>
        <span style={{ color: current.tone, fontWeight: 600 }}>{`当前进度：${current.id} / 4`}</span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
          gap: 8,
        }}
      >
        {STAGES.map((st) => {
          const isDone = st.id < activeStage;
          const isCur = st.id === activeStage;
          return (
            <div
              key={st.id}
              style={{
                padding: '9px 11px',
                background: isCur ? st.bg : isDone ? '#141418' : '#0f0f11',
                border: `1px solid ${isCur ? st.border : isDone ? 'rgba(99,212,140,0.3)' : 'rgba(255,255,255,0.08)'}`,
                opacity: !isCur && !isDone ? 0.62 : 1,
                minWidth: 0,
              }}
            >
              <div
                className="mono"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 4,
                  fontSize: '0.74rem',
                  marginBottom: 4,
                }}
              >
                <span style={{ color: isCur ? st.tone : isDone ? '#63d48c' : 'var(--ink-subtle)', fontWeight: isCur ? 700 : 500 }}>
                  {`${st.tag} · ${st.name}`}
                </span>
                <span style={{ color: isCur ? st.tone : isDone ? '#63d48c' : 'var(--ink-subtle)', fontSize: '0.68rem' }}>
                  {isCur ? '★ 新加' : isDone ? '✓ 已有' : '待加'}
                </span>
              </div>
              <div
                className="formula-ladder-tex"
                style={{
                  color: isCur ? '#f2efe9' : 'var(--ink-muted)',
                  fontWeight: isCur ? 600 : 400,
                }}
              >
                <MathTex tex={st.tex} />
              </div>
              <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--ink-subtle)', marginTop: 4 }}>
                {st.shape}
              </div>
            </div>
          );
        })}
      </div>

      <div
        style={{
          marginTop: 10,
          paddingTop: 10,
          borderTop: '1px dashed rgba(255,255,255,0.12)',
          fontSize: '0.88rem',
          color: 'var(--ink-muted)',
          lineHeight: 1.72,
        }}
      >
        <strong style={{ color: current.tone }}>本步递进拆解：</strong>
        <span>保留 </span>
        <span style={{ color: '#f2efe9' }}>{current.delta.kept}</span>
        <span> ；</span>
        <strong style={{ color: current.tone }}>新加 </strong>
        <span style={{ color: '#f2efe9' }}>{current.delta.added}</span>
        <span> → </span>
        <span className="mono" style={{ fontSize: '0.8rem', color: '#63d48c' }}>{current.delta.outShape}</span>
      </div>
    </div>
  );
}
