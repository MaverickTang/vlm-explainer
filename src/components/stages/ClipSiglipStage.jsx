import { useState } from 'react';
import StepControls from '../StepControls.jsx';
import clipData from '../../data/trained/ch2_clip_siglip.json';
import NormalizeStep from './ch2/NormalizeStep.jsx';
import ContrastiveForceStep from './ch2/ContrastiveForceStep.jsx';
import ClipVsSiglipStep from './ch2/ClipVsSiglipStep.jsx';
import DualTowerLabStep from './ch2/DualTowerLabStep.jsx';
import ZeroShotLabStep from './ch2/ZeroShotLabStep.jsx';
import DualTowerScaleStep from './ch2/DualTowerScaleStep.jsx';

/**
 * Chapter 2 (6 clear steps):
 * 1. Normalize -> 2. Contrastive force -> 3. CLIP vs SigLIP (+ live Sigmoid curve)
 * -> 4. Real 8x8 Dual-Tower Training Snapshots -> 5. True Unseen Zero-Shot Lab
 * -> 6. Tiny 2D Dual-Tower <-> Industrial CLIP / SigLIP Scaling Bridge
 */
export default function ClipSiglipStage({ onJumpChapter, onStepVisited }) {
  const [step, setStep] = useState(0);
  const [normed, setNormed] = useState(false);
  const [forcePhase, setForcePhase] = useState(0);
  const [mode, setMode] = useState('clip');
  const [snapIdx, setSnapIdx] = useState(3);
  const [tauScale, setTauScale] = useState(10);
  const [zsPairId, setZsPairId] = useState(5); // Default to TRUE unseen zero-shot "夜晚雪山"
  const [zsTower, setZsTower] = useState('clip');

  const STEPS = [
    {
      short: '为何先归一化',
      title: '维度对齐还不够：为什么一定要把箭头拉到长度 = 1 的单位圆上？',
      desc: '顶部公式阶梯标明递进；配合实时计算表、L2 符号字典与反直觉拷问，看清点积如何变成纯夹角 cos θ。',
    },
    {
      short: '拉近与推远',
      title: '先看 2 对极简样本：对比学习怎么产生“绿拉近 + 红推远”的力？',
      desc: '实时对照 2×2 余弦矩阵、温度倍率 e^t 与 InfoNCE Loss，亲手关掉推远力证明为何发生表示坍缩。',
    },
    {
      short: 'CLIP vs SigLIP',
      title: '两种打分尺子：全局对比 Softmax（CLIP） vs 逐格独立 Sigmoid（SigLIP）',
      desc: '完整对照原论文双损失方程、拖偏置 b 联动 Sigmoid 曲线与 B=32 负样本占比实时验算。',
    },
    {
      short: '真双塔训练快照',
      title: '真实 PyTorch 8×8 像素双塔：6 组训练 + 2 组留出，Epoch 0 → 500 圆环漂移',
      desc: '回挂前文公式并实时打印 î/t̂ 与词向量相加过程，零降维展示 110 参真权重与留出组合泛化。',
    },
    {
      short: '真零样本分类',
      title: '训练从未见过“夜晚雪山”和“白天帆船”，为什么也能一眼认对？',
      desc: '文本向量现拼动态分类权重 W_zs；附 Top-1 vs Top-2 实时手算与温度倍率 p₁/p₂ 指数校验。',
    },
    {
      short: '工业模型放大桥',
      title: '从 2D 小双塔放大到 CLIP-ViT-B/32（151.3M）与 SigLIP-SO400M（878.0M）',
      desc: '补齐正式模块名、完整方程、151,277,313 精确逐项账本与双塔家族规格速查表。',
    },
  ];

  const activeData = mode === 'clip' ? clipData.clip : clipData.siglip;
  const snap = activeData.snapshots[snapIdx] || activeData.snapshots[activeData.snapshots.length - 1];

  const shapes =
    step === 0
      ? [{ label: normed ? 'L2 归一化：长度=1' : '长度不齐干扰点积', tone: normed ? 'ok' : 'hot' }]
      : step === 1
        ? [{ label: forcePhase === 3 ? '表示坍缩 ✗' : '2 对力学直觉', tone: forcePhase === 3 ? 'hot' : 'v' }]
        : step === 2
          ? [{ label: 'Softmax vs Sigmoid', tone: 'w' }]
          : step === 3
            ? [{ label: `${mode.toUpperCase()} · E${snap.epoch}`, tone: 'q' }, { label: `留出零样本 ${Math.round(snap.zeroShotTop1 * 100)}%`, tone: snap.zeroShotTop1 > 0.9 ? 'ok' : 'hot' }]
            : step === 4
              ? [{ label: clipData.pairs[zsPairId]?.isZeroShot ? '真零样本 · 未见组合' : '训练集组合', tone: clipData.pairs[zsPairId]?.isZeroShot ? 'ok' : 'v' }]
              : [{ label: 'CLIP 151M / SigLIP 878M', tone: 'w' }];

  return (
    <StepControls
      steps={STEPS}
      stepIndex={step}
      onStepChange={setStep}
      shapes={shapes}
      locatorId="ch2"
      onJumpChapter={onJumpChapter}
      onStepVisited={onStepVisited}
    >
      {step === 0 && <NormalizeStep normed={normed} setNormed={setNormed} />}
      {step === 1 && <ContrastiveForceStep forcePhase={forcePhase} setForcePhase={setForcePhase} />}
      {step === 2 && <ClipVsSiglipStep />}
      {step === 3 && <DualTowerLabStep mode={mode} setMode={setMode} snapIdx={snapIdx} setSnapIdx={setSnapIdx} />}
      {step === 4 && (
        <ZeroShotLabStep
          zsTower={zsTower}
          setZsTower={setZsTower}
          zsPairId={zsPairId}
          setZsPairId={setZsPairId}
          tauScale={tauScale}
          setTauScale={setTauScale}
        />
      )}
      {step === 5 && <DualTowerScaleStep />}
    </StepControls>
  );
}
