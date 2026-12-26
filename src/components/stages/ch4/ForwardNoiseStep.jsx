import { useMemo } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import DiffusionFormulaLadder from './DiffusionFormulaLadder.jsx';
import PixelGrid from '../../PixelGrid.jsx';
import { NOISE_12, SCENES } from '../../../data/scenes.js';
import { getNoiseSchedule, mixNoisyScene } from '../../../utils/vlmMath.js';

export default function ForwardNoiseStep({ tVal, setTVal, schedule, setSchedule }) {
  const schedInfo = useMemo(() => getNoiseSchedule(tVal, schedule), [tVal, schedule]);
  const noisyGrid = useMemo(() => mixNoisyScene(SCENES[0].grid12, NOISE_12, tVal, schedule), [tVal, schedule]);

  const curvePts = useMemo(() => {
    const l = [];
    const c = [];
    for (let i = 0; i <= 20; i += 1) {
      const t = i * 50;
      const x = 32 + (i / 20) * 260;
      l.push(`${x},${140 - getNoiseSchedule(t, 'linear').signalScale * 110}`);
      c.push(`${x},${140 - getNoiseSchedule(t, 'cosine').signalScale * 110}`);
    }
    return { l: l.join(' '), c: c.join(' ') };
  }, []);

  const linNow = getNoiseSchedule(tVal, 'linear').signalScale;
  const cosNow = getNoiseSchedule(tVal, 'cosine').signalScale;
  const curX = 32 + (tVal / 1000) * 260;
  const abNow = schedInfo.signalScale ** 2;
  const oneMinusAbNow = schedInfo.noiseScale ** 2;
  const snrNow = abNow / Math.max(1e-6, oneMinusAbNow);

  return (
    <div>
      <DiffusionFormulaLadder activeStage={3} />

      <div className="editorial-callout" style={{ marginBottom: 12 }}>
        <strong>先说人话，再看符号：</strong>
        把“加噪”想象成调音台混音——<code>混合图 = 原图保留比例 × 清晰猫 + 雪花比例 × 随机雪花</code>。
        论文里把“<strong>一路加噪到第 t 步后，还剩多少原图能量</strong>”记作 <code>ᾱ_t</code>（念作 alpha-bar，范围 1→0）；开根号写成 <code>√ᾱ_t</code> 和 <code>√(1-ᾱ_t)</code>，是为了让画面总对比度始终稳在 <code>1.00</code>（不炸白也不发灰）。
      </div>

      <div className="stage-grid-2">
        <div className="panel-box">
          <div className="panel-label"><span>3 图直观加法：原图保留 + 随机雪花 = 混合图</span></div>

          {/* Live visual dimming/brightening synced to slider tVal */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, flexWrap: 'wrap', margin: '10px 0 12px' }}>
            <div style={{ textAlign: 'center', opacity: Math.max(0.22, schedInfo.signalScale) }}>
              <PixelGrid grid={SCENES[0].grid12} size="xs" label={`原图 × ${schedInfo.signalScale.toFixed(2)}`} />
            </div>
            <span className="mono" style={{ fontSize: '1.1rem', color: '#eab354' }}>+</span>
            <div style={{ textAlign: 'center', opacity: Math.max(0.22, schedInfo.noiseScale) }}>
              <PixelGrid grid={NOISE_12} size="xs" label={`雪花 × ${schedInfo.noiseScale.toFixed(2)}`} />
            </div>
            <span className="mono" style={{ fontSize: '1.1rem', color: '#52d1a0' }}>=</span>
            <div style={{ textAlign: 'center' }}>
              <PixelGrid grid={noisyGrid} size="xs" label={`混合 x_${tVal}`} />
            </div>
          </div>

          <div className="vlm-slider-row">
            <span className="mono">{`加噪步 t = ${tVal}`}</span>
            <input type="range" min={0} max={1000} step={20} value={tVal} onChange={(e) => setTVal(Number(e.target.value))} />
          </div>
          <div className="sub-toolbar" style={{ justifyContent: 'center', marginTop: 8 }}>
            <button type="button" className={`seg-btn ${schedule === 'linear' ? 'active' : ''}`} onClick={() => setSchedule('linear')}>Linear 线性退火</button>
            <button type="button" className={`seg-btn ${schedule === 'cosine' ? 'active' : ''}`} onClick={() => setSchedule('cosine')}>Cosine 余弦退火</button>
          </div>
          <div className="vlm-kpi-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginTop: 8 }}>
            <div className="vlm-kpi"><div className="vlm-kpi-label">原图能量 ᾱ_t</div><div className="vlm-kpi-val" style={{ fontSize: '0.9rem' }}>{(schedInfo.signalScale ** 2).toFixed(2)}</div></div>
            <div className="vlm-kpi"><div className="vlm-kpi-label">雪花能量 1-ᾱ_t</div><div className="vlm-kpi-val" style={{ fontSize: '0.9rem' }}>{(schedInfo.noiseScale ** 2).toFixed(2)}</div></div>
            <div className="vlm-kpi" style={{ borderColor: 'var(--ok-border)' }}>
              <div className="vlm-kpi-label">总能量守恒</div>
              <div className="vlm-kpi-val" style={{ fontSize: '0.9rem', color: 'var(--ok-color)' }}>
                {(schedInfo.signalScale ** 2 + schedInfo.noiseScale ** 2).toFixed(2)}
              </div>
            </div>
          </div>
        </div>

        <div className="panel-box">
          <div className="panel-label"><span>原图保留曲线：Linear vs Cosine</span></div>
          <div className="svg-wrap">
            <svg viewBox="0 0 310 165" role="img" aria-label="Linear 与 Cosine 信号保留曲线">
              <rect x="32" y="18" width="260" height="122" fill="#0b0b0c" stroke="rgba(255,255,255,0.08)" />
              <polyline points={curvePts.l} fill="none" stroke="#d4735e" strokeWidth="1.8" strokeDasharray="4 3" />
              <polyline points={curvePts.c} fill="none" stroke="#52d1a0" strokeWidth="2.2" />
              <line x1={curX} y1="18" x2={curX} y2="140" stroke="#eab354" strokeWidth="1.4" strokeDasharray="3 2" />
              {/* Live dots comparing Linear vs Cosine at current t */}
              <circle cx={curX} cy={140 - linNow * 110} r="4.2" fill="#d4735e" stroke="#0b0b0c" strokeWidth="1" />
              <circle cx={curX} cy={140 - cosNow * 110} r="4.2" fill="#52d1a0" stroke="#0b0b0c" strokeWidth="1" />
              <text x="38" y="34" fill="#52d1a0" fontSize="9">{`— Cosine: ${cosNow.toFixed(2)}`}</text>
              <text x="150" y="34" fill="#d4735e" fontSize="9">{`-- Linear: ${linNow.toFixed(2)}`}</text>
              <text x="32" y="156" fill="#8a8884" fontSize="8.5" fontFamily="monospace">t=0 (清晰原图)</text>
              <text x="292" y="156" textAnchor="end" fill="#8a8884" fontSize="8.5" fontFamily="monospace">t=1000 (纯雪花)</text>
            </svg>
          </div>
          <div className="insight-note" style={{ marginTop: 8 }}>
            把 <code>t</code> 拉到 <code>700</code> 左右对比两个圆点：Linear 的信号几乎提前跌没了（变成纯雪花），而 Cosine 还温柔留着一丝轮廓，给模型多留出学习结构的窗口。
          </div>
        </div>
      </div>

      <MathDeepDive
        title="逐步数学解析：单步递推 → 一步闭式 → 方差守恒与信噪比 SNR"
        badge="KaTeX · 3 步公式链"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            前向核心式：
            <MathTex tex={String.raw`x_t = \sqrt{\bar{\alpha}_t}\,x_0 + \sqrt{1 - \bar{\alpha}_t}\,\varepsilon, \qquad \varepsilon \sim \mathcal{N}(0, I)`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            拖动时间步 <MathTex tex="t" /> 或切换退火方案可实时同步下面三张卡片。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={3}
            title="从单步递推化简为“一步直跳任意 t”"
            tone="#eab354"
            shapeTex={String.raw`\bar{\alpha}_t = \prod_{s=1}^{t} \alpha_s \in (0, 1]`}
            tex={String.raw`\begin{aligned}
x_t &= \sqrt{1 - \beta_t}\,x_{t-1} + \sqrt{\beta_t}\,\varepsilon_t, \quad \alpha_t = 1 - \beta_t \\
\Longrightarrow\quad x_t &= \sqrt{\bar{\alpha}_t}\,x_0 + \sqrt{1 - \bar{\alpha}_t}\,\varepsilon
\end{aligned}`}
            summary="虽然前向过程按概念是一步步往图里撒微量雪花，但高斯噪声相加依然是高斯噪声——展开连乘后只需 1 次混合就能直达任意时刻 t，训练效率暴涨上千倍。"
            liveStrip={
              <>
                <span style={{ color: '#eab354', fontWeight: 600 }}>{`当前 t = ${tVal} (${schedule})：`}</span>
                <MathTex
                  tex={String.raw`\sqrt{\bar{\alpha}_{${tVal}}} = ${schedInfo.signalScale.toFixed(3)}, \qquad \sqrt{1 - \bar{\alpha}_{${tVal}}} = ${schedInfo.noiseScale.toFixed(3)}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="2 步合并推导" title="为什么连乘两步高斯加噪能合成单个 ε？" tone="#eab354">
              <p>
                把 <MathTex tex="x_1 = \sqrt{\alpha_1}\,x_0 + \sqrt{1-\alpha_1}\,\varepsilon_1" /> 代入第 2 步：
              </p>
              <MathTex
                display
                tex={String.raw`\begin{aligned}
x_2 &= \sqrt{\alpha_2\alpha_1}\,x_0 + \underbrace{\sqrt{\alpha_2(1-\alpha_1)}\,\varepsilon_1 + \sqrt{1-\alpha_2}\,\varepsilon_2}_{\text{两份独立高斯相加，方差求和}} \\
    &= \sqrt{\alpha_2\alpha_1}\,x_0 + \sqrt{1 - \alpha_2\alpha_1}\,\varepsilon
\end{aligned}`}
              />
              <p>
                因为方差恰好相加为 <MathTex tex={String.raw`\alpha_2(1-\alpha_1) + (1-\alpha_2) = 1 - \alpha_2\alpha_1`} />，用数学归纳法一路滚到第 <MathTex tex="t" /> 步即可得到闭式公式，训练时只需随机抽 1 个 <MathTex tex="t" /> 混好图，完全不必循环 1000 次！
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：一步闭式混音公式"
            to="下一步要做：证明系数为什么必须带根号 √"
          >
            直觉里“混合两张图”似乎写成 <MathTex tex={String.raw`(1-a)x_0 + a\varepsilon`} /> 更简单——下一步计算方差后会发现，不带根号的线性混合会让画面亮度瞬间塌陷。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={3}
            title="总方差恒守恒证明（为何必须开根号？）"
            tone="#52d1a0"
            shapeTex={String.raw`\operatorname{Var}(x_t) \equiv 1.00`}
            tex={String.raw`\begin{aligned}
\operatorname{Var}(x_t)
  &= (\sqrt{\bar{\alpha}_t})^2 \operatorname{Var}(x_0) + (\sqrt{1 - \bar{\alpha}_t})^2 \operatorname{Var}(\varepsilon) \\
  &= \bar{\alpha}_t \cdot 1 + (1 - \bar{\alpha}_t) \cdot 1 = 1.00
\end{aligned}`}
            summary="两个独立随机数相加时，方差是系数的平方和；给权重套上根号后，平方和恒等于 1——从 t=0 到 t=1000，画面总对比度稳稳锁在 1.00。"
            liveStrip={
              <>
                <span style={{ color: '#52d1a0', fontWeight: 600 }}>实时守恒验算：</span>
                <MathTex
                  tex={String.raw`${schedInfo.signalScale.toFixed(3)}^2 + ${schedInfo.noiseScale.toFixed(3)}^2 = ${abNow.toFixed(4)} + ${oneMinusAbNow.toFixed(4)} = ${(abNow + oneMinusAbNow).toFixed(4)}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="反直觉 Q&A" title="如果不加根号直接写 (1−a)x₀ + a·ε 会怎样？" tone="#52d1a0">
              <p>
                假设取中点 <MathTex tex="a = 0.5" />：如果直接用线性系数，输出方差会骤降为 <MathTex tex={String.raw`0.5^2 + 0.5^2 = 0.50`} />（画面能量腰斩，直接发灰发闷，且越往中间方差越塌）。
              </p>
              <p>
                而改用根号系数 <MathTex tex={String.raw`\sqrt{0.5} \approx 0.707`} /> 后，<MathTex tex={String.raw`0.707^2 + 0.707^2 = 1.00`} />，确保喂给去噪网络的输入分布尺度始终稳定。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：守恒的原图能量 ᾱ_t 与雪花能量 1−ᾱ_t"
            to="下一步要做：用信噪比 SNR 对比 Linear 与 Cosine 退火"
          >
            总能量虽然永远等于 1，但“信号占大头”还是“雪花占大头”完全取决于退火曲线设计。下一步用两者的能量比值来量化画面还能看清多少结构。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={3}
            title="信噪比 SNR(t) 与退火曲线选择"
            tone="#7ab3f8"
            shapeTex={String.raw`\operatorname{SNR}(t) \in [0, +\infty)`}
            tex={String.raw`\operatorname{SNR}(t) = \frac{\bar{\alpha}_t}{1 - \bar{\alpha}_t}`}
            summary="信噪比直接刻画“此刻原图能量是雪花能量的几倍”：数值越大画面越清，趋近 0 就彻底淹没成纯雪花。"
            liveStrip={
              <>
                <span style={{ color: '#7ab3f8', fontWeight: 600 }}>{`当前 SNR(${tVal})：`}</span>
                <MathTex
                  tex={String.raw`\operatorname{SNR}(${tVal}) = \frac{${abNow.toFixed(4)}}{${oneMinusAbNow.toFixed(4)}} = ${snrNow > 999 ? '> 999' : snrNow.toFixed(3)}`}
                />
                <span style={{ marginLeft: 10, color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
                  （同 <MathTex tex={`t=${tVal}`} />：Cosine <MathTex tex={String.raw`\sqrt{\bar{\alpha}_t}=${cosNow.toFixed(2)}`} /> vs Linear <MathTex tex={String.raw`${linNow.toFixed(2)}`} />）
                </span>
              </>
            }
          >
            <FormulaDetailFold tag="退火曲线对比" title="为什么现代模型普遍偏爱 Cosine 而不是早期 Linear？" tone="#7ab3f8">
              <p>
                在 <strong>Linear（线性退火）</strong>里，到了 <MathTex tex="t \approx 700" /> 后半段时 <MathTex tex={String.raw`\bar{\alpha}_t`} /> 就已经接近 0，相当于浪费了最后 300 步全在纯雪花里空转。
              </p>
              <p>
                <strong>Cosine（余弦退火）</strong>让中后段的 SNR 衰减更温和，把算力均匀分配给“大轮廓成形”到“细节雕琢”的整个过程。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">“高斯噪声”与“方差”大白话</div>
          随机雪花就是每个像素独立抽一个围绕 0 上下波动的随机数（大多数在中间、极少数偏亮或偏暗），这叫<strong>高斯噪声</strong>；波动剧烈程度叫<strong>方差</strong>。两个独立随机数相加时方差会相加，所以必须用平方和为 1 的根号系数才能稳住总亮度。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">训练神技：一步直跳任意 t，不用循环 1000 次！</div>
          有了上面这条一步到位的公式，训练时只要随机抽 1 个 <code>t</code> 混好图喂给网络，让它猜出刚刚掺进去的那份雪花 <code>ε</code> 就行，训练效率暴涨上百倍。
        </div>
      </div>
    </div>
  );
}
