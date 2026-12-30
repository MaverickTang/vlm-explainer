import { useId, useMemo } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import VlmFormulaLadder from './VlmFormulaLadder.jsx';
import { computeVlmConnectorStats } from '../../../utils/vlmMath.js';

const PATCH_COLORS = ['#e88d4f', '#7ab3f8', '#52d1a0', '#b497f8'];
const PATCH_NUMS = ['①', '②', '③', '④'];

export default function ConnectorStep({ connector, setConnector }) {
  const uid = useId().replace(/:/g, '');
  const arrowId = `${uid}-ar`;
  const connStats = useMemo(() => computeVlmConnectorStats(connector, 224, 14, 1024, 4096), [connector]);

  return (
    <div>
      <VlmFormulaLadder activeStage={2} />

      <div className="editorial-callout" style={{ marginBottom: 12 }}>
        <strong>保留了全部 Patch 之后撞出的新麻烦：</strong>
        以常见工业 ViT 为例，一张图动辄吐出 <strong>256 块</strong> 1024 维视觉向量，而 LLM 的词向量宽度通常是 <strong>4096</strong>——维度对不上，塞太多 Token 还会让注意力计算量（工程常叫 <code>FLOPs</code>）暴涨。我们需要一个“翻译官”连接器（<code>Projector</code>）：
      </div>

      <div className="panel-box">
        <div className="sub-toolbar">
          <button type="button" className={`seg-btn ${connector === 'mlp' ? 'active' : ''}`} onClick={() => setConnector('mlp')}>2-Layer MLP (LLaVA)</button>
          <button type="button" className={`seg-btn ${connector === 'merger' ? 'active' : ''}`} onClick={() => setConnector('merger')}>2×2 Merger (Qwen2-VL)</button>
          <button type="button" className={`seg-btn ${connector === 'qformer' ? 'active' : ''}`} onClick={() => setConnector('qformer')}>Q-Former (BLIP-2)</button>
        </div>
        <div className="svg-wrap wide-scroll">
          <svg viewBox="0 0 740 162" role="img" aria-label="三种 VLM 连接器结构图">
            <defs>
              <marker id={arrowId} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                <path d="M0,0 L7,3.5 L0,7 z" fill="#eab354" />
              </marker>
            </defs>

            {connector === 'mlp' && (
              <g>
                {/* 2x2 color-coded patches staying separate 1-to-1 */}
                <g transform="translate(24, 24)">
                  {[[0, 0], [44, 0], [0, 44], [44, 44]].map(([dx, dy], i) => (
                    <g key={i}>
                      <rect x={dx} y={dy} width="40" height="40" fill={PATCH_COLORS[i]} fillOpacity="0.28" stroke={PATCH_COLORS[i]} strokeWidth="1.5" />
                      <text x={dx + 20} y={dy + 21} textAnchor="middle" fill={PATCH_COLORS[i]} fontSize="13" fontWeight="700">{PATCH_NUMS[i]}</text>
                      <text x={dx + 20} y={dy + 34} textAnchor="middle" fill="#f2efe9" fontSize="7.6" fontFamily="monospace">1024维</text>
                    </g>
                  ))}
                  <text x="42" y="106" textAnchor="middle" fill="#a19f9a" fontSize="9.2">每块单独翻译（共256块）</text>
                </g>

                <line x1="120" y1="68" x2="178" y2="68" stroke="#eab354" strokeWidth="2" markerEnd={`url(#${arrowId})`} />

                <rect x="184" y="28" width="230" height="80" fill="#1b1715" stroke="#d4735e" strokeWidth="1.6" />
                <text x="299" y="56" textAnchor="middle" fill="#f2efe9" fontSize="11">逐块过 2 层小网络 (MLP)</text>
                <text x="299" y="76" textAnchor="middle" fill="#eab354" fontSize="9.4" fontFamily="monospace">1024 → 4096 → 4096</text>
                <text x="299" y="94" textAnchor="middle" fill="#a19f9a" fontSize="8.4">中间夹一次平滑激活 GELU</text>

                <line x1="414" y1="68" x2="468" y2="68" stroke="#eab354" strokeWidth="2" markerEnd={`url(#${arrowId})`} />

                {/* 4 separate wide output strips */}
                <g transform="translate(476, 16)">
                  {PATCH_COLORS.map((col, i) => (
                    <g key={col}>
                      <rect x="0" y={i * 26} width="224" height="22" fill={col} fillOpacity="0.22" stroke={col} strokeWidth="1.2" />
                      <text x="112" y={i * 26 + 15} textAnchor="middle" fill="#f2efe9" fontSize="9.2" fontFamily="monospace">{`${PATCH_NUMS[i]} 变宽成 4096 维`}</text>
                    </g>
                  ))}
                  <text x="112" y="122" textAnchor="middle" fill="#63d48c" fontSize="9.4">仍是 256 个 Token · 零信息丢弃</text>
                </g>
              </g>
            )}

            {connector === 'merger' && (
              <g>
                <g transform="translate(24, 24)">
                  {[[0, 0], [44, 0], [0, 44], [44, 44]].map(([dx, dy], i) => (
                    <g key={i}>
                      <rect x={dx} y={dy} width="40" height="40" fill={PATCH_COLORS[i]} fillOpacity="0.28" stroke={PATCH_COLORS[i]} strokeWidth="1.5" />
                      <text x={dx + 20} y={dy + 20} textAnchor="middle" fill={PATCH_COLORS[i]} fontSize="13" fontWeight="700">{PATCH_NUMS[i]}</text>
                      <text x={dx + 20} y={dy + 34} textAnchor="middle" fill="#f2efe9" fontSize="8" fontFamily="monospace">1024维</text>
                    </g>
                  ))}
                  <text x="42" y="106" textAnchor="middle" fill="#a19f9a" fontSize="9.2">相邻 2×2 四块空间拼图</text>
                </g>

                <line x1="120" y1="68" x2="184" y2="68" stroke="#eab354" strokeWidth="2" markerEnd={`url(#${arrowId})`} />
                <text x="152" y="58" textAnchor="middle" fill="#eab354" fontSize="9">首尾拼接</text>

                <g transform="translate(192, 16)">
                  {PATCH_COLORS.map((col, i) => (
                    <g key={col}>
                      <rect x="0" y={i * 25} width="108" height="23" fill={col} fillOpacity="0.28" stroke={col} strokeWidth="1.2" />
                      <text x="54" y={i * 25 + 15} textAnchor="middle" fill="#f2efe9" fontSize="9.5" fontFamily="monospace">{`${PATCH_NUMS[i]} · 1024`}</text>
                    </g>
                  ))}
                  <text x="54" y="118" textAnchor="middle" fill="#f2efe9" fontSize="9.5" fontFamily="monospace">1 个厚向量 (4096维)</text>
                </g>

                <line x1="306" y1="68" x2="348" y2="68" stroke="#eab354" strokeWidth="2" markerEnd={`url(#${arrowId})`} />

                <rect x="352" y="34" width="144" height="68" fill="#1b1715" stroke="#d4735e" strokeWidth="1.5" />
                <text x="424" y="64" textAnchor="middle" fill="#f2efe9" fontSize="11">2层 MLP</text>
                <text x="424" y="84" textAnchor="middle" fill="#eab354" fontSize="9.5" fontFamily="monospace">4096 → 4096</text>

                <line x1="496" y1="68" x2="536" y2="68" stroke="#eab354" strokeWidth="2" markerEnd={`url(#${arrowId})`} />

                <rect x="540" y="28" width="174" height="86" fill="#0b0b0c" stroke="#52d1a0" strokeWidth="1.3" />
                <text x="627" y="64" textAnchor="middle" fill="#52d1a0" fontSize="12" fontFamily="monospace">64 × 4096</text>
                <text x="627" y="88" textAnchor="middle" fill="#63d48c" fontSize="10">Token 数直接砍 4 倍！</text>
              </g>
            )}

            {connector === 'qformer' && (
              <g>
                {/* 4 patches serving as library */}
                <g transform="translate(24, 24)">
                  {[[0, 0], [44, 0], [0, 44], [44, 44]].map(([dx, dy], i) => (
                    <g key={i}>
                      <rect x={dx} y={dy} width="40" height="40" fill={PATCH_COLORS[i]} fillOpacity="0.22" stroke={PATCH_COLORS[i]} strokeWidth="1.3" />
                      <text x={dx + 20} y={dy + 25} textAnchor="middle" fill={PATCH_COLORS[i]} fontSize="12" fontWeight="700">{PATCH_NUMS[i]}</text>
                    </g>
                  ))}
                  <text x="42" y="106" textAnchor="middle" fill="#a19f9a" fontSize="9">全图 256 块视觉库</text>
                </g>

                {/* Cross-attention dashed beams */}
                {[18, 52, 86].map((qy, idx) => (
                  <g key={idx}>
                    <line x1="112" y1={44 + idx * 20} x2="210" y2={qy + 22} stroke="#b497f8" strokeWidth="1.3" strokeDasharray="3 2" />
                    <rect x="214" y={qy + 8} width="150" height="28" fill="#1b1824" stroke="#b497f8" strokeWidth="1.3" />
                    <text x="289" y={qy + 26} textAnchor="middle" fill="#f2efe9" fontSize="9.2" fontFamily="monospace">{`提问槽 Q${idx + 1}（共32个）`}</text>
                    <line x1="364" y1={qy + 22} x2="466" y2={qy + 22} stroke="#eab354" strokeWidth="1.5" markerEnd={`url(#${arrowId})`} />
                  </g>
                ))}
                <text x="289" y="138" textAnchor="middle" fill="#b497f8" fontSize="8.8">交叉注意力：32 位记者去整张图里各自摘重点</text>

                <rect x="472" y="24" width="234" height="90" fill="#0b0b0c" stroke="#52d1a0" strokeWidth="1.3" />
                <text x="589" y="58" textAnchor="middle" fill="#52d1a0" fontSize="12" fontFamily="monospace">固定吐 32 × 4096</text>
                <text x="589" y="82" textAnchor="middle" fill="#eab354" fontSize="9.6">极省算力 · 易漏掉角落小字</text>
              </g>
            )}
          </svg>
        </div>
        <div className="vlm-kpi-grid" style={{ marginTop: 10 }}>
          <div className="vlm-kpi"><div className="vlm-kpi-label">送给 LLM 的视觉 Token</div><div className="vlm-kpi-val">{connStats.visualTokens}</div></div>
          <div className="vlm-kpi"><div className="vlm-kpi-label">相对读图阶段计算量</div><div className="vlm-kpi-val" style={{ color: 'var(--ok-color)' }}>{`${(connStats.relFlops * 100).toFixed(1)}%`}</div></div>
          <div className="vlm-kpi"><div className="vlm-kpi-label">连接器参数量</div><div className="vlm-kpi-val">{`${(connStats.projectorParams / 1e6).toFixed(1)}M`}</div></div>
        </div>
      </div>

      <MathDeepDive
        title="逐步数学解析：3 种连接器算式、Prefill 注意力省在哪 & 精确参数手算"
        badge="MLP / 2×2 Merger / Q-Former"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            对齐目标：
            <MathTex tex={String.raw`H_{\text{vis}} \in \mathbb{R}^{256\times 1024} \;\xrightarrow{\;\operatorname{Proj}\;}\; E_{\text{vis}} \in \mathbb{R}^{M\times 4096}`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            切换上方 3 种连接器胶囊，下方第 4 步会实时重算 Token 压缩比与注意力计算量。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={4}
            title="方案 ①：2-Layer MLP（LLaVA · 逐块 1-to-1 无损翻译）"
            tone="#eab354"
            shapeTex={String.raw`[256\times 1024] \to [256\times 4096]`}
            tex={String.raw`\begin{aligned}
E_{\text{vis}} &= \operatorname{GELU}(H_{\text{vis}} W_1 + b_1)\, W_2 + b_2 \\
W_1 &\in \mathbb{R}^{1024\times 4096},\quad W_2 \in \mathbb{R}^{4096\times 4096}
\end{aligned}`}
            summary="最朴素也最稳健的翻译官：不合并任何视觉块，只把每块 1024 维的特征独立拉宽成 LLM 词空间 4096 维，零空间信息丢弃。"
            liveStrip={
              <>
                <span style={{ color: connector === 'mlp' ? '#eab354' : 'var(--ink-subtle)', fontWeight: 600 }}>
                  {connector === 'mlp' ? '★ 当前选中：' : '参考参数：'}
                </span>
                <MathTex tex={String.raw`M = 256\ (1\times),\quad P_{\text{MLP}} = 1024\times 4096 + 4096 + 4096^2 + 4096 = 20{,}979{,}712`} />
              </>
            }
          >
            <FormulaDetailFold tag="结构含义" title="为什么用两层 MLP + GELU，而不是单层线性映射？" tone="#eab354">
              <p>
                早期 LLaVA-1.0 只用了单层线性矩阵 <MathTex tex={String.raw`H_{\text{vis}} W`} />，表达能力有限。LLaVA-1.5 升级成两层带 <strong>GELU</strong> 非线性激活的 MLP 后，能更好地把 CLIP 的几何超球面特征“扭转”贴合进 LLM 的词嵌入流形，同时只占 7B 总参数的 <strong>0.30%</strong>（约 21.0M）。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="方案 ① 留住了全部细节，但 256 个 Token 太长"
            to="方案 ② 用「通道拼接」在不丢次序的前提下把 Token 砍 4 倍"
          >
            如果把一张高清图切成上千块，每块都 1-to-1 送进 LLM，Prefill 显存和首字延迟都会爆掉。怎么省下 75% 的 Token，同时又不犯上一节“平均池化毁顺序”的错？
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={4}
            title="方案 ②：2×2 Merger / PixelShuffle（Qwen2-VL · 空间换通道）"
            tone="#52d1a0"
            shapeTex={String.raw`[256\times 1024] \to [64\times 4096]`}
            tex={String.raw`\begin{aligned}
H_{\text{cat}} &= \operatorname{Reshape}(H_{\text{vis}},\; [64,\; 4\times 1024]) \\
E_{\text{vis}} &= \operatorname{GELU}(H_{\text{cat}} W_1 + b_1)\, W_2 + b_2
\end{aligned}`}
            summary="把相邻 2×2 四块的特征首尾拼进通道维（变成 4096 维厚向量）而非求平均，再过两层 MLP——Token 数直接砍成 1/4（256 → 64），却完整留住谁在左上、谁在右下。"
            liveStrip={
              <>
                <span style={{ color: connector === 'merger' ? '#52d1a0' : 'var(--ink-subtle)', fontWeight: 600 }}>
                  {connector === 'merger' ? '★ 当前选中：' : '参考参数：'}
                </span>
                <MathTex tex={String.raw`M = 64\ (4\times\text{ 压缩}),\quad P_{\text{Merger}} = 4096^2 + 4096 + 4096^2 + 4096 = 33{,}562{,}624`} />
              </>
            }
          >
            <FormulaDetailFold tag="通道拼接 vs 平均" title="为什么拼接（Concat）比 2×2 平均池化强得多？" tone="#52d1a0">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#d4735e' }}>2×2 平均池化</div>
                  把 4 块 1024 维相加除以 4，仍只有 1024 维——左上与右下对调后完全一样，细小汉字笔画直接糊死。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#52d1a0' }}>2×2 通道拼接</div>
                  像叠 4 张扑克牌一样拼进通道：第 0–1023 维永远是左上，第 3072–4095 维永远是右下——<strong>多保留 4 倍空间排列信息</strong>。
                </div>
              </div>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="方案 ② 按固定 4× 比例压缩，Token 仍随原图变大而增长"
            to="方案 ③ 用固定数量的可学习提问槽「跨图摘重点」"
          >
            如果追求无论图片多大、送进 LLM 的视觉 Token 数都死死封顶在常数级（比如 32 个），就轮到早期 BLIP-2 的 Q-Former 登场了。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={4}
            title="方案 ③：Q-Former（BLIP-2 · 固定 32 槽交叉注意力摘要）"
            tone="#b497f8"
            shapeTex={String.raw`[256\times 1024] \to [32\times 4096]`}
            tex={String.raw`E_{\text{vis}} = \operatorname{CrossAttn}\!\big(Q_{32},\; K = H_{\text{vis}},\; V = H_{\text{vis}}\big)\, W_o`}
            summary="准备 32 个可学习的“提问槽”向量 Q₃₂，让它们作为 Query 去全图 256 块特征库里各自摘重点，固定吐出 32 个视觉词元送给 LLM。"
            liveStrip={
              <>
                <span style={{ color: connector === 'qformer' ? '#b497f8' : 'var(--ink-subtle)', fontWeight: 600 }}>
                  {connector === 'qformer' ? '★ 当前选中：' : '参考参数：'}
                </span>
                <MathTex tex={String.raw`M = 32\ (8\times\text{ 压缩}),\quad P_{\text{QF}}(6\text{层估算}) = 79{,}724{,}544`} />
              </>
            }
          >
            <FormulaDetailFold tag="细节 vs 显存权衡" title="Q-Former 这么省 Token，为什么现代 VLM 反而少用了？" tone="#b497f8">
              <p>
                因为 <strong>32 个槽位存在信息瓶颈</strong>：描述“草地上有一只狗”绰绰有余，可一旦面对密密麻麻的表格截图或小号 OCR 文字，32 个槽根本装不下几百个字的位置与笔画，漏字率明显升高。因此当代主力 VLM（LLaVA-NeXT、Qwen2-VL 等）大多回到 <code>MLP</code> 或 <code>2×2 Merger</code>。
              </p>
              <p style={{ color: 'var(--ink-subtle)' }}>
                本页 Q-Former 估算按 6 层简化记账：<MathTex tex={String.raw`32\times 1024 + 6\times(12\times 1024^2) + 1024\times 4096 = 79{,}724{,}544`} />。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步对比完 3 种桥的输出 Token 数 M ∈ {256, 64, 32}"
            to="下一步实时验算：Prefill 注意力计算量到底省了多少？"
          >
            在 LLM 读图阶段（Prefill），每层自注意力都要计算整条序列的两两打分矩阵。加上 64 个文本提问词后，来看看 <MathTex tex="(M+T)^2" /> 的真实账单。
          </FormulaBridge>

          <FormulaStepCard
            step={4}
            total={4}
            title={`当前选中「${connStats.label}」实时 Prefill 算力验算`}
            tone="#7ab3f8"
            shapeTex={String.raw`L = M + T,\quad T = 64`}
            tex={String.raw`\begin{aligned}
\operatorname{RelFLOPs} &= \frac{(M + T)^2}{(N + T)^2} = \frac{(${connStats.visualTokens} + 64)^2}{(256 + 64)^2} \\
&= \frac{${connStats.totalSeq}^2}{320^2} = ${(connStats.relFlops * 100).toFixed(1)}\%
\end{aligned}`}
            summary="把视觉块从 N 压到 M 后，注意力矩阵面积按总序列长度 L = M + T 的平方大幅缩小——首字延迟与显存压力同步下降。"
            liveStrip={
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ color: '#7ab3f8' }}>
                  {`输入网格：224 ÷ 14 = 16 → N = 16×16 = 256 块 → 输出 M = ${connStats.visualTokens} 块（压缩 ${connStats.reductionRatio.toFixed(0)}×）`}
                </div>
                <div style={{ color: '#eab354' }}>
                  {`当前总序列长度：L = ${connStats.visualTokens} + 64 = ${connStats.totalSeq}（基准 256 + 64 = 320）`}
                </div>
                <div style={{ color: '#52d1a0', fontWeight: 700 }}>
                  {`精确连接器参数量：${connStats.projectorParams.toLocaleString()}（≈ ${(connStats.projectorParams / 1e6).toFixed(1)}M）`}
                </div>
              </div>
            }
          >
            <FormulaDetailFold tag="反直觉 Q&A" title="为什么 2×2 Merger 把视觉 Token 砍了 4 倍，注意力算力不是 6.25% 而是 16.0%？" tone="#7ab3f8">
              <p>
                很多人直观会算 <MathTex tex={String.raw`(1/4)^2 = 6.25\%`} />，却忘了队尾还拼着 <strong>64 个不能压缩的文字提问 Token</strong>！
                所以真实长度比是 <MathTex tex={String.raw`(64 + 64) / (256 + 64) = 128 / 320 = 0.4`} />，平方后恰为 <MathTex tex={String.raw`0.4^2 = 16.0\%`} />；同理 Q-Former 是 <MathTex tex={String.raw`(32 + 64)^2 / 320^2 = 96^2 / 320^2 = 9.0\%`} />。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="panel-box" style={{ marginTop: 12 }}>
        <div className="panel-label">
          <span>三种 VLM 连接器（Connector）原理对照表</span>
          <span className="mono" style={{ color: 'var(--v-color)' }}>N=256 · T=64 基准</span>
        </div>
        <div className="attn-matrix-scroll">
          <table className="vlm-compare-table" style={{ fontSize: '0.8rem' }}>
            <thead>
              <tr>
                <th>连接器方案</th>
                <th>视觉 Token 数 M</th>
                <th>Prefill 相对算力</th>
                <th>空间 / OCR 细粒度保真</th>
                <th>代表模型</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ color: '#eab354', fontWeight: 600, whiteSpace: 'nowrap' }}>MLP Projector（逐块直译）</td>
                <td className="mono">256（1× 无压缩）</td>
                <td className="mono">100.0%</td>
                <td>极高（每块独立进 LLM，但长图显存贵）</td>
                <td>LLaVA-1.5 · LLaVA-NeXT</td>
              </tr>
              <tr>
                <td style={{ color: '#52d1a0', fontWeight: 600, whiteSpace: 'nowrap' }}>2×2 Merger（四合一拼接）</td>
                <td className="mono">64（4× 压缩）</td>
                <td className="mono">16.0%</td>
                <td>高（保留 2×2 相对顺序，兼顾 OCR 与速度）</td>
                <td>Qwen2-VL · InternVL</td>
              </tr>
              <tr>
                <td style={{ color: '#b497f8', fontWeight: 600, whiteSpace: 'nowrap' }}>Q-Former（交叉注意查询）</td>
                <td className="mono">32（8× 压缩）</td>
                <td className="mono">9.0%</td>
                <td>中（通用描述稳，密集表格/小字易漏）</td>
                <td>BLIP-2 · InstructBLIP</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">为什么「通道拼接」能省 4 倍 Token 又尽量不丢字？</div>
          <code>2×2 Merger</code> 并没有粗暴把 ①②③④ 求平均！它是把 4 份 1024 维特征像叠扑克牌一样拼进通道（<code>4×1024=4096</code>），再压回 LLM 维度——序列长度砍掉 75%，却仍留着“谁在左上、谁在右下”的次序。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">读图阶段（Prefill）是什么？</div>
          就是 LLM 在吐出第 1 个回答字之前，一次性把整张图的所有 Token 和你的问题全部读进显存并两两算注意力的过程。视觉 Token 越少，首字延迟越短、显存越省。
        </div>
      </div>
    </div>
  );
}
