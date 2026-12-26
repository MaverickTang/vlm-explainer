import { useEffect, useId, useMemo, useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import DiffusionFormulaLadder from './DiffusionFormulaLadder.jsx';
import diffData from '../../../data/trained/ch4_diffusion_vae.json';
import { runCh4AeDecode, runCh4TinyAe } from '../../../utils/demoInference.js';
import { computeVaeStats } from '../../../utils/vlmMath.js';

export default function VaeLabStep({ iconIdx, setIconIdx, vec64, setVec64 }) {
  const uid = useId().replace(/:/g, '');
  const arrowId = `${uid}-ar`;
  const vaeStats = useMemo(() => computeVaeStats(512, 8, 4), []);

  // Real encoder output from the current 8x8 input
  const encoded = useMemo(() => runCh4TinyAe(diffData.ae.weights, vec64), [vec64]);
  // Interactive latent vector z (synced when input changes, or dragged directly by user!)
  const [zOverride, setZOverride] = useState(null);

  useEffect(() => {
    setZOverride(null);
  }, [vec64]);

  const activeZ = zOverride || encoded.z;
  const decodedVec64 = useMemo(
    () => (zOverride ? runCh4AeDecode(diffData.ae.weights, zOverride) : encoded.recon),
    [zOverride, encoded],
  );

  const toggleAePixel = (idx) => {
    setZOverride(null);
    setVec64((prev) => prev.map((v, i) => (i === idx ? (v > 0 ? -1 : 1) : v)));
  };

  const jitterZ = () => {
    setZOverride(activeZ.map((v) => Math.max(-2.5, Math.min(2.5, v + (Math.random() - 0.5) * 1.1))));
  };

  const liveMse = useMemo(
    () => vec64.reduce((s, v, i) => s + (v - decodedVec64[i]) ** 2, 0) / vec64.length,
    [vec64, decodedVec64],
  );

  return (
    <div>
      <DiffusionFormulaLadder activeStage={2} />

      <div className="editorial-callout" style={{ marginBottom: 12 }}>
        <strong>承接上一步痛点：</strong>
        我们想靠“走 20～50 小步慢慢去噪”来避免模糊，但在 <code>512×512</code> 原始像素上反复算 50 步太慢太贵！
        所以先训练一个<strong>沙漏压缩机（自编码器）</strong>：把大图压小成紧凑的 <strong>潜向量 z（草稿纸）</strong>，去噪全在草稿纸里做，最后再一次性放大回高清画。
      </div>

      {/* Top Hourglass Architecture SVG */}
      <div className="panel-box" style={{ marginBottom: 12 }}>
        <div className="panel-label">
          <span>{`TinyAE 沙漏结构（${diffData.metrics.aeParams} 参数 · 平滑激活 SiLU / 输出限幅 Tanh）`}</span>
          <span className="mono" style={{ color: 'var(--ok-color)' }}>压缩比 64 → 6（10.7×）</span>
        </div>
        <div className="svg-wrap wide-scroll">
          <svg viewBox="0 0 740 112" role="img" aria-label="自编码器沙漏结构 64 到 16 到 6 到 16 到 64">
            <defs>
              <marker id={arrowId} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                <path d="M0,0 L6,3 L0,6 z" fill="rgba(255,255,255,0.45)" />
              </marker>
            </defs>
            {[
              { x: 18, w: 96, h: 82, title: '8×8 原图', sub: '64 维像素', c: '#7ab3f8' },
              { x: 150, w: 108, h: 58, title: '编码压缩', sub: '64 → 16', c: '#eab354' },
              { x: 294, w: 150, h: 38, title: '潜空间草稿 z', sub: '16 → 6 维瓶颈', c: '#d4735e' },
              { x: 480, w: 108, h: 58, title: '解码放大', sub: '6 → 16', c: '#eab354' },
              { x: 624, w: 98, h: 82, title: '8×8 重建', sub: '16 → 64 像素', c: '#52d1a0' },
            ].map((b, i, arr) => {
              const y = 56 - b.h / 2;
              return (
                <g key={b.title}>
                  <rect x={b.x} y={y} width={b.w} height={b.h} fill="#141417" stroke={b.c} strokeWidth="1.4" />
                  <text x={b.x + b.w / 2} y={52} textAnchor="middle" fill="#f2efe9" fontSize="10.2">{b.title}</text>
                  <text x={b.x + b.w / 2} y={67} textAnchor="middle" fill={b.c} fontSize="8.8" fontFamily="monospace">{b.sub}</text>
                  {i < arr.length - 1 && (
                    <line x1={b.x + b.w} y1="56" x2={arr[i + 1].x - 2} y2="56" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2" markerEnd={`url(#${arrowId})`} />
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      <div className="panel-box">
        <div className="sub-toolbar">
          {diffData.ae.icons.map((ic, i) => (
            <button
              key={ic.id}
              type="button"
              className={`seg-btn ${iconIdx === i ? 'active' : ''}`}
              onClick={() => {
                setIconIdx(i);
                setZOverride(null);
                setVec64([...ic.vec64]);
              }}
            >
              {ic.label}
            </button>
          ))}
          <button type="button" className="locator-chip" onClick={jitterZ}>给 z 撒一点噪</button>
          {zOverride && (
            <button type="button" className="locator-chip" onClick={() => setZOverride(null)}>恢复原图 z</button>
          )}
        </div>

        <div className="stage-grid-3" style={{ alignItems: 'center' }}>
          <div style={{ textAlign: 'center' }}>
            <div className="mono" style={{ fontSize: 10.5, color: 'var(--q-color)', marginBottom: 5 }}>① 点像素涂改 8×8 输入</div>
            <div style={{ display: 'inline-grid', gridTemplateColumns: 'repeat(8, 22px)', gap: 2, padding: 5, background: '#070708', border: '1px solid var(--border-strong)' }}>
              {vec64.map((v, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => toggleAePixel(idx)}
                  style={{
                    width: 22,
                    height: 22,
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    background: v > 0 ? '#f2efe9' : '#1b1d24',
                  }}
                  aria-label={`切换像素 ${idx}`}
                />
              ))}
            </div>
          </div>

          <div style={{ background: '#0b0b0c', border: '1px solid var(--accent-border)', padding: 10 }}>
            <div className="mono" style={{ fontSize: 10.2, color: 'var(--accent)', marginBottom: 6 }}>
              {`② 拖动 6 维潜向量 z（${zOverride ? '已手动修改' : '来自左侧编码'}）`}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {activeZ.map((zv, i) => (
                <div key={i} style={{ display: 'grid', gridTemplateColumns: '24px 1fr 38px', gap: 6, alignItems: 'center' }}>
                  <span className="mono" style={{ fontSize: 10, color: '#eab354' }}>{`z${i}`}</span>
                  <input
                    type="range"
                    min={-2.5}
                    max={2.5}
                    step={0.1}
                    value={zv}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setZOverride((prev) => {
                        const base = prev ? [...prev] : [...encoded.z];
                        base[i] = val;
                        return base;
                      });
                    }}
                    style={{ width: '100%' }}
                  />
                  <span className="mono" style={{ fontSize: 9.8, textAlign: 'right', color: zv >= 0 ? '#63d48c' : '#d4735e' }}>{zv.toFixed(1)}</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ textAlign: 'center' }}>
            <div className="mono" style={{ fontSize: 10.5, color: 'var(--ok-color)', marginBottom: 5 }}>③ 实时解码还原 8×8 输出</div>
            <div style={{ display: 'inline-grid', gridTemplateColumns: 'repeat(8, 22px)', gap: 2, padding: 5, background: '#070708', border: '1px solid var(--ok-border)' }}>
              {decodedVec64.map((v, idx) => {
                const lum = Math.max(0, Math.min(255, Math.round((v + 1) * 127.5)));
                return <span key={idx} style={{ width: 22, height: 22, background: `rgb(${lum},${lum},${lum})`, display: 'block' }} />;
              })}
            </div>
            <div className="mono" style={{ fontSize: 9.2, color: 'var(--ink-subtle)', marginTop: 4 }}>
              只改 6 个数，整张 64 格图案跟着变！
            </div>
          </div>
        </div>
      </div>

      <MathDeepDive
        title="逐步数学解析：TinyAE 实算 → VAE 重参数化 → KL 正则与 48× 压缩"
        badge="KaTeX · 4 步公式链"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            工业 VAE 总损失：
            <MathTex tex={String.raw`\mathcal{L}_{\mathrm{VAE}} = \|x - \operatorname{Dec}(z)\|^2 + \beta\, D_{\mathrm{KL}}\!\left(\mathcal{N}(\mu,\sigma^2)\,\|\,\mathcal{N}(0,I)\right)`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            涂改左侧像素或拖动 6 维滑块 <MathTex tex="z" /> 可实时更新重建误差。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={4}
            title="本页真实 TinyAE 沙漏编解码（2,342 参）"
            tone="#7ab3f8"
            shapeTex={String.raw`64 \to 16 \to 6 \to 16 \to 64`}
            tex={String.raw`\begin{aligned}
z &= W_{e2}\operatorname{SiLU}(W_{e1}x + b_{e1}) + b_{e2} \in \mathbb{R}^{6} \\
\hat{x} &= \tanh\!\bigl(W_{d2}\operatorname{SiLU}(W_{d1}z + b_{d1}) + b_{d2}\bigr) \in \mathbb{R}^{64}
\end{aligned}`}
            summary="先用两层全连接把 8×8 = 64 像素压成 6 个数 z（去掉高频冗余），再用对称的两层放大回 64 像素，输出用 Tanh 限幅在 [−1, +1] 对齐像素取值范围。"
            liveStrip={
              <>
                <span style={{ color: '#eab354', fontWeight: 600 }}>当前潜向量：</span>
                <MathTex tex={String.raw`z = \begin{bmatrix} ${activeZ.map((v) => v.toFixed(2)).join(' & ')} \end{bmatrix}`} />
                <span style={{ marginLeft: 10, color: zOverride ? '#f4a896' : '#52d1a0', fontWeight: 600 }}>
                  重建误差：
                </span>
                <MathTex tex={String.raw`\frac{1}{64}\sum_{i=1}^{64}(x_i - \hat{x}_i)^2 = ${liveMse.toFixed(4)}`} />
              </>
            }
          >
            <FormulaDetailFold tag="精确参数账本" title="2,342 个参数是怎么逐层算出来的？" tone="#7ab3f8">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    编码器（64 → 16 → 6）
                  </div>
                  <MathTex tex={String.raw`(64\times 16 + 16) + (16\times 6 + 6) = 1{,}040 + 102 = 1{,}142`} /> 参
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#52d1a0' }}>
                    解码器（6 → 16 → 64）
                  </div>
                  <MathTex tex={String.raw`(6\times 16 + 16) + (16\times 64 + 64) = 112 + 1{,}088 = 1{,}200`} /> 参
                </div>
              </div>
              <p>
                总计 <MathTex tex={String.raw`1{,}142 + 1{,}200 = 2{,}342`} /> 参。中间层选用平滑非零梯度的 <MathTex tex={String.raw`\operatorname{SiLU}(u) = u\cdot\sigma(u)`} />，避免 ReLU 死神经元；最后一层用 <MathTex tex={String.raw`\tanh`} /> 精确匹配黑/白像素区间 <MathTex tex="[-1, +1]" />。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：确定性单点压缩 z = Enc(x)"
            to="下一步要做：把点变成高斯云并打通梯度（重参数化）"
          >
            普通自编码器每张图只占一个孤零零的点，图与图之间可能留着大片空白“乱码空洞”。工业 VAE 改为让编码器输出均值 <MathTex tex={String.raw`\mu`} /> 和标准差 <MathTex tex={String.raw`\sigma`} />，再从分布里采样 <MathTex tex="z" />——但直接随机采样会截断反向传播！
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={4}
            title="工业 VAE 重参数化技巧（让采样也能求导）"
            tone="#eab354"
            shapeTex={String.raw`z,\mu,\sigma,\varepsilon \in \mathbb{R}^{d_z}`}
            tex={String.raw`z = \mu(x) + \sigma(x) \odot \varepsilon, \qquad \varepsilon \sim \mathcal{N}(0, I)`}
            summary="把“随机性”剥离到与网络参数无关的标准高斯噪声 ε 里，网络只负责做平移 μ 和逐维缩放 σ——于是随机采样摇身一变成了普通可导的乘加运算。"
            liveStrip={
              <>
                <span style={{ color: '#eab354', fontWeight: 600 }}>梯度通路：</span>
                <MathTex tex={String.raw`\frac{\partial z}{\partial \mu} = 1, \qquad \frac{\partial z}{\partial \sigma} = \varepsilon`} />
                <span style={{ marginLeft: 8, color: 'var(--ink-muted)' }}>（<MathTex tex={String.raw`\odot`} /> 表示逐元素相乘，梯度不再被随机节点截断）</span>
              </>
            }
          >
            <FormulaDetailFold tag="反直觉 Q&A" title="为什么不能直接从 N(μ, σ²) 里抽一个 z 喂给解码器？" tone="#eab354">
              <p>
                如果前向过程写成「掷骰子 <MathTex tex={String.raw`z \sim \mathcal{N}(\mu, \sigma^2)`} />」，计算图里就会多出一个黑箱随机门：反向传播想问「把 <MathTex tex={String.raw`\mu`} /> 调大 0.01，结果会怎么变？」，数学上无法对一次随机抽取求导。
              </p>
              <p>
                改写成 <MathTex tex={String.raw`z = \mu + \sigma \odot \varepsilon`} /> 后，骰子 <MathTex tex={String.raw`\varepsilon`} /> 被挪到了侧边输入，主干只剩加法和乘法，梯度就能顺畅流回编码器去更新 <MathTex tex={String.raw`\mu(x)`} /> 与 <MathTex tex={String.raw`\sigma(x)`} />。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：可导的潜空间采样 z = μ + σ ⊙ ε"
            to="下一步要做：加上 KL 正则防止各图片孤岛四散"
          >
            有了方差 <MathTex tex={String.raw`\sigma`} />，如果只顾着让重建误差变小，网络很快会把 <MathTex tex={String.raw`\sigma`} /> 缩成 0、把 <MathTex tex={String.raw`\mu`} /> 推到天涯海角，又退回满地空洞的普通 AE。下一步加上 KL 散度把所有云团温和地挤向原点。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={4}
            title="KL 散度闭式正则（防乱码空洞）"
            tone="#d4735e"
            shapeTex={String.raw`D_{\mathrm{KL}} \ge 0`}
            tex={String.raw`\begin{aligned}
\mathcal{L}_{\mathrm{VAE}}
  &= \|x - \operatorname{Dec}(z)\|^2 + \beta\, D_{\mathrm{KL}} \\
D_{\mathrm{KL}}
  &= -\frac{1}{2}\sum_{k=1}^{d_z}\!\left(1 + \log \sigma_k^2 - \mu_k^2 - \sigma_k^2\right)
\end{aligned}`}
            summary="强制每张图的潜分布向标准正态球体 N(0, I) 靠拢：既让重建画面清晰，又把不同图像的领地铺满无缝衔接的平滑空间。"
            liveStrip={
              <>
                <span style={{ color: '#d4735e', fontWeight: 600 }}>理想零惩罚验证：</span>
                当 <MathTex tex={String.raw`\mu_k = 0,\ \sigma_k = 1`} /> 时，
                <MathTex tex={String.raw`D_{\mathrm{KL}} = -\tfrac{1}{2}(1 + 0 - 0 - 1) = 0`} />
              </>
            }
          >
            <FormulaDetailFold tag="符号字典 & 几何直觉" title="β、μₖ、σₖ² 与 D_KL 各自在拉扯什么？" tone="#d4735e">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    <MathTex tex={String.raw`\mu_k^2`} />（均值拉回原点）
                  </div>
                  防止编码器把每张图扔到无穷远的角落各自为政，保证所有概念都挤在原点附近。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#eab354' }}>
                    <MathTex tex={String.raw`\sigma_k^2 - \log \sigma_k^2 - 1`} />（方差稳在 1）
                  </div>
                  方差太大则画面糊、太小（趋近 0）则出现空洞；只有 <MathTex tex={String.raw`\sigma_k^2 = 1`} /> 时该项才取最小值 0。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#52d1a0' }}>
                    <MathTex tex={String.raw`\beta`} />（权重天平）
                  </div>
                  在“重建锐利度”与“潜空间平滑度”之间做折中。SD 1.5 的 AutoencoderKL 把 <MathTex tex={String.raw`\beta`} /> 设得很小（约 <MathTex tex={String.raw`10^{-6}`} />），优先保住高清纹理细节。
                </div>
              </div>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：平滑无空洞的潜空间分布"
            to="下一步要做：算清真实 SD 1.5 到底省了多少倍算力"
          >
            理论组件集齐了，最后直接把 512×512 高清照片代入 AutoencoderKL 的下采样比例，看看为什么几乎所有现代文生图模型都离不开 VAE 这张“草稿纸”。
          </FormulaBridge>

          <FormulaStepCard
            step={4}
            total={4}
            title="潜空间 48× 体积压缩算账（SD 1.5 AutoencoderKL）"
            tone="#52d1a0"
            shapeTex={String.raw`512^2\times 3 \leftrightarrow 64^2\times 4`}
            tex={String.raw`\begin{aligned}
\text{原像素张量} &= 512 \times 512 \times 3 = 786{,}432 \\
\text{潜空间草稿} &= 64 \times 64 \times 4 = 16{,}384 \quad (\text{体积缩小 } ${vaeStats.ratio.toFixed(0)}\times)
\end{aligned}`}
            summary="长宽各缩 8 倍（面积缩 64 倍）、通道从 RGB 3 维略升到 4 维，净压缩比稳稳落在 48 倍——后续 20～50 步去噪全部在这张小草稿纸上飞速完成。"
            liveStrip={
              <>
                <span style={{ color: '#52d1a0', fontWeight: 600 }}>压缩对照：</span>
                本页 TinyAE <MathTex tex={String.raw`64 \to 6\ (10.7\times)`} />；
                工业 SD 1.5 <MathTex tex={String.raw`786{,}432 / 16{,}384 = ${vaeStats.ratio.toFixed(0)}\times`} />
              </>
            }
          >
            <FormulaDetailFold tag="工程细节" title="为什么 SD 1.5 还要给 z 额外乘一个常数 0.18215？" tone="#52d1a0">
              <p>
                由于 SD 1.5 的 <MathTex tex={String.raw`\beta`} /> 设得极小，原始编码器输出的潜向量标准差其实偏大（约 <MathTex tex="5.49" />），并不等于下一步加噪公式假定的 <MathTex tex="1.0" />。乘上统计标定常数 <MathTex tex="s = 0.18215 \approx 1 / 5.49" /> 后，潜空间方差被精准拉回 <MathTex tex="1.0" />，解码时再除以 <MathTex tex="0.18215" /> 即可无损还原！
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">普通 AE vs 变分 VAE：多了一道“防空洞”约束</div>
          上面演示的是最简洁的自编码器（AE）：每张图固定压成一个点 <code>z</code>。真实扩散模型用的是<strong>VAE（变分自编码器）</strong>，它在瓶颈层加了一条正则约束（叫 KL 正则），把所有图片的潜向量均匀挤在原点周围的平滑球体里——这样扩散模型从随机噪点出发时，不管落到哪都能解出正常画面而不是乱码。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">{`为什么 Stable Diffusion 省下整整 ${vaeStats.ratio.toFixed(0)} 倍体积？`}</div>
          <code>512×512×3</code> 有 <code>786,432</code> 个像素数；VAE 把长宽各缩 8 倍、通道变 4，压成 <code>64×64×4</code>（<code>16,384</code> 个数），去噪全在紧凑潜空间里做，最后再一次性解码放大回高清图！
        </div>
      </div>
    </div>
  );
}
