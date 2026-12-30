import { useMemo, useState } from 'react';
import StepControls from '../StepControls.jsx';
import diffData from '../../data/trained/ch4_diffusion_vae.json';
import { computeVaeStats, getNoiseSchedule } from '../../utils/vlmMath.js';
import MseTrapStep from './ch4/MseTrapStep.jsx';
import VaeLabStep from './ch4/VaeLabStep.jsx';
import ForwardNoiseStep from './ch4/ForwardNoiseStep.jsx';
import RealDenoiseStep from './ch4/RealDenoiseStep.jsx';
import CfgLabStep from './ch4/CfgLabStep.jsx';
import DiffusionScaleStep from './ch4/DiffusionScaleStep.jsx';

const STEPS = [
  {
    short: 'MSE 均值模糊实证',
    takeaway: '遇到“朝左猫 / 朝右猫”两个同样合理的答案时，一步 MSE 回归必定塌缩到平均值 E[x|c] = 0，吐出重影糊猫。',
    title: '一步猜图为什么必糊？1D 抛物线 + 求导证明 E[x|c] 重影糊猫',
    desc: '结合 1D 抛物线求导 d(MSE)/dŷ = 2ŷ = 0 与真实 82 参网络解码结果，讲透扩散模型为何必须改成多步去噪。',
    guide: '左右拖动 ŷ 滑块寻找抛物线最低点，再对比下方两个真实猫目标与均值塌缩解码出的重影糊图。',
  },
  {
    short: 'VAE 潜空间编解码',
    takeaway: '直接在高分辨率像素上扩散太贵：VAE 先把图片压小 48 倍进“草稿纸”潜空间，再用重参数化 z = μ + σ⊙ε 保持可导。',
    title: '为什么不直接画高清像素？先压进紧凑草稿纸“潜空间”（64→6→64）',
    desc: '支持实时涂改输入或直拖潜变量 z0..z5 观察重建 MSE，并展开 VAE 重参数化与 KL 闭式正则方程。',
    guide: '先点选图标并拖动 z0..z5 任一滑块，看右侧 8×8 重建图如何随潜向量平滑变形，再展开公式看 μ/σ/KL 分工。',
  },
  {
    short: '前向加噪方差守恒',
    takeaway: '利用重参数化闭式公式 x_t = √ᾱ_t·x_0 + √(1−ᾱ_t)·ε，可从原图一步直跳任意时刻 t，且总能量 α²+σ² 恒守恒于 1。',
    title: '把“清晰比例 × 原图 + 噪声比例 × 雪花”写成等能量加法公式',
    desc: '对比 Linear 与 Cosine 退火日程、方差守恒证明与信噪比 SNR 实时验算，讲清为何系数必须开根号。',
    guide: '拖动加噪步 t 滑块并切换「Linear / Cosine」日程，观察图面雪花增长速度与上方 α²+σ²=1.00 徽章。',
  },
  {
    short: '真去噪得分场',
    takeaway: '网络不直接猜清晰图，而是猜掺进去的雪花 ε_θ；沿着 −ε_θ 方向逐步回退，就能让纯噪粒子稳稳流回双峰并解出清晰小猫。',
    title: '32 颗噪声粒子顺箭头流回双峰，旁边同步解出 8×8 猫图！',
    desc: '展开 DDPM 噪声预测损失、DDIM 两步更新公式与采样器对照表，逐帧核对红点 #0 的实时坐标代入。',
    guide: '拖动步数滑块（或切换目标朝向），观察粒子场如何沿着得分箭头聚拢到指定圆圈，并同步核对右侧解码图。',
  },
  {
    short: 'CFG 丢弃与外推',
    takeaway: 'CFG 沿“条件减空提示”差向量外推 ε̃ = ε_∅ + w(ε_c − ε_∅)，无需外挂分类器就能强化听话度，但 w 过大会过冲失真。',
    title: '让画面更听文字的话：无分类器引导（CFG）的精确向量外推与过冲',
    desc: '结合贝叶斯得分推导与 w 区间效果对照表，实时打印中点步真实去噪器输出与目标圈误差。',
    guide: '依次点击预设「w=1 / w=3 / w=7.5」或拖动滑块，重点看黄点 #0 是稳稳落圈还是被过度外推甩飞。',
  },
  {
    short: '工业模型放大桥',
    takeaway: 'Stable Diffusion 1.5（1.07B）把 4,628 参玩具系统原样放大，其中负责反复去噪的 U-Net 独自吃掉 80.6% 参数。',
    title: '从 4,628 参玩具扩散系统放大到 Stable Diffusion 1.5（1.07B）',
    desc: '对照官方模块名、LDM 4 步方程、SD 1.5 精确 1,066,235,307 参账本与文生图家族规格速查表。',
    guide: '点击架构模块核对 VAE / CLIP-L / U-Net 的正式分工，展开下方账本与家族表看懂为何后续要换 DiT 骨干。',
  },
];

export default function LatentDiffusionStage({ onJumpChapter, onStepVisited }) {
  const [step, setStep] = useState(0);
  const [iconIdx, setIconIdx] = useState(0);
  const [vec64, setVec64] = useState(() => [...diffData.ae.icons[0].vec64]);
  const [tVal, setTVal] = useState(320);
  const [schedule, setSchedule] = useState('cosine');
  const [denoiseStep, setDenoiseStep] = useState(14);
  const [condClass, setCondClass] = useState(0);
  const [cfgW, setCfgW] = useState(3.0);

  const vaeStats = useMemo(() => computeVaeStats(512, 8, 4), []);
  const schedInfo = useMemo(() => getNoiseSchedule(tVal, schedule), [tVal, schedule]);

  const shapes =
    step === 0
      ? [{ label: `塌缩距原点 ${diffData.metrics.mseMeanNorm.toFixed(2)}`, tone: 'hot' }]
      : step === 1
        ? [{ label: '64 → 6 → 64 真 AE', tone: 'q' }, { label: `SD 压缩 ${vaeStats.ratio.toFixed(0)}×`, tone: 'ok' }]
        : step === 2
          ? [{ label: `α²+σ²=${(schedInfo.signalScale ** 2 + schedInfo.noiseScale ** 2).toFixed(2)}`, tone: 'ok' }]
          : step === 3
            ? [{ label: `去噪步 ${denoiseStep}/20`, tone: 'w' }, { label: '实时解码 8×8', tone: 'ok' }]
            : step === 4
              ? [{ label: `CFG w = ${cfgW.toFixed(1)}`, tone: cfgW > 5.5 ? 'hot' : cfgW <= 1.2 ? 'v' : 'ok' }]
              : [{ label: 'TinyDiff ↔ SD 1.5 (~1B)', tone: 'w' }];

  return (
    <StepControls
      steps={STEPS}
      stepIndex={step}
      onStepChange={setStep}
      shapes={shapes}
      locatorId="ch4"
      onJumpChapter={onJumpChapter}
      onStepVisited={onStepVisited}
    >
      {step === 0 && <MseTrapStep />}
      {step === 1 && <VaeLabStep iconIdx={iconIdx} setIconIdx={setIconIdx} vec64={vec64} setVec64={setVec64} />}
      {step === 2 && <ForwardNoiseStep tVal={tVal} setTVal={setTVal} schedule={schedule} setSchedule={setSchedule} />}
      {step === 3 && (
        <RealDenoiseStep
          condClass={condClass}
          setCondClass={setCondClass}
          denoiseStep={denoiseStep}
          setDenoiseStep={setDenoiseStep}
        />
      )}
      {step === 4 && <CfgLabStep condClass={condClass} setCondClass={setCondClass} cfgW={cfgW} setCfgW={setCfgW} />}
      {step === 5 && <DiffusionScaleStep />}
    </StepControls>
  );
}
