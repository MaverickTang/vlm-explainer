import MathTex from '../../MathTex.jsx';

const STAGES = [
  {
    id: 1,
    tag: '第 1–2 步',
    name: 'VQ 离散查表 + STE',
    tex: String.raw`\begin{aligned}k^* &= \arg\min_k \|x - e_k\|_2^2 \\ z_q &= z_e + \operatorname{sg}(e_{k^*} - z_e)\end{aligned}`,
    shape: '2×2×3 像素块 → 整数编号 #k',
    tone: '#eab354',
    bg: 'rgba(234,179,84,0.12)',
    border: 'rgba(234,179,84,0.44)',
    delta: {
      kept: 'Ch1–Ch5 分别独立的看图（ViT/VLM）与画图（VAE/DiT）模型',
      added: '用 K-Means / VQ-VAE 把连续像素块查字典编成离散整数编号，并用 STE 直通梯度绕过不可导的 argmin',
      outShape: '整张图片变成长短可控的整数序列（如 4×4 图 → 4 个 VQ 编号）',
    },
  },
  {
    id: 2,
    tag: '第 3 步',
    name: '统一词表自回归',
    tex: String.raw`\begin{aligned}V_{\text{uni}} &= V_{\text{img}} \cup V_{\text{ctrl}} \cup V_{\text{txt}} \\ \mathcal{L} &= -\sum \log P_\theta(u_t \mid u_{<t})\end{aligned}`,
    shape: '26 词通吃 <看图> 与 <画图>',
    tone: '#52d1a0',
    bg: 'rgba(82,209,160,0.12)',
    border: 'rgba(82,209,160,0.44)',
    delta: {
      kept: '把图片离散化后的 VQ 整数编号序列',
      added: '把图像编号、中文词和任务口令塞进同一张大词表，用同一颗因果 Transformer 逐词预测下一个 Token',
      outShape: '同一份 2,930 参权重既能看图写字，也能照字拼图（双任务 100%）',
    },
  },
  {
    id: 3,
    tag: '第 4 步',
    name: 'Transfusion / Janus',
    tex: String.raw`\begin{aligned}\mathcal{L}_{\text{TF}} &= \mathcal{L}_{\text{LM}} + \lambda \mathcal{L}_{\text{diff}} \\ &\text{SigLIP(看)} \oplus \text{VQ(画)}\end{aligned}`,
    shape: '因果文 + 双向图 / 双视觉入口',
    tone: '#7ab3f8',
    bg: 'rgba(122,179,248,0.12)',
    border: 'rgba(122,179,248,0.42)',
    delta: {
      kept: '统一单骨干 Transformer 主体大脑',
      added: '为化解“理解要抽象、画图要细腻”的冲突：Transfusion 混用因果文 + 双向扩散图；Janus-Pro 给理解与生成各配一双专用眼睛',
      outShape: '兼得顶尖看图准确率与细腻无色块画质',
    },
  },
  {
    id: 4,
    tag: '第 6 步',
    name: '具身 VLA 动作桶',
    tex: String.raw`b = \operatorname{round}\!\left(\frac{a - a_{\min}}{a_{\max} - a_{\min}}(B - 1)\right)`,
    shape: '连续机械臂位移 → 256 离散动作词元',
    tone: '#b497f8',
    bg: 'rgba(180,151,248,0.12)',
    border: 'rgba(180,151,248,0.44)',
    delta: {
      kept: '“万物皆可 Token”的统一多模态 Transformer 底座',
      added: '把机械臂平移/旋转/夹爪等连续控制量均匀切成 B=256 个离散桶（或接 Ch5 Flow 动作专家）',
      outShape: '从“看懂、画出”迈向物理世界“动手执行”（RT-2 / OpenVLA / π₀）',
    },
  },
];

/**
 * Shared progressive formula ladder for Chapter 6 Steps 1–6.
 */
export default function UnifiedFormulaLadder({ activeStage }) {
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
        <span>公式递进阶梯（Ch6 · VQ 离散码本 → 统一词表自回归 → 混合掩码/双眼解耦 → 具身 VLA 动作桶）</span>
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
                  fontWeight: isCur ? 600 : 400,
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
