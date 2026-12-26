import { useMemo, useState } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import PixelGrid from '../../PixelGrid.jsx';
import { SCENES } from '../../../data/scenes.js';

// Swap left cat (cols 0..3) and right cup (cols 4..7) on real 8x8 scene for crisp visual editing demo!
function swapLeftRight(grid) {
  return grid.map((row) => [...row.slice(4), ...row.slice(0, 4)]);
}

// Simulate "lost original lighting & color" after going through a narrow text-only prompt funnel
function distortStyle(grid) {
  return grid.map((row) =>
    row.map(([r, g, b]) => [
      Math.max(0, Math.min(255, Math.round(r * 0.65 + 45))),
      Math.max(0, Math.min(255, Math.round(g * 0.92 + 30))),
      Math.max(0, Math.min(255, Math.round(Math.min(255, b * 1.25 + 35)))),
    ]),
  );
}

const PHASES = ['① 原图 + 修改指令', '② 信息传递过程', '③ 对比编辑结果'];

export default function SplitBottleneckStep() {
  const [phase, setPhase] = useState(2);

  const origGrid = SCENES[0].grid8;
  const goodEdit = useMemo(() => swapLeftRight(origGrid), [origGrid]);
  const badEdit = useMemo(() => distortStyle(swapLeftRight(origGrid)), [origGrid]);

  const funnelMse = useMemo(() => {
    let s = 0;
    for (let r = 0; r < 8; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        for (let ch = 0; ch < 3; ch += 1) {
          const d = goodEdit[r][c][ch] - badEdit[r][c][ch];
          s += d * d;
        }
      }
    }
    return s / (8 * 8 * 3);
  }, [goodEdit, badEdit]);

  return (
    <div>
      <div className="editorial-callout" style={{ marginBottom: 12 }}>
        <strong>真实编辑考题：</strong>
        用户发来一张「橘猫与蓝杯」像素图，说：<strong>「把橘猫移到蓝杯右边，保持暖黄毛色、木桌和暗背景画风完全不变！」</strong>
        点下面 3 步看看两种架构各自会怎么翻车、怎么完美交付：
      </div>

      <div className="sub-toolbar" style={{ marginBottom: 12 }}>
        {PHASES.map((lbl, i) => (
          <button key={lbl} type="button" className={`locator-chip ${phase === i ? 'active' : ''}`} onClick={() => setPhase(i)}>
            {lbl}
          </button>
        ))}
      </div>

      <div className="stage-grid-2">
        {/* Split pipeline */}
        <div className="panel-box" style={{ borderColor: 'var(--hot-border)' }}>
          <div className="panel-label">
            <span style={{ color: 'var(--hot-color)' }}>旧：拼装双模型（VLM + DiT）</span>
            <span className="mono" style={{ color: 'var(--hot-color)' }}>{phase === 2 ? '画风失真 ✗' : '中间过文字漏斗'}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, flexWrap: 'wrap', padding: '12px 0', minHeight: 124 }}>
            <PixelGrid grid={origGrid} size="xs" label="原图 [猫|杯]" />
            {phase >= 1 && (
              <>
                <span className="mono" style={{ color: '#d4735e' }}>→</span>
                <div style={{ padding: '8px 10px', background: '#2c1614', border: '1px solid #d4735e', textAlign: 'center', fontSize: '0.72rem' }}>
                  <div className="mono" style={{ color: '#f4a896', fontSize: '0.62rem' }}>窄文字漏斗</div>
                  <div>“猫在杯右”</div>
                  <div style={{ fontSize: '0.6rem', color: 'var(--ink-subtle)' }}>光影/花纹全丢光</div>
                </div>
              </>
            )}
            {phase === 2 && (
              <>
                <span className="mono" style={{ color: '#d4735e' }}>→</span>
                <PixelGrid grid={badEdit} size="xs" label="盲猜重画（偏冷发灰）" />
              </>
            )}
          </div>
          <div className="insight-note hot">
            VLM 看懂了图，却被迫把几百万像素的信息挤成<strong>10 个汉字</strong>再递给画图模型——精确毛色、木桌色调全在漏斗里漏光了！
          </div>
        </div>

        {/* Unified backbone */}
        <div className="panel-box" style={{ borderColor: 'var(--ok-border)' }}>
          <div className="panel-label">
            <span style={{ color: 'var(--ok-color)' }}>新：统一单骨干（Any-to-Any）</span>
            <span className="mono" style={{ color: 'var(--ok-color)' }}>{phase === 2 ? '保真移动 ✓' : '直接看原图特征'}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, flexWrap: 'wrap', padding: '12px 0', minHeight: 124 }}>
            <PixelGrid grid={origGrid} size="xs" label="[图1] 原图" />
            {phase >= 1 && (
              <>
                <span className="mono" style={{ color: '#63d48c' }}>→</span>
                <div style={{ padding: '8px 10px', background: '#12211b', border: '1px solid #52d1a0', textAlign: 'center', fontSize: '0.72rem' }}>
                  <div className="mono" style={{ color: '#63d48c', fontSize: '0.62rem' }}>同一颗 Transformer</div>
                  <div>直连 [图1] 像素特征</div>
                  <div style={{ fontSize: '0.6rem', color: '#a19f9a' }}>零文字压缩损耗</div>
                </div>
              </>
            )}
            {phase === 2 && (
              <>
                <span className="mono" style={{ color: '#63d48c' }}>→</span>
                <PixelGrid grid={goodEdit} size="xs" label="[图2] 猫移右·光不变 ✓" />
              </>
            )}
          </div>
          <div className="insight-note ok">
            同一个 Transformer 序列同时装着 <code>[图1] + 修改指令 + [图2]</code>，画新图时可以直接用注意力回头从 <code>[图1]</code> 精确抄回同一只猫的颜色和光影！
          </div>
        </div>
      </div>

      <MathDeepDive
        title="逐步数学式解析：为什么“过文字漏斗”在信息论上必然丢细节？（数据加工不等式 + 跨图注意力）"
        badge="3 步公式链"
      >
        <div className="formula-flow-intro">
          <span>
            核心约束：
            <MathTex tex={String.raw`I(I_{\text{orig}};\,\hat{I}_{\text{new}}) \le I(I_{\text{orig}};\,T_{\text{text}}) \le H(T_{\text{text}}) \ll H(I_{\text{orig}})`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            含 8×8 像素图实时 MSE 算账；细部符号与追问按需展开。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={3}
            title="拼装双模型与数据处理不等式"
            tone="#d4735e"
            shapeTex={String.raw`I_{\text{orig}} \to T_{\text{text}} \to \hat{I}_{\text{new}}`}
            tex={String.raw`\begin{aligned}
I_{\text{orig}} &\xrightarrow{\;\text{VLM}\;} T_{\text{text}} \xrightarrow{\;\text{DiT}\;} \hat{I}_{\text{new}} \\
I(I_{\text{orig}};\,\hat{I}_{\text{new}}) &\le I(I_{\text{orig}};\,T_{\text{text}}) \le H(T_{\text{text}}) \ll H(I_{\text{orig}})
\end{aligned}`}
            summary="一旦视觉信息在中途被强行压成离散文字描述 T_text，后续画图模型无论多强，新图与原图共享的细节信息也绝不可能超过这条窄通道的信息熵上限。"
            liveStrip={
              <>
                <span style={{ color: '#d4735e', fontWeight: 600 }}>当前 8×8 实算对比：</span>
                保真移动 <MathTex tex={String.raw`\text{MSE} = 0.0`} /> vs 窄漏斗重画{' '}
                <MathTex tex={String.raw`\text{MSE} = ${funnelMse.toFixed(1)}`} />（共 <code>8×8×3 = 192</code> 个 RGB 通道）。
              </>
            }
          >
            <FormulaDetailFold tag="符号字典" title="I_orig、T_text、H(·) 与互信息 I(X;Y) 分别指什么？" tone="#d4735e">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#d4735e' }}>
                    <MathTex tex={String.raw`I_{\text{orig}}`} />（原图像素张量）
                  </div>
                  既装着“有只猫”的高层语义，也装着精确的毛色 RGB、木纹和阴影走向。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#eab354' }}>
                    <MathTex tex={String.raw`T_{\text{text}}`} />（中间文字描述）
                  </div>
                  VLM 写出的中间文字（比如“把猫移到杯子右边”），是一条极窄的离散符号通道。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    <MathTex tex={String.raw`H(\cdot)`} />（信息熵）
                  </div>
                  可以直白理解为“这条通道最多能装下多少 bit 的细节信息”。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#52d1a0' }}>
                    <MathTex tex={String.raw`I(X;\,Y)`} />（互信息）
                  </div>
                  衡量新图 <MathTex tex={String.raw`\hat{I}_{\text{new}}`} /> 里到底还保留了多少原图 <MathTex tex={String.raw`I_{\text{orig}}`} /> 的真实外观。
                </div>
              </div>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步得出：新图保留细节 ≤ 文字通道容量"
            to="下一步算清：这条文字漏斗到底有多窄？"
          >
            不等式说明了“不能多”，但到底差几个数量级？下一步把真实像素位数和 10 个汉字的比特容量摆在一起算一笔硬账。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={3}
            title="窄漏斗容量账（像素 vs 汉字）"
            tone="#eab354"
            shapeTex={String.raw`1{,}536\text{ bit} \to 100\text{–}160\text{ bit}`}
            tex={String.raw`\begin{aligned}
8\times 8\text{ 原图} &= 8\times 8\times 3\times 8 = 1{,}536\text{ bit} \\
512^2\text{ 照片} &\approx 6.29\text{ Mbit} \;\longrightarrow\; \text{10 汉字} \approx 100\text{–}160\text{ bit}
\end{aligned}`}
            summary="哪怕只有 8×8 的极小像素画，完整 RGB 也要 1,536 bit；真实 512² 照片更高达约 6.29 Mbit，压成 10 个汉字后绝大部分纹理和光影被永久抹除。"
            liveStrip={
              <>
                <span style={{ color: '#eab354', fontWeight: 600 }}>丢失后果（本页实算）：</span>
                <code>badEdit</code> vs 目标图的 192 通道{' '}
                <MathTex tex={String.raw`\text{MSE} = ${funnelMse.toFixed(1)}`} />（整体偏冷发灰，肉眼明显色偏）。
              </>
            }
          >
            <FormulaDetailFold tag="实时算账 & 反直觉追问" title="为什么不让 VLM 写一段 500 字超详细提示词来绕开漏斗？" tone="#eab354">
              <p>
                <strong>实时 8×8 像素图对比（共 8×8×3 = 192 个 RGB 通道）：</strong>
                统一单骨干保真移动 <code>goodEdit</code> 相对目标图左右对调的 <strong>像素 MSE = 0.0</strong>（暖黄毛色与深色桌面 RGB 零失真）；而窄文字漏斗盲猜重画 <code>badEdit</code> 的 <strong>像素 MSE = {funnelMse.toFixed(1)}</strong>。只要信息在中途被擦除，后续画图模型再强也只能“凭常识脑补”。
              </p>
              <p>
                <strong>反直觉追问：为什么 500 字提示词也救不回原图？</strong>
                自然语言是高度离散的语义符号，就算写 500 字，也很难精确指定某根胡须的 RGB 值是 <code>(218, 146, 74)</code>，更描述不清背景木桌每条木纹的像素坐标。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步痛点：离散文字通道丢光高频像素"
            to="下一步解法：把原图特征直接留在同一条序列里"
          >
            既然绕不过文字漏斗，最干脆的办法就是拆掉漏斗：让原图特征、修改指令和新图草稿共同住在同一颗 Transformer 的上下文序列里，想抄什么直接用注意力去拿。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={3}
            title="统一单骨干直连与跨图注意力"
            tone="#52d1a0"
            shapeTex={String.raw`[Z_{\text{img1}};\, T_{\text{edit}};\, Z_{\text{img2}}]`}
            tex={String.raw`\begin{aligned}
H &= \operatorname{Transformer}\!\bigl([Z_{\text{img1}};\, T_{\text{edit}};\, Z_{\text{img2}}]\bigr) \\
\text{跨图抄外观：}&\quad \operatorname{Attn}\!\bigl(Q_{\text{img2}},\, K_{\text{img1}},\, V_{\text{img1}}\bigr)
\end{aligned}`}
            summary="生成新图 [图2] 时，不再听二手文字转述，而是直接拿自己的查询向量去原图 [图1] 的高维视觉特征里精确“抄色、抄光影、抄纹理”。"
            liveStrip={
              <>
                <span style={{ color: '#52d1a0', fontWeight: 600 }}>保真移动结果：</span>
                <code>goodEdit</code> 零文字压缩损耗，
                <MathTex tex={String.raw`\text{MSE} = 0.0`} />（暖黄毛色、木桌与暗背景完整继承）。
              </>
            }
          >
            <FormulaDetailFold tag="符号字典" title="Z_img1 与跨图注意力 Attn(Q_img2, K_img1, V_img1) 怎么配合？" tone="#52d1a0">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    <MathTex tex={String.raw`Z_{\text{img1}}`} />（原图特征序列）
                  </div>
                  原图切块编码后的视觉特征向量序列，把光影、纹理和空间坐标都完整留在高维向量里。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#52d1a0' }}>
                    <MathTex tex={String.raw`\operatorname{Attn}(Q_{\text{img2}}, K_{\text{img1}}, V_{\text{img1}})`} />
                  </div>
                  生成新图 <code>[图2]</code> 时，直接拿自己的查询向量去原图 <code>[图1]</code> 里精确“抄色、抄光影”，做到像素级外观继承。
                </div>
              </div>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">从第 1～5 章走到最后一步的终极问题</div>
          前面我们分别学会了<strong>看懂（ViT / CLIP / VLM）</strong>和<strong>画出来（VAE / DiT / Flow）</strong>，但它们一直是两个分开的软件。要把图像和文字塞进<strong>同一套大脑</strong>，第一步就是找到一套“图和字都能用”的共同编号！
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">统一骨干的两条主流路线</div>
          ① <strong>离散 VQ 查表派</strong>（把色块编进字典变整数编号，全程统一用 Next-Token 预测）；② <strong>混合/双入口派</strong>（Transfusion / Janus-Pro，保留高清接口消除量化糊感）。接下来 4 步逐个拆透！
        </div>
      </div>
    </div>
  );
}
