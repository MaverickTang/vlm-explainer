import { useMemo } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import uniData from '../../../data/trained/ch6_unified.json';
import { runCh6VqLookup } from '../../../utils/demoInference.js';
import UnifiedFormulaLadder from './UnifiedFormulaLadder.jsx';

function rgbStr(rgb) {
  return `rgb(${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v * 255)))).join(',')})`;
}

function PrototypeTile({ entry12, size = 13 }) {
  return (
    <div style={{ display: 'inline-grid', gridTemplateColumns: `repeat(2, ${size}px)`, gap: 1, flexShrink: 0, padding: 1, background: '#070708', border: '1px solid rgba(255,255,255,0.16)' }}>
      {[0, 1, 2, 3].map((idx) => (
        <span
          key={idx}
          style={{
            width: size,
            height: size,
            display: 'block',
            background: rgbStr([entry12[idx * 3], entry12[idx * 3 + 1], entry12[idx * 3 + 2]]),
          }}
        />
      ))}
    </div>
  );
}

export default function VqLookupStep({ iconIdx, setIconIdx, kVal, setKVal, patchIdx, setPatchIdx }) {
  const icon = uniData.icons[iconIdx] || uniData.icons[0];
  const cb = uniData.codebooks[String(kVal)];

  const patches = useMemo(() => {
    const out = [];
    for (let pr = 0; pr < 2; pr += 1) {
      for (let pc = 0; pc < 2; pc += 1) {
        const vec = [];
        for (let dr = 0; dr < 2; dr += 1) {
          for (let dc = 0; dc < 2; dc += 1) {
            vec.push(...icon.rgb[pr * 2 + dr][pc * 2 + dc]);
          }
        }
        out.push(vec);
      }
    }
    return out;
  }, [icon]);

  const vqLookups = useMemo(() => patches.map((p) => runCh6VqLookup(cb, p)), [cb, patches]);
  const activeLookup = vqLookups[patchIdx] || vqLookups[0];

  const reconRgb = useMemo(() => {
    const g = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => [0, 0, 0]));
    vqLookups.forEach((lk, pi) => {
      const pr = Math.floor(pi / 2);
      const pc = pi % 2;
      for (let dr = 0; dr < 2; dr += 1) {
        for (let dc = 0; dc < 2; dc += 1) {
          const base = (dr * 2 + dc) * 3;
          g[pr * 2 + dr][pc * 2 + dc] = [lk.bestEntry[base], lk.bestEntry[base + 1], lk.bestEntry[base + 2]];
        }
      }
    });
    return g;
  }, [vqLookups]);

  const reconMse = useMemo(() => {
    let s = 0;
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 4; c += 1) {
        for (let ch = 0; ch < 3; ch += 1) {
          const d = (icon.rgb[r][c][ch] - reconRgb[r][c][ch]) * 255;
          s += d * d;
        }
      }
    }
    return s / 48;
  }, [icon, reconRgb]);

  const rankInfo = useMemo(() => {
    const sorted = activeLookup.dists
      .map((d, k) => ({ k, d }))
      .sort((a, b) => a.d - b.d);
    const top1 = sorted[0] || { k: activeLookup.bestIdx, d: 0 };
    const top2 = sorted[1] || top1;
    const pVec = patches[patchIdx] || patches[0];
    const eVec = cb[top1.k] || pVec;
    const px0Orig = pVec.slice(0, 3).map((v) => Math.round(v * 255));
    const px0Proto = eVec.slice(0, 3).map((v) => Math.round(v * 255));
    return { top1, top2, gap: top2.d - top1.d, px0Orig, px0Proto };
  }, [activeLookup, patches, patchIdx, cb]);

  return (
    <div>
      <UnifiedFormulaLadder activeStage={1} />

      <div className="editorial-callout" style={{ marginBottom: 12 }}>
        <strong>先把两个术语翻译成人话：</strong>
        <strong>VQ（Vector Quantization，向量量化）</strong>就是给彩色小图块编一本“色块新华字典”；
        <strong>K-Means 聚类</strong>就是把所有常见色块按长得像不像归成 <code>K</code> 堆，每堆挑 1 个代表原型存进字典——之后任何图片块只要记下“最像第 <code>#k</code> 号原型”，整张图就变成了一串跟汉字一样好算的整数！
      </div>

      <div className="sub-toolbar">
        {uniData.icons.map((ic, i) => (
          <button key={ic.id} type="button" className={`seg-btn ${iconIdx === i ? 'active' : ''}`} onClick={() => setIconIdx(i)}>{ic.name}</button>
        ))}
        <div className="mode-switch-pill">
          {[4, 8, 16].map((k) => (
            <button key={k} type="button" className={kVal === k ? 'active' : ''} onClick={() => setKVal(k)}>{`字典 K=${k}`}</button>
          ))}
        </div>
      </div>

      <div className="stage-grid-2">
        <div className="panel-box" style={{ textAlign: 'center' }}>
          <div className="panel-label"><span>点击任意 2×2 风景块查看查表结果</span></div>
          <div style={{ display: 'flex', gap: 18, justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', marginTop: 8 }}>
            <div>
              <div className="mono" style={{ fontSize: 10, color: 'var(--ink-subtle)', marginBottom: 4 }}>{`原图「${icon.name}」4×4（点块）`}</div>
              <div style={{ display: 'inline-grid', gridTemplateColumns: 'repeat(2, 48px)', gap: 3, padding: 4, background: '#070708', border: '1px solid var(--border-strong)' }}>
                {[0, 1, 2, 3].map((pi) => {
                  const pr = Math.floor(pi / 2);
                  const pc = pi % 2;
                  return (
                    <button
                      key={pi}
                      type="button"
                      onClick={() => setPatchIdx(pi)}
                      style={{
                        padding: 0,
                        display: 'grid',
                        gridTemplateColumns: 'repeat(2, 22px)',
                        gap: 1,
                        border: patchIdx === pi ? '2px solid #eab354' : '1px solid rgba(255,255,255,0.16)',
                        cursor: 'pointer',
                        background: 'transparent',
                      }}
                    >
                      {[0, 1].map((dr) => [0, 1].map((dc) => (
                        <span key={`${dr}-${dc}`} style={{ width: 22, height: 22, background: rgbStr(icon.rgb[pr * 2 + dr][pc * 2 + dc]) }} />
                      )))}
                    </button>
                  );
                })}
              </div>
              <div className="mono" style={{ fontSize: 10, color: '#eab354', marginTop: 5 }}>
                {`4 块编号: [${vqLookups.map((l) => `#${l.bestIdx}`).join(', ')}]`}
              </div>
            </div>

            <div>
              <div className="mono" style={{ fontSize: 10, color: 'var(--ok-color)', marginBottom: 4 }}>{`查表拼回 (均方误差=${reconMse.toFixed(0)})`}</div>
              <div style={{ display: 'inline-grid', gridTemplateColumns: 'repeat(4, 22px)', gap: 1, padding: 4, background: '#070708', border: '1px solid var(--ok-border)' }}>
                {reconRgb.flat().map((rgb, idx) => (
                  <span key={idx} style={{ width: 22, height: 22, background: rgbStr(rgb) }} />
                ))}
              </div>
              <div className="mono" style={{ fontSize: 10, color: 'var(--ink-subtle)', marginTop: 5 }}>
                切到 K=4 看失真飙升
              </div>
            </div>
          </div>
        </div>

        <div className="panel-box">
          <div className="panel-label">
            <span>{`块 P${patchIdx} 到全部 ${kVal} 个色块原型的色差距离`}</span>
            <span className="mono" style={{ color: '#63d48c' }}>{`最像: #${activeLookup.bestIdx}`}</span>
          </div>
          <div style={{ maxHeight: 196, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 5, paddingRight: 4 }}>
            {activeLookup.dists.map((d, k) => {
              const win = k === activeLookup.bestIdx;
              return (
                <div key={k} style={{ display: 'grid', gridTemplateColumns: '34px 32px 1fr 44px', alignItems: 'center', gap: 6 }}>
                  <span className="mono" style={{ fontSize: 10, color: win ? '#63d48c' : 'var(--ink-subtle)', fontWeight: win ? 700 : 400 }}>{`#${k}`}</span>
                  <PrototypeTile entry12={cb[k]} size={12} />
                  <div className="vlm-bar-track">
                    <div className="vlm-bar-fill" style={{ width: `${Math.min(100, Math.round((d / 8) * 100))}%`, background: win ? '#63d48c' : '#d4735e' }} />
                  </div>
                  <span className="mono" style={{ fontSize: 10, textAlign: 'right', color: win ? '#63d48c' : 'var(--ink-muted)' }}>{d.toFixed(2)}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <MathDeepDive
        title="逐步数学式解析：VQ 查表公式、STE 直通梯度（argmin 不可导怎么训？）与三项联合损失"
        badge="4 步公式链"
      >
        <div className="formula-flow-intro">
          <span>
            核心直觉：
            <MathTex tex={String.raw`x_p \xrightarrow{\;\arg\min\;} k^* \xrightarrow{\;\text{STE}\;} z_q \xrightarrow{\;\mathcal{L}_{\text{VQ}}\;} \text{联合训练}`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            点击上方色块或切换 K=4/8/16 可同步更新实时算账；原理细部按需展开。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={4}
            title="色块展平向量（像素变成数值坐标）"
            tone="#eab354"
            shapeTex={String.raw`x_p \in \mathbb{R}^{12}`}
            tex={String.raw`x_p \in \mathbb{R}^{12} \qquad (2\times 2\text{ 像素} \times 3\text{ 通道} \in [0, 1])`}
            summary="把每块 2×2 彩色小图按像素和 RGB 三通道摊平，得到一个 12 维连续向量；工业界 VQ-VAE 则先经编码器压成潜向量 z_e。"
            liveStrip={
              <>
                <span style={{ color: '#eab354', fontWeight: 600 }}>{`「${icon.name}」块 P${patchIdx} 左上像素 RGB：`}</span>
                原图 <code>({rankInfo.px0Orig.join(', ')})</code> vs 赢家原型 <code>#{rankInfo.top1.k}</code> 的{' '}
                <code>({rankInfo.px0Proto.join(', ')})</code>。
              </>
            }
          >
            <FormulaDetailFold tag="符号字典" title="x_p / z_e、e_k 与码本容量 K 分别是什么？" tone="#eab354">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#eab354' }}>
                    <MathTex tex={String.raw`x_p \;/\; z_e`} />（待查表向量）
                  </div>
                  原图切出的 12 维色块向量（工业 VQ-VAE 里是编码器输出的特征向量 <MathTex tex={String.raw`z_e`} />）。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#52d1a0' }}>
                    <MathTex tex={String.raw`e_k`} />（字典原型向量）
                  </div>
                  码本字典里第 <MathTex tex="k" /> 号代表色块原型向量，和 <MathTex tex={String.raw`x_p`} /> 同维度。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    <MathTex tex="K" />（字典总页数）
                  </div>
                  本页可切 <code>4 / 8 / 16</code>；工业界常见 <code>8,192～16,384</code>。
                </div>
              </div>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：12 维连续色块向量 x_p"
            to="下一步要做：去码本里挑距离最近的编号 k*"
          >
            连续向量没法直接放进离散词表。下一步拿着 <MathTex tex={String.raw`x_p`} /> 跟字典里的全部 <MathTex tex="K" /> 个原型逐一算平方欧氏距离，赢家编号就是这张图块的“汉字编号”。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={4}
            title="最近邻码本查表（本页实算）"
            tone="#52d1a0"
            shapeTex={String.raw`k^* \in \{0,\dots,K-1\}`}
            tex={String.raw`\begin{aligned}
k^* &= \arg\min_{k \in \{0,\dots,K-1\}} \|x_p - e_k\|_2^2 \\
    &= \arg\min_k \sum_{j=0}^{11} (x_{p,j} - e_{k,j})^2
\end{aligned}`}
            summary="逐维相减平方再求和，找出总色差最小的字典原型编号 k*——整块 12 个浮点数最终浓缩成 1 个整数。"
            liveStrip={
              <>
                <span style={{ color: '#52d1a0', fontWeight: 600 }}>{`字典 K=${kVal} 实时查表：`}</span>
                赢家 <code>#{rankInfo.top1.k}</code>（<MathTex tex={String.raw`d_1 = ${rankInfo.top1.d.toFixed(4)}`} />）·
                亚军 <code>#{rankInfo.top2.k}</code>（<MathTex tex={String.raw`d_2 = ${rankInfo.top2.d.toFixed(4)}`} />）·
                差距 <MathTex tex={String.raw`\Delta d = ${rankInfo.gap.toFixed(4)}`} /> ·
                整图 MSE = <strong>{reconMse.toFixed(1)}</strong>（静态码本 <code>{kVal}×12={kVal * 12}</code> 浮点）。
              </>
            }
          >
            <FormulaDetailFold tag="符号字典 & 反直觉追问" title="码本 K 越大越清，为什么不直接设成 100 万？" tone="#52d1a0">
              <p>
                <strong>赢家编号 <MathTex tex={String.raw`k^*`} />：</strong>平方欧氏距离最小的赢家索引——整块彩色像素最终只用这 1 个整数代表。
              </p>
              <p>
                <strong>反直觉追问：为什么不把 <MathTex tex="K" /> 设成 100 万？</strong>
                两个硬代价：① <strong>码本塌缩（Codebook Collapse）</strong>——条目太多时大量色块一辈子没人选中，变成浪费的死码；② <strong>预测头参数暴涨</strong>——后面 Transformer 输出头是 <MathTex tex={String.raw`d \times K`} />，如果 <MathTex tex={String.raw`d=4096,\, K=10^6`} />，光最后一个分类头就要 <strong>40 亿参数</strong>！所以工业界通常卡在 <code>K = 8,192～16,384</code>。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步撞出的瓶颈：argmin 是阶梯函数，梯度几乎处处为 0"
            to="下一步解法：用 STE 直通估计器“架桥”抄回梯度"
          >
            查表动作在前向非常痛快，但反向传播时导数断掉了——编码器根本收不到误差信号。下一步用一个极其巧妙的停梯度恒等写法把梯度桥接回去。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={4}
            title="STE 直通梯度估计器（Straight-Through Estimator）"
            tone="#7ab3f8"
            shapeTex={String.raw`\partial z_q / \partial z_e = I`}
            tex={String.raw`\begin{aligned}
z_q &= z_e + \operatorname{sg}(e_{k^*} - z_e) \\
\text{前向：}\ z_q &= e_{k^*},\qquad \text{反向：}\ \frac{\partial z_q}{\partial z_e} = I
\end{aligned}`}
            summary="前向计算时 z_e 与 −z_e 刚好抵消，输出严格等于字典原型 e_{k*}；反向求导时 Stop-Gradient 把括号视为常数（导数 0），于是梯度直接原封不动抄回给 z_e。"
            liveStrip={
              <>
                <span style={{ color: '#7ab3f8', fontWeight: 600 }}>核心算子：</span>
                <MathTex tex={String.raw`\operatorname{sg}[\cdot]`} />（Stop-Gradient）：前向照常取值，反向求导视作常数（梯度 = 0）。
              </>
            }
          >
            <FormulaDetailFold tag="反直觉追问" title="argmin 是一格一格跳的阶梯函数，神经网络怎么反向传播？" tone="#7ab3f8">
              <p>
                因为 <code>argmin</code> 不可导，如果直接求导，编码器永远不知道该往哪个方向改特征。写成{' '}
                <MathTex tex={String.raw`z_q = z_e + \operatorname{sg}(e_{k^*} - z_e)`} />{' '}
                后，前向数值上 <MathTex tex={String.raw`z_e`} /> 和 <MathTex tex={String.raw`-z_e`} /> 抵消，解码器拿到的依然是货真价实的离散字典原型 <MathTex tex={String.raw`e_{k^*}`} />；反向求导时 <MathTex tex={String.raw`\operatorname{sg}(\cdots)`} /> 导数为 0，所以{' '}
                <MathTex tex={String.raw`\partial z_q / \partial z_e = I`} />，等于直接把解码器的梯度“架桥”抄回给编码器。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步打通了：编码器 ↔ 解码器的梯度通路"
            to="下一步补齐：字典原型 e_k 自己怎么跟着学？"
          >
            注意 STE 把梯度直接跳给了编码器，码本字典 <MathTex tex={String.raw`e_{k^*}`} /> 本身还没收到任何更新信号！下一步再加两项拉近损失，把编码器和码本绑在一起同步训练。
          </FormulaBridge>

          <FormulaStepCard
            step={4}
            total={4}
            title="VQ-VAE 三项联合损失"
            tone="#b497f8"
            shapeTex={String.raw`\beta = 0.25`}
            tex={String.raw`\begin{aligned}
\mathcal{L}_{\text{VQ}} &= \mathcal{L}_{\text{recon}}\bigl(x,\,\operatorname{Dec}(z_q)\bigr) \\
&\quad + \bigl\|\operatorname{sg}[z_e] - e_{k^*}\bigr\|_2^2 + \beta\,\bigl\|z_e - \operatorname{sg}[e_{k^*}]\bigr\|_2^2
\end{aligned}`}
            summary="第 1 项靠 STE 同时训编码器与解码器重建画面；第 2 项把码本原型拉向编码器输出；第 3 项（承诺损失）按权重 β 拴住编码器别乱跑飞。"
            liveStrip={
              <>
                <span style={{ color: '#b497f8', fontWeight: 600 }}>经典权重：</span>
                van den Oord et al., NeurIPS 2017 中承诺损失系数常见取 <MathTex tex={String.raw`\beta = 0.25`} />。
              </>
            }
          >
            <FormulaDetailFold tag="三项拆解" title="为什么需要两个长得很像的平方距离项（sg 换了个位置）？" tone="#b497f8">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#52d1a0' }}>
                    ① 重建损失 <MathTex tex={String.raw`\mathcal{L}_{\text{recon}}`} />
                  </div>
                  要求解码器拿查表原型 <MathTex tex={String.raw`z_q`} /> 拼回来的图尽量像原图 <MathTex tex="x" />。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    ② 码本损失 <MathTex tex={String.raw`\|\operatorname{sg}[z_e]-e_{k^*}\|_2^2`} />
                  </div>
                  把 <MathTex tex={String.raw`z_e`} /> 定住，只挪动字典原型 <MathTex tex={String.raw`e_{k^*}`} /> 往编码器输出靠拢。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#b497f8' }}>
                    ③ 承诺损失 <MathTex tex={String.raw`\beta\|z_e-\operatorname{sg}[e_{k^*}]\|_2^2`} />
                  </div>
                  反过来把 <MathTex tex={String.raw`e_{k^*}`} /> 定住，按权重 <MathTex tex={String.raw`\beta = 0.25`} /> 拉住编码器别输出飞到天边。
                </div>
              </div>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">为什么要把图片压成字典编号？</div>
          因为文字本来就是字典里的整数编号（比如“猫”是第 218 号词），图片却是连续像素。一旦图像块也查字典变成 <code>VQ#00..#15</code>（工业界常用 <code>8,192～16,384</code> 个原型），同一颗大模型就能像写作文一样“预测下一块图像”！
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">硬伤也在这儿：字典太小会损失质感</div>
          点一下 <code>K=4</code> 看右边拼回图：细腻的海浪、太阳、雪峰过渡全被强行归并成 4 种模板色块（MSE 误差暴增）。这也是纯 VQ 方案最头疼的细节模糊痛点。
        </div>
      </div>
    </div>
  );
}
