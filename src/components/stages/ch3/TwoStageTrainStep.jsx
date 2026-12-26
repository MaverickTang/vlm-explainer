import { useId } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import VlmFormulaLadder from './VlmFormulaLadder.jsx';

export default function TwoStageTrainStep({ trainStage, setTrainStage }) {
  const uid = useId().replace(/:/g, '');
  const arFwd = `${uid}-fwd`;
  const arBwd = `${uid}-bwd`;

  const llmFrozen = trainStage === 'stage1';
  const isSkip = trainStage === 'skip';

  return (
    <div>
      <VlmFormulaLadder activeStage={4} />

      <div className="panel-box">
        <div className="sub-toolbar">
          <button type="button" className={`seg-btn ${trainStage === 'stage1' ? 'active' : ''}`} onClick={() => setTrainStage('stage1')}>Stage 1 · 仅训 Projector</button>
          <button type="button" className={`seg-btn ${trainStage === 'stage2' ? 'active' : ''}`} onClick={() => setTrainStage('stage2')}>Stage 2 · 解冻 LLM</button>
          <button type="button" className={`seg-btn ${isSkip ? 'active' : ''}`} onClick={() => setTrainStage('skip')}>如果跳过 Stage 1 会怎样？</button>
        </div>

        <div className="svg-wrap wide-scroll">
          <svg viewBox="0 0 740 190" role="img" aria-label="VLM 两阶段前向与反向梯度流图">
            <defs>
              {/* Both markers point RIGHT along path direction when orient="auto" */}
              <marker id={arFwd} markerWidth="9" markerHeight="9" refX="7" refY="4.5" orient="auto" markerUnits="userSpaceOnUse">
                <path d="M0,1 L8,4.5 L0,8 z" fill="#52d1a0" />
              </marker>
              <marker id={arBwd} markerWidth="9" markerHeight="9" refX="7" refY="4.5" orient="auto" markerUnits="userSpaceOnUse">
                <path d="M0,1 L8,4.5 L0,8 z" fill="#d4735e" />
              </marker>
            </defs>

            {/* Legend */}
            <text x="16" y="18" fill="#52d1a0" fontSize="9.5" fontFamily="monospace">→ 绿线：前向算答案（图像 → 文字）</text>
            <text x="290" y="18" fill="#d4735e" fontSize="9.5" fontFamily="monospace">← 红线：反向传梯度（遇到 ⛔ 只锁住“改权重”，主干仍可穿过！）</text>

            {/* Three blocks */}
            {[
              { x: 16, w: 184, title: 'ViT 视觉塔', sub: '❄ 权重锁死不改', frozen: true, danger: false },
              { x: 266, w: 204, title: 'Projector 翻译桥', sub: isSkip ? '⚡ 随机初始乱码！' : '🔥 接收梯度并更新', frozen: false, danger: isSkip },
              { x: 536, w: 188, title: 'LLM 语言底座', sub: llmFrozen ? '❄ 权重锁死（可透传梯度）' : isSkip ? '💥 遭乱梯度冲毁！' : '🔥 正常微调对话', frozen: llmFrozen, danger: isSkip },
            ].map((b) => (
              <g key={b.title}>
                <rect
                  x={b.x}
                  y="36"
                  width={b.w}
                  height="78"
                  fill={b.danger ? '#2a1312' : b.frozen ? '#101013' : '#1b1614'}
                  stroke={b.danger ? '#d4735e' : b.frozen ? 'rgba(122,179,248,0.48)' : '#eab354'}
                  strokeWidth={b.danger ? 2.4 : b.frozen ? 1.2 : 1.8}
                  strokeDasharray={b.frozen ? '5 4' : undefined}
                />
                <text x={b.x + 14} y="66" fill="#f2efe9" fontSize="13" fontWeight="500">{b.title}</text>
                <text x={b.x + 14} y="92" fill={b.danger ? '#f4a896' : b.frozen ? '#7ab3f8' : '#eab354'} fontSize="9.5" fontFamily="monospace">{b.sub}</text>
              </g>
            ))}

            {/* Green Forward Arrows (left -> right) */}
            <line x1="202" y1="68" x2="262" y2="68" stroke="#52d1a0" strokeWidth="2.2" markerEnd={`url(#${arFwd})`} />
            <line x1="472" y1="68" x2="532" y2="68" stroke={isSkip ? '#d4735e' : '#52d1a0'} strokeWidth="2.2" markerEnd={`url(#${arFwd})`} />
            {isSkip && <text x="502" y="57" textAnchor="middle" fill="#d4735e" fontSize="8.8" fontFamily="monospace">乱码!</text>}

            {/* Red Backward Gradient Highway running cleanly RIGHT -> LEFT below blocks */}
            <line
              x1="696"
              y1="148"
              x2="368"
              y2="148"
              stroke="#d4735e"
              strokeWidth={isSkip ? 3.5 : 2.3}
              markerEnd={`url(#${arBwd})`}
            />
            <text x="688" y="168" textAnchor="end" fill="#d4735e" fontSize="9.2" fontFamily="monospace">
              {isSkip ? '剧烈报错梯度 ← Loss 暴涨' : '问答 Loss 误差梯度 ←'}
            </text>

            {/* Vertical tap UP into LLM weights (blocked in Stage 1, open in Stage 2 / Skip) */}
            <line
              x1="630"
              y1="148"
              x2="630"
              y2="118"
              stroke="#d4735e"
              strokeWidth={isSkip ? 3.6 : 2}
              strokeDasharray={llmFrozen ? '3 3' : undefined}
              markerEnd={llmFrozen ? undefined : `url(#${arBwd})`}
            />
            {llmFrozen && (
              <g>
                <rect x="598" y="122" width="64" height="20" rx="3" fill="#0b0b0c" stroke="rgba(122,179,248,0.5)" strokeWidth="1" />
                <text x="630" y="135.5" textAnchor="middle" fill="#7ab3f8" fontSize="8.4" fontFamily="monospace">⛔ 不改权重</text>
              </g>
            )}

            {/* Vertical tap UP into Projector weights (ALWAYS open!) */}
            <line
              x1="368"
              y1="148"
              x2="368"
              y2="118"
              stroke="#d4735e"
              strokeWidth={isSkip ? 3.4 : 2.4}
              markerEnd={`url(#${arBwd})`}
            />
            <text x="368" y="170" textAnchor="middle" fill="#eab354" fontSize="9" fontFamily="monospace">
              {llmFrozen ? '梯度顺利穿过 LLM → 只更新 Projector (0.2% 参)' : isSkip ? '粗暴乱梯度灌满整座 LLM！' : '同时精调 Projector + LLM'}
            </text>

            {/* Segment to ViT (always blocked from updating weights) */}
            <line x1="368" y1="148" x2="108" y2="148" stroke="#d4735e" strokeWidth="1.4" strokeDasharray="3 3" opacity="0.55" />
            <line x1="108" y1="148" x2="108" y2="118" stroke="#d4735e" strokeWidth="1.4" strokeDasharray="3 3" opacity="0.55" />
            <rect x="76" y="122" width="64" height="20" rx="3" fill="#0b0b0c" stroke="rgba(122,179,248,0.5)" strokeWidth="1" />
            <text x="108" y="135.5" textAnchor="middle" fill="#7ab3f8" fontSize="8.4" fontFamily="monospace">⛔ 不改权重</text>
            <text x="108" y="170" textAnchor="middle" fill="#7ab3f8" fontSize="9" fontFamily="monospace">ViT 锁死不改</text>
          </svg>
        </div>

        <div className={`insight-note ${isSkip ? 'hot' : 'ok'}`} style={{ marginTop: 8 }}>
          {isSkip
            ? '⚠️ 跳过 Stage 1 直接一起训练：第 0 步随机初始化的 Projector 会吐出毫无意义的“噪音乱码”，巨大报错梯度顺着红箭头灌满整座 LLM，把千亿词攒下的语言能力直接冲坏（灾难性遗忘）！'
            : llmFrozen
              ? '✅ Stage 1（特征对齐）：看上面那条红线——梯度照样顺畅穿过 LLM 底座一路向左传给 Projector（只阻断了往上改 LLM 权重的分支 ⛔）！成本极低又保护语言底座。'
              : '✅ Stage 2（指令微调）：翻译官已经练熟了视觉词表，此时拿掉 LLM 身上的 ⛔，让 Projector 和 LLM 一起学多轮对话、推理、读表与多图理解。'}
        </div>
      </div>

      <MathDeepDive
        title="逐步数学解析：条件自回归损失、链式法则梯度透传 & 灾难性遗忘机理"
        badge="∂L/∂W_proj 穿过冻结 LLM"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            训练目标：
            <MathTex tex={String.raw`\min_{\theta}\; \mathcal{L} = -\sum_{t=1}^{T_{\text{ans}}} \log P_\theta(y_t \mid E_{\text{vis}}, y_{\text{prompt}}, y_{<t})`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            切换上方 Stage 1 / Stage 2 / 跳过 Stage 1，对照梯度链条和参数更新规则。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={3}
            title="条件自回归损失（Loss Masking：只对回答段算误差）"
            tone="#52d1a0"
            shapeTex={String.raw`t \in [1, T_{\text{ans}}]`}
            tex={String.raw`\begin{aligned}
\mathcal{L} = -\sum_{t=1}^{T_{\text{ans}}} \log P_\theta\!\big(y_t \;\big|\; E_{\text{vis}},\, y_{\text{prompt}},\, y_{<t}\big)
\end{aligned}`}
            summary="虽然整条输入序列拼着「视觉 Token + 用户提问 + 模型回答」，但交叉熵损失只开在最后一段回答 y₁…y_{T_ans} 上——前面两段只当已知条件。"
            liveStrip={
              <>
                <span style={{ color: isSkip ? '#f4a896' : '#52d1a0', fontWeight: 600 }}>当前模式：</span>
                {llmFrozen && 'Stage 1 用海量图文描述对做对齐，让翻译桥学会把图像映射到正确词向量方向。'}
                {trainStage === 'stage2' && 'Stage 2 用精标多轮指令问答，只对助手回复段计入 Loss 训练推理与读表。'}
                {isSkip && '跳过 Stage 1：第 0 步 E_vis 是随机噪音，导致首步回答段 Loss 剧烈暴涨！'}
              </>
            }
          >
            <FormulaDetailFold tag="为何只算回答段" title="为什么要屏蔽视觉 Token 与提问段的 Loss（Loss Masking）？" tone="#52d1a0">
              <p>
                图像和用户问题是题目，不是模型需要学会背诵默写的答案。工程上把题目部分的标签全部填成 <code>-100</code>（PyTorch <code>ignore_index</code>），只把全部反向梯度集中到“看懂图并答对问题”的回答 token 上。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：回答段产生的误差标量 L"
            to="下一步要做：误差梯度穿过冻结的 LLM，一路向左回传给 Projector"
          >
            很多初学者最容易困惑的地方来了：如果 Stage 1 把 LLM 冻结了（<code>requires_grad=False</code>），那从回答端算出的误差怎么还能传回左边的 Projector？答案在链式法则里。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={3}
            title="链式法则梯度透传：冻结权重 ≠ 阻断反向传播"
            tone="#7ab3f8"
            shapeTex={String.raw`\frac{\partial \mathcal{L}}{\partial W_{\text{proj}}} \neq 0`}
            tex={String.raw`\begin{aligned}
\frac{\partial \mathcal{L}}{\partial W_{\text{proj}}}
  &= \frac{\partial \mathcal{L}}{\partial H_{\text{LLM}}}
     \cdot \underbrace{\frac{\partial H_{\text{LLM}}}{\partial E_{\text{vis}}}}_{\text{仍穿过 LLM 计算!}}
     \cdot \frac{\partial E_{\text{vis}}}{\partial W_{\text{proj}}}
\end{aligned}`}
            summary="冻结 LLM 只跳过了对 LLM 自身权重 W_LLM 的求导与更新；对输入特征 E_vis 的雅可比导数 ∂H_LLM/∂E_vis 依然沿计算图无损透传回 Projector。"
          >
            <FormulaDetailFold tag="PyTorch 机制" title="requires_grad=False 到底省掉了哪一步？" tone="#7ab3f8">
              <p>
                在 PyTorch 反向传播里，每一层线性运算 <MathTex tex="y = xW" /> 都要算两条导数：
              </p>
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>权重梯度（Stage 1 跳过）</div>
                  <MathTex tex={String.raw`\frac{\partial \mathcal{L}}{\partial W_{\text{LLM}}}`} />：用来更新 LLM 参数。设置 <code>requires_grad=False</code> 后不计算也不存显存！
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#eab354' }}>输入梯度（Stage 1 保留）</div>
                  <MathTex tex={String.raw`\frac{\partial \mathcal{L}}{\partial E_{\text{vis}}}`} />：继续往左传给上游 Projector，告诉翻译官「你送进来的视觉向量该往哪边挪」。
                </div>
              </div>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：成功抵达 Projector 的梯度 ∂L/∂W_proj"
            to="下一步对比：Stage 1 / Stage 2 / 跳过 Stage 1 的参数更新规则"
          >
            既然梯度通路已经彻底理顺，最后把三种训练策略写成更新方程，一眼看穿“跳过 Stage 1 为何会冲毁语言底座”。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={3}
            title="两阶段更新规则 & 「跳过 Stage 1」分布撞车机理"
            tone={isSkip ? '#d4735e' : '#eab354'}
            shapeTex={llmFrozen ? String.raw`\text{仅更新 }\sim 0.30\%\text{ 参}` : String.raw`\text{Projector} + \text{LLM}`}
            tex={
              llmFrozen
                ? String.raw`\begin{aligned}
W_{\text{LLM}} &\leftarrow W_{\text{LLM}} \quad(\text{保持不变，保护语言能力}) \\
W_{\text{proj}} &\leftarrow W_{\text{proj}} - \eta\,\frac{\partial \mathcal{L}}{\partial W_{\text{proj}}} \quad(\text{仅 } 0.30\%\text{ 参})
\end{aligned}`
                : String.raw`\begin{aligned}
W_{\text{proj}} &\leftarrow W_{\text{proj}} - \eta\,\frac{\partial \mathcal{L}}{\partial W_{\text{proj}}} \\
W_{\text{LLM}} &\leftarrow W_{\text{LLM}} - \eta\,\frac{\partial \mathcal{L}}{\partial W_{\text{LLM}}}
\end{aligned}`
            }
            summary={
              llmFrozen
                ? 'Stage 1 把全部训练成本浓缩在占全网约 0.30% 的翻译桥上，既省显存又让 LLM 零损伤。'
                : isSkip
                  ? '跳过 Stage 1 时，随机初始化的 W_proj 把图像投成远离词向量分布的噪点，错位巨额梯度直接灌入 W_LLM，冲散预训练语言流形。'
                  : 'Stage 2 在翻译桥已经对齐之后再放开 LLM 权重，两者协同精调推理、OCR 与多轮指令跟随。'
            }
          >
            <FormulaDetailFold tag="反直觉 Q&A" title="为什么不能把 ViT 也一起解冻？" tone="#d4735e">
              <p>
                成熟视觉塔（如 CLIP-ViT-L/14）已经在数十亿图文对上练得很稳；早年研究发现直接解冻 ViT 容易在规模较小的指令微调数据集上过拟合、破坏原有视觉泛化（除非你有像 Qwen2-VL 那样的海量高质多模态语料与精密学习率配比，才会在后期阶段解冻 ViT）。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">冻结 LLM 时，梯度还能传回 Projector 吗？</div>
          <strong>完全可以！</strong>看图里的红色主干：<code>⛔</code> 只是挡住了“拿梯度去改 LLM 自己的权重”，误差信号依然顺着导数链原路穿透 LLM，精准告诉 Projector 怎么把视觉特征翻译对。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">训练数据也分两批</div>
          Stage 1 只需要海量便宜的<strong>图文描述对</strong>（“一只橘猫趴在窗台”），让桥学会认物；Stage 2 才喂精标贵的<strong>多轮指令问答</strong>（“帮我算算表里第三季度的涨幅”），把脑子调教得会思考。
        </div>
      </div>
    </div>
  );
}
