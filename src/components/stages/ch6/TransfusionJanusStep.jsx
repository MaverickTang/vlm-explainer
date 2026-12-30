import { useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import UnifiedFormulaLadder from './UnifiedFormulaLadder.jsx';

const TOKENS = ['文1', '文2', '开画', '图1', '图2', '图3'];

export default function TransfusionJanusStep() {
  const [cell, setCell] = useState([4, 5]);
  const [janusTask, setJanusTask] = useState('understand'); // 'understand' | 'generate'
  const [selR, selC] = cell;
  const activeImgBlock = selR >= 3 && selC >= 3;
  const activeAllowed = selC <= selR || activeImgBlock;

  return (
    <div>
      <UnifiedFormulaLadder activeStage={3} />

      <div className="editorial-callout" style={{ marginBottom: 12 }}>
        <strong>核心矛盾：</strong>
        做“看懂”时希望忽略无关噪点（“白天和傍晚的橘猫都是猫”），做“画图”时却必须记住每一根胡须和光影。
        前沿架构给出两招巧妙解法：左边 <strong>Transfusion</strong> 在同一颗主干里混用两把尺子，右边 <strong>Janus-Pro</strong> 给“看图”和“画图”各配一双眼睛！
      </div>

      <div className="stage-grid-2">
        {/* Transfusion clickable 6x6 hybrid mask */}
        <div className="panel-box" style={{ borderColor: 'var(--q-border)' }}>
          <div className="panel-label">
            <span>路线 1：Transfusion 混合掩码（点任意格）</span>
            <span className="mono" style={{ color: activeImgBlock ? '#7ab3f8' : activeAllowed ? '#eab354' : 'var(--hot-color)' }}>
              {activeImgBlock ? '图↔图双向' : activeAllowed ? '因果可见' : '遮住未来'}
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', margin: '8px 0 10px' }}>
            <div style={{ display: 'inline-grid', gridTemplateColumns: '44px repeat(6, 32px)', gap: 2 }}>
              <span />
              {TOKENS.map((lbl) => (
                <span key={lbl} className="mono" style={{ fontSize: '0.58rem', color: '#a19f9a', textAlign: 'center' }}>{lbl}</span>
              ))}
              {TOKENS.map((rowLbl, r) => (
                <div key={r} style={{ display: 'contents' }}>
                  <span className="mono" style={{ fontSize: '0.6rem', color: r >= 3 ? '#7ab3f8' : '#eab354', alignSelf: 'center' }}>{rowLbl}</span>
                  {TOKENS.map((_, c) => {
                    const imgBlock = r >= 3 && c >= 3;
                    const allowed = c <= r || imgBlock;
                    const isSel = r === selR && c === selC;
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCell([r, c])}
                        className="mono"
                        style={{
                          width: 32,
                          height: 24,
                          padding: 0,
                          cursor: 'pointer',
                          fontSize: '0.6rem',
                          color: allowed ? '#f2efe9' : '#555450',
                          background: !allowed ? '#111114' : imgBlock ? 'rgba(122,179,248,0.42)' : 'rgba(234,179,84,0.34)',
                          border: isSel ? '2px solid #f2efe9' : '1px solid rgba(255,255,255,0.1)',
                        }}
                      >
                        {allowed ? '✓' : '×'}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
          <div className="insight-note">
            当前格 <code>({TOKENS[selR]} 看 {TOKENS[selC]})</code>：
            {activeImgBlock
              ? ' 落在蓝色图像块内！全双向互看 + 连续扩散损失（不经 VQ 字典，画质细腻无色块感）。'
              : activeAllowed
                ? ' 落在黄色因果区！文字照常按顺序预测下一个词（交叉熵损失）。'
                : ' 位于未来区域，被因果掩码挡住不能偷看。'}
          </div>
        </div>

        {/* Interactive Janus-Pro dual-encoder decoupling SVG */}
        <div className="panel-box" style={{ borderColor: 'var(--ok-border)' }}>
          <div className="panel-label"><span>路线 2：Janus-Pro 双眼睛解耦电路</span></div>
          <div className="sub-toolbar" style={{ marginBottom: 8 }}>
            <button type="button" className={`seg-btn ${janusTask === 'understand' ? 'active' : ''}`} onClick={() => setJanusTask('understand')}>
              切任务：看图问答（绿路）
            </button>
            <button type="button" className={`seg-btn ${janusTask === 'generate' ? 'active' : ''}`} onClick={() => setJanusTask('generate')}>
              切任务：按字画图（紫路）
            </button>
          </div>

          <div className="svg-wrap">
            <svg viewBox="0 0 360 148" role="img" aria-label="Janus-Pro 双编码解耦统一主干">
              {/* Understanding branch */}
              <g opacity={janusTask === 'understand' ? 1 : 0.3}>
                <rect x="8" y="14" width="118" height="48" fill="#131c16" stroke="#63d48c" strokeWidth={janusTask === 'understand' ? 2.2 : 1.1} />
                <text x="67" y="34" textAnchor="middle" fill="#63d48c" fontSize="9.5">理解专用眼睛</text>
                <text x="67" y="50" textAnchor="middle" fill="#f2efe9" fontSize="8.3" fontFamily="monospace">SigLIP (抓抽象语义)</text>
                <line x1="126" y1="38" x2="160" y2="64" stroke="#63d48c" strokeWidth={janusTask === 'understand' ? 2.6 : 1.2} />
              </g>

              {/* Generation branch */}
              <g opacity={janusTask === 'generate' ? 1 : 0.3}>
                <rect x="8" y="86" width="118" height="48" fill="#181524" stroke="#b497f8" strokeWidth={janusTask === 'generate' ? 2.2 : 1.1} />
                <text x="67" y="106" textAnchor="middle" fill="#b497f8" fontSize="9.5">画画专用眼睛</text>
                <text x="67" y="122" textAnchor="middle" fill="#f2efe9" fontSize="8.3" fontFamily="monospace">VQ/VAE (保像素细节)</text>
                <line x1="126" y1="110" x2="160" y2="84" stroke="#b497f8" strokeWidth={janusTask === 'generate' ? 2.6 : 1.2} />
              </g>

              {/* Shared Transformer backbone (ALWAYS bright!) */}
              <rect x="162" y="34" width="112" height="80" fill="#1c1817" stroke="#d4735e" strokeWidth="2" />
              <text x="218" y="69" textAnchor="middle" fill="#f2efe9" fontSize="10.2">同一颗共享</text>
              <text x="218" y="88" textAnchor="middle" fill="#d4735e" fontSize="9.5" fontFamily="monospace">LLM 主干</text>

              {/* Output heads */}
              <g opacity={janusTask === 'understand' ? 1 : 0.3}>
                <line x1="274" y1="64" x2="296" y2="50" stroke="#eab354" strokeWidth={janusTask === 'understand' ? 2.4 : 1.2} />
                <rect x="296" y="32" width="56" height="36" fill="#0b0b0c" stroke="#eab354" strokeWidth={janusTask === 'understand' ? 2 : 1} />
                <text x="324" y="54" textAnchor="middle" fill="#eab354" fontSize="8.6">吐文字</text>
              </g>
              <g opacity={janusTask === 'generate' ? 1 : 0.3}>
                <line x1="274" y1="84" x2="296" y2="98" stroke="#b497f8" strokeWidth={janusTask === 'generate' ? 2.4 : 1.2} />
                <rect x="296" y="80" width="56" height="36" fill="#0b0b0c" stroke="#b497f8" strokeWidth={janusTask === 'generate' ? 2 : 1} />
                <text x="324" y="102" textAnchor="middle" fill="#b497f8" fontSize="8.6">吐图像</text>
              </g>
            </svg>
          </div>

          <div className="insight-note" style={{ marginTop: 6 }}>
            {janusTask === 'understand'
              ? '当前「看图问答」：启用擅长语义的 SigLIP 绿路入口 → 经过共享 LLM → 吐文字回答，不背负像素重建包袱。'
              : '当前「按字画图」：切换到保细节的 VQ/VAE 紫路接口 → 经过同一颗共享 LLM → 逐块吐出高清图像！'}
          </div>
        </div>
      </div>

      <MathDeepDive
        title="逐步数学式解析：Transfusion 混合损失与掩码方程 vs Janus-Pro 双眼解耦公式"
        badge="4 步公式链"
      >
        <div className="formula-flow-intro">
          <span>
            两条改良路线：<strong>Transfusion</strong>（单主干混用双损失与混合掩码） vs <strong>Janus-Pro</strong>（双视觉入口解耦、共享 LLM 大脑）。
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            点击左图掩码格或切换右图通路，可同步更新卡片中的实时读数。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={4}
            title="Transfusion 混合损失（Meta 2024）"
            tone="#eab354"
            shapeTex={String.raw`\lambda = 5`}
            tex={String.raw`\mathcal{L}_{\text{Transfusion}} = \mathcal{L}_{\text{LM}}(\text{text}) + \lambda \cdot \mathcal{L}_{\text{DDPM/Flow}}(\text{image})`}
            summary="在同一颗 Transformer 里同时训练两项任务：文字位置用离散交叉熵管逻辑，图像位置绕开 VQ 字典，直接用连续扩散/流匹配 MSE 管细腻画质。"
            liveStrip={
              <>
                <span style={{ color: '#eab354', fontWeight: 600 }}>{`左图选中行「${TOKENS[selR]}」：`}</span>
                归属损失项为 <strong>{selR >= 3 ? '连续扩散/流损失 λ·L_diff' : '离散交叉熵 L_LM'}</strong>。
              </>
            }
          >
            <FormulaDetailFold tag="符号字典" title="L_LM、L_DDPM/Flow 与平衡系数 λ 分别管什么？" tone="#eab354">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#eab354' }}>
                    <MathTex tex={String.raw`\mathcal{L}_{\text{LM}}(\text{text})`} />
                  </div>
                  文本位置上的标准自回归交叉熵损失，负责把语言逻辑和语法写对。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    <MathTex tex={String.raw`\mathcal{L}_{\text{DDPM/Flow}}`} />
                  </div>
                  图像位置上的连续扩散/速度场 MSE 损失，绕开 VQ 字典量化，直接回归连续噪声或速度。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#d4735e' }}>
                    <MathTex tex={String.raw`\lambda`} />（平衡系数）
                  </div>
                  Transfusion 论文常用 <code>λ = 5</code>，防止扩散梯度淹没或弱于文字梯度。
                </div>
              </div>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步定下：文字交叉熵 + 图像连续扩散"
            to="下一步配上：对应的 Transfusion 混合注意力掩码"
          >
            损失分了两种，注意力规则也得跟着适配：写文字不能偷看未来，但给同一张图去噪却必须让图内所有 Patch 彼此同步看见。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={4}
            title="Transfusion 混合掩码矩阵"
            tone="#7ab3f8"
            shapeTex={String.raw`M_{ij} \in \{0,\,-\infty\}`}
            tex={String.raw`M_{ij} = \begin{cases} 0, & j \le i \ \text{或}\ (i,\,j \in \text{同一张图}) \\ -\infty, & \text{其余未来位置} \end{cases}`}
            summary="文本与跨段之间保持严格因果（下三角）；一旦落进同一张图像的连续 Patch 块内，立刻放开双向全互看，让整幅画面协同去噪。"
            liveStrip={
              <>
                <span style={{ color: '#7ab3f8', fontWeight: 600 }}>{`左图实时读数 (${TOKENS[selR]} → ${TOKENS[selC]})：`}</span>
                <MathTex tex={String.raw`M_{${selR},${selC}} = ${activeAllowed ? '0' : '-\infty'}`} />
                {activeImgBlock ? '（图内双向互看，整张图同步去噪）' : activeAllowed ? '（严格因果，只看自己及过去）' : '（未来信息禁止偷看）'}
              </>
            }
          >
            <FormulaDetailFold tag="掩码含义" title="M_{ij} 加在哪个矩阵上？为何 −∞ 能彻底阻断？" tone="#7ab3f8">
              <p>
                掩码矩阵 <MathTex tex={String.raw`M_{ij}`} /> 直接逐格加在注意力分数 <MathTex tex={String.raw`S_{ij}`} /> 上：<code>0</code> 原样放行互看，<code>−∞</code> 经过 Softmax 指数后变成 <MathTex tex={String.raw`e^{-\infty} = 0`} />，权重严格归零。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="另一条路线：不改因果掩码，改成把视觉入口拆成两路"
            to="先看第一路：Janus-Pro 理解专用支路（绿路）"
          >
            如果不想动标准 LLM 的纯因果自回归引擎，DeepSeek 提出的 <strong>Janus-Pro</strong> 选择保留统一大脑，把“看懂”和“画清”的眼睛拆开，各走各的专用通道。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={4}
            title="Janus-Pro 理解支路（DeepSeek 2025）"
            tone="#63d48c"
            shapeTex={String.raw`\text{SigLIP} \to \text{lm\_head}`}
            tex={String.raw`\begin{aligned}
h_{\text{und}} &= \operatorname{MLP}_{\text{und}}\!\bigl(\operatorname{SigLIP}(I)\bigr) \\
&\longrightarrow \text{共享 }\operatorname{LLM}_\theta \longrightarrow \text{lm\_head}\ (\mathcal{L}_{\text{CE}})
\end{aligned}`}
            summary="看图问答时启用擅长抽象语义的 SigLIP 编码器，经适配 MLP 送入共享 LLM 主干，最后从文本头吐出答案，不背负像素重建包袱。"
            liveStrip={
              <>
                <span style={{ color: '#63d48c', fontWeight: 600 }}>右图通路状态：</span>
                {janusTask === 'understand'
                  ? '当前激活绿路理解通路（SigLIP-Large-384 + MLP_und → 共享 DeepSeek-LLM → lm_head 吐文字）。'
                  : '当前未激活（正运行紫路生成通路），点击上方按钮可切回绿路。'}
              </>
            }
          >
            <FormulaDetailFold tag="符号字典" title="SigLIP(I) 擅长抓什么特征？" tone="#63d48c">
              <p>
                <MathTex tex={String.raw`\operatorname{SigLIP}(I)`} /> 是理解专用视觉编码器，擅长忽略光照/噪声干扰，提取高度抽象的物体语义与图文对齐特征。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="绿路负责抽象理解（忽略无关细节）"
            to="紫路负责精细画图（牢牢留住像素纹理）"
          >
            同一个主干大脑再接上第二双“专门用来画画的眼睛”，两条入口在训练时互不拉扯梯度，推理时按任务一键切换。
          </FormulaBridge>

          <FormulaStepCard
            step={4}
            total={4}
            title="Janus-Pro 生成支路（DeepSeek 2025）"
            tone="#b497f8"
            shapeTex={String.raw`\text{VQ-16K} \to \text{gen\_head}`}
            tex={String.raw`\begin{aligned}
h_{\text{gen}} &= \operatorname{MLP}_{\text{gen}}\!\bigl(\operatorname{Embed}_{\text{VQ}}(\operatorname{VQ}(I))\bigr) \\
&\longrightarrow \text{共享 }\operatorname{LLM}_\theta \longrightarrow \text{gen\_head}\ (\text{VQ 编号})
\end{aligned}`}
            summary="按字画图时切到高保真 VQ-16K 视觉分词器，经独立适配 MLP 送进同一颗共享 LLM，最后由图像生成头逐块吐出 VQ 编号解码回画面。"
            liveStrip={
              <>
                <span style={{ color: '#b497f8', fontWeight: 600 }}>右图通路状态：</span>
                {janusTask === 'generate'
                  ? '当前激活紫路生成通路（VQ-16K 图像编码/嵌入 + MLP_gen → 同一颗共享 LLM → gen_head 吐图像编号）。'
                  : '当前未激活（正运行绿路理解通路），点击上方按钮可切到紫路。'}
              </>
            }
          >
            <FormulaDetailFold tag="反直觉追问" title="为什么同一个视觉编码器不能同时擅长“看懂”和“画清”？" tone="#b497f8">
              <p>
                理解需要<strong>不变性（Invariance）</strong>——无论猫在逆光、侧脸还是阴影里，编码器都要把它们映射到同一个“猫”的语义点；画图却需要<strong>等变性与高保真（Reconstruction）</strong>——必须牢牢记住每一束反光、胡须朝向和像素坐标。两者在编码器梯度上天然反向拉扯，所以 Janus-Pro 干脆把“眼睛”拆成两双各司其职，只把中间负责推理的“大脑”合二为一。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="panel-box" style={{ marginTop: 12 }}>
        <div className="panel-label">
          <span>三条统一多模态路线原理对照表（Any-to-Any）</span>
          <span className="mono" style={{ color: 'var(--ok-color)' }}>语义 vs 像素取舍</span>
        </div>
        <div className="attn-matrix-scroll">
          <table className="vlm-compare-table" style={{ fontSize: '0.8rem' }}>
            <thead>
              <tr>
                <th>统一路线</th>
                <th>视觉表示</th>
                <th>注意力掩码</th>
                <th>训练损失</th>
                <th>核心优势</th>
                <th>工程取舍</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ color: '#eab354', fontWeight: 600, whiteSpace: 'nowrap' }}>Chameleon（纯 VQ 自回归）</td>
                <td>离散 VQ 编号</td>
                <td>全序列统一因果掩码</td>
                <td>统一交叉熵 CE</td>
                <td>架构最简洁，一套词表管全部模态</td>
                <td>VQ 量化易损细节，需 QK-Norm 稳训练</td>
              </tr>
              <tr>
                <td style={{ color: '#7ab3f8', fontWeight: 600, whiteSpace: 'nowrap' }}>Transfusion（混合扩散）</td>
                <td>连续 VAE 潜向量</td>
                <td>文字因果 + 图内双向</td>
                <td>文本 CE + 图像扩散/流损失</td>
                <td>保留高清连续画质，无需强行量化</td>
                <td>双目标权重与推理引擎调度更复杂</td>
              </tr>
              <tr>
                <td style={{ color: '#52d1a0', fontWeight: 600, whiteSpace: 'nowrap' }}>Janus-Pro（双编码解耦）</td>
                <td>理解 SigLIP / 生成 VQ-16K</td>
                <td>共享 LLM 因果掩码</td>
                <td>统一 CE（双入口按任务切换）</td>
                <td>彻底消除理解与生成的编码器梯度冲突</td>
                <td>需额外维护两套视觉前端适配器</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">一句话看懂“理解”和“生成”为什么打架</div>
          理解模型想学<strong>不变性</strong>（不管猫在阴影里还是逆光里，最好算出差不多的向量）；画图模型想学<strong>高保真细节</strong>（必须死死记住反光位置和每根胡须）。强塞进同一双眼睛时，反向梯度就会互相拉扯。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">工程上的务实趋势</div>
          真正落地的统一多模态大多在“统一大脑”之外保留弹性设计：要么像 <strong>Janus-Pro</strong> 解耦视觉入口，要么像 <strong>Transfusion</strong> 让文本走自回归、图像走连续扩散流，取各自长处。
        </div>
      </div>
    </div>
  );
}
