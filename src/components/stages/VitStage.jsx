import { useState } from 'react';
import StepControls from '../StepControls.jsx';
import ReceptiveFieldStep from './ch1/ReceptiveFieldStep.jsx';
import PatchifyStep from './ch1/PatchifyStep.jsx';
import PosEncodingStep from './ch1/PosEncodingStep.jsx';
import BidirAttnStep from './ch1/BidirAttnStep.jsx';
import ClsTokenStep from './ch1/ClsTokenStep.jsx';
import VitRelationLabStep from './ch1/VitRelationLabStep.jsx';
import VitAnatomyStep from './ch1/VitAnatomyStep.jsx';

const STEPS = [
  {
    short: '感受野逐层展开',
    title: '什么是感受野？为什么 3×3 卷积叠多层才勉强看见全图？',
    desc: '顺着横向 4 层展开图往回倒推：亲眼看清楚每叠 1 层卷积，深处 1 个格子在原图里的视野边长只 +2。',
  },
  {
    short: 'Patch 切块投影',
    title: 'Patch 是什么？把 4 颗彩色像素拆成 12 个数再乘权重表 W_E',
    desc: '顶部公式阶梯标明本步新加项；展开完整 12×4 权重表 W_E，点任意列看 12 次相乘相加怎样得出特征向量。',
  },
  {
    short: '2D 位置编码',
    title: '为什么要给每块贴坐标门牌？看清 e + 0.55·E_pos 的逐维相加',
    desc: '对调猫耳与地面验证余弦相似度，并在公式解析里实时验算 θ_r / θ_c 正余弦与逐维相加。',
  },
  {
    short: '双向全局注意力',
    title: '摘掉 LLM 写小说的因果掩码，让全图 16 块直接握手',
    desc: '复习 Q/K/V 并现场手算一次点积、÷√4 缩放、-∞ 掩码、Softmax 与加权抄回后的新向量。',
  },
  {
    short: '[CLS] 汇总符',
    title: '请 1 位空白“会议记录员”：[CLS] 怎么加权抄下全图重点？',
    desc: '从 16 行拼成 17 行，实算 [CLS] 打分与第 1 维加权求和，最后把第 2～5 步拼成完整 ViT 论文公式。',
  },
  {
    short: '真任务实测对比',
    title: '12×12 给小动物端菜：真实 PyTorch 浅层 CNN vs Tiny ViT',
    desc: '点 5 个微步看餐桌图一路变形，并逐一回顾第 2～5 步公式与真实张量数值，用汇总对照表打通玩具与真模型。',
  },
  {
    short: 'ViT 解剖与偏置',
    title: '从餐桌小 ViT 放大到真实 ViT-B/16：原论文 4 大方程、86.6M 账本与归纳偏置',
    desc: '对照餐桌迷你版与 ViT-B/16 正式模块名和张量算式，展开 Pre-LN/MSA/MLP 硬核拆解、家族规格表与数据量反超滑块。',
  },
];

export default function VitStage({ onJumpChapter, onStepVisited }) {
  const [step, setStep] = useState(0);

  const shapes =
    step === 0
      ? [{ label: '感受野逐层接力', tone: 'hot' }]
      : step === 1
        ? [{ label: '①②③④ → 12 RGB → d', tone: 'q' }]
        : step === 2
          ? [{ label: 'z = e + E_pos(r,c)', tone: 'w' }]
          : step === 3
            ? [{ label: '去掉因果掩码', tone: 'ok' }]
            : step === 4
              ? [{ label: '16 块 → 17 行 [CLS]', tone: 'ok' }]
              : step === 5
                ? [{ label: '真实 PyTorch 权重', tone: 'ok' }, { label: '微步透视', tone: 'v' }]
                : [{ label: 'ViT-B/16 · 86.6M', tone: 'w' }];

  return (
    <StepControls
      steps={STEPS}
      stepIndex={step}
      onStepChange={setStep}
      shapes={shapes}
      locatorId="ch1"
      onJumpChapter={onJumpChapter}
      onStepVisited={onStepVisited}
    >
      {step === 0 && <ReceptiveFieldStep />}
      {step === 1 && <PatchifyStep />}
      {step === 2 && <PosEncodingStep />}
      {step === 3 && <BidirAttnStep />}
      {step === 4 && <ClsTokenStep />}
      {step === 5 && <VitRelationLabStep />}
      {step === 6 && <VitAnatomyStep />}
    </StepControls>
  );
}
