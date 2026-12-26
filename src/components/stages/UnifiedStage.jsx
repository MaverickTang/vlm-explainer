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
    title: '“把橘猫移到蓝杯右边且光线不变”：拼装双模型为何必然翻车？',
    desc: '3 个微步对比旧方案窄文字漏斗 vs 单骨干直连原图特征，附信息论数据加工不等式与实时 MSE 对比。',
  },
  {
    short: '真 VQ 码本查表',
    title: '把昼夜风景压成整数编号：真 K-Means 码本字典与重建失真',
    desc: '切 K=4/8/16 看 6 张风景图重建失真，展开解析 VQ 最近邻公式、STE 直通梯度与实时亚军距离账。',
  },
  {
    short: '单骨干逐步自回归',
    title: '同一套 2,930 参权重，既能看图说「白天海面」，又能照字画出 4×4 风景！',
    desc: '逐步吐出中文词或 VQ 图像块，展开看 26 词统一词表公式、实时 Logit/注意力读数与精确 2,930 参账本。',
  },
  {
    short: 'Transfusion 与 Janus',
    title: '破解“看懂抽象”与“画得细腻”冲突：混合掩码矩阵 & 双眼睛解耦',
    desc: '交互点按 6×6 混合掩码与双视觉入口，同步读出 Transfusion 混合损失方程与 Janus-Pro 解耦公式。',
  },
  {
    short: '工业模型放大桥',
    title: '从 2,930 参迷你单骨干放大到 Chameleon-7B 与 Janus-Pro-7B',
    desc: '逐模块对照官方名称、公式与规模，含 Chameleon-7B 精确 7,013,158,912 参数账本与 QK-Norm 解析。',
  },
  {
    short: '全站总览与 VLA',
    title: '全站 6 大架构演进全景 + 具身 VLA 动作分桶标尺',
    desc: '收拢全站脉络，拖动滑块实算连续位移到 256 离散动作桶的量化误差，并首尾呼应 Ch4 MSE 陷阱。',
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
