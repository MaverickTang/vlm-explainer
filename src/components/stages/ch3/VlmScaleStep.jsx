import { useId, useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import vlmData from '../../../data/trained/ch3_tiny_vlm.json';

const SPECS = {
  tiny: {
    name: '刚才的 8×8 迷你 TinyVLM',
    total: `${vlmData.metrics.vlmParams} 参`,
    blocks: [
      {
        id: 'vit',
        shortEng: 'Patch 4×4×3',
        official: 'Row-Major Patchify (8×8 RGB → 4×48)',
        name: '视觉切块入口',
        shape: '4 × 48 维',
        params: '0',
        tone: '#7ab3f8',
        formulaTex: String.raw`X_{\text{patch}} = \operatorname{Patchify}_{4\times 4}(X) \in \mathbb{R}^{4\times 48}`,
        paramMathTex: String.raw`0\text{ 参（纯像素切分，保留全部 4 块）}`,
        calc: '8×8 彩色图按行主序切 4 块 4×4，每块 48 个 RGB 亮度值。',
        bridge: '就是 3.3 里左边 P0..P3 的双物体拼图。',
      },
      {
        id: 'proj',
        shortEng: 'MLP 48→12→8',
        official: '2-Layer MLP Projector (Linear + ReLU + Linear)',
        name: 'MLP Projector',
        shape: '48→12→8',
        params: '692',
        tone: '#eab354',
        formulaTex: String.raw`E_{\text{vis}} = \operatorname{ReLU}(X_{\text{patch}} W_1 + b_1)\, W_2 + b_2 \in \mathbb{R}^{4\times 8}`,
        paramMathTex: String.raw`(48\times 12 + 12) + (12\times 8 + 8) = 588 + 104 = 692\text{ 参}`,
        calc: '两层小网络把每块 48 维像素翻译成 8 维“视觉单词”。',
        bridge: '微步 ② 里把像素翻成 8 根黄蓝小柱条。',
      },
      {
        id: 'seq',
        shortEng: 'Concat + Pos',
        official: 'Learnable pos_img [4×8] + Question Embedding [2×8]',
        name: '5-Token 混合序列',
        shape: '[P0..P3, 问Q]',
        params: '48',
        tone: '#b497f8',
        formulaTex: String.raw`H_0 = [E_{\text{vis}} + E_{\text{pos}};\, E_q] \in \mathbb{R}^{5\times 8}`,
        paramMathTex: String.raw`4\times 8\ (\text{pos\_img}) + 2\times 8\ (\text{q\_emb}) = 48\text{ 参}`,
        calc: '4 块图像排前面并贴 2D 门牌，问题 Q（左/右）排在队尾，一共 5 个位置。',
        bridge: '微步 ③ 底下亮起的 5 个彩色胶囊。',
      },
      {
        id: 'llm',
        shortEng: '1× HybridBlk',
        official: '1-Layer Transformer (Pre-LN, Hybrid 5×5 Mask, FFN 2× ReLU)',
        name: '1 层混合 Transformer',
        shape: '5×5 矩阵',
        params: '576',
        tone: '#d4735e',
        formulaTex: String.raw`\begin{aligned}
H_1 &= \operatorname{FFN}\!\big(\operatorname{LN}_2(H')\big) + H' \\
H' &= \operatorname{Attn}_{\text{hyb}}(\operatorname{LN}_1(H_0)) + H_0
\end{aligned}`,
        paramMathTex: String.raw`\text{LN}(32) + QKV/O(264) + \text{FFN}_{8\to 16\to 8}(280) = 576\text{ 参}`,
        calc: '图像间双向互看、问题看全图、图不偷看问题，后接 FFN。',
        bridge: '微步 ④ 里从底部 Q 射向左半或右半的黄金光束。',
      },
      {
        id: 'head',
        shortEng: 'Linear 8→4',
        official: 'Classification Head · nn.Linear(8, 4)',
        name: '回答输出头',
        shape: '8 → 4 物体',
        params: '36',
        tone: '#52d1a0',
        formulaTex: String.raw`\operatorname{probs} = \operatorname{Softmax}(H_1[4]\, W_{\text{head}} + b_{\text{head}}) \in \mathbb{R}^4`,
        paramMathTex: String.raw`8\times 4 + 4 = 36\text{ 参}`,
        calc: '取队尾问题 Q 的输出向量，预测 4 种物体概率。',
        bridge: '微步 ⑤ 里 100% 答对橘猫/蓝杯/绿松/暖阳。',
      },
    ],
  },
  llava: {
    name: '工业 LLaVA-1.5-7B (对齐 Vicuna-7B)',
    total: '7,062,902,784 参',
    blocks: [
      {
        id: 'vit',
        shortEng: 'ViT-L/14-336',
        official: 'CLIP-ViT-L/14-336 (24L, D=1024, 16H, P=14, 336²→576块)',
        name: '冻结 ViT 视觉塔',
        shape: '576 × 1024',
        params: '303.5M',
        tone: '#7ab3f8',
        formulaTex: String.raw`\begin{aligned}
H_{\text{vis}} &= \operatorname{Enc}_{23}\!\big([x_{\text{cls}};\, \operatorname{Conv}_{14}(X)] + E_{\text{pos}}\big)[1:] \\
&\in \mathbb{R}^{576\times 1024}
\end{aligned}`,
        paramMathTex: String.raw`602\text{K} + 596\text{K} + 24\times\text{Block}(302.31\text{M}) = 303{,}507{,}456\text{ 参}`,
        calc: '用第 2 章练好的 CLIP-ViT-L/14@336 读图，取倒数第 2 层全部 576 个空间 Patch（丢弃 [CLS]）。',
        bridge: '把 4 块 4×4 小图升级成 24×24 = 576 块丰富视觉特征。',
      },
      {
        id: 'proj',
        shortEng: '2L MLP Proj',
        official: 'mm_projector · Linear(1024→4096) + GELU + Linear(4096→4096)',
        name: '2 层 MLP 翻译桥',
        shape: '576 × 4096',
        params: '21.0M',
        tone: '#eab354',
        formulaTex: String.raw`E_{\text{vis}} = \operatorname{GELU}(H_{\text{vis}} W_1 + b_1)\, W_2 + b_2 \in \mathbb{R}^{576\times 4096}`,
        paramMathTex: String.raw`(1024\times 4096 + 4096) + (4096^2 + 4096) = 20{,}979{,}712\text{ 参}\ (0.30\%)`,
        calc: 'Stage 1 唯一被更新的 0.30% 参数“翻译官”，把视觉特征投到 4096 维词向量空间。',
        bridge: '和我们的 48→12→8 Projector 角色 100% 相同！',
      },
      {
        id: 'seq',
        shortEng: 'TokenEmb+Cat',
        official: 'Vicuna-7B embed_tokens (32,000×4,096) + Visual Concat',
        name: '词嵌入 + 混合序列',
        shape: '[576+T] × 4096',
        params: '131.1M',
        tone: '#b497f8',
        formulaTex: String.raw`H_0 = [E_{\text{sys}};\, E_{\text{vis}}(576);\, E_{\text{prompt}}] \in \mathbb{R}^{(576+T)\times 4096}`,
        paramMathTex: String.raw`32{,}000 \times 4{,}096 = 131{,}072{,}000\text{ 参}\ (1.86\%)`,
        calc: '查文本词表把提示词变成 4096 维向量，在 <image> 占位处嵌入 576 个视觉 Token。',
        bridge: '只是把 5 个位置扩成上千个位置，Qwen2-VL 还加上了 M-RoPE 坐标。',
      },
      {
        id: 'llm',
        shortEng: '32× SwiGLU',
        official: 'Vicuna-7B Decoder (32L, D=4096, 32H, FFN=11008, RMSNorm)',
        name: '32 层 Llama 底座',
        shape: 'd = 4096',
        params: '6.48B',
        tone: '#d4735e',
        formulaTex: String.raw`h_\ell = \operatorname{SwiGLU}(\operatorname{RMS}(h'_\ell)) + h'_\ell \qquad (\ell = 1,\dots,32)`,
        paramMathTex: String.raw`32 \times 202{,}383{,}360 + 4{,}096 = 6{,}476{,}271{,}616\text{ 参}`,
        calc: 'Stage 1 锁权重护航，Stage 2 解冻一起学多轮推理、读图解题与 OCR。',
        bridge: '把我们 1 层 8 维的迷你主干叠厚到 32 层 4096 维。',
      },
      {
        id: 'head',
        shortEng: 'LM Head',
        official: 'lm_head · nn.Linear(4096, 32000, bias=False)',
        name: '词表 Next-Token 头',
        shape: '4096 → 32,000',
        params: '131.1M',
        tone: '#52d1a0',
        formulaTex: String.raw`P(y_t \mid \cdots) = \operatorname{Softmax}\!\big(\operatorname{RMS}(H_{32}[t-1])\, W_{\text{lm}}\big)`,
        paramMathTex: String.raw`4{,}096 \times 32{,}000 = 131{,}072{,}000\text{ 参}\ (1.86\%,\text{ 未与词嵌入共享})`,
        calc: '像普通聊天模型一样逐字吐出回答，不再局限于 4 个物体。',
        bridge: '从只会吐“橘猫”，升级成能写完整解释和代码。',
      },
    ],
  },
};

const LLAVA_LEDGER = [
  { mod: 'Vision Tower · CLIP-ViT-L/14-336', expr: '24L, D=1024, 576块', count: '303,507,456', pct: '4.30%', tone: '#7ab3f8' },
  { mod: 'Connector · 2-Layer MLP Projector', expr: '1024→4096→4096 + b', count: '20,979,712', pct: '0.30%', tone: '#eab354' },
  { mod: 'LLM Token Embedding (embed_tokens)', expr: '32,000 × 4,096', count: '131,072,000', pct: '1.86%', tone: '#b497f8' },
  { mod: 'LLM 32× Transformer Blocks + RMSNorm', expr: '32 × 202,383,360 + 4,096', count: '6,476,271,616', pct: '91.69%', tone: '#d4735e' },
  { mod: 'LM Head (lm_head, untied)', expr: '4,096 × 32,000', count: '131,072,000', pct: '1.86%', tone: '#52d1a0' },
];

const VLM_FAMILY = [
  { name: 'TinyVLM (本页)', vis: '4×4 像素块', conn: '2L MLP', res: '8×8 固定', toks: '4', llm: '1L · D=8', total: '1,352', hi: false },
  { name: 'LLaVA-1.5-7B', vis: 'CLIP-L/14-336', conn: '2L MLP', res: '336² 固定', toks: '576', llm: 'Vicuna-7B', total: '7.06B', hi: true },
  { name: 'LLaVA-NeXT-7B', vis: 'CLIP-L/14-336', conn: '2L MLP', res: 'AnyRes 切瓦片', toks: '≤ 2,880', llm: 'Mistral/Vicuna-7B', total: '~7.3B', hi: false },
  { name: 'Qwen2-VL-7B', vis: 'NaViT (675M)', conn: '2×2 Merger', res: '原生 M-RoPE', toks: '动态 H×W/28²', llm: 'Qwen2-7B', total: '~8.3B', hi: true },
];

export default function VlmScaleStep() {
  const uid = useId().replace(/:/g, '');
  const arId = `${uid}-ar`;
  const [scale, setScale] = useState('llava');
  const [selId, setSelId] = useState('proj');

  const spec = SPECS[scale];
  const active = spec.blocks.find((b) => b.id === selId) || spec.blocks[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="editorial-callout">
        <strong>一秒打通迷你 VLM 与 7B 工业模型：</strong>
        所谓“视觉大语言模型”其实并没有推翻 LLM，只是在它前面接了一个 <strong>ViT 眼睛 + Projector 翻译桥</strong>，再按混合序列一起读下去。切换顶部规格点看每一步算账：
      </div>

      <div className="panel-box">
        <div className="panel-label">
          <span>{`${spec.name} · 5 步流水线对照`}</span>
          <span className="mono" style={{ color: 'var(--w-color)' }}>{`总参数 ≈ ${spec.total}`}</span>
        </div>

        <div className="sub-toolbar" style={{ marginBottom: 10 }}>
          <button type="button" className={`seg-btn ${scale === 'tiny' ? 'active' : ''}`} onClick={() => setScale('tiny')}>迷你 TinyVLM (1,352 参)</button>
          <button type="button" className={`seg-btn ${scale === 'llava' ? 'active' : ''}`} onClick={() => setScale('llava')}>LLaVA-1.5-7B (7.06B)</button>
        </div>

        <div className="svg-wrap wide-scroll">
          <svg viewBox="0 0 780 152" role="img" aria-label="TinyVLM 与工业 LLaVA-1.5-7B 5 步对照">
            <defs>
              <marker id={arId} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                <path d="M0,0 L7,3.5 L0,7 z" fill="rgba(255,255,255,0.42)" />
              </marker>
            </defs>
            {spec.blocks.map((b, i) => {
              const x = 12 + i * 154;
              const isSel = selId === b.id;
              return (
                <g key={b.id} onClick={() => setSelId(b.id)} style={{ cursor: 'pointer' }}>
                  <rect x={x} y="16" width="134" height="112" fill={isSel ? '#1d1a19' : '#0b0b0c'} stroke={isSel ? '#d4735e' : b.tone} strokeWidth={isSel ? 2.2 : 1.1} />
                  <text x={x + 10} y="36" fill={b.tone} fontSize="9.2" fontFamily="monospace">{`0${i + 1} · ${b.shortEng}`}</text>
                  <text x={x + 10} y="60" fill="#f2efe9" fontSize="11.2" fontWeight="600">{b.name}</text>
                  <text x={x + 10} y="85" fill="#a19f9a" fontSize="9.4" fontFamily="monospace">{b.shape}</text>
                  <text x={x + 10} y="109" fill="#6c6a66" fontSize="9" fontFamily="monospace">{`参数: ${b.params}`}</text>
                  {i < spec.blocks.length - 1 && (
                    <line x1={x + 134} y1="72" x2={x + 151} y2="72" stroke="rgba(255,255,255,0.42)" strokeWidth="1.3" markerEnd={`url(#${arId})`} />
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        <div className="sub-toolbar" style={{ marginTop: 8 }}>
          {spec.blocks.map((b) => (
            <button key={b.id} type="button" className={`locator-chip ${selId === b.id ? 'active' : ''}`} onClick={() => setSelId(b.id)}>
              {b.name}
            </button>
          ))}
        </div>

        <div className="formula-step-card" style={{ '--step-tone': active.tone, marginTop: 10 }}>
          <div className="mono" style={{ fontSize: '0.78rem', color: active.tone, marginBottom: 4 }}>
            {`正式模块名：${active.official}`}
          </div>
          <MathTex display tex={active.formulaTex} />
          <div className="formula-live-strip" style={{ marginBottom: 0 }}>
            <span style={{ color: 'var(--ink-subtle)', fontWeight: 600 }}>参数推导：</span>
            <MathTex tex={active.paramMathTex} />
          </div>
        </div>

        <div className="stage-grid-2" style={{ marginTop: 8 }}>
          <div style={{ background: '#0b0b0c', border: '1px solid var(--border)', padding: 12 }}>
            <div className="mono" style={{ fontSize: '0.76rem', color: active.tone, marginBottom: 4 }}>{`① 这一块怎么算（${active.name}）`}</div>
            <div style={{ fontSize: '0.86rem', color: 'var(--ink-muted)', lineHeight: 1.7 }}>{active.calc}</div>
          </div>
          <div style={{ background: '#0b0b0c', border: '1px solid var(--ok-border)', padding: 12 }}>
            <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--ok-color)', marginBottom: 4 }}>② 和刚才 TinyVLM 小实验的对应关系</div>
            <div style={{ fontSize: '0.86rem', color: 'var(--ink-muted)', lineHeight: 1.7 }}>{active.bridge}</div>
          </div>
        </div>
      </div>

      <MathDeepDive
        title="硬核论文级拆解：VLM 完整 4 步方程、LLaVA-1.5-7B 精确 7.06B 账本与主流 VLM 家族表"
        badge="1,352 参 vs 7,062,902,784 参"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            全章收束：
            <MathTex tex={String.raw`\text{ViT}_{L-1} \;\xrightarrow{\;\operatorname{Proj}\;}\; [E_{\text{vis}};\, E_{\text{txt}}] \;\xrightarrow{\;\text{LLM}\;}\; P_\theta(y_t \mid \cdot)`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            从 1,352 参迷你实验到 7.06B 工业模型，4 步方程完全同构。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={4}
            title="视觉网格提取（舍弃单 [CLS]）"
            tone="#7ab3f8"
            shapeTex={String.raw`H_{\text{vis}} \in \mathbb{R}^{N\times d_v}`}
            tex={String.raw`H_{\text{vis}} = \operatorname{ViT}_{L-1}(X) \in \mathbb{R}^{N\times d_v}`}
            summary="截取视觉编码器倒数第 2 层的全部 N 块空间网格 Patch，避免平均池化破坏左右上下空间次序。"
          >
            <FormulaDetailFold tag="Tiny vs 7B" title="TinyVLM 与 LLaVA-1.5-7B 在这一步的数值对照" tone="#7ab3f8">
              <p>
                <strong>TinyVLM：</strong><MathTex tex="N=4,\ d_v=48" />（<code>0</code> 参纯切块）。<br />
                <strong>LLaVA-1.5-7B：</strong>CLIP-ViT-L/14-336 输出 <MathTex tex="N=24^2=576,\ d_v=1024" />（<strong>303,507,456 参</strong>，占 <code>4.30%</code>）。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：N 块空间特征网格 H_vis"
            to="下一步要做：用 Projector 对齐到 LLM 词向量宽度 d_L"
          >
            把视觉向量投射进 LLM 的词空间，并按架构选择保持 Token 数（MLP）或压缩 Token 数（2×2 Merger / Q-Former）。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={4}
            title="跨模态投影（Projector 翻译桥）"
            tone="#eab354"
            shapeTex={String.raw`E_{\text{vis}} \in \mathbb{R}^{M\times d_L}`}
            tex={String.raw`E_{\text{vis}} = \operatorname{Projector}(H_{\text{vis}}) \in \mathbb{R}^{M\times d_L}`}
            summary="两层 MLP（或 2×2 Merger）是 Stage 1 唯一更新的翻译官，仅占全网约 0.30% 参数却负责打通视觉与语言两大模态。"
          >
            <FormulaDetailFold tag="Tiny vs 7B" title="为什么这 0.30% 的桥能扛起对齐重任？" tone="#eab354">
              <p>
                <strong>TinyVLM：</strong><code>48→12→8</code>（<strong>692 参</strong>）。<br />
                <strong>LLaVA-1.5-7B：</strong><code>1024→4096→4096</code>（<strong>20,979,712 参</strong>，仅占 <code>0.30%</code>），因为两座底座各自已预训练成型，翻译桥只需要学好跨空间映射。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：与文本同宽的视觉词元 E_vis"
            to="下一步要做：拼成混合序列送入 LLM 主干并叠加 M-RoPE"
          >
            视觉词元与系统提示、用户提问前后拼接成一条长序列，交给多层 Transformer 完成跨模态注意力融合。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={4}
            title="混合序列前向（+ 混合掩码 / M-RoPE）"
            tone="#b497f8"
            shapeTex={String.raw`H_{\text{out}} \in \mathbb{R}^{(M+T)\times d_L}`}
            tex={String.raw`\begin{aligned}
H_{\text{out}} = \operatorname{LLM}\!\big([E_{\text{sys}};\, E_{\text{vis}};\, E_{\text{txt}}],\; M_{\text{hyb}}\big)
\end{aligned}`}
            summary="LLM 主干占整座模型超过 90% 的参数（LLaVA-1.5-7B 占 95.41%）；高阶模型（Qwen2-VL）再叠加 [T|H|W] M-RoPE 支持任意分辨率与视频。"
          >
            <FormulaDetailFold tag="Tiny vs 7B" title="LLM 主干参数量明细" tone="#b497f8">
              <p>
                <strong>TinyVLM：</strong>1 层 8 维（位置门牌 <code>48</code> + Transformer <code>576</code> = 624 参）。<br />
                <strong>LLaVA-1.5-7B：</strong>词嵌入 <code>131,072,000</code> + 32 层 Block <code>6,476,271,616</code> + 未共享 LM Head <code>131,072,000</code> = <strong>6,738,415,616 参</strong>（占 <code>95.41%</code>）。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：融合视觉上下文的隐藏表示 H_out"
            to="下一步要做：仅对回答段计算条件自回归交叉熵损失"
          >
            模型像普通聊天大模型一样逐字吐出回答，并通过两阶段冻结/解冻策略保护语言能力。
          </FormulaBridge>

          <FormulaStepCard
            step={4}
            total={4}
            title="条件自回归损失（两阶段训练）"
            tone="#52d1a0"
            shapeTex={String.raw`t = 1,\dots,T_{\text{ans}}`}
            tex={String.raw`\mathcal{L} = -\sum_{t=1}^{T_{\text{ans}}} \log P_\theta\!\big(y_t \mid E_{\text{vis}},\, y_{\text{prompt}},\, y_{<t}\big)`}
            summary="Stage 1 冻结 LLM 透传梯度只训 0.30% 的 Projector；Stage 2 解冻 LLM 一起用高质量多轮指令精调。"
          >
            <FormulaDetailFold tag="与 Ch4 的衔接" title="看懂图之后，下一章如何教会模型「画图」？" tone="#52d1a0">
              <p>
                第 3 章的目标是「高维像素 → 语义文本 Token」的条件概率预测；第 4 章潜空间扩散模型（LDM）则把箭头反过来——从文本条件出发，在 VAE 压缩后的潜空间里一步步去噪生成高清图像。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>

        <div className="mono" style={{ fontSize: '0.84rem', color: 'var(--ink)', margin: '16px 0 6px' }}>
          LLaVA-1.5-7B（7,062,902,784 参）精确逐项账本（零重复计算）
        </div>
        <div className="attn-matrix-scroll">
          <table className="vlm-compare-table" style={{ fontSize: '0.78rem' }}>
            <thead>
              <tr>
                <th>模块</th>
                <th>算式 / 配置</th>
                <th style={{ textAlign: 'right' }}>精确参数量</th>
                <th style={{ textAlign: 'right' }}>占比</th>
              </tr>
            </thead>
            <tbody>
              {LLAVA_LEDGER.map((row) => (
                <tr key={row.mod}>
                  <td style={{ color: row.tone, whiteSpace: 'nowrap' }}>{row.mod}</td>
                  <td className="mono">{row.expr}</td>
                  <td className="mono" style={{ textAlign: 'right' }}>{row.count}</td>
                  <td className="mono" style={{ textAlign: 'right' }}>{row.pct}</td>
                </tr>
              ))}
              <tr style={{ background: 'rgba(82,209,160,0.08)', fontWeight: 700 }}>
                <td style={{ color: '#52d1a0' }}>总计（Stage 1 仅更新 0.30% 的 Projector！）</td>
                <td className="mono" style={{ color: '#52d1a0' }}>视觉 4.30% + 桥 0.30% + LLM 95.41%</td>
                <td className="mono" style={{ textAlign: 'right', color: '#52d1a0' }}>7,062,902,784</td>
                <td className="mono" style={{ textAlign: 'right', color: '#52d1a0' }}>100.00%</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mono" style={{ fontSize: '0.84rem', color: 'var(--ink)', margin: '14px 0 6px' }}>
          主流 VLM 家族规格速查表
        </div>
        <div className="attn-matrix-scroll">
          <table className="vlm-compare-table" style={{ fontSize: '0.78rem', textAlign: 'center' }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left' }}>模型</th>
                <th>视觉塔</th>
                <th>连接器</th>
                <th>分辨率策略</th>
                <th>单图视觉 Token</th>
                <th>LLM 底座</th>
                <th style={{ textAlign: 'right' }}>总参数</th>
              </tr>
            </thead>
            <tbody>
              {VLM_FAMILY.map((m) => (
                <tr key={m.name} style={m.hi ? { background: 'rgba(234,179,84,0.08)', fontWeight: 600 } : undefined}>
                  <td style={{ textAlign: 'left', color: m.hi ? '#eab354' : '#f2efe9', whiteSpace: 'nowrap' }}>{m.name}</td>
                  <td className="mono">{m.vis}</td>
                  <td className="mono">{m.conn}</td>
                  <td className="mono">{m.res}</td>
                  <td className="mono">{m.toks}</td>
                  <td className="mono">{m.llm}</td>
                  <td className="mono" style={{ textAlign: 'right', color: m.hi ? '#eab354' : undefined }}>{m.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </MathDeepDive>

      <div className="insight-note">
        <strong>下一章预告：</strong>到第 3 章为止，模型已经非常会“看懂图片并开口说话”。那反过来呢——<strong>怎么教模型从一团乱麻开始“画出一张高清图”？</strong>第 4 章我们进入潜空间扩散模型！
      </div>
    </div>
  );
}
