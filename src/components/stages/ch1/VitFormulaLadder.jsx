import MathTex from '../../MathTex.jsx';

const STAGES = [
  {
    id: 2,
    tag: '第 2 步',
    name: 'Patch 投影',
    tex: String.raw`e_p = x_p W_E + b_E`,
    shape: '[16×12]×[12×4] → [16×4]',
    tone: '#7ab3f8',
    bg: 'rgba(122,179,248,0.12)',
    border: 'rgba(122,179,248,0.42)',
    delta: {
      kept: '原图 8×8×3 切成 16 块（每块 4 像素 × 3 通道 = 12 个数）',
      added: '新增线性权重表 W_E（12×4）与偏置 b_E（4），把每块“像素亮度”译成 4 维特征向量 e_p',
      outShape: 'E ∈ ℝ^(16×4)（16 行视觉单词，每行 4 个数）',
    },
  },
  {
    id: 3,
    tag: '第 3 步',
    name: '+ 2D 位置门牌',
    tex: String.raw`z_p = e_p + 0.55\,E_{\mathrm{pos}}(r, c)`,
    shape: '[16×4]（维度不变）',
    tone: '#eab354',
    bg: 'rgba(234,179,84,0.12)',
    border: 'rgba(234,179,84,0.44)',
    delta: {
      kept: '上一步算出的 16 行内容向量 e_p ∈ ℝ^4',
      added: '逐元素加上 2D 正余弦坐标 0.55 · E_pos(r,c)（前 2 维管行 r，后 2 维管列 c）',
      outShape: 'Z ∈ ℝ^(16×4)（行数和宽度都不变，但同时带“颜色”和“坐标”）',
    },
  },
  {
    id: 4,
    tag: '第 4 步',
    name: '双向注意力',
    tex: String.raw`Z' = \operatorname{Softmax}\!\left(\frac{Q K^\top}{\sqrt{d}} + M\right) V`,
    shape: '[16×4] → [16×4]',
    tone: '#d4735e',
    bg: 'rgba(212,115,94,0.13)',
    border: 'rgba(212,115,94,0.46)',
    delta: {
      kept: '上一步带坐标的 16 行向量 Z ∈ ℝ^(16×4)',
      added: '引入 Q/K/V 打分、÷√d 缩放、掩码 M（ViT 全 0 无遮挡）和 Softmax，按权重把 16 块的 V 加权抄回',
      outShape: "Z' ∈ ℝ^(16×4)（每块都融合了全图其余 15 块的上下文信息）",
    },
  },
  {
    id: 5,
    tag: '第 5 步',
    name: '+ [CLS] 汇总',
    tex: String.raw`Z_0 = [x_{\mathrm{cls}};\, Z] \;\to\; z'_{\mathrm{cls}} = \sum_i w_i z_i`,
    shape: '[17×4] → [1×4] 分类',
    tone: '#63d48c',
    bg: 'rgba(99,212,140,0.12)',
    border: 'rgba(99,212,140,0.44)',
    delta: {
      kept: '上一步已经掌握全图互看规则的 16 行向量 Z ∈ ℝ^(16×4)',
      added: '队首拼接 1 个可学习空白记录员 x_cls（16→17 行），用它的 Q 给 16 块打分并加权求和得到新摘要 z_cls\'',
      outShape: "z_cls' ∈ ℝ^(1×4)（单独 1 行代表整张图，直接送进分类头）",
    },
  },
];

/**
 * Shared progressive formula ladder for Chapter 1 Steps 2–5.
 * Clearly shows: what we kept from the previous step + what new math we added + resulting tensor shape.
 */
export default function VitFormulaLadder({ activeStage }) {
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
        <span>公式递进阶梯（Ch1 · Patch → 位置 → 注意力 → [CLS]）</span>
        <span style={{ color: current.tone, fontWeight: 600 }}>{`当前进度：${current.tag} / 4`}</span>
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

      {/* Explicit step-by-step delta summary */}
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
