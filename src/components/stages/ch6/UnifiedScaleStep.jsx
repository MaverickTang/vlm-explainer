import { useId, useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import uniData from '../../../data/trained/ch6_unified.json';

const SPECS = {
  tiny: {
    name: '刚才的 4×4 风景统一小模型',
    total: `${uniData.metrics.unifiedParams} 参（不含 192 静态码本）`,
    blocks: [
      { id: 'enc', name: 'VQ 码本接口', shape: '4×4 → 4 个 VQ 编号', params: 'K=16 (192 静态浮点)', tone: '#eab354', mod: 'K-Means Codebook [16, 12]', eqTex: String.raw`k^* = \arg\min_k \|x_p - e_k\|_2^2`, calc: 'K-Means 学出 16 个 2×2 色块原型，把风景图转成 4 个整数（静态码本不计入 2,930 主干参数）。', bridge: '6.2 里每个 #k 旁边摆着真实色块。' },
      { id: 'voc', name: '统一词表 + 位置', shape: '26 词 + 10 位置', params: '576 (416+160)', tone: '#7ab3f8', mod: 'nn.Embedding(26,16) + pos[1,10,16]', eqTex: String.raw`H_0 = E_{\text{tok}}[u] + E_{\text{pos}}[0..L-1]`, calc: '16 个色块编号 + 6 个中文词 + 4 个任务口令共 26 词（26×16=416），再叠加最大长度 10 的位置向量（10×16=160）。', bridge: '6.3 里能直接切 <看图> 和 <画图>。' },
      { id: 'core', name: '1 层因果主干', shape: 'd=16, d_ff=24 · 1层', params: '1,912', tone: '#d4735e', mod: 'PreLN Causal Block (Attn 1072 + FFN 840)', eqTex: String.raw`H_1 = H_0 + \operatorname{Attn}(\operatorname{LN}_1(H_0)),\ H_2 = H_1 + \operatorname{FFN}(\operatorname{LN}_2(H_1))`, calc: '所有任务共用同一套注意力（ln1 32 + qkv 768 + wo 272 = 1,072）与 FFN（ln2 32 + ff1 408 + ff2 400 = 840）。', bridge: '实测看图 100%、画图 100%，576+1,912+442 = 2,930！' },
      { id: 'out', name: '统一预测头', shape: '16 → 26 logits', params: '442', tone: '#52d1a0', mod: 'nn.Linear(16, 26)', eqTex: String.raw`\ell = H_2[-1]\,W_{\text{head}} + b_{\text{head}}`, calc: '吐出下一个概率最高的词元（16×26 + 26 = 442），接回序列继续滚动。', bridge: '一步步写出「白天海面」或画出 4 块像素。' },
    ],
  },
  chameleon: {
    name: '工业 Chameleon-7B (Meta, 2024)',
    total: '7.01B (LM) + ~34M (VQ)',
    blocks: [
      { id: 'enc', name: 'VQ-VAE 图像分词器', shape: '512² → 1,024 编号', params: 'K=8,192 (~34M)', tone: '#eab354', mod: 'ChameleonVQVAE (codebook [8192, 256])', eqTex: String.raw`z_q = e_{k^*},\quad k^* = \arg\min_k \|z_e - e_k\|_2^2`, calc: '用 8,192 个复杂视觉原型把任意照片编码成 1,024 个整数 Token（其中纯码本 8,192×256 = 2,097,152 参）。', bridge: '和我们的 K=16 查表完全同一思路，字典大了 512 倍。' },
      { id: 'voc', name: '超大统一词表', shape: '65,536 个词元', params: '268,435,456', tone: '#7ab3f8', mod: 'model.embed_tokens (65,536 × 4,096)', eqTex: String.raw`H_0 = E_{\text{uni}}[u_{1..L}]\quad (\text{含 RoPE})`, calc: '把文字 BPE 词表与 8,192 图像编号拼进同一张 65,536 大字典（65,536 × 4,096 = 268,435,456）。', bridge: '从 26 个符号扩成 6.5 万个符号。' },
      { id: 'core', name: '32 层纯 Transformer', shape: 'd=4096, d_ff=11008, H=32', params: '6,476,288,000', tone: '#d4735e', mod: '32 × ChameleonDecoderLayer + RMSNorm (含 QK-Norm)', eqTex: String.raw`\hat{q}{=}\operatorname{LN}_Q(q),\ \hat{k}{=}\operatorname{LN}_K(k) \to \text{RoPE} \to \text{MHA + SwiGLU}`, calc: '每层 202,383,872 参（Attn+QK-Norm 67.11M + SwiGLU 135.27M + RMSNorm 8K），32 层加末层 RMSNorm 精确 6.476B。', bridge: '把 1 层 16 维主干放大成 32 层 4096 维。' },
      { id: 'out', name: 'Next-Token 统一头', shape: '4096 → 65,536', params: '268,435,456', tone: '#52d1a0', mod: 'lm_head (untied Linear, no bias)', eqTex: String.raw`P(u_t \mid u_{<t}) = \operatorname{Softmax}(H_{32}[-1]\,W_{\text{head}})`, calc: '只用一条交叉熵损失通吃多模态理解和生成，与 embed_tokens 不共享权重（再占 268.4M）。', bridge: '极简优雅，但在极端细节纹理上仍略逊连续扩散。' },
    ],
  },
  janus: {
    name: '工业 Janus-Pro-7B (DeepSeek, 2025)',
    total: '6.91B (LLM) + ~0.48B (双视觉)',
    blocks: [
      { id: 'enc', name: '双眼睛解耦入口', shape: 'SigLIP-L-384 + VQ-16K', params: '~376M', tone: '#eab354', mod: 'SigLIP-Large (~304M) ⊕ VQGAN-16K (~72M)', eqTex: String.raw`h_{\text{und}} = \operatorname{SigLIP}(I) \;\mid\; h_{\text{gen}} = \operatorname{Embed}_{\text{VQ}}(\operatorname{VQ}(I))`, calc: '理解走 SigLIP 抓抽象语义，生成走 VQ 码本保像素细节，两条视觉入口互不打架。', bridge: '就是 6.4 右侧你可以切换绿路/紫路的双入口！' },
      { id: 'voc', name: '词表与双路适配层', shape: 'V=102,400 / 16K 块', params: '419.4M + ~21M', tone: '#7ab3f8', mod: 'embed_tokens(102400×4096) + MLP_und/gen', eqTex: String.raw`H_0 = [\operatorname{MLP}_{\text{und}}(h_{\text{und}});\; E_{\text{txt}}[u]]`, calc: '文本词表 102,400 × 4,096 = 419,430,400；两路视觉特征各自过 2 层 MLP 适配到 4,096 维。', bridge: '既不丢语义，也不牺牲生图纹理清晰度。' },
      { id: 'core', name: '30 层共享 LLM 主干', shape: 'DeepSeek-7B · L=30', params: '6,071,504,896', tone: '#d4735e', mod: '30 × LlamaDecoderLayer + final RMSNorm', eqTex: String.raw`H_{30} = \operatorname{Transformer}_{30}(H_0)\quad (d{=}4096,\ H{=}32)`, calc: '每层 202,383,360 参（MHA 67.11M + SwiGLU 135.27M + RMSNorm 8K），中间推理全部共享一颗大脑。', bridge: '理解与生成互相促进，省掉维护两套独立大脑。' },
      { id: 'out', name: '双专用输出头', shape: 'lm_head + gen_head', params: '419.4M + ~84M', tone: '#52d1a0', mod: 'lm_head(102,400) ⊕ gen_head(4096→4096→16384)', eqTex: String.raw`\text{理解} \to \operatorname{Softmax}(\text{lm\_head}) \;\mid\; \text{画图} \to \operatorname{Softmax}(\text{gen\_head})`, calc: '回答问题时走文本头（419,430,400），按字画图时走图像头吐出 VQ-16K 编号再解码回像素。', bridge: '兼顾顶尖理解准确率与高保真生成画质。' },
    ],
  },
};

const CHAMELEON_LEDGER = [
  { name: 'model.embed_tokens', spec: '65,536 × 4,096', count: '268,435,456', pct: '3.83%' },
  { name: '32 × Self-Attn (Q,K,V,O + QK-Norm)', spec: '32 × (4×4096² + 2×256)', count: '2,147,500,032', pct: '30.62%' },
  { name: '32 × SwiGLU MLP (gate, up, down)', spec: '32 × 3 × 4,096 × 11,008', count: '4,328,521,728', pct: '61.72%' },
  { name: '32 × 2 RMSNorm + final RMSNorm', spec: '65 × 4,096', count: '266,240', pct: '0.00%' },
  { name: 'lm_head (untied, no bias)', spec: '4,096 × 65,536', count: '268,435,456', pct: '3.83%' },
  { name: 'Chameleon-7B 语言主干总计', spec: 'L=32, d=4096, H=32, V=65,536', count: '7,013,158,912', pct: '100.00%', focus: true },
];

const FAMILY_TABLE = [
  { name: 'TinyUnified（本页）', enc: 'K=16 静态色块码本', mask: '全因果', loss: '交叉熵 L_AR', spec: 'L=1 · d=16 · d_ff=24', total: '2,930' },
  { name: 'Chameleon-7B', enc: 'VQ-VAE (K=8,192)', mask: '全因果', loss: '交叉熵 L_AR', spec: 'L=32 · d=4096 · H=32', total: '7.01B + ~34M' },
  { name: 'Transfusion-7B', enc: '连续 VAE Patch', mask: '文因果 + 图双向', loss: 'L_LM + λ·L_diff', spec: 'L=32 · d=4096 · H=32', total: '~7B + VAE' },
  { name: 'Janus-Pro-7B', enc: 'SigLIP ⊕ VQ-16K', mask: '双入口共享因果', loss: '分任务 L_CE', spec: 'L=30 · d=4096 · H=32', total: '6.91B + ~0.48B' },
];

export default function UnifiedScaleStep() {
  const uid = useId().replace(/:/g, '');
  const arId = `${uid}-ar`;
  const [scale, setScale] = useState('janus');
  const [selId, setSelId] = useState('enc');

  const spec = SPECS[scale];
  const active = spec.blocks.find((b) => b.id === selId) || spec.blocks[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="editorial-callout">
        <strong>一秒打通 2,930 参小模型与 7B 统一巨兽：</strong>
        把“图像查字典变 Token”或“双眼睛解耦进同一颗 LLM”，直接就是当今 Chameleon / Janus-Pro 的完整工业蓝图。切换顶部规格看每一步对应关系：
      </div>

      <div className="panel-box">
        <div className="panel-label">
          <span>{`${spec.name} · 4 模块对照`}</span>
          <span className="mono" style={{ color: 'var(--w-color)' }}>{`总参数 ≈ ${spec.total}`}</span>
        </div>

        <div className="sub-toolbar" style={{ marginBottom: 10 }}>
          <button type="button" className={`seg-btn ${scale === 'tiny' ? 'active' : ''}`} onClick={() => setScale('tiny')}>4×4 风景小模型</button>
          <button type="button" className={`seg-btn ${scale === 'chameleon' ? 'active' : ''}`} onClick={() => setScale('chameleon')}>Chameleon-7B</button>
          <button type="button" className={`seg-btn ${scale === 'janus' ? 'active' : ''}`} onClick={() => setScale('janus')}>Janus-Pro-7B</button>
        </div>

        <div className="svg-wrap wide-scroll">
          <svg viewBox="0 0 740 126" role="img" aria-label="迷你统一模型与 Chameleon、Janus-Pro 4 模块对照">
            <defs>
              <marker id={arId} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                <path d="M0,0 L7,3.5 L0,7 z" fill="rgba(255,255,255,0.42)" />
              </marker>
            </defs>
            {spec.blocks.map((b, i) => {
              const x = 14 + i * 182;
              const isSel = selId === b.id;
              return (
                <g key={b.id} onClick={() => setSelId(b.id)} style={{ cursor: 'pointer' }}>
                  <rect x={x} y="16" width="160" height="92" fill={isSel ? '#1d1a19' : '#0b0b0c'} stroke={isSel ? '#d4735e' : b.tone} strokeWidth={isSel ? 2.2 : 1.1} />
                  <text x={x + 12} y="38" fill={b.tone} fontSize="10" fontFamily="monospace">{`0${i + 1}`}</text>
                  <text x={x + 12} y="60" fill="#f2efe9" fontSize="10.8" fontWeight="500">{b.name}</text>
                  <text x={x + 12} y="80" fill="#a19f9a" fontSize="9.2" fontFamily="monospace">{b.shape}</text>
                  <text x={x + 12} y="98" fill="#6c6a66" fontSize="8.8" fontFamily="monospace">{`规模: ${b.params}`}</text>
                  {i < spec.blocks.length - 1 && (
                    <line x1={x + 160} y1="62" x2={x + 179} y2="62" stroke="rgba(255,255,255,0.42)" strokeWidth="1.3" markerEnd={`url(#${arId})`} />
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

        <div className="stage-grid-2" style={{ marginTop: 8 }}>
          <div style={{ background: '#0b0b0c', border: '1px solid var(--border)', padding: 10 }}>
            <div className="mono" style={{ fontSize: '0.7rem', color: active.tone, marginBottom: 4 }}>{`① 这一块怎么算（${active.name}）`}</div>
            <div className="mono" style={{ fontSize: '0.72rem', color: '#f2efe9', marginBottom: 4, wordBreak: 'break-word' }}>{active.mod}</div>
            <div style={{ color: active.tone, marginBottom: 6, overflowX: 'auto' }}>
              <MathTex tex={active.eqTex} />
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', lineHeight: 1.65 }}>{active.calc}</div>
          </div>
          <div style={{ background: '#0b0b0c', border: '1px solid var(--ok-border)', padding: 10 }}>
            <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--ok-color)', marginBottom: 4 }}>② 和前面迷你实验的对应关系</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', lineHeight: 1.65 }}>{active.bridge}</div>
          </div>
        </div>
      </div>

      <MathDeepDive
        title="工业级硬核剖析：Chameleon-7B 精确 7,013,158,912 参数账本、QK-Norm 防爆机制与四大统一架构对照表"
        badge="4 步公式链 + 7B 精确账本"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            工业蓝图：<strong>Chameleon-7B</strong>（<code>7,013,158,912</code> LM 参）与 <strong>Janus-Pro-7B</strong>（<code>6,910,365,696</code> LLM 主干）逐层核对。
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            含精确参数总账与四大统一架构家族对照表。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={4}
            title="统一分词（Chameleon 早融合序列）"
            tone="#eab354"
            shapeTex={String.raw`V = 65{,}536`}
            tex={String.raw`u = \bigl[\operatorname{VQ}(I_1);\, T_{\text{txt}};\, \operatorname{VQ}(I_2)\bigr] \in \{0,\dots,65535\}^L`}
            summary="把 8,192 个 VQ 视觉原型与文本 BPE 词表拼进同一张 65,536 大字典，任何图文交错文档都能排成同一条整数序列喂给主干。"
            liveStrip={
              <>
                <span style={{ color: '#eab354', fontWeight: 600 }}>规模放大对照：</span>
                外部 VQ-VAE 约 <code>34M</code>（纯码本 <code>8,192×256 = 2,097,152</code> 参）；
                词嵌入表 <code>embed_tokens</code> 精确占 <code>268,435,456</code> 参（<code>3.83%</code>）。
              </>
            }
          >
            <FormulaDetailFold tag="缩放直觉" title="和前面 6.2 的 K=16 查表是什么关系？" tone="#eab354">
              <p>
                思路完全一致，只是把字典容量从 <code>K = 16</code> 放大了 512 倍到 <code>K = 8,192</code>，把每张 <code>512×512</code> 照片编码成 <code>1,024</code> 个整数 Token。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步痛点：图像 VQ 与文字 BPE 词元原始模长差距极大"
            to="下一步解法：在 Q 和 K 上硬加 QK-Norm 防爆"
          >
            早融合最容易炸训练的地方就在注意力点积：两条不同模态的向量模长一打架，点积就会飙到上百直接把 Softmax 顶死。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={4}
            title="早融合防爆 QK-Norm + RoPE + MHA"
            tone="#d4735e"
            shapeTex={String.raw`16{,}384\text{ 参}\ (0.00023\%)`}
            tex={String.raw`\begin{aligned}
\hat{q} &= \operatorname{LN}_Q(q),\qquad \hat{k} = \operatorname{LN}_K(k) \\
\operatorname{Attn} &= \operatorname{Softmax}\!\left(\frac{\operatorname{RoPE}(\hat{q})\cdot\operatorname{RoPE}(\hat{k})^\top}{\sqrt{128}}\right)
\end{aligned}`}
            summary="在做旋转位置编码和点积打分前，先各自对 Q 与 K 做一次层归一化，把不同模态的向量模长拉回同一量级，彻底杜绝分数爆炸。"
            liveStrip={
              <>
                <span style={{ color: '#d4735e', fontWeight: 600 }}>为什么 QK-Norm 救了早融合训练的命？</span>
                32 层总共只花 <code>32 × (2×128 + 2×128) = 16,384</code> 参——仅占总参数的 <strong>0.00023%</strong>！
              </>
            }
          >
            <FormulaDetailFold tag="防爆机制" title="不做 QK-Norm 时，早融合注意力具体会怎么崩？" tone="#d4735e">
              <p>
                图像 VQ 词元和文字 BPE 词元的原始模长分布差异极大，不做归一化直接点积，<MathTex tex={String.raw`q \cdot k`} /> 会飙到上百导致 Softmax 饱和、梯度瞬间塌缩。加上这 <strong>16,384</strong> 个（<code>0.00023%</code>）归一化参数，训练曲线就能稳稳收敛。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：经 QK-Norm 稳定后的多头注意力输出"
            to="下一步进入：占参数大头的 32 层 SwiGLU 前馈网络"
          >
            注意力层占 Chameleon-7B 总参数的 <code>30.62%</code>，紧接着的 SwiGLU FFN 才是整颗 7B 大脑真正的“知识仓库”。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={4}
            title="SwiGLU 前馈层（占总参 61.72%）"
            tone="#7ab3f8"
            shapeTex={String.raw`d=4096,\ d_{\text{ff}}=11008`}
            tex={String.raw`\operatorname{FFN}(x) = \bigl(\operatorname{SiLU}(x W_{\text{gate}}) \odot (x W_{\text{up}})\bigr) W_{\text{down}}`}
            summary="用三张矩阵（gate、up、down）构成带 SiLU 门控的逐元素乘积（⊙），替代早期两层 ReLU FFN，表达能力更强。"
            liveStrip={
              <>
                <span style={{ color: '#7ab3f8', fontWeight: 600 }}>32 层 SwiGLU 参数：</span>
                <code>32 × 3 × 4,096 × 11,008 = 4,328,521,728</code> 参（占总参数 <strong>61.72%</strong>）。
              </>
            }
          >
            <FormulaDetailFold tag="算子含义" title="逐元素乘法 ⊙ 的门控直觉是什么？" tone="#7ab3f8">
              <p>
                <MathTex tex={String.raw`\operatorname{SiLU}(x W_{\text{gate}})`} /> 像一排软开关，决定 <MathTex tex={String.raw`x W_{\text{up}}`} /> 里哪些通道放行、哪些抑制，再经 <MathTex tex={String.raw`W_{\text{down}}`} /> 投回 <code>4,096</code> 维残差流。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步经过：完整 32 层纯 Transformer 主干"
            to="下一步汇总：统一预测头与精确 7B 参数账本"
          >
            走出最后一层 RMSNorm 后，一个不与词表共享权重的 <code>lm_head</code> 直接预测下一个文字或图像 Token，把整个 7B 主干严丝合缝闭环。
          </FormulaBridge>

          <FormulaStepCard
            step={4}
            total={4}
            title="统一自回归输出头"
            tone="#52d1a0"
            shapeTex={String.raw`7{,}013{,}158{,}912\text{ 参}`}
            tex={String.raw`P_\theta(u_t \mid u_{<t}) = \operatorname{Softmax}\!\bigl(H_L[-1]\, W_{\text{head}}\bigr)`}
            summary="只用一条自回归交叉熵损失通吃多模态理解与生成；Chameleon-7B 与 Janus-Pro-7B 的 lm_head 均不与输入 embed_tokens 共享权重。"
            liveStrip={
              <>
                <span style={{ color: '#52d1a0', fontWeight: 600 }}>核心主干精确总参：</span>
                Chameleon-7B = <strong>7,013,158,912</strong> · Janus-Pro-7B = <strong>6,910,365,696</strong>。
              </>
            }
          >
            <FormulaDetailFold tag="双模型对比" title="Janus-Pro-7B 的 6,910,365,696 主干是怎么凑出来的？" tone="#52d1a0">
              <p>
                <strong>Janus-Pro-7B</strong> 共享的 <code>DeepSeek-LLM-7B</code> 主干精确为 <code>6,910,365,696</code> 参（<code>embed 419,430,400 + 30 层 6,071,504,896 + lm_head 419,430,400</code>），外加 <code>SigLIP-L-384 (~304M)</code> + <code>MLP (~21M)</code> + <code>VQ-16K (~72M)</code> + <code>gen_head (~84M)</code> 总计约 <code>7.4B</code>。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>

        <div className="attn-matrix-scroll" style={{ marginTop: 14 }}>
          <table className="vlm-compare-table">
            <thead>
              <tr><th>Chameleon-7B 模块（facebook/chameleon-7b）</th><th>张量算式 / 维度</th><th>精确参数量</th><th>占比</th></tr>
            </thead>
            <tbody>
              {CHAMELEON_LEDGER.map((r) => (
                <tr key={r.name} className={r.focus ? 'is-focus' : ''}>
                  <td className="mono" style={{ color: r.focus ? '#eab354' : '#f2efe9', fontWeight: r.focus ? 700 : 400 }}>{r.name}</td>
                  <td className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>{r.spec}</td>
                  <td className="mono" style={{ color: r.focus ? '#52d1a0' : '#f2efe9', fontWeight: r.focus ? 700 : 400 }}>{r.count}</td>
                  <td className="mono">{r.pct}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', lineHeight: 1.68, marginTop: 10 }}>
          补充账本：Chameleon-7B 外部独立的 VQ-VAE 图像分词器约 <code>34M</code>（其中码本 <code>8,192×256 = 2,097,152</code> 参）。
          而 <strong>Janus-Pro-7B</strong> 共享的 <code>DeepSeek-LLM-7B</code> 主干精确为 <code>6,910,365,696</code> 参（<code>embed 419,430,400 + 30层 6,071,504,896 + lm_head 419,430,400</code>），外加 <code>SigLIP-L-384 (~304M)</code> + <code>MLP (~21M)</code> + <code>VQ-16K (~72M)</code> + <code>gen_head (~84M)</code> 总计约 <code>7.4B</code>。
        </div>

        <div className="attn-matrix-scroll" style={{ marginTop: 10 }}>
          <table className="vlm-compare-table">
            <thead>
              <tr><th>统一架构家族</th><th>视觉入口</th><th>注意力掩码</th><th>训练损失</th><th>骨干规格</th><th>总参数</th></tr>
            </thead>
            <tbody>
              {FAMILY_TABLE.map((r) => (
                <tr key={r.name} className={r.name === 'Chameleon-7B' ? 'is-focus' : ''}>
                  <td className="mono" style={{ color: '#f2efe9', fontWeight: 500 }}>{r.name}</td>
                  <td>{r.enc}</td>
                  <td>{r.mask}</td>
                  <td className="mono" style={{ fontSize: '0.72rem' }}>{r.loss}</td>
                  <td className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>{r.spec}</td>
                  <td className="mono" style={{ color: '#52d1a0' }}>{r.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </MathDeepDive>

      <div className="insight-note">
        <strong>最后一站：</strong>看懂了“万物皆可 Token”的 6 章演进主线，下一步只需要再加一种词元——<strong>机器人机械臂的动作坐标！</strong>翻到 6.6 收拢全站全景。
      </div>
    </div>
  );
}
