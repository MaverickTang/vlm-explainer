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
      takeaway: '先把图像与文字箭头都缩到长度 = 1 的单位圆上，点积才会退化成纯粹的夹角余弦 cos θ，不再受向量长短干扰。',
      title: '维度对齐还不够：为什么一定要把箭头拉到长度 = 1 的单位圆上？',
      desc: '通过实时 L2 归一化验算与符号字典，看清点积为什么会误判“长箭头更相似”以及归一化如何消除量纲偏差。',
      guide: '先点「未归一化 / 已 L2 归一化」切换开关，对比图中箭头长度与右栏点积结果，再展开下方公式卡看 L2 分母计算。',
    },
    {
      short: '拉近与推远',
      takeaway: '对比学习必须同时“拉近对角线匹配对”和“推远非对角线错配对”——只拉不推会让所有向量塌成同一个点。',
      title: '先看 2 对极简样本：对比学习怎么产生“绿拉近 + 红推远”的力？',
      desc: '对照 2×2 余弦矩阵、温度倍率 e^t 与 InfoNCE 损失，亲手关掉推远力验证表示坍缩现象。',
      guide: '按阶段按钮依次看「拉近」「推远」与「关掉推远力」，重点观察单位圆上两个类别箭头是分开还是黏成一团。',
    },
    {
      short: 'CLIP vs SigLIP',
      takeaway: 'CLIP 需要跨卡汇总整批分母做对称 Softmax；SigLIP 改成逐格独立的二元 Sigmoid 并加负偏置 b ≈ −10，省通信且中小 Batch 更稳。',
      title: '两种打分尺子：全局对比 Softmax（CLIP） vs 逐格独立 Sigmoid（SigLIP）',
      desc: '完整对照双损失方程与原理对照表，拖动偏置 b 滑块实时观察 Sigmoid 曲线右移与负样本梯度占比变化。',
      guide: '拖动 b 滑块对比「b=-0.5（失衡）」与「b=-10（常用）」，注意下方 B=32 时负样本损失占比如何被平衡阀压回合理区间。',
    },
    {
      short: '真双塔训练快照',
      takeaway: '真实 PyTorch 110 参小双塔在 6 组训练 + 2 组未见组合上，从 Epoch 0 到 500 沿单位圆自动排开并保持 100% 留出泛化。',
      title: '真实 PyTorch 8×8 像素双塔：6 组训练 + 2 组留出，Epoch 0 → 500 圆环漂移',
      desc: '零降维展示真实 2D 单位圆轨迹、î/t̂ 坐标与词向量相加过程，验证 CLIP 与 SigLIP 的收敛形态差异。',
      guide: '切换「CLIP / SigLIP」并点击「Epoch 0→500」快照按钮，观察同色图文点是否沿圆周两两重合。',
    },
    {
      short: '真零样本分类',
      takeaway: '文本塔把任意候选描述现拼成动态分类矩阵 W_zs，无需重训分类头就能识别训练从未见过的“夜晚雪山”和“白天帆船”。',
      title: '训练从未见过“夜晚雪山”和“白天帆船”，为什么也能一眼认对？',
      desc: '实算余弦相似度与温度倍率 1/τ 缩放后的 Softmax 概率分布，附 Top-1 vs Top-2 实时手算校验。',
      guide: '点选标注「零样本」的未见图文组合，再拖动「放大倍数 1/τ」滑块，看 Top-1 领先概率如何随温度变尖锐。',
    },
    {
      short: '工业模型放大桥',
      takeaway: 'CLIP-ViT-B/32（151.3M）与 SigLIP-SO400M-384（878.0M）与本页 110 参 2D 小双塔结构同构，只是视觉/文本塔按比例放大。',
      title: '从 2D 小双塔放大到 CLIP-ViT-B/32（151.3M）与 SigLIP-SO400M（878.0M）',
      desc: '对照官方模块名、完整方程、151,277,313 精确逐项账本与主流双塔家族规格速查表。',
      guide: '点击上方架构图模块切换说明，展开下方默认打开的账本与家族表核对视觉塔、文本塔与投影层参数占比。',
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
