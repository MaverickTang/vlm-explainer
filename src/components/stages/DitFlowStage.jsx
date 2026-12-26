import { useMemo, useState } from 'react';
import StepControls from '../StepControls.jsx';
import ditData from '../../data/trained/ch5_dit_flow.json';
import { runCh5AdaLn, runCh5DdpmPath, runCh5FlowPath } from '../../utils/demoInference.js';
import { computeDitPatchStats } from '../../utils/vlmMath.js';
import UnetVsDitStep from './ch5/UnetVsDitStep.jsx';
import AdaLnCircuitStep from './ch5/AdaLnCircuitStep.jsx';
import DdpmVsFlowStep from './ch5/DdpmVsFlowStep.jsx';
import MmDitStep from './ch5/MmDitStep.jsx';
import Video3dStep from './ch5/Video3dStep.jsx';
import DitScaleStep from './ch5/DitScaleStep.jsx';

const STEPS = [
  {
    short: 'U-Net vs DiT 大图',
    title: '老一代卷积 U-Net 长什么样？为什么 DiT 直接把潜特征切成 Patch？',
    desc: '顶部公式阶梯标明递进；切换 p=2/4/8 实时联动网格疏密与注意力 16× 算力放缩律推导。',
  },
  {
    short: 'adaLN-Zero 电路图',
    title: '怎么把“噪声时间步 t”通知全部 1024 块？看懂 6 旋钮调音电路',
    desc: '展开完整 6 旋钮 (γ₁,β₁,α₁,γ₂,β₂,α₂) 方程与零初始化恒等证明，实时核对第 0 维算账与 α=0 直通。',
  },
  {
    short: '真 DDPM vs Flow 竞速',
    title: '同参数量实测竞速：弯路扩散（DDPM） vs 直线流匹配（Flow）',
    desc: '展开直线速度场 v* = x₁ − x₀ 方程，实时验算粒子 #0 第 1 步欧拉步进并对照 OT 就近配对。',
  },
  {
    short: 'MM-DiT 图文双流',
    title: 'SD3 / Flux 的核心升级：从“文字单向指挥”变成“图文双向共进化”',
    desc: '对照单向 Cross-Attention 与 MM-DiT 双流联合注意力完整方程，看懂“分投影 + 合注意力”为何擅长写字。',
  },
  {
    short: '视频 3D 时空切块',
    title: '从画照片到拍视频（Sora）：把 2D 方块叠成随帧数拉长的 3D 立方体',
    desc: '拖 T=8→64 实时算出 N_3D² 全局格数与时空分离注意力省下的算力倍数。',
  },
  {
    short: '工业模型放大桥',
    title: '从 1,066 参 2D 流场放大到 DiT-XL/2（674.8M）与 Flux（12B）',
    desc: '补齐正式模块名、4 步完整方程、DiT-XL/2 精确 674,834,720 参账本与旗舰家族速查表。',
  },
];

function meanDistToModes(pts, modes) {
  return (
    pts.reduce((sum, p) => {
      const da = Math.hypot(p[0] - modes.a[0], p[1] - modes.a[1]);
      const db = Math.hypot(p[0] - modes.b[0], p[1] - modes.b[1]);
      return sum + Math.min(da, db);
    }, 0) / pts.length
  );
}

export default function DitFlowStage({ onJumpChapter, onStepVisited }) {
  const [step, setStep] = useState(0);
  const [patchP, setPatchP] = useState(4);
  const [tNorm, setTNorm] = useState(0.5);
  const [zeroInit, setZeroInit] = useState(false); // Live slider enabled by default!
  const [nfe, setNfe] = useState(2); // Dramatic win on default view!
  const [framesT, setFramesT] = useState(16);

  const ditStats = useMemo(() => computeDitPatchStats(64, patchP, 1152, 28), [patchP]);
  const adaln = useMemo(() => runCh5AdaLn(ditData.adalnDemo, tNorm, zeroInit), [tNorm, zeroInit]);
  const ddpmPaths = useMemo(
    () => ditData.initParticles.slice(0, 16).map((z) => runCh5DdpmPath(ditData.ddpm.weights, z, nfe)),
    [nfe],
  );
  const flowPaths = useMemo(
    () => ditData.initParticles.slice(0, 16).map((z) => runCh5FlowPath(ditData.flow.weights, z, nfe)),
    [nfe],
  );
  const ddpmErr = useMemo(() => meanDistToModes(ddpmPaths.map((p) => p[p.length - 1]), ditData.modes), [ddpmPaths]);
  const flowErr = useMemo(() => meanDistToModes(flowPaths.map((p) => p[p.length - 1]), ditData.modes), [flowPaths]);

  const shapes =
    step === 0
      ? [{ label: `p=${patchP} → ${ditStats.tokens} Tokens`, tone: 'q' }]
      : step === 1
        ? [{ label: zeroInit ? 'α = 0（恒等直通）' : `α = ${adaln.alpha[0].toFixed(2)}（动态调音）`, tone: zeroInit ? 'ok' : 'v' }]
        : step === 2
          ? [{ label: `${nfe} 步采样`, tone: 'w' }, { label: `Flow ${flowErr.toFixed(2)} vs DDPM ${ddpmErr.toFixed(2)}`, tone: 'ok' }]
          : step === 3
            ? [{ label: '5×5 图文联合注意力', tone: 'q' }]
            : step === 4
              ? [{ label: `${framesT} 帧 → ${(Math.ceil(framesT / 4) * 1024).toLocaleString()} Tok`, tone: 'w' }]
              : [{ label: 'DiT-XL 675M / Flux 12B', tone: 'w' }];

  return (
    <StepControls
      steps={STEPS}
      stepIndex={step}
      onStepChange={setStep}
      shapes={shapes}
      locatorId="ch5"
      onJumpChapter={onJumpChapter}
      onStepVisited={onStepVisited}
    >
      {step === 0 && <UnetVsDitStep patchP={patchP} setPatchP={setPatchP} />}
      {step === 1 && (
        <AdaLnCircuitStep tNorm={tNorm} setTNorm={setTNorm} zeroInit={zeroInit} setZeroInit={setZeroInit} />
      )}
      {step === 2 && <DdpmVsFlowStep nfe={nfe} setNfe={setNfe} />}
      {step === 3 && <MmDitStep />}
      {step === 4 && <Video3dStep framesT={framesT} setFramesT={setFramesT} />}
      {step === 5 && <DitScaleStep />}
    </StepControls>
  );
}
