import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import UnifiedFormulaLadder from './UnifiedFormulaLadder.jsx';

const ARCH_TABLE = [
  { name: 'CNN', iface: '2D 像素网格', mask: '局部卷积窗', loss: '分类交叉熵', models: 'ResNet / ConvNeXt' },
  { name: 'ViT', iface: 'Patch 连续向量', mask: '全双向', loss: '分类交叉熵 / 对比', models: 'ViT-B/16 / DINOv2' },
  { name: 'CLIP / SigLIP', iface: '双塔单位向量', mask: '塔内双向', loss: 'Softmax / Sigmoid 对比', models: 'CLIP / SigLIP' },
  { name: 'VLM', iface: 'Patch + 文本拼接', mask: '图双向 + 文因果', loss: '逐词交叉熵', models: 'LLaVA / Qwen2-VL' },
  { name: 'DiT / Flow', iface: 'VAE 潜空间 Patch', mask: '图文联合双向', loss: '猜噪声 / 速度场 v', models: 'SD3 / Flux / Sora' },
  { name: 'Unified', iface: 'VQ 字典或双入口', mask: '因果 / 混合', loss: '交叉熵 + 扩散', models: 'Transfusion / Janus-Pro' },
];

export default function ConvergenceVlaStep({ armX, setArmX }) {
  const rawBin = ((armX + 10) / 20) * 255;
  const armBin = Math.min(255, Math.max(0, Math.round(rawBin)));
  const reconX = -10 + (armBin / 255) * 20;
  const quantErr = Math.abs(armX - reconX);
  const pointerX = 36 + ((armX + 10) / 20) * 448;

  return (
    <div>
      <UnifiedFormulaLadder activeStage={4} />

      <div className="panel-box" style={{ marginBottom: 12 }}>
        <div className="panel-label"><span>全站 6 大视觉与多模态架构全景对照表</span></div>
        <div className="attn-matrix-scroll">
          <table className="vlm-compare-table">
            <thead>
              <tr><th>架构</th><th>表示接口</th><th>注意力 / 掩码</th><th>训练损失</th><th>代表模型</th></tr>
            </thead>
            <tbody>
              {ARCH_TABLE.map((row) => (
                <tr key={row.name} className={row.name === 'Unified' ? 'is-focus' : ''}>
                  <td className="mono" style={{ fontWeight: 500, color: '#f2efe9' }}>{row.name}</td>
                  <td>{row.iface}</td><td>{row.mask}</td><td>{row.loss}</td>
                  <td className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>{row.models}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Continuous Ruler SVG for VLA Action Discretization */}
      <div className="panel-box">
        <div className="panel-label">
          <span>下一站预览 · 具身 VLA（视觉-语言-动作模型）：把连续机械臂坐标变成离散动作词元</span>
          <span className="mono" style={{ color: 'var(--k-color)' }}>{`Δx=${armX.toFixed(1)} cm → #${armBin}/255`}</span>
        </div>

        <div className="svg-wrap wide-scroll" style={{ marginBottom: 8 }}>
          <svg viewBox="0 0 520 82" role="img" aria-label="机械臂连续位移分桶标尺">
            <rect x="36" y="34" width="448" height="14" fill="#131317" stroke="rgba(255,255,255,0.22)" />
            {[-10, -5, 0, 5, 10].map((v) => {
              const x = 36 + ((v + 10) / 20) * 448;
              const b = Math.round(((v + 10) / 20) * 255);
              return (
                <g key={v}>
                  <line x1={x} y1="28" x2={x} y2="54" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />
                  <text x={x} y="68" textAnchor="middle" fill="#a19f9a" fontSize="8.8" fontFamily="monospace">{`${v > 0 ? `+${v}` : v}cm (#${b})`}</text>
                </g>
              );
            })}
            <polygon points={`${pointerX},30 ${pointerX - 6},18 ${pointerX + 6},18`} fill="#52d1a0" />
            <line x1={pointerX} y1="30" x2={pointerX} y2="52" stroke="#52d1a0" strokeWidth="2.4" />
            <text x={Math.min(450, Math.max(70, pointerX))} y="13" textAnchor="middle" fill="#52d1a0" fontSize="9.2" fontFamily="monospace">
              {`ACT_BIN #${armBin}`}
            </text>
          </svg>
        </div>

        <div className="vlm-slider-row" style={{ marginBottom: 10 }}>
          <span className="mono">{`机械臂左右位移 Δx = ${armX.toFixed(1)} cm`}</span>
          <input type="range" min={-10} max={10} step={0.2} value={armX} onChange={(e) => setArmX(Number(e.target.value))} />
        </div>

        <div className="seq-token-strip">
          <span className="seq-token-chip img">[图: 桌面蓝杯]</span>
          <span className="seq-token-chip txt">[字: “把杯子向右推”]</span>
          <span className="mono" style={{ color: 'var(--ink-subtle)' }}>→</span>
          <span className="seq-token-chip action">{`[动作桶 #${armBin}]`}</span>
        </div>
      </div>

      <MathDeepDive
        title="逐步数学式解析：VLA 动作分桶量化公式、量化误差上界与“为什么不用 MSE 直接回归动作？”"
        badge="4 步公式链"
      >
        <div className="formula-flow-intro">
          <span>
            实时位移：
            <MathTex tex={String.raw`\Delta x = ${armX.toFixed(1)}\text{ cm} \;\longleftrightarrow\; \text{动作桶 }\#${armBin}/255`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            拖动上方滑块可同步更新每张卡片里的量化与误差算账。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={4}
            title="连续动作分桶（Encode）"
            tone="#b497f8"
            shapeTex={String.raw`B = 256\ (0..255)`}
            tex={String.raw`b = \operatorname{clip}\!\left(\operatorname{round}\!\left(\frac{a - a_{\min}}{a_{\max} - a_{\min}}\cdot(B - 1)\right),\, 0,\, B - 1\right)`}
            summary="把机械臂安全工作量程内的连续物理位移均匀切成 B = 256 个离散桶，四舍五入后变成可以直接复用 LLM 词表尾部的整数 Token。"
            liveStrip={
              <>
                <span style={{ color: '#b497f8', fontWeight: 600 }}>实时分桶代入：</span>
                <MathTex
                  tex={String.raw`\frac{${armX.toFixed(1)} - (-10)}{20} \times 255 = ${rawBin.toFixed(2)} \;\xrightarrow{\;\operatorname{round}\;}\; \#${armBin}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="符号字典" title="a、[a_min, a_max]、B 与桶号 b 分别表示什么？" tone="#b497f8">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#b497f8' }}>
                    <MathTex tex="a" />（连续物理控制量）
                  </div>
                  比如机械臂末端左右平移 <code>Δx</code>（单位 cm）。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#eab354' }}>
                    <MathTex tex={String.raw`[a_{\min},\, a_{\max}]`} />（安全工作量程）
                  </div>
                  本页取 <code>[−10 cm, +10 cm]</code>，共 <code>20 cm</code> 跨度。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    <MathTex tex="B" /> 与 <MathTex tex="b" />（桶总数与选中桶号）
                  </div>
                  RT-2 / OpenVLA 常用 <code>B = 256</code>（0～255 共 255 段间隔），选中桶号 <code>b</code> 直接复用大模型词表尾部预留 Token。
                </div>
              </div>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：大模型吐出的离散动作桶号 b"
            to="下一步要做：反量化回机械臂能执行的物理位移 â"
          >
            电机听不懂“第 128 号词元”，必须再按同一把标尺把整数桶号翻译回真实厘米数。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={4}
            title="反量化回机械臂指令（Decode）"
            tone="#52d1a0"
            shapeTex={String.raw`\hat{a} \in [-10,\,+10]\text{ cm}`}
            tex={String.raw`\hat{a} = a_{\min} + \frac{b}{B - 1}\cdot(a_{\max} - a_{\min})`}
            summary="将离散桶号按线性比例映射回工作量程，驱动机械臂关节或末端执行器到位（本例一格约 0.78 mm）。"
            liveStrip={
              <>
                <span style={{ color: '#52d1a0', fontWeight: 600 }}>实时反解指令：</span>
                <MathTex
                  tex={String.raw`\hat{a} = -10 + \frac{${armBin}}{255} \times 20 = ${reconX.toFixed(3)}\text{ cm}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="符号说明" title="â 的物理分辨率够日常抓取用吗？" tone="#52d1a0">
              <p>
                在 <code>20 cm</code> 跨度下分 <code>256</code> 桶，每格间隔仅约 <code>0.78 mm</code>；对于抓取杯子、推拉抽屉等桌面操作完全够用。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步算出：量化重建后的位移 â"
            to="下一步校验：离散化最多会带来多少截断误差？"
          >
            只要做四舍五入就一定有舍入误差。下一步算出最大误差上界，确认它稳稳控制在半格以内。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={4}
            title="量化精度上界（严格 ≤ 半格）"
            tone="#eab354"
            shapeTex={String.raw`|a - \hat{a}| \le 0.0392\text{ cm}`}
            tex={String.raw`\begin{aligned}
\Delta a &= \frac{a_{\max} - a_{\min}}{B - 1} = \frac{20}{255} \approx 0.0784\text{ cm} \\
|a - \hat{a}| &\le \frac{\Delta a}{2} \approx 0.0392\text{ cm}
\end{aligned}`}
            summary="任意连续位移与最近桶中心的距离绝对不会超过相邻桶间隔 Δa 的一半——用极小的精度代价换来与 LLM 词表的无缝统一。"
            liveStrip={
              <>
                <span style={{ color: '#eab354', fontWeight: 600 }}>当前误差校验：</span>
                <MathTex
                  tex={String.raw`|a - \hat{a}| = |${armX.toFixed(1)} - ${reconX.toFixed(3)}| = ${quantErr.toFixed(4)}\text{ cm} \le 0.0392\text{ cm}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="符号字典" title="步长 Δa 如何控制分辨率？" tone="#eab354">
              <p>
                <MathTex tex={String.raw`\Delta a`} /> 是相邻两个桶中心之间的物理间隔，控制着机器人动作的最小分辨率。量程越窄或桶数 <MathTex tex="B" /> 越多，半格误差上限 <MathTex tex={String.raw`\Delta a / 2`} /> 就越小。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="单个自由度已变成离散动作 Token"
            to="下一步拼装：7 自由度机械臂完整自回归策略"
          >
            真实机械臂通常有平移、旋转与夹爪共 7 个自由度——把它们依次排成 7 个动作词元，机器人控制就彻底变成了熟悉的自回归“接龙”。
          </FormulaBridge>

          <FormulaStepCard
            step={4}
            total={4}
            title="7 自由度自回归策略（RT-2 / OpenVLA）"
            tone="#7ab3f8"
            shapeTex={String.raw`k = 1,\dots,7`}
            tex={String.raw`P_\theta(a_1\dots a_7 \mid I,\, T_{\text{cmd}}) = \prod_{k=1}^{7} P_\theta(b_k \mid I,\, T_{\text{cmd}},\, b_{<k})`}
            summary="给定相机画面 I 与自然语言指令 T_cmd，统一多模态 Transformer 像续写句子一样逐个吐出 7 个关节/夹爪动作桶号 b₁…b₇。"
            liveStrip={
              <>
                <span style={{ color: '#d4735e', fontWeight: 600 }}>呼应 Ch4 MSE 陷阱：</span>
                256 桶离散概率分布（或 <code>π₀</code> 的 Ch5 Flow Matching 速度场{' '}
                <MathTex tex={String.raw`v_\theta(a_t, t \mid I, T)`} />）都能保留多峰决策，避免平均撞上障碍！
              </>
            }
          >
            <FormulaDetailFold tag="反直觉追问" title="机械臂坐标本来就是连续小数，为什么不直接用 MSE 回归一个小数？" tone="#7ab3f8">
              <p>
                这刚好首尾呼应 <strong>第 4 章第 1 节的 MSE 平均陷阱</strong>！假如桌正中间有个障碍杯子，绕左边 <code>−4 cm</code> 和绕右边 <code>+4 cm</code> 都是满分方案——直接回归 MSE 会把两种答案平均成 <code>0 cm</code>，机械臂就会一头撞上杯子！而 256 桶离散概率分布（或 <code>π₀</code> 使用的 <strong>Ch5 Flow Matching 连续速度场</strong>{' '}
                <MathTex tex={String.raw`v_\theta(a_t, t \mid I, T)`} />）都能保留多峰分布，果断挑一条路线丝滑绕开。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">一整套站点的底层主线：万物皆可 Token</div>
          从第 1 章把照片切成方块，到第 3 章把图和词拼成一条队列，再到第 6 章把风景编进 VQ 字典、把机械臂位移切成 256 个小桶——多模态 AI 演进史的本质，就是<strong>不断打破模态高墙，统一进 Transformer 序列建模</strong>。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">继续往前学：VLA（Vision-Language-Action）</div>
          视觉-语言-动作模型（如 RT-2 / OpenVLA / π₀）正是直接拿这套看图理解或 Flow 直线流底座，多吐出几个控制机械臂关节和夹爪开合的数字——真正从“看懂、画出”走进物理世界“动手去做”。
        </div>
      </div>
    </div>
  );
}
