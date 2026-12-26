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
    title: '一步猜图为什么必糊？1D 抛物线 + 求导证明 E[x|c] 重影糊猫',
    desc: '拖滑块找 MSE 最低点并展开闭式求导 d(MSE)/dŷ = 2ŷ = 0，对照真实 82 参网络塌缩解码出的重影糊猫。',
  },
  {
    short: 'VAE 潜空间编解码',
    title: '为什么不直接画高清像素？先压进紧凑草稿纸“潜空间”（64→6→64）',
    desc: '可涂改输入或直拖 z0..z5 实时看重建 MSE，并展开 VAE 重参数化 z = μ + σ⊙ε 与 KL 闭式正则方程。',
  },
  {
    short: '前向加噪方差守恒',
    title: '把“清晰比例 × 原图 + 噪声比例 × 雪花”写成等能量加法公式',
    desc: '一步直跳任意 t 的闭式推导、方差守恒证明与信噪比 SNR 实时验算，讲清为什么系数必须开根号。',
  },
  {
    short: '真去噪得分场',
    title: '自动播放：32 颗噪声粒子顺箭头流回双峰，旁边同步解出 8×8 猫图！',
    desc: '展开 DDPM 噪声预测损失与 DDIM 两步去噪公式，逐帧核对红点 #0 的 x_t → ε_θ → x̂₀ → x_next 实算值。',
  },
  {
    short: 'CFG 丢弃与外推',
    title: '让画面更听文字的话：无分类器引导（CFG）的精确向量外推与过冲',
    desc: '结合贝叶斯得分推导 ε̃ = ε_∅ + w(ε_c − ε_∅)，实时打印中点步真实去噪器输出与目标圈误差。',
  },
  {
    short: '工业模型放大桥',
    title: '从 4,628 参玩具扩散系统放大到 Stable Diffusion 1.5（1.07B）',
    desc: '补齐正式模块名、LDM 4 步方程、SD 1.5 精确 1,066,235,307 参账本与文生图家族规格速查表。',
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
