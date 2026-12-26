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
    title: '亲手对调“左猫右杯”↔“左杯右猫”：为什么平均池化后变成同一串数？',
    desc: '顶部公式阶梯标明递进；实算证明 ‖v_GAP(A)−v_GAP(B)‖∞ = 0.000，对照单向量基线（40%）与保留网格的 TinyVLM（100%）。',
  },
  {
    short: '三种连接器结构图',
    title: 'ViT 怎么接入 LLM？用彩色 ①②③④ 拆解 MLP / 2×2 Merger / Q-Former',
    desc: '对照 3 种连接器张量方程、Prefill O((M+T)²) 算力占比与精确参数推导，看懂通道拼接为何省 4 倍 Token。',
  },
  {
    short: '真 VLM 微步实验室',
    title: '真实 8×8 像素空间问答：问“左”自动盯左半，问“右”盯右半',
    desc: '5 个微步全部回挂公式与实时张量（E_vis+E_pos=H₀、5×5 混合掩码、logits/probs），并附 1,352 参精确账本。',
  },
  {
    short: 'AnyRes 与 M-RoPE 图示',
    title: '拒绝把表格强行压成 224×224：从动态切瓦片演进到原生分辨率 M-RoPE',
    desc: '精确算清 1344×672 宽表的 256 / 1,008 / 1,152 Tokens，并展开 M-RoPE [T|H|W] 三段旋转位置方程。',
  },
  {
    short: '两阶段训练梯度流',
    title: '为什么 Stage 1 要冻结 ViT 和 LLM，只训练中间的 Projector？',
    desc: '结合条件自回归损失与链式法则 ∂L/∂W_proj，讲透“冻结权重但透传梯度”、Loss Masking 与灾难性遗忘。',
  },
  {
    short: '工业模型放大桥',
    title: '从 1,352 参迷你 TinyVLM 放大到 LLaVA-1.5-7B（7.06B）与 Qwen2-VL',
    desc: '补齐正式模块名、4 步完整方程、LLaVA-1.5-7B 精确 7,062,902,784 参账本与主流 VLM 家族速查表。',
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
