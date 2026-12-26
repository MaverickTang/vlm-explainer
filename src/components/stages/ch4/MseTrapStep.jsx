import { useMemo, useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import PixelGrid from '../../PixelGrid.jsx';
import { CAT_LEFT_8, CAT_RIGHT_8 } from '../../../data/scenes.js';
import diffData from '../../../data/trained/ch4_diffusion_vae.json';
import { runCh4Decode2D, runCh4MseOneStep, vec64ToRgbGrid } from '../../../utils/demoInference.js';

function ptToSvg(pt, cx = 135, cy = 92, scale = 68) {
  return [cx + pt[0] * scale, cy - pt[1] * scale];
}

export default function MseTrapStep() {
  const [yHat, setYHat] = useState(0);

  const msePoints = useMemo(
    () => diffData.initParticles.map((z) => runCh4MseOneStep(diffData.mseOneStep.weights, z)),
    [],
  );

  // Average landing point of MSE regressor decoded back into a real 8x8 cat image!
  const mseMeanPt = useMemo(() => {
    const sx = msePoints.reduce((a, p) => a + p[0], 0) / msePoints.length;
    const sy = msePoints.reduce((a, p) => a + p[1], 0) / msePoints.length;
    return [sx, sy];
  }, [msePoints]);

  const decodedMean = useMemo(
    () => vec64ToRgbGrid(runCh4Decode2D(diffData.catDecoder.weights, mseMeanPt)),
    [mseMeanPt],
  );

  // 1D exact MSE loss against two equally likely modes (-1 and +1)
  const eLeft = (yHat - -1) ** 2;
  const eRight = (yHat - 1) ** 2;
  const totalMse = 0.5 * (eLeft + eRight); // = yHat^2 + 1
  const meanDist = Math.hypot(mseMeanPt[0], mseMeanPt[1]);

  const curvePts = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 24; i += 1) {
      const v = -1.2 + (i / 24) * 2.4;
      const loss = v * v + 1;
      const x = 36 + ((v + 1.2) / 2.4) * 228;
      const y = 104 - ((loss - 0.8) / 1.8) * 76;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, []);

  const curX = 36 + ((yHat + 1.2) / 2.4) * 228;
  const curY = 104 - ((totalMse - 0.8) / 1.8) * 76;

  return (
    <div>
      <div className="editorial-callout" style={{ marginBottom: 12 }}>
        <strong>先把比喻说透：</strong>
        如果让 AI 画“一只橘猫”，<strong>朝左看（A）</strong>和<strong>朝右看（B）</strong>都是满分答案。
        下面我们把“每张猫图”简写成 2D 地图上的 1 个坐标点（左上绿圈 = 朝左猫，右下蓝圈 = 朝右猫），用真实 PyTorch 解码器把预测点还原回 8×8 小图，亲眼看看<strong>均方误差（MSE，算预测与真值差的平方平均）</strong>为什么必出糊图：
      </div>

      <div className="stage-grid-2">
        <div className="panel-box">
          <div className="panel-label"><span>清晰画法 A / B vs 一步 MSE 解码出来的重影</span></div>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
            <PixelGrid grid={CAT_LEFT_8} size="xs" label="画法 A：朝左猫" />
            <PixelGrid grid={CAT_RIGHT_8} size="xs" label="画法 B：朝右猫" />
            <PixelGrid grid={decodedMean} size="xs" label="MSE 落点解码：糊!" />
          </div>

          <div style={{ background: '#0b0b0c', border: '1px solid var(--border)', padding: 10 }}>
            <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--w-color)', marginBottom: 6 }}>
              亲手拖你的猜测 ŷ（真答案一半在 -1，一半在 +1）：
            </div>
            <div className="vlm-slider-row">
              <span className="mono">ŷ = {yHat.toFixed(2)}</span>
              <input type="range" min={-1.2} max={1.2} step={0.05} value={yHat} onChange={(e) => setYHat(Number(e.target.value))} />
            </div>
            <div className="svg-wrap" style={{ marginTop: 6 }}>
              <svg viewBox="0 0 288 122" role="img" aria-label="1D MSE 抛物线最小值位于 0">
                <line x1="36" y1="104" x2="264" y2="104" stroke="rgba(255,255,255,0.22)" />
                <line x1="150" y1="18" x2="150" y2="104" stroke="rgba(255,255,255,0.14)" strokeDasharray="3 3" />
                <polyline points={curvePts} fill="none" stroke="#eab354" strokeWidth="2.2" />
                <circle cx={curX} cy={curY} r="5" fill={Math.abs(yHat) < 0.12 ? '#d4735e' : '#52d1a0'} stroke="#0b0b0c" strokeWidth="1.2" />
                <text x={54} y="117" textAnchor="middle" fill="#63d48c" fontSize="8.5" fontFamily="monospace">-1 (朝左)</text>
                <text x="150" y="117" textAnchor="middle" fill="#d4735e" fontSize="8.5" fontFamily="monospace">0 (重影最低点!)</text>
                <text x={246} y="117" textAnchor="middle" fill="#7ab3f8" fontSize="8.5" fontFamily="monospace">+1 (朝右)</text>
                <text x="14" y="24" fill="#a19f9a" fontSize="8" fontFamily="monospace">MSE</text>
              </svg>
            </div>
            <div className="vlm-kpi-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginTop: 4 }}>
              <div className="vlm-kpi"><div className="vlm-kpi-label">对 -1 误差</div><div className="vlm-kpi-val" style={{ fontSize: '0.88rem' }}>{eLeft.toFixed(2)}</div></div>
              <div className="vlm-kpi"><div className="vlm-kpi-label">对 +1 误差</div><div className="vlm-kpi-val" style={{ fontSize: '0.88rem' }}>{eRight.toFixed(2)}</div></div>
              <div className="vlm-kpi" style={{ borderColor: Math.abs(yHat) < 0.1 ? 'var(--hot-border)' : 'var(--border)' }}>
                <div className="vlm-kpi-label">平均 MSE</div>
                <div className="vlm-kpi-val" style={{ fontSize: '0.88rem', color: Math.abs(yHat) < 0.1 ? 'var(--hot-color)' : '#f2efe9' }}>
                  {totalMse.toFixed(2)}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="panel-box">
          <div className="panel-label"><span>真实 PyTorch 单步 MSE 回归（2D 图像地图）</span></div>
          <div className="svg-wrap">
            <svg viewBox="0 0 270 206" role="img" aria-label="MSE 单步回归塌缩至双峰正中间">
              <rect x="8" y="8" width="254" height="190" fill="#0b0b0c" stroke="rgba(255,255,255,0.08)" />
              <line x1="135" y1="12" x2="135" y2="176" stroke="rgba(255,255,255,0.08)" />
              <line x1="12" y1="92" x2="258" y2="92" stroke="rgba(255,255,255,0.08)" />

              <circle cx={ptToSvg([-0.75, 0.65])[0]} cy={ptToSvg([-0.75, 0.65])[1]} r="18" fill="rgba(99,212,140,0.14)" stroke="#63d48c" strokeDasharray="3 3" />
              <text x={ptToSvg([-0.75, 0.65])[0]} y={ptToSvg([-0.75, 0.65])[1] - 22} textAnchor="middle" fill="#63d48c" fontSize="8.8">画法 A (朝左猫)</text>

              <circle cx={ptToSvg([0.75, -0.65])[0]} cy={ptToSvg([0.75, -0.65])[1]} r="18" fill="rgba(122,179,248,0.14)" stroke="#7ab3f8" strokeDasharray="3 3" />
              {/* Label cleanly ABOVE blue circle so zero overlap with bottom caption! */}
              <text x={ptToSvg([0.75, -0.65])[0]} y={ptToSvg([0.75, -0.65])[1] - 23} textAnchor="middle" fill="#7ab3f8" fontSize="8.8">画法 B (朝右猫)</text>

              {msePoints.map((pt, i) => {
                const [sx, sy] = ptToSvg(pt);
                return <circle key={i} cx={sx} cy={sy} r="3.4" fill="#d4735e" opacity="0.88" />;
              })}
              <text x="135" y="188" textAnchor="middle" fill="#d4735e" fontSize="8.6" fontFamily="monospace">
                ● 32 次预测全挤死在 (0,0) → 解码必糊！
              </text>
            </svg>
          </div>
          <div className="insight-note hot" style={{ marginTop: 10 }}>
            <strong>刚刚亲手验证了：</strong>你把 ŷ 猜成精准的 <code>+1</code>（完美朝右真猫），平均 MSE 高达 <strong>2.00</strong>；偷懒猜 <code>0</code>（啥也不是的重影糊猫），MSE 却最低（<strong>1.00</strong>）！
          </div>
        </div>
      </div>

      <MathDeepDive
        title="逐步数学解析：求导证明 MSE 为什么必猜均值 E[x | c]？"
        badge="KaTeX · 3 步公式链"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            核心结论：
            <MathTex tex={String.raw`\arg\min_{\hat{y}}\;\mathbb{E}\!\left[\|\hat{y} - x\|^2 \mid c\right] = \mathbb{E}[x \mid c]`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            拖动上方滑块 <MathTex tex={String.raw`\hat{y}`} /> 可实时联动下面每步的抛物线数值与斜率。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={3}
            title="构造双峰样本的平均 MSE 抛物线"
            tone="#eab354"
            shapeTex={String.raw`\hat{y} \in \mathbb{R},\ y \in \{-1, +1\}`}
            tex={String.raw`\begin{aligned}
\operatorname{MSE}(\hat{y})
  &= \tfrac{1}{2}\bigl(\hat{y} - (-1)\bigr)^2 + \tfrac{1}{2}(\hat{y} - 1)^2 \\
  &= \tfrac{1}{2}(\hat{y}^2 + 2\hat{y} + 1 + \hat{y}^2 - 2\hat{y} + 1)
   = \hat{y}^2 + 1
\end{aligned}`}
            summary="当训练集里“朝左猫（−1）”与“朝右猫（+1）”各占 50% 时，一次猜测的期望均方误差恰好退化成一条开口向上、顶点落在 0 的抛物线。"
            liveStrip={
              <>
                <span style={{ color: '#eab354', fontWeight: 600 }}>当前猜测实时算账：</span>
                <MathTex
                  tex={String.raw`\operatorname{MSE}(${yHat.toFixed(2)}) = \tfrac{1}{2}(${(yHat + 1).toFixed(2)})^2 + \tfrac{1}{2}(${(yHat - 1).toFixed(2)})^2 = ${totalMse.toFixed(3)}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="符号含义 & 抵消直觉" title="为什么交叉项会抵消？为什么满分答案 +1 的得分反而最差？" tone="#eab354">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#63d48c' }}>
                    <MathTex tex={String.raw`y = -1,\; +1`} />（两种同样合法的答案）
                  </div>
                  左侧样本是朝左真猫，右侧样本是朝右真猫，条件概率各占 <MathTex tex="50\%" />。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#eab354' }}>
                    <MathTex tex={String.raw`+2\hat{y}\text{ 与 }-2\hat{y}`} />（对称抵消）
                  </div>
                  左、右两个真值对猜测的拉扯正好相反，展开后一次项归零，只剩下惩罚“偏离原点距离”的 <MathTex tex={String.raw`\hat{y}^2 + 1`} />。
                </div>
              </div>
              <p>
                <strong>反直觉算账：</strong>如果你胆大猜成完美的朝右真猫 <MathTex tex={String.raw`\hat{y}=+1`} />，遇到朝右猫误差 <MathTex tex="0" />，但遇到朝左猫误差高达 <MathTex tex={String.raw`(+1 - (-1))^2 = 4`} />，平均 MSE = <MathTex tex="2.00" />；而偷懒猜重影 <MathTex tex="0" />，两边各亏 <MathTex tex="1.00" />，平均只有 <MathTex tex="1.00" />！
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：抛物线损失 MSE(ŷ) = ŷ² + 1"
            to="下一步要做：求一阶导数找出唯一停滞点"
          >
            有了损失曲线后，梯度下降会一路顺着斜率为负的方向下滑，直到斜率归零的地方彻底停住。下一步直接对 <MathTex tex={String.raw`\hat{y}`} /> 求导，看看网络注定会被钉死在哪里。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={3}
            title="闭式求导：唯一全局最低点落在重影原点 0"
            tone="#d4735e"
            shapeTex={String.raw`\frac{d\,\operatorname{MSE}}{d\hat{y}} = 0`}
            tex={String.raw`\frac{d\,\operatorname{MSE}}{d\hat{y}} = 2\hat{y} = 0 \;\Longrightarrow\; \hat{y}^* = 0`}
            summary="不管参数怎么调、算力砸多大，只要目标函数是单步 MSE，一阶导数唯一为零的位置永远是两只猫正中间的“重影最低点”。"
            liveStrip={
              <>
                <span style={{ color: Math.abs(yHat) < 0.1 ? '#f4a896' : '#7ab3f8', fontWeight: 600 }}>当前斜率：</span>
                <MathTex
                  tex={String.raw`\frac{d\,\operatorname{MSE}}{d\hat{y}}\Big|_{\hat{y}=${yHat.toFixed(2)}} = 2(${yHat.toFixed(2)}) = ${(2 * yHat).toFixed(2)}`}
                />
                <span style={{ marginLeft: 8, color: Math.abs(yHat) < 0.05 ? '#f4a896' : 'var(--ink-muted)' }}>
                  {Math.abs(yHat) < 0.05 ? '← 斜率为 0，梯度下降必然停死在重影原点！' : '（梯度会持续把 ŷ 拉回 0）'}
                </span>
              </>
            }
          >
            <FormulaDetailFold tag="反直觉 Q&A" title="网络能不能“学会掷硬币”随机挑 −1 或 +1，而不是每次猜 0？" tone="#d4735e">
              <p>
                <strong>不行。</strong>因为单步回归网络 <MathTex tex={String.raw`f_\theta(c)`} /> 在给定条件 <MathTex tex="c" /> 时只输出一个确定值（或即使喂入噪声，只要损失直接比较 <MathTex tex={String.raw`\|f_\theta(z,c) - x\|^2`} />，由于训练时每次采样到的真值 <MathTex tex="x" /> 与随机噪声 <MathTex tex="z" /> 无关，网络为了最小化平均平方误差，还是会学会忽略 <MathTex tex="z" />、统一吐出常数 <MathTex tex="0" />）。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：1D 闭式结论 ŷ* = 0"
            to="下一步要做：推广到高维图像并用真实 82 参网络验证"
          >
            一维数轴上的“0”只是朝左与朝右的中点；把同样的求导推广到 78 万维像素空间，最低点就会变成所有合法画法的逐像素平均。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={3}
            title="推广到高维图像分布与真实 PyTorch 回归验证"
            tone="#7ab3f8"
            shapeTex={String.raw`x, \hat{y} \in \mathbb{R}^{d}`}
            tex={String.raw`\begin{aligned}
\nabla_{\hat{y}}\,\mathbb{E}\!\left[\|\hat{y} - x\|^2 \mid c\right]
  &= 2\bigl(\hat{y} - \mathbb{E}[x \mid c]\bigr) = 0 \\
\Longrightarrow\quad \hat{y}^* &= \mathbb{E}[x \mid c]
\end{aligned}`}
            summary="在任意高维图像空间里，单步 MSE 的最优解恒等于条件期望 E[x|c]——也就是把所有合理画法叠在一起逐像素取平均，必然糊成重影。"
            liveStrip={
              <>
                <span style={{ color: '#d4735e', fontWeight: 600 }}>真实 PyTorch 单步网络（82 参）32 次预测落点均值：</span>
                <MathTex
                  tex={String.raw`\bar{y} = \begin{bmatrix} ${mseMeanPt[0].toFixed(3)} & ${mseMeanPt[1].toFixed(3)} \end{bmatrix},\quad \|\bar{y}\|_2 = ${meanDist.toFixed(3)}`}
                />
                <span style={{ color: '#f4a896', marginLeft: 8 }}>→ 紧贴原点，解码必出双影糊猫！</span>
              </>
            }
          >
            <FormulaDetailFold tag="为什么扩散能破局？" title="同样是平方误差，为什么多步去噪就不会糊成平均？" tone="#7ab3f8">
              <p>
                关键在于<strong>把“从纯噪声一步猜整图”拆成 20～50 小步</strong>：当噪声很大（<MathTex tex="t \approx T" />）时，模型确实只看得到大致均值；但一旦随随机噪声轻微偏向左边一点点，下一步 <MathTex tex={String.raw`\mathbb{E}[x_0 \mid x_t]`} /> 的条件范围就急剧收缩到“朝左猫”这一峰内，不会再把朝右猫拉进来平均！
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">破局思路：别一步猜整图，改走 20 小步！</div>
          与其从纯噪声一步跳到终点（被迫取平均），不如每一步只问一个简单问题：“我此刻离哪只清晰猫更近一点？”走 20 小步后，不同噪声点会自然分流进绿圈或蓝圈，再也不会糊成重影。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">但如果在高清原像素上走 50 步会算爆！</div>
          一张 <code>512×512</code> 照片有 <strong>78 万</strong>个数，连算 50 步太烧显卡——所以<strong>下一步</strong>我们先学怎么把图片压进紧凑的“草稿纸（潜空间）”，再在草稿纸里做加噪与去噪。
        </div>
      </div>
    </div>
  );
}
