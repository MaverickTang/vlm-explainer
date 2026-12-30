import { useMemo, useState } from 'react';
import StepControls from '../StepControls.jsx';
import uniData from '../../data/trained/ch6_unified.json';
import { runCh6VqLookup } from '../../utils/demoInference.js';
import SplitBottleneckStep from './ch6/SplitBottleneckStep.jsx';
import VqLookupStep from './ch6/VqLookupStep.jsx';
import UnifiedModelLabStep from './ch6/UnifiedModelLabStep.jsx';
import TransfusionJanusStep from './ch6/TransfusionJanusStep.jsx';
import UnifiedScaleStep from './ch6/UnifiedScaleStep.jsx';
import ConvergenceVlaStep from './ch6/ConvergenceVlaStep.jsx';

const STEPS = [
  {
    short: '拼装双模型漏斗',
    takeaway: '把 VLM 和 DiT 靠文字描述硬拼在一起，图像被迫挤过窄文字漏斗，光线、纹理与精准位置会在转述中严重丢失。',
    title: '“把橘猫移到蓝杯右边且光线不变”：拼装双模型为何必然翻车？',
    desc: '用 3 个微步与信息论数据加工不等式对比旧方案文字漏斗 vs 单骨干直连原图特征的实时重建误差。',
    guide: '按「微步 ①→③」点看信息如何经过文字摘要流失，对比下方旧方案与统一单骨干的 MSE 失真数值。',
  },
  {
    short: '真 VQ 码本查表',
    takeaway: 'VQ 把连续像素块映射为离散字典编号，配合 STE 直通估计器 z_q = z_e + sg(e_k* − z_e) 让梯度跨过不可导的 argmin。',
    title: '把昼夜风景压成整数编号：真 K-Means 码本字典与重建失真',
    desc: '切换 K=4/8/16 查看 6 张风景图的重建失真，展开解析 VQ 最近邻公式、STE 梯度桥与三项联合损失。',
    guide: '先切换字典大小「K=4 / K=8 / K=16」对比拼回图细腻度与 MSE，再点任意图块看最近邻原型与亚军距离账。',
  },
  {
    short: '单骨干逐步自回归',
    takeaway: '同一套 2,930 参 Transformer 共享 26 词统一词表：给图就吐中文描述，给字就逐块吐出 VQ 图像编号画风景。',
    title: '同一套 2,930 参权重，既能看图说「白天海面」，又能照字画出 4×4 风景！',
    desc: '逐步运行真实 PyTorch 单骨干前向推理，展开统一词表公式、实时 Logit/注意力读数与精确 2,930 参账本。',
    guide: '在「看图说话 / 照字画画」模式间切换并点步进按钮，观察同一颗模型如何从 26 词大词表里逐格选出文字或图像块。',
  },
  {
    short: 'Transfusion 与 Janus',
    takeaway: '理解要“丢细节抓语义”，画图要“留纹理保像素”：Transfusion 用混合掩码合二为一，Janus-Pro 用双眼睛解耦消除梯度冲突。',
    title: '破解“看懂抽象”与“画得细腻”冲突：混合掩码矩阵 & 双眼睛解耦',
    desc: '交互点按 6×6 混合掩码与双视觉通路，对照三条统一多模态路线（Chameleon / Transfusion / Janus-Pro）原理表。',
    guide: '分别切换 Transfusion 混合掩码与 Janus-Pro「绿路理解 / 紫路生成」，对照下方 3 路线原理对照表理解取舍。',
  },
  {
    short: '工业模型放大桥',
    takeaway: 'Chameleon-7B（7.01B）把 2,930 参统一单骨干按比例放大并加入 QK-Norm 稳住图文混合注意力；Janus-Pro-7B 则保留独立双视觉塔。',
    title: '从 2,930 参迷你单骨干放大到 Chameleon-7B 与 Janus-Pro-7B',
    desc: '逐模块对照官方名称、完整方程与规模，核对 Chameleon-7B 精确 7,013,158,912 参数账本与 QK-Norm 解析。',
    guide: '点击架构模块查看公式与参数推导，展开下方精确账本核对词表、32 层主干与 QK-Norm 稳定性设计。',
  },
  {
    short: '全站总览与 VLA',
    takeaway: '把连续的机械臂位移分桶离散成 256 个动作 Token，多模态理解与生成骨干就直接进化成能动手的具身 VLA。',
    title: '全站 6 大架构演进全景 + 具身 VLA 动作分桶标尺',
    desc: '收拢全站 6 章演进脉络，拖动滑块实算连续位移到 256 离散动作桶的量化误差，首尾呼应 Ch4 MSE 陷阱。',
    guide: '拖动「机械臂左右位移 Δx」滑块，看连续坐标如何实时映射为离散动作编号 #0～#255 并核对量化误差。',
  },
];

export default function UnifiedStage({ onJumpChapter, onStepVisited }) {
  const [step, setStep] = useState(0);
  const [iconIdx, setIconIdx] = useState(0);
  const [kVal, setKVal] = useState(16);
  const [patchIdx, setPatchIdx] = useState(0);
  const [armX, setArmX] = useState(3.2);

  const icon = uniData.icons[iconIdx] || uniData.icons[0];
  const cb = uniData.codebooks[String(kVal)];

  const reconMse = useMemo(() => {
    let s = 0;
    for (let pr = 0; pr < 2; pr += 1) {
      for (let pc = 0; pc < 2; pc += 1) {
        const vec = [];
        for (let dr = 0; dr < 2; dr += 1) {
          for (let dc = 0; dc < 2; dc += 1) vec.push(...icon.rgb[pr * 2 + dr][pc * 2 + dc]);
        }
        const lk = runCh6VqLookup(cb, vec);
        for (let i = 0; i < 12; i += 1) {
          const d = (vec[i] - lk.bestEntry[i]) * 255;
          s += d * d;
        }
      }
    }
    return s / 48;
  }, [icon, cb]);

  const armBin = Math.min(255, Math.max(0, Math.round(((armX + 10) / 20) * 255)));

  const shapes =
    step === 0
      ? [{ label: '编辑保真对比', tone: 'hot' }]
      : step === 1
        ? [{ label: `字典 K=${kVal}`, tone: 'w' }, { label: `误差 MSE=${reconMse.toFixed(0)}`, tone: reconMse < 200 ? 'ok' : 'hot' }]
        : step === 2
          ? [{ label: `${uniData.metrics.unifiedParams} 参数单骨干`, tone: 'ok' }]
          : step === 3
            ? [{ label: '混合掩码 / 双编码', tone: 'q' }]
            : step === 4
              ? [{ label: 'Chameleon / Janus 7B', tone: 'w' }]
              : [{ label: `动作分桶 #${armBin}`, tone: 'k' }];

  return (
    <StepControls
      steps={STEPS}
      stepIndex={step}
      onStepChange={setStep}
      shapes={shapes}
      locatorId="ch6"
      onJumpChapter={onJumpChapter}
      onStepVisited={onStepVisited}
    >
      {step === 0 && <SplitBottleneckStep />}
      {step === 1 && (
        <VqLookupStep
          iconIdx={iconIdx}
          setIconIdx={setIconIdx}
          kVal={kVal}
          setKVal={setKVal}
          patchIdx={patchIdx}
          setPatchIdx={setPatchIdx}
        />
      )}
      {step === 2 && <UnifiedModelLabStep iconIdx={iconIdx} setIconIdx={setIconIdx} />}
      {step === 3 && <TransfusionJanusStep />}
      {step === 4 && <UnifiedScaleStep />}
      {step === 5 && <ConvergenceVlaStep armX={armX} setArmX={setArmX} />}
    </StepControls>
  );
}
