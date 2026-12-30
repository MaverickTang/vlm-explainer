import { useMemo } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import VlmFormulaLadder from './VlmFormulaLadder.jsx';
import { computeHighResLayout } from '../../../utils/vlmMath.js';

export default function HighResStep({ hrMode, setHrMode }) {
  const hrLayout = useMemo(() => computeHighResLayout(hrMode, 1344, 672), [hrMode]);

  return (
    <div>
      <VlmFormulaLadder activeStage={3} />

      <div className="editorial-callout" style={{ marginBottom: 12 }}>
        <strong>新的痛点：</strong>
        前面 8×8 或 224×224 方图都能顺利切块。可现实里用户常发一张 <strong>又宽又扁的 1344×672 表格截图</strong>——直接硬压成正方形，数字笔画全糊没了！下面一步步看行业怎么破局：
      </div>

      <div className="panel-box">
        <div className="sub-toolbar">
          {[['resize', '① 硬缩放 224×224'], ['anyres', '② AnyRes 动态切瓦片'], ['mrope', '③ 原生分辨率 + M-RoPE']].map(([k, lbl]) => (
            <button key={k} type="button" className={`seg-btn ${hrMode === k ? 'active' : ''}`} onClick={() => setHrMode(k)}>{lbl}</button>
          ))}
        </div>

        <div className="svg-wrap wide-scroll">
          <svg viewBox="0 0 680 156" role="img" aria-label="表格高分辨率处理与 M-RoPE 对比图">
            {hrMode === 'resize' && (
              <g>
                <g transform="translate(18, 22)">
                  <rect width="232" height="106" fill="#13161d" stroke="#a19f9a" strokeWidth="1.2" />
                  <text x="10" y="18" fill="#eab354" fontSize="9.5" fontFamily="monospace">季度营收表 · 1344×672</text>
                  {[30, 50, 70, 90].map((y) => (
                    <line key={y} x1="10" y1={y} x2="222" y2={y} stroke="rgba(255,255,255,0.14)" />
                  ))}
                  {[78, 130, 180].map((x) => (
                    <line key={x} x1={x} y1="26" x2={x} y2="96" stroke="rgba(255,255,255,0.14)" />
                  ))}
                  <text x="18" y="43" fill="#f2efe9" fontSize="8.5" fontFamily="monospace">Q1  128.4  +12%  OK</text>
                  <text x="18" y="63" fill="#f2efe9" fontSize="8.5" fontFamily="monospace">Q2  145.9  +14%  OK</text>
                  <text x="18" y="83" fill="#7ab3f8" fontSize="8.5" fontFamily="monospace">Q3  203.1  +39%  ↑</text>
                </g>

                <path d="M264,74 L350,74" stroke="#d4735e" strokeWidth="2.4" />
                <text x="307" y="62" textAnchor="middle" fill="#d4735e" fontSize="9.5">压扁到 1/3</text>

                <g transform="translate(366, 22)">
                  <rect width="106" height="106" fill="#231615" stroke="#d4735e" strokeWidth="1.6" />
                  {[30, 50, 70, 90].map((y) => (
                    <rect key={y} x="10" y={y} width="86" height="8" rx="4" fill="rgba(212,115,94,0.34)" />
                  ))}
                  <text x="53" y="18" textAnchor="middle" fill="#d4735e" fontSize="8.5" fontFamily="monospace">224×224</text>
                  <text x="53" y="124" textAnchor="middle" fill="#d4735e" fontSize="9.2">小数字糊成马赛克！</text>
                </g>

                <text x="506" y="66" fill="#d4735e" fontSize="10.5">✗ Q3=203.1</text>
                <text x="506" y="86" fill="#a19f9a" fontSize="9.5">被模型猜成 283.7</text>
              </g>
            )}

            {hrMode === 'anyres' && (
              <g>
                <g transform="translate(18, 30)">
                  <rect width="98" height="80" fill="#131a24" stroke="#7ab3f8" strokeWidth="1.3" />
                  <text x="49" y="34" textAnchor="middle" fill="#7ab3f8" fontSize="9.5">全局缩略图</text>
                  <text x="49" y="52" textAnchor="middle" fill="#a19f9a" fontSize="8.2" fontFamily="monospace">负责看整体布局</text>
                </g>
                <text x="136" y="75" textAnchor="middle" fill="#eab354" fontSize="18">+</text>
                {[
                  { c: 0, r: 0, txt: 'Q1  128.4' },
                  { c: 1, r: 0, txt: '+12%  OK' },
                  { c: 2, r: 0, txt: 'Q2  145.9' },
                  { c: 0, r: 1, txt: 'Q3  203.1' },
                  { c: 1, r: 1, txt: '+39%  ↑' },
                  { c: 2, r: 1, txt: '同比大增' },
                ].map((t, i) => (
                  <g key={i} transform={`translate(${156 + t.c * 102}, ${22 + t.r * 50})`}>
                    <rect width="94" height="42" fill="#141e18" stroke="#63d48c" strokeWidth="1.2" />
                    <text x="47" y="17" textAnchor="middle" fill="#63d48c" fontSize="7.8" fontFamily="monospace">{`高清瓦片 #${i + 1}`}</text>
                    <text x="47" y="33" textAnchor="middle" fill="#f2efe9" fontSize="9" fontFamily="monospace">{t.txt}</text>
                  </g>
                ))}
                <text x="330" y="138" textAnchor="middle" fill="#eab354" fontSize="9.4">
                  字变清楚了！但小缺点：瓦片接缝可能切开跨格数字，而且多传缩略图浪费 Token
                </text>
              </g>
            )}

            {hrMode === 'mrope' && (
              <g>
                {/* Keep the recognizable revenue table, now sliced cleanly in native aspect ratio! */}
                <g transform="translate(22, 18)">
                  <rect width="296" height="92" fill="#13161d" stroke="#b497f8" strokeWidth="1.4" />
                  <text x="12" y="36" fill="#f2efe9" fontSize="8.8" fontFamily="monospace">Q1  128.4  +12%  OK</text>
                  <text x="12" y="58" fill="#f2efe9" fontSize="8.8" fontFamily="monospace">Q2  145.9  +14%  OK</text>
                  <text x="12" y="80" fill="#7ab3f8" fontSize="8.8" fontFamily="monospace">Q3  203.1  +39%  ↑</text>
                  {/* Native Patch grid overlay with (T,H,W) coords */}
                  {[1, 2, 3].map((c) => (
                    <line key={`v-${c}`} x1={c * 74} y1="0" x2={c * 74} y2="92" stroke="rgba(180,151,248,0.55)" strokeDasharray="3 2" />
                  ))}
                  <line x1="0" y1="46" x2="296" y2="46" stroke="rgba(180,151,248,0.55)" strokeDasharray="3 2" />
                  {[0, 1, 2, 3].map((c) => (
                    <text key={`top-${c}`} x={c * 74 + 37} y="15" textAnchor="middle" fill="#b497f8" fontSize="7.4" fontFamily="monospace">{`(0,0,${c})`}</text>
                  ))}
                  {[0, 1, 2, 3].map((c) => (
                    <text key={`bot-${c}`} x={c * 74 + 37} y="89" textAnchor="middle" fill="#b497f8" fontSize="7.4" fontFamily="monospace">{`(0,1,${c})`}</text>
                  ))}
                  <text x="148" y="114" textAnchor="middle" fill="#a19f9a" fontSize="8.8">不压扁、不剪接缝：整张宽表按原生比例直吃！</text>
                </g>

                <g transform="translate(348, 22)">
                  <text x="0" y="0" fill="#eab354" fontSize="9.8" fontFamily="monospace">M-RoPE（多模态旋转位置编码）拆 3 段：</text>
                  <rect x="0" y="12" width="84" height="36" fill="rgba(234,179,84,0.22)" stroke="#eab354" />
                  <text x="42" y="34" textAnchor="middle" fill="#eab354" fontSize="10" fontFamily="monospace">T (时间帧)</text>

                  <rect x="92" y="12" width="98" height="36" fill="rgba(122,179,248,0.22)" stroke="#7ab3f8" />
                  <text x="141" y="34" textAnchor="middle" fill="#7ab3f8" fontSize="10" fontFamily="monospace">H (行坐标)</text>

                  <rect x="198" y="12" width="98" height="36" fill="rgba(82,209,160,0.22)" stroke="#52d1a0" />
                  <text x="247" y="34" textAnchor="middle" fill="#52d1a0" fontSize="10" fontFamily="monospace">W (列坐标)</text>

                  <text x="0" y="70" fill="#a19f9a" fontSize="8.8">• 纯文字：T=H=W（退回普通句子顺序）</text>
                  <text x="0" y="86" fill="#a19f9a" fontSize="8.8">• 静态图：T 固定，H/W 标出真实行列</text>
                  <text x="0" y="102" fill="#a19f9a" fontSize="8.8">• 视频：T 随画面帧数递增，时空统一！</text>
                </g>
              </g>
            )}
          </svg>
        </div>

        <div className="insight-note" style={{ marginTop: 8 }}>
          {hrLayout.note}（总 Token ≈ <strong>{hrLayout.tokens}</strong>）
        </div>
      </div>

      <MathDeepDive
        title="逐步数学解析：1344×672 表格 Token 算账 + M-RoPE 三维旋转方程"
        badge="AnyRes vs Native M-RoPE"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            核心目标：
            <MathTex tex={String.raw`(H, W) = (672, 1344) \;\longrightarrow\; \text{不失真且保留 2D/3D 相对位置}`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            切换上方 3 种方案胶囊，同步更新当前方案的 Token 算账高亮。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={3}
            title="同一张 1344×672 宽表：3 种切分方案 Token 算账"
            tone="#eab354"
            shapeTex={String.raw`N_{\text{tok}} = ${hrLayout.tokens.toLocaleString()}`}
            tex={String.raw`\begin{aligned}
\text{AnyRes}:&\quad (\operatorname{round}(W/448)\cdot \operatorname{round}(H/448) + 1)\times 144 = 1{,}008 \\
\text{M-RoPE}:&\quad \lceil W / 28 \rceil \times \lceil H / 28 \rceil = 48 \times 24 = 1{,}152
\end{aligned}`}
            summary="硬缩放 224×224 只花 256 个 Token 但宽压 6×、高压 3×；AnyRes 动态切瓦片保留清晰度但多出接缝和缩略图；原生分辨率按固定步长 28 直接切网格，零裁切零变形。"
            liveStrip={
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ color: hrMode === 'resize' ? '#f4a896' : 'var(--ink-subtle)', fontWeight: hrMode === 'resize' ? 700 : 400 }}>
                  {`① 硬缩放 224×224：16×16 = 256 Tokens（宽压 6×、高压 3×，比例严重扭曲 2:1）`}
                </div>
                <div style={{ color: hrMode === 'anyres' ? '#eab354' : 'var(--ink-subtle)', fontWeight: hrMode === 'anyres' ? 700 : 400 }}>
                  {`② AnyRes 瓦片 (tile=448)：3×2 + 1 缩略图 = 7 张 × 144 = 1,008 Tokens`}
                </div>
                <div style={{ color: hrMode === 'mrope' ? '#b497f8' : 'var(--ink-subtle)', fontWeight: hrMode === 'mrope' ? 700 : 400 }}>
                  {`③ 原生 M-RoPE (步长 28)：48 × 24 = 1,152 Tokens（零裁切零接缝！）`}
                </div>
              </div>
            }
          >
            <FormulaDetailFold tag="为什么步长是 28" title="为什么 Qwen2-VL 原生分辨率的切分步长是 28 而不是 14？" tone="#eab354">
              <p>
                Qwen2-VL 的视觉塔先用 <MathTex tex="P = 14" /> 切出基础 Patch（得到 <MathTex tex={String.raw`96 \times 48`} /> 块），紧接着接上一层 <strong>2×2 Merger</strong> 四合一合并通道，因此最终等价于每 <MathTex tex={String.raw`14 \times 2 = 28`} /> 像素生成 <strong>1 个 LLM 视觉 Token</strong>（<MathTex tex={String.raw`48 \times 24 = 1{,}152`} />）。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：按原生比例切出的 48×24 = 1,152 个视觉 Token"
            to="下一步解决：把 2D 行列与 1D 句子写进同一套旋转位置编码 RoPE"
          >
            原生分辨率的代价是每张图的宽和高都不固定——传统绝对位置编码会立刻失效。先回顾 LLM 里常用的 <strong>1D RoPE</strong> 旋转机制，再看它怎么无痛升级成 3D 的 <strong>M-RoPE</strong>。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={3}
            title="1D RoPE 回顾：靠向量旋转角编码相对距离"
            tone="#7ab3f8"
            shapeTex={String.raw`q_m \cdot k_n \propto (m - n)`}
            tex={String.raw`\begin{aligned}
R(m\theta_k) &= \begin{bmatrix}\cos(m\theta_k) & -\sin(m\theta_k) \\ \sin(m\theta_k) & \cos(m\theta_k)\end{bmatrix} \\
\big(R(m\theta_k)\, q\big)^\top \big(R(n\theta_k)\, k\big) &= q^\top R\big((n-m)\theta_k\big)\, k
\end{aligned}`}
            summary="把注意力头的维度两两成对，按位置号 m 逆时针旋转角度 mθₖ；正交旋转矩阵相乘时绝对位置抵消，点积只依赖两个 Token 的相对距离 (m − n)。"
          >
            <FormulaDetailFold tag="几何直觉" title="为什么旋转矩阵一转置相乘就能只留 (n − m)？" tone="#7ab3f8">
              <p>
                把平面上的一对数 <MathTex tex={String.raw`(x_{2k}, x_{2k+1})`} /> 看成一根表针：Query 转 <MathTex tex={String.raw`m\theta_k`} />、Key 转 <MathTex tex={String.raw`n\theta_k`} />，两根表针之间的夹角只取决于它们相差几格 <MathTex tex={String.raw`(n-m)\theta_k`} />。因此哪怕图像换成前所未见的宽高比，模型依然认得“右边相邻 1 格”“下方隔 2 行”。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：只管 1 条直线距离的 1D 旋转角 mθ_k"
            to="下一步升级：把 d_head 拆成 [T | H | W] 三段独立旋钮 M-RoPE"
          >
            文本只有「前后 1 个方向」，静态图有「行 H、列 W 2 个方向」，视频再多出「时间帧 T」。M-RoPE 干脆把单个注意力头的维度切分成三段，各转各的旋钮。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={3}
            title="M-RoPE 三维多模态旋转位置编码"
            tone="#b497f8"
            shapeTex={String.raw`d_{\text{head}} = d_T + d_H + d_W`}
            tex={String.raw`\begin{aligned}
R_{\text{M-RoPE}}(p_T, p_H, p_W) &= \operatorname{diag}\!\big(R(p_T),\, R(p_H),\, R(p_W)\big) \\
(p_T, p_H, p_W) &= \begin{cases}
(m,\, m,\, m), & \text{纯文本} \\
(t_0,\, r,\, c), & \text{静态图片} \\
(t,\, r,\, c), & \text{视频帧序列}
\end{cases}
\end{aligned}`}
            summary="一套统一的位置编码同时驾驭三种模态：纯文本三段同步退回 1D RoPE；静态图固定 T 只让 H/W 标真实行列；视频帧让 T 随时间递增。"
            liveStrip={
              <>
                <span style={{ color: '#b497f8', fontWeight: 600 }}>Qwen2-VL-7B 实测配比：</span>
                <MathTex tex={String.raw`d_{\text{head}} = 128 \;\Longrightarrow\; [16,\, 24,\, 24]\text{ 对} = 32_T + 48_H + 48_W`} />
              </>
            }
          >
            <FormulaDetailFold tag="逐符号含义 & 反直觉 Q&A" title="T/H/W 分别管什么？为什么纯文本设 p_T = p_H = p_W = m 不伤 LLM？" tone="#b497f8">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#eab354' }}>
                    <MathTex tex="p_T,\ d_T" />（时间轴）
                  </div>
                  视频帧序号 <MathTex tex="t" /> 占用的旋转维度段；静态单图整张共享同一常数 <MathTex tex="t_0" />。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    <MathTex tex="p_H,\ p_W" />（空间行列）
                  </div>
                  Patch 在原生网格中的真实行号 <MathTex tex="r" /> 与列号 <MathTex tex="c" />，让模型天生辨认上下左右。
                </div>
              </div>
              <p>
                当三段坐标同时等于句子位置号 <MathTex tex="m" /> 时，<MathTex tex={String.raw`\operatorname{diag}(R(m), R(m), R(m))`} /> 里的每一对维度转过的角度都跟原版 1D RoPE <strong>严丝合缝一模一样</strong>。也就是说，纯文本对话能力实现零损耗继承，多模态只需要在此基础上顺滑启用 H、W 与 T 旋钮。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="panel-box" style={{ marginTop: 12 }}>
        <div className="panel-label">
          <span>高分辨率输入方案原理对照表（1344×672 宽表基准）</span>
          <span className="mono" style={{ color: 'var(--q-color)' }}>告别硬压扁</span>
        </div>
        <div className="attn-matrix-scroll">
          <table className="vlm-compare-table" style={{ fontSize: '0.8rem' }}>
            <thead>
              <tr>
                <th>分辨率方案</th>
                <th>处理方式</th>
                <th>视觉 Tokens</th>
                <th>长宽比畸变</th>
                <th>代表模型</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ color: '#d4735e', fontWeight: 600, whiteSpace: 'nowrap' }}>固定 Resize 224²</td>
                <td>强行缩放压扁成正方形网格</td>
                <td className="mono">256</td>
                <td>严重（宽表文字被挤糊）</td>
                <td>早期 LLaVA-1.0</td>
              </tr>
              <tr>
                <td style={{ color: '#eab354', fontWeight: 600, whiteSpace: 'nowrap' }}>AnyRes 动态切瓦片</td>
                <td>切多张高分小瓦片 + 1 张全局缩略图</td>
                <td className="mono">1,008（示例）</td>
                <td>低（瓦片边缘仍有接缝）</td>
                <td>LLaVA-NeXT · InternVL 1.5</td>
              </tr>
              <tr>
                <td style={{ color: '#52d1a0', fontWeight: 600, whiteSpace: 'nowrap' }}>原生 NaViT + M-RoPE</td>
                <td>按原生比例直接切 Patch + 3D 旋转编码</td>
                <td className="mono">1,152（步长 28）</td>
                <td>零（无接缝、图文视频统一）</td>
                <td>Qwen2-VL · Qwen2.5-VL</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">RoPE（旋转位置编码）白话一句话</div>
          就是给每个 Token 的向量按位置号轻轻“旋转一个角度”——两个词隔得越远，角度差越大。<code>M-RoPE</code> 只是把这个角度拆成 <code>[时间 T | 行 H | 列 W]</code> 三份独立旋钮。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">从 AnyRes 到原生分辨率</div>
          AnyRes 是过渡妙招（LLaVA-NeXT 用得很稳），但原生分辨率 + M-RoPE（Qwen2-VL / Qwen2.5-VL）直接砍掉了多余缩略图和接缝，看长截图与视频都更顺滑。
        </div>
      </div>
    </div>
  );
}
