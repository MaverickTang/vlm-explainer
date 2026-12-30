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
    takeaway: '3×3 卷积每叠 1 层，视野边长只 +2，想让左上角和右下角对话得叠好几层。',
    title: '什么是感受野？为什么 3×3 卷积叠多层才勉强看见全图？',
    desc: '顺着横向 4 层展开图往回倒推，亲眼看清局部滑窗的视野天花板，引出 ViT 切块思路。',
    guide: '先点上方「Conv 第 1 层 / 第 2 层 / 第 3 层」，再点高亮黄格移动观察点，看原图红框有没有同时罩住左上橙块和右下蓝块。',
  },
  {
    short: 'Patch 切块投影',
    takeaway: '把 8×8 照片切成 16 块豆腐块，再用同一张权重表 W_E 把每块 12 个 RGB 数译成 4 维视觉单词。',
    title: 'Patch 是什么？把 4 颗彩色像素拆成 12 个数再乘权重表 W_E',
    desc: '对比演示 8×8 (P=2) 与 ViT-B/16 (224×224)，看清 12 次相乘相加如何算出 1 个特征维度。',
    guide: '先点左图任意 P0～P15 方块，再点右栏「维 1～维 4」切换尺子，对照下方 12 项逐项乘积与偏置求和。',
  },
  {
    short: '2D 位置编码',
    takeaway: '注意力本身分不清排队先后，必须把有界的 2D 正余弦位置门牌温和相加进特征向量，维度不变。',
    title: '为什么要给每块贴坐标门牌？看清 e + 0.55·E_pos 的逐维相加',
    desc: '用「对调猫耳与地面」实验与余弦相似度数值，验证开启位置编码前后空间感的真实变化。',
    guide: '点「对调左上(猫耳)与右下(地面)」，再开关「+ 2D 位置编码」，看下方余弦变化量是否从 0.000 跳起来。',
  },
  {
    short: '双向全局注意力',
    takeaway: '图像没有“不能偷看未来”的因果限制：摘掉右上角 −∞ 掩码，第 1 层就能让全图 16 块直接握手。',
    title: '摘掉 LLM 写小说的因果掩码，让全图 16 块直接握手',
    desc: '复习 Q/K/V 角色并实时手算点积、÷√4 缩放、掩码、Softmax 百分比与加权抄写后的新向量。',
    guide: '切换「ViT 双向全局 / LLM 因果掩码」，再点左图 P0 或任意块，对照右栏 4×4 掩码表与 3 步算账结果。',
  },
  {
    short: '[CLS] 汇总符',
    takeaway: '在 16 块队首插入 1 位空白记录员 [CLS]，用同一套注意力按比例抄回全图重点，只交 1 行报告去分类。',
    title: '请 1 位空白“会议记录员”：[CLS] 怎么加权抄下全图重点？',
    desc: '从 16 行拼成 17 行，实算 [CLS] 打分与第 1 维加权求和，并拼出 Ch1 完整的 ViT 核心方程。',
    guide: '先按「①→②→③」点看 [CLS] 提问与抄写过程，再切换「橘猫与蓝杯 / 海边日落」对比同一张白纸抄出的不同数字。',
  },
  {
    short: '真任务实测对比',
    takeaway: '在真实 PyTorch 12×12「端菜匹配」任务上，感受野仅 5×5 的 CNN 猜对 47.5%，而 2 头 TinyViT 达 100%。',
    title: '12×12 给小动物端菜：真实 PyTorch 浅层 CNN vs Tiny ViT',
    desc: '5 个微步驱动餐桌画布实时变形，回挂第 2～5 步公式并逐项核对 1,194 参真权重。',
    guide: '先点 4 个餐桌预设换组合，再顺着微步「①→⑤」走一遍；微步 ④ 可切换「只看头 1 / 只看头 2」观察双头分工。',
  },
  {
    short: 'ViT 解剖与偏置',
    takeaway: '工业标准 ViT-B/16 (86.6M) 与餐桌迷你版结构完全同构，MLP+MSA 占 98.2%，靠大数据反超 CNN 归纳偏置。',
    title: '从餐桌小 ViT 放大到真实 ViT-B/16：原论文 4 大方程、86.6M 账本与归纳偏置',
    desc: '对照官方模块名与完整 Pre-LN 单层剖面，查验 86,567,656 精确账本、家族表与数据量交叉曲线。',
    guide: '切换「餐桌迷你版 / ViT-B/16」点流水线任意方块看推导；最后拖动底部「数据规模」滑块看 ViT 反超 CNN 的临界点。',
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
