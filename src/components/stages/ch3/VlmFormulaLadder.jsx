import MathTex from '../../MathTex.jsx';

const STAGES = [
  {
    id: 1,
    tag: '第 1 步',
    name: '保留空间网格',
    tex: String.raw`H_{\text{vis}} = \operatorname{ViT}_{L-1}(X)`,
    shape: '[H×W×3] → [N×d_v]',
    tone: '#7ab3f8',
    bg: 'rgba(122,179,248,0.12)',
    border: 'rgba(122,179,248,0.42)',
    delta: {
      kept: 'Ch1/Ch2 训练好的 ViT 视觉编码器',
      added: '扔掉孤零零的单 [CLS] 平均池化，保留倒数第 2 层全部 N 块空间网格 Patch（防左右顺序销毁）',
      outShapeTex: String.raw`H_{\text{vis}} \in \mathbb{R}^{N\times d_v}`,
      outNote: '完整保留每个局部位置特征',
    },
  },
  {
    id: 2,
    tag: '第 2 步',
    name: 'Projector 翻译桥',
    tex: String.raw`E_{\text{vis}} = \operatorname{Proj}(H_{\text{vis}})`,
    shape: '[N×d_v] → [M×d_L]',
    tone: '#eab354',
    bg: 'rgba(234,179,84,0.12)',
    border: 'rgba(234,179,84,0.44)',
    delta: {
      kept: '带有 2D 空间顺序的 N 块视觉网格 H_vis',
      added: '经 MLP / 2×2 Merger / Q-Former 投影到 LLM 词向量宽度 d_L，并按需把 Token 数从 N 压到 M',
      outShapeTex: String.raw`E_{\text{vis}} \in \mathbb{R}^{M\times d_L}`,
      outNote: '与文本词向量完全同宽！',
    },
  },
  {
    id: 3,
    tag: '第 3–4 步',
    name: '混合序列 + M-RoPE',
    tex: String.raw`H_0 = [E_{\text{vis}};\, E_{\text{txt}}] + \text{M-RoPE}`,
    shape: '[(M+T)×d_L] → Attn',
    tone: '#b497f8',
    bg: 'rgba(180,151,248,0.12)',
    border: 'rgba(180,151,248,0.44)',
    delta: {
      kept: '对齐进 LLM 词空间的视觉词元 E_vis 与用户提问词元 E_txt',
      added: '前后拼接成 1 条长序列，施加混合掩码 M_hyb 与 [T|H|W] 三段旋转位置编码 M-RoPE 支持任意长宽比',
      outShapeTex: String.raw`H_{\text{out}} \in \mathbb{R}^{(M+T)\times d_L}`,
      outNote: '图文深度融合交互',
    },
  },
  {
    id: 4,
    tag: '第 5 步',
    name: '两阶段梯度训练',
    tex: String.raw`\mathcal{L} = -\sum_t \log P_\theta(y_t \mid E_{\text{vis}}, y_{<t})`,
    shape: 'Stage1 0.3% → Stage2 全训',
    tone: '#52d1a0',
    bg: 'rgba(82,209,160,0.12)',
    border: 'rgba(82,209,160,0.44)',
    delta: {
      kept: '完整的 ViT + Projector + LLM 端到端数据流',
      added: '用条件自回归交叉熵算回答误差；Stage 1 冻结 LLM 权重但让梯度穿透只训 Projector，Stage 2 解冻精调',
      outShapeTex: String.raw`\Delta W_{\text{proj}}\ (0.30\%) \to \Delta W_{\text{all}}`,
      outNote: '既学会读图又不冲毁预训练语言能力！',
    },
  },
];

/**
 * Shared progressive formula ladder for Chapter 3 Steps 1, 2, 4, and 5.
 * Mirrors VitFormulaLadder / ClipFormulaLadder layout with KaTeX formula rendering.
 */
export default function VlmFormulaLadder({ activeStage }) {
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
        <span>公式递进阶梯（Ch3 · 空间网格 → Projector → 混合序列/M-RoPE → 两阶段训练）</span>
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
        <span style={{ color: '#63d48c' }}>
          <MathTex tex={current.delta.outShapeTex} />
        </span>
        <span className="mono" style={{ fontSize: '0.78rem', color: '#63d48c' }}>{`（${current.delta.outNote}）`}</span>
      </div>
    </div>
  );
}
