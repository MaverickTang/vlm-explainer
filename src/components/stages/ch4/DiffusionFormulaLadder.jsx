import MathTex from '../../MathTex.jsx';

const STAGES = [
  {
    id: 2,
    tag: '第 2 步',
    name: 'VAE 潜空间',
    tex: String.raw`z = \mu + \sigma \odot \varepsilon,\ \hat{x} = \operatorname{Dec}(z)`,
    shape: '512²×3 ↔ 64²×4 (省48×)',
    tone: '#7ab3f8',
    bg: 'rgba(122,179,248,0.12)',
    border: 'rgba(122,179,248,0.42)',
    delta: {
      kept: '避免一步 MSE 模糊，需要走 20～50 小步去噪，但原像素太大算不动',
      added: '引入沙漏 VAE 编解码与 KL 正则，把大图压进紧凑平滑的潜空间草稿纸 z',
      outShape: 'z ∈ ℝ^(64×64×4)（体积直降 48 倍，所有去噪都在这里做）',
    },
  },
  {
    id: 3,
    tag: '第 3 步',
    name: '一步前向加噪',
    tex: String.raw`x_t = \sqrt{\bar{\alpha}_t}\,x_0 + \sqrt{1 - \bar{\alpha}_t}\,\varepsilon`,
    shape: 't ∈ [0,1000] · 方差=1',
    tone: '#eab354',
    bg: 'rgba(234,179,84,0.12)',
    border: 'rgba(234,179,84,0.44)',
    delta: {
      kept: '潜空间里的干净图像潜向量 x₀（能量方差 ≈ 1）',
      added: '用等能量根号权重把原图与标准高斯雪花 ε 混成任意时刻 x_t（不用循环 1000 次）',
      outShape: 'x_t（总方差恒守恒 ᾱ_t + (1−ᾱ_t) = 1）',
    },
  },
  {
    id: 4,
    tag: '第 4 步',
    name: '预测噪声与去噪',
    tex: String.raw`\mathcal{L} = \|\varepsilon - \varepsilon_\theta(x_t, t, c)\|^2`,
    shape: 'x_T → x̂₀ → x_{t-1} → x₀',
    tone: '#d4735e',
    bg: 'rgba(212,115,94,0.13)',
    border: 'rgba(212,115,94,0.46)',
    delta: {
      kept: '任意时刻带噪图 x_t、时间步 t 与文本条件 c',
      added: '训练去噪器猜出掺入的雪花 ε_θ，推理时用 DDIM 反复“先估 x̂₀ 再退回小一点的噪”走 20 步',
      outShape: '清晰潜向量 x₀ → 送进 VAE Decoder 还原成高清图',
    },
  },
  {
    id: 5,
    tag: '第 5 步',
    name: 'CFG 引导外推',
    tex: String.raw`\tilde{\varepsilon} = \varepsilon_\varnothing + w(\varepsilon_c - \varepsilon_\varnothing)`,
    shape: '2× 前向 · 精准听文字话',
    tone: '#52d1a0',
    bg: 'rgba(82,209,160,0.12)',
    border: 'rgba(82,209,160,0.44)',
    delta: {
      kept: '同一个去噪网络（训练时以 15% 概率置空文字，同时学会有/无条件预测）',
      added: '把“有文字 ε_c”与“无文字 ε_∅”的差向量按引导强度 w 往外推，等效采样 p(x)·p(c|x)^w',
      outShape: '高提示忠实度去噪方向 ε̃（w 适中清晰，过大过冲失真）',
    },
  },
];

/**
 * Shared progressive formula ladder for Chapter 4 Steps 2–5.
 * Mirrors VitFormulaLadder / ClipFormulaLadder / VlmFormulaLadder typography with KaTeX formulas.
 */
export default function DiffusionFormulaLadder({ activeStage }) {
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
        <span>公式递进阶梯（Ch4 · VAE 潜空间 → 前向加噪 → 噪声预测/DDIM → CFG 引导）</span>
        <span style={{ color: current.tone, fontWeight: 600 }}>{`当前进度：${current.tag} / 5`}</span>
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
                  fontWeight: isCur ? 700 : 400,
                  color: isCur ? '#f2efe9' : 'var(--ink-muted)',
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
