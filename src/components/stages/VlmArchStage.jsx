import { useMemo, useState } from 'react';
import StepControls from '../StepControls.jsx';
import vlmData from '../../data/trained/ch3_tiny_vlm.json';
import { computeHighResLayout, computeVlmConnectorStats } from '../../utils/vlmMath.js';
import ClsBlindspotStep from './ch3/ClsBlindspotStep.jsx';
import ConnectorStep from './ch3/ConnectorStep.jsx';
import TinyVlmLabStep from './ch3/TinyVlmLabStep.jsx';
import HighResStep from './ch3/HighResStep.jsx';
import TwoStageTrainStep from './ch3/TwoStageTrainStep.jsx';
import VlmScaleStep from './ch3/VlmScaleStep.jsx';

const STEPS = [
  {
    short: '单 [CLS] 为何左右盲',
    takeaway: '全局平均池化或单一 [CLS] 会把“左猫右杯”和“左杯右猫”挤成一模一样的向量，空间基线只能停在 ~40%。',
    title: '亲手对调“左猫右杯”↔“左杯右猫”：为什么平均池化后变成同一串数？',
    desc: '实算证明 ‖v_GAP(A)−v_GAP(B)‖∞ = 0.000，对比单向量基线（40%）与保留空间网格的 TinyVLM（100%）。',
    guide: '先点「对调左右位置」按钮，观察单向量 GAP 输出差值是否死锁在 0.000，再看下方空间网格如何留住左右顺序。',
  },
  {
    short: '三种连接器结构图',
    takeaway: '2×2 Merger 把相邻 4 块叠进通道而不是求平均，既把视觉 Token 砍掉 4 倍、把注意力算力压至 16%，又保住了相对位置。',
    title: 'ViT 怎么接入 LLM？用彩色 ①②③④ 拆解 MLP / 2×2 Merger / Q-Former',
    desc: '对照 3 种连接器张量方程、Prefill O((M+T)²) 算力占比与原理对照表，看清细节与显存的权衡。',
    guide: '切换顶部「MLP / 2×2 Merger / Q-Former」按钮，观察视觉 Token 数 M 与 Prefill 相对算力百分比如何同步跳变。',
  },
  {
    short: '真 VLM 微步实验室',
    takeaway: '真实 1,352 参 TinyVLM 用 5×5 混合掩码（图像双向 + 文本因果），问“左边”自动把注意力砸向左半块，问“右边”砸向右半块。',
    title: '真实 8×8 像素空间问答：问“左”自动盯左半，问“右”盯右半',
    desc: '5 个微步回挂完整公式与实时张量（E_vis+E_pos=H₀、混合掩码、logits/probs），附 1,352 参精确账本。',
    guide: '先切换样本与问题「左边是什么？/ 右边是什么？」，再顺着微步 ①→⑤ 看真实注意力权重如何精准转向。',
  },
  {
    short: 'AnyRes 与 M-RoPE 图示',
    takeaway: '固定压扁成 224×224 会把宽表文字糊掉；AnyRes 动态切瓦片保留细节，而原生分辨率 + M-RoPE 用 [T|H|W] 统一图文视频。',
    title: '拒绝把表格强行压成 224×224：从动态切瓦片演进到原生分辨率 M-RoPE',
    desc: '算清 1344×672 宽表的 256 / 1,008 / 1,152 Tokens，并展开 M-RoPE [T|H|W] 三段旋转位置方程与方案对照表。',
    guide: '切换「固定压扁 224 / AnyRes 切瓦片 / 原生 NaViT+M-RoPE」，对照 Token 预算、长宽比畸变与细小文字可读性。',
  },
  {
    short: '两阶段训练梯度流',
    takeaway: 'Stage 1“冻结 ViT 和 LLM”不是截断反传，而是让 LLM 权重不改、把梯度透传回随机初始化的 Projector，避免灾难性遗忘。',
    title: '为什么 Stage 1 要冻结 ViT 和 LLM，只训练中间的 Projector？',
    desc: '结合条件自回归损失与链式法则 ∂L/∂W_proj，讲透“锁权重但传梯度”、Loss Masking 与跳过对齐的后果。',
    guide: '切换「Stage 1 对齐 / Stage 2 指令微调 / 跳过 Stage 1」三种模式，观察反向梯度箭头和 LLM 权重是否被随机噪声冲毁。',
  },
  {
    short: '工业模型放大桥',
    takeaway: 'LLaVA-1.5-7B（7.06B）就是把 1,352 参迷你 TinyVLM 原样放大：ViT-L/14 + 2 层 MLP + Vicuna-7B，语言主干占 95.4%。',
    title: '从 1,352 参迷你 TinyVLM 放大到 LLaVA-1.5-7B（7.06B）与 Qwen2-VL',
    desc: '对照官方模块名、4 步完整方程、LLaVA-1.5-7B 精确 7,062,902,784 参账本与主流 VLM 家族速查表。',
    guide: '点击上方架构模块逐个查看正式名与公式，展开下方账本与家族表对比不同代际 VLM 的分辨率与连接器演进。',
  },
];

export default function VlmArchStage({ onJumpChapter, onStepVisited }) {
  const [step, setStep] = useState(0);
  const [connector, setConnector] = useState('merger');
  const [sampleIdx, setSampleIdx] = useState(0);
  const [qIdx, setQIdx] = useState(0);
  const [hrMode, setHrMode] = useState('anyres');
  const [trainStage, setTrainStage] = useState('stage1');

  const connStats = useMemo(() => computeVlmConnectorStats(connector, 224, 14, 1024, 4096), [connector]);
  const hrLayout = useMemo(() => computeHighResLayout(hrMode, 1344, 672), [hrMode]);

  const shapes =
    step === 0
      ? [{ label: `基线 ${Math.round(vlmData.metrics.clsTestAcc * 100)}% vs VLM ${Math.round(vlmData.metrics.vlmTestAcc * 100)}%`, tone: 'ok' }]
      : step === 1
        ? [{ label: `${connStats.visualTokens} 视觉 Tokens`, tone: 'q' }, { label: `算力 ${(connStats.relFlops * 100).toFixed(0)}%`, tone: 'ok' }]
        : step === 2
          ? [{ label: qIdx === 0 ? '问：左边是什么？' : '问：右边是什么？', tone: 'v' }, { label: '5×5 混合掩码', tone: 'ok' }]
          : step === 3
            ? [{ label: `${hrLayout.tokens} Tokens`, tone: 'q' }]
            : step === 4
              ? [{ label: trainStage === 'stage1' ? '锁住权重 · 传梯度' : trainStage === 'stage2' ? '解冻微调 LLM' : '⚠️ 乱梯度冲毁', tone: trainStage === 'skip' ? 'hot' : 'ok' }]
              : [{ label: 'TinyVLM ↔ Qwen2-VL 7B', tone: 'w' }];

  return (
    <StepControls
      steps={STEPS}
      stepIndex={step}
      onStepChange={setStep}
      shapes={shapes}
      locatorId="ch3"
      onJumpChapter={onJumpChapter}
      onStepVisited={onStepVisited}
    >
      {step === 0 && <ClsBlindspotStep />}
      {step === 1 && <ConnectorStep connector={connector} setConnector={setConnector} />}
      {step === 2 && <TinyVlmLabStep sampleIdx={sampleIdx} setSampleIdx={setSampleIdx} qIdx={qIdx} setQIdx={setQIdx} />}
      {step === 3 && <HighResStep hrMode={hrMode} setHrMode={setHrMode} />}
      {step === 4 && <TwoStageTrainStep trainStage={trainStage} setTrainStage={setTrainStage} />}
      {step === 5 && <VlmScaleStep />}
    </StepControls>
  );
}
