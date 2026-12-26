import MathTex from '../../MathTex.jsx';

const STAGES = [
  {
    id: 1,
    tag: '第 1 步',
    name: '潜空间 Patchify',
    tex: String.raw`z_{\text{tok}} = \operatorname{Patchify}_p(z) + E_{\text{pos}}`,
    shape: '[H×W×C] → [(H/p·W/p)×D]',
    tone: '#7ab3f8',
    bg: 'rgba(122,179,248,0.12)',
    border: 'rgba(122,179,248,0.42)',
    delta: {
      kept: 'Ch4 压出的紧凑潜空间草稿纸 z ∈ ℝ^(64×64×C)',
      added: '抛弃多尺度手工 U-Net，直接按步长 p 切块映射成等宽 Transformer 序列（复用 LLM 缩放规律）',
      outShape: 'N = (H/p)×(W/p) 个潜空间 Token（p 砍半 → 块数 4× → 注意力 16×）',
    },
  },
  {
    id: 2,
    tag: '第 2 步',
    name: 'adaLN-Zero 调音',
    tex: String.raw`h' = h + \alpha_1 \odot \operatorname{Attn}\!\big((1+\gamma_1)\odot\operatorname{LN}(h)+\beta_1\big)`,
    shape: 't+c → 6 旋钮 (γ,β,α)',
    tone: '#b497f8',
    bg: 'rgba(180,151,248,0.12)',
    border: 'rgba(180,151,248,0.44)',
    delta: {
      kept: '等宽排列的 N 个潜空间 Token 序列 h',
      added: '把时间步 t 与文本条件经 MLP 映射成 6 颗旋钮 (γ₁,β₁,α₁,γ₂,β₂,α₂)，零初始化 α=0 保证起步恒等直通',
      outShape: '每层按噪声进度 t 动态调音，28 层深网稳定起步',
    },
  },
  {
    id: 3,
    tag: '第 3 步',
    name: 'Flow 直线速度场',
    tex: String.raw`x_t = (1-t)x_0 + t x_1,\ v^* = x_1 - x_0`,
    shape: 'x_{t+Δt} = x_t + Δt·v_θ',
    tone: '#63d48c',
    bg: 'rgba(99,212,140,0.12)',
    border: 'rgba(99,212,140,0.44)',
    delta: {
      kept: '同一颗 DiT 去噪骨干网络（参数量一分不加）',
      added: '把弯曲 DDPM 路径改成直线匀速插值 + OT 就近配对，直接回归恒定速度场 v* = x₁ − x₀',
      outShape: '欧拉直步采样：仅 2～4 步即可稳稳直达清晰图像！',
    },
  },
  {
    id: 4,
    tag: '第 4–5 步',
    name: 'MM-DiT & 3D 视频',
    tex: String.raw`\operatorname{Attn}([Q_i;Q_t],[K_i;K_t]),\ N_{\text{3D}} \propto T`,
    shape: '图文双流互看 + (T×H×W)',
    tone: '#eab354',
    bg: 'rgba(234,179,84,0.12)',
    border: 'rgba(234,179,84,0.44)',
    delta: {
      kept: '潜空间 DiT + adaLN-Zero + Flow Matching 直线采样框架',
      added: 'MM-DiT 拼接图文双流做联合双向注意力；视频沿时间轴 T 堆叠成 3D 时空 Patch 立方体',
      outShape: 'Flux / SD3 精准写字 + Sora 级时空统一视频生成',
    },
  },
];

/**
 * Shared progressive formula ladder for Chapter 5 Steps 1–5.
 */
export default function DitFormulaLadder({ activeStage }) {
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
        <span>公式递进阶梯（Ch5 · Patchify → adaLN-Zero → Flow 直线流 → MM-DiT/3D 视频）</span>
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
                  marginTop: 2,
                  marginBottom: 4,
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
