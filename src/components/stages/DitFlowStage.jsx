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
    takeaway: 'DiT 抛弃手工多尺度卷积 U-Net，直接把潜特征切成 Patch 喂给纯同构 Transformer；切块 p 每减半，注意力算力暴涨 16 倍。',
    title: '老一代卷积 U-Net 长什么样？为什么 DiT 直接把潜特征切成 Patch？',
    desc: '切换 p=2/4/8 联动网格疏密与 16× 算力放缩律推导，并附 U-Net vs DiT 原理对照表。',
    guide: '先切换上方「p=2 / p=4 / p=8」，同时对比右侧潜空间切块密度与下方单层注意力矩阵格数 N² 的倍数变化。',
  },
  {
    short: 'adaLN-Zero 电路图',
    takeaway: 'adaLN-Zero 由条件 (t+c) 回归 6 个调音旋钮 (γ₁,β₁,α₁,γ₂,β₂,α₂)，并将门控 α 初始化为 0，让深层起步等价于恒等直通。',
    title: '怎么把“噪声时间步 t”通知全部 1024 块？看懂 6 旋钮调音电路',
    desc: '展开 6 旋钮调制方程与 α=0 恒等直通证明，实时拖动时间步 t 观察调制系数变化。',
    guide: '先开启/关闭「零初始化 α=0」对比直通与动态调音，再拖动时间步 t 滑块看 6 个旋钮数值如何同步刷新。',
  },
  {
    short: '真 DDPM vs Flow 竞速',
    takeaway: '同样 1,066 参网络，Flow Matching 学的是恒定直线速度 v* = x₁ − x₀，即使只走 2～4 步欧拉积分也能精准落入目标圈。',
    title: '同参数量实测竞速：弯路扩散（DDPM） vs 直线流匹配（Flow）',
    desc: '对照 DDPM 与 Flow Matching 原理表，展开粒子 #0 第 1 步欧拉步进算式与 OT 就近配对直觉。',
    guide: '切换采样步数 NFE（2 / 4 / 8 步），观察左图 DDPM 弯路粒子与右图 Flow 直线粒子谁先稳稳命中目标圈。',
  },
  {
    short: 'MM-DiT 图文双流',
    takeaway: 'MM-DiT 采用“分投影 + 合注意力”，正式打通左下角「文→图」通路，让文本流实时感知画布进度，显著提升海报文字准确度。',
    title: 'SD3 / Flux 的核心升级：从“文字单向指挥”变成“图文双向共进化”',
    desc: '对比单向 Cross-Attention 与 MM-DiT 双流联合注意力矩阵、完整方程与原理对照表。',
    guide: '点击切换「单向 Cross-Attention / MM-DiT 联合双流」，重点观察 5×5 注意力矩阵左下角（文→图）是否点亮。',
  },
  {
    short: '视频 3D 时空切块',
    takeaway: '把多帧潜空间视频切成立体 3D 时空立方体就能直接喂给同一个 Transformer；时空分离注意力可大幅化解 O(N_3D²) 爆炸。',
    title: '从画照片到拍视频（Sora）：把 2D 方块叠成随帧数拉长的 3D 立方体',
    desc: '拖帧数 T=8→64 实时算出 N_3D² 全局格数，对比联合 3D 注意力与时空分离注意力省下的算力倍数。',
    guide: '拖动帧数滑块 T（或点预设 8/16/64 帧），观察立方体拉长后 Token 总数与算力柱状图如何暴涨。',
  },
  {
    short: '工业模型放大桥',
    takeaway: 'DiT-XL/2（674.8M）由 28 层同构积木整齐堆叠而成，adaLN-Zero 投影参数占了一定比例，为迈向 Flux 12B 奠定了扩展范式。',
    title: '从 1,066 参 2D 流场放大到 DiT-XL/2（674.8M）与 Flux（12B）',
    desc: '对照官方模块名、4 步完整方程、DiT-XL/2 精确 674,834,720 参账本与旗舰家族速查表。',
    guide: '点击架构模块核对 PatchEmbed / adaLN-Zero / FinalLayer 分工，展开下方账本与家族表横向对比规模跃迁。',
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
