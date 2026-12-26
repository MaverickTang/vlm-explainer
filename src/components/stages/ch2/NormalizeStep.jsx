import { useMemo } from 'react';
import MathDeepDive from '../../MathDeepDive.jsx';
import MathTex from '../../MathTex.jsx';
import { FormulaBridge, FormulaDetailFold, FormulaStepCard } from '../../FormulaFlow.jsx';
import ClipFormulaLadder from './ClipFormulaLadder.jsx';

const RAW_VECS = {
  catImg: { name: '橘猫图 (I)', vec: [1.0, 0.7], color: '#eab354' },
  catTxt: { name: '橘猫文 (T+)', vec: [1.05, 0.58], color: '#63d48c' },
  cupTxt: { name: '蓝杯文 (T-)', vec: [0.55, 2.7], color: '#d4735e' },
};

function len(v) {
  return Math.hypot(v[0], v[1]) || 1;
}
function normVec(v) {
  const l = len(v);
  return [v[0] / l, v[1] / l];
}
function dot2(a, b) {
  return a[0] * b[0] + a[1] * b[1];
}

export default function NormalizeStep({ normed, setNormed }) {
  const rows = useMemo(() => {
    const ci = normed ? normVec(RAW_VECS.catImg.vec) : RAW_VECS.catImg.vec;
    const ct = normed ? normVec(RAW_VECS.catTxt.vec) : RAW_VECS.catTxt.vec;
    const bt = normed ? normVec(RAW_VECS.cupTxt.vec) : RAW_VECS.cupTxt.vec;
    const sCat = dot2(ci, ct);
    const sCup = dot2(ci, bt);
    const deg = (a, b) => {
      const c = Math.max(-1, Math.min(1, dot2(normVec(a), normVec(b))));
      return (Math.acos(c) * 180) / Math.PI;
    };
    return [
      {
        label: '橘猫图 · 橘猫文（正）',
        shown: ct,
        score: sCat,
        angle: deg(RAW_VECS.catImg.vec, RAW_VECS.catTxt.vec),
        length: len(ct),
        isMatch: true,
        color: '#63d48c',
      },
      {
        label: '橘猫图 · 蓝杯文（负）',
        shown: bt,
        score: sCup,
        angle: deg(RAW_VECS.catImg.vec, RAW_VECS.cupTxt.vec),
        length: len(bt),
        isMatch: false,
        color: '#d4735e',
      },
    ];
  }, [normed]);

  const catImgShown = normed ? normVec(RAW_VECS.catImg.vec) : RAW_VECS.catImg.vec;
  const winner = rows[0].score > rows[1].score ? 'pos' : 'neg';

  const ox = 48;
  const oy = 176;
  const scale = normed ? 120 : 52;
  const P = (v) => [ox + v[0] * scale, oy - v[1] * scale];
  const pCi = P(catImgShown);
  const pCt = P(rows[0].shown);
  const pBt = P(rows[1].shown);

  // Careful non-overlapping label anchor positions for both normed & raw states
  const lblCi = normed ? [pCi[0] + 8, pCi[1] - 4] : [pCi[0] + 8, pCi[1] - 2];
  const lblCt = normed ? [pCt[0] + 8, pCt[1] + 13] : [pCt[0] + 8, pCt[1] + 14];
  const lblBt = normed ? [pBt[0] + 9, pBt[1] + 4] : [pBt[0] + 9, pBt[1] + 4];

  const rawCatI = RAW_VECS.catImg.vec;
  const rawCatT = RAW_VECS.catTxt.vec;
  const rawCupT = RAW_VECS.cupTxt.vec;
  const lenCi = len(rawCatI);
  const lenCt = len(rawCatT);
  const lenBt = len(rawCupT);

  return (
    <div>
      <ClipFormulaLadder activeStage={1} />

      {/* Dual-tower opening bridge so zero-background readers see the big picture FIRST */}
      <div className="editorial-callout" style={{ marginBottom: 12 }}>
        <strong>先看双塔全貌：</strong>
        第 1 章的 ViT 把照片读成一串 <strong>768 维</strong>图像数字，文字编码器把句子读成 <strong>512 维</strong>文字数字。
        CLIP / SigLIP 搭了<strong>左右两座独立的塔</strong>（图像塔 + 文本塔），各接一个“翻译小层”（线性投影头）把两边压进<strong>同一个公共维度 d</strong>，好让图和字能做点积比大小。
        但光对齐维度还不够——下面亲眼看一个容易翻车的陷阱：
      </div>

      {/* Mini dual-tower overview strip */}
      <div className="panel-box" style={{ marginBottom: 12 }}>
        <div className="svg-wrap wide-scroll">
          <svg viewBox="0 0 680 78" role="img" aria-label="双塔结构：图像塔和文本塔各自输出向量再比方向">
            <rect x="12" y="10" width="136" height="26" fill="#181612" stroke="#eab354" />
            <text x="80" y="27" textAnchor="middle" fill="#eab354" fontSize="9.8">图像塔 (ViT) → 768维</text>
            <line x1="148" y1="23" x2="188" y2="23" stroke="#eab354" strokeWidth="1.5" />
            <rect x="190" y="10" width="136" height="26" fill="#141417" stroke="#eab354" />
            <text x="258" y="27" textAnchor="middle" fill="#f2efe9" fontSize="9.5">投影到公共空间 (d 维)</text>

            <rect x="12" y="44" width="136" height="26" fill="#12161d" stroke="#7ab3f8" />
            <text x="80" y="61" textAnchor="middle" fill="#7ab3f8" fontSize="9.8">文本塔 (LLM) → 512维</text>
            <line x1="148" y1="57" x2="188" y2="57" stroke="#7ab3f8" strokeWidth="1.5" />
            <rect x="190" y="44" width="136" height="26" fill="#141417" stroke="#7ab3f8" />
            <text x="258" y="61" textAnchor="middle" fill="#f2efe9" fontSize="9.5">投影到公共空间 (d 维)</text>

            <path d="M326,23 L378,39 M326,57 L378,41" stroke="rgba(255,255,255,0.45)" strokeWidth="1.4" />
            <rect x="380" y="16" width="142" height="48" fill="#131c16" stroke="#63d48c" strokeWidth="1.3" />
            <text x="451" y="37" textAnchor="middle" fill="#63d48c" fontSize="10" fontFamily="monospace">L2 归一化 (r=1)</text>
            <text x="451" y="53" textAnchor="middle" fill="#a19f9a" fontSize="8.8">拉到一样长再比夹角</text>

            <line x1="522" y1="40" x2="554" y2="40" stroke="#63d48c" strokeWidth="1.5" />
            <rect x="556" y="16" width="112" height="48" fill="#0b0b0c" stroke="#d4735e" />
            <text x="612" y="37" textAnchor="middle" fill="#f2efe9" fontSize="10">点积 = cos θ</text>
            <text x="612" y="53" textAnchor="middle" fill="#d4735e" fontSize="8.6">相似度打分 [-1, 1]</text>
          </svg>
        </div>
      </div>

      <div className="stage-grid-2">
        <div className="panel-box">
          <div className="panel-label"><span>比较“橘猫照片”与两句文本的向量（实时坐标）</span></div>
          <div className="sub-toolbar">
            <button type="button" className={`seg-btn ${!normed ? 'active' : ''}`} onClick={() => setNormed(false)}>
              未归一化（长度干扰）
            </button>
            <button type="button" className={`seg-btn ${normed ? 'active' : ''}`} onClick={() => setNormed(true)}>
              L2 归一化（拉到单位圆）
            </button>
          </div>
          <div className="svg-wrap">
            <svg viewBox="0 0 296 212" role="img" aria-label="L2 归一化对比图">
              <circle
                cx={ox}
                cy={oy}
                r={normed ? 120 : 52}
                fill="none"
                stroke={normed ? 'rgba(99,212,140,0.48)' : 'rgba(255,255,255,0.12)'}
                strokeDasharray="4 4"
              />
              <line x1="16" y1={oy} x2="278" y2={oy} stroke="rgba(255,255,255,0.12)" />
              <line x1={ox} y1="12" x2={ox} y2="196" stroke="rgba(255,255,255,0.12)" />

              {/* Angle arc when normalized */}
              {normed && (
                <path
                  d={`M ${ox + 34 * normVec(RAW_VECS.catTxt.vec)[0]},${oy - 34 * normVec(RAW_VECS.catTxt.vec)[1]} A 34 34 0 0 0 ${ox + 34 * normVec(RAW_VECS.cupTxt.vec)[0]},${oy - 34 * normVec(RAW_VECS.cupTxt.vec)[1]}`}
                  fill="none"
                  stroke="rgba(212,115,94,0.65)"
                  strokeWidth="1.5"
                />
              )}

              <line x1={ox} y1={oy} x2={pCi[0]} y2={pCi[1]} stroke="#eab354" strokeWidth="2.6" />
              <circle cx={pCi[0]} cy={pCi[1]} r="4.6" fill="#eab354" />
              <text x={lblCi[0]} y={lblCi[1]} fill="#eab354" fontSize="9.6" fontFamily="monospace">橘猫图</text>

              <line x1={ox} y1={oy} x2={pCt[0]} y2={pCt[1]} stroke="#63d48c" strokeWidth="2.3" />
              <circle cx={pCt[0]} cy={pCt[1]} r="4.3" fill="#63d48c" />
              <text x={lblCt[0]} y={lblCt[1]} fill="#63d48c" fontSize="9.6" fontFamily="monospace">橘猫文 ✓</text>

              <line x1={ox} y1={oy} x2={pBt[0]} y2={pBt[1]} stroke="#d4735e" strokeWidth="2.2" strokeDasharray={normed ? undefined : '4 2'} />
              <circle cx={pBt[0]} cy={pBt[1]} r="4.3" fill="#d4735e" />
              <text x={lblBt[0]} y={lblBt[1]} fill="#d4735e" fontSize="9.6" fontFamily="monospace">蓝杯文 ✗</text>

              <text x="16" y="202" fill="#8a8884" fontSize="9" fontFamily="monospace">
                {normed ? '全部拉回半径 r = 1.00，只比方向夹角 θ' : '蓝杯文虽然歪了 43.5°，但箭头长度高达 2.76！'}
              </text>
            </svg>
          </div>
        </div>

        <div className="panel-box">
          <div className="panel-label">
            <span>{normed ? '真实计算表 · 余弦相似度 (cos θ)' : '真实计算表 · 未归一化点积 (I · T)'}</span>
            <span className="mono" style={{ color: winner === 'pos' ? 'var(--ok-color)' : 'var(--hot-color)' }}>
              {winner === 'pos' ? '正确匹配胜出 ✓' : '错配反超翻车 ✗'}
            </span>
          </div>
          <div className="attn-matrix-scroll">
            <table className="vlm-compare-table">
              <thead>
                <tr>
                  <th>图文对</th>
                  <th>向量坐标</th>
                  <th>长度 ‖v‖</th>
                  <th>夹角 θ</th>
                  <th>{normed ? 'cos θ' : '点积 I·T'}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ color: '#eab354' }}>橘猫图 (基准)</td>
                  <td className="mono">{`[${catImgShown[0].toFixed(2)}, ${catImgShown[1].toFixed(2)}]`}</td>
                  <td className="mono">{len(catImgShown).toFixed(2)}</td>
                  <td className="mono">0.0°</td>
                  <td className="mono">—</td>
                </tr>
                {rows.map((r) => {
                  const isWin = (r.isMatch && winner === 'pos') || (!r.isMatch && winner === 'neg');
                  return (
                    <tr key={r.label}>
                      <td style={{ color: r.color }}>{r.label}</td>
                      <td className="mono">{`[${r.shown[0].toFixed(2)}, ${r.shown[1].toFixed(2)}]`}</td>
                      <td className="mono">{r.length.toFixed(2)}</td>
                      <td className="mono">{`${r.angle.toFixed(1)}°`}</td>
                      <td className="mono" style={{ fontWeight: 700, color: isWin ? (r.isMatch ? 'var(--ok-color)' : 'var(--hot-color)') : 'var(--ink-muted)' }}>
                        {`${r.score.toFixed(2)}${isWin ? ' ★' : ''}`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className={`insight-note ${normed ? 'ok' : 'hot'}`} style={{ marginTop: 10 }}>
            {normed
              ? '除以各自长度后，三条箭头全落回半径 1 的圆环，点积直接等于夹角余弦 cos θ。橘猫文夹角只有 6.1°（得分 0.99），稳稳击败歪了 43.5° 的蓝杯文（0.73）！'
              : '看表里最后一列：蓝杯文方向其实差了 43.5°，远不如橘猫文（6.1°）贴合；但蓝杯文数值幅值大（‖v‖=2.76），点积直接飙到 2.44，反超了正确答案 1.46——就像比谁嗓门大！'}
          </div>
        </div>
      </div>

      <MathDeepDive
        title="逐步数学式解析：双塔投影 → 算 L2 长度 → 拉到单位圆 → 点积等于 cos θ"
        badge="î = u / ‖u‖₂ · 4 步公式链"
        defaultOpen
      >
        <div className="formula-flow-intro">
          <span>
            核心恒等式：
            <MathTex tex={String.raw`\hat{i}\cdot\hat{t} = \frac{u}{\|u\|_2}\cdot\frac{v}{\|v\|_2} = \cos\theta \in [-1, +1]`} />
          </span>
          <span style={{ color: 'var(--ink-subtle)', fontSize: '0.8rem' }}>
            切换上方「未归一化 / L2 归一化」可实时对比每一步数字；细部说明按需展开。
          </span>
        </div>

        <div className="formula-flow">
          <FormulaStepCard
            step={1}
            total={4}
            title="线性投影：把双塔压进同一公共维度 d"
            tone="#eab354"
            shapeTex={String.raw`u, v \in \mathbb{R}^{d}`}
            tex={String.raw`u = I W_I, \qquad v = T W_T`}
            summary="图像塔与文本塔原始输出的维度通常不一致，分别乘上各自可学习的投影矩阵后，才能落入同一个 d 维向量空间做比较。"
            liveStrip={
              <>
                <span style={{ color: '#eab354', fontWeight: 600 }}>演示投影后（取 d = 2）：</span>
                <MathTex
                  tex={String.raw`u_{\text{猫图}}=[${rawCatI[0].toFixed(2)},\,${rawCatI[1].toFixed(2)}],\quad v_{\text{猫文}}=[${rawCatT[0].toFixed(2)},\,${rawCatT[1].toFixed(2)}],\quad v_{\text{蓝杯}}=[${rawCupT[0].toFixed(2)},\,${rawCupT[1].toFixed(2)}]`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="符号与矩阵含义" title="I, T 与两张投影矩阵 W_I, W_T 各自负责什么？" tone="#eab354">
              <div className="formula-subgrid">
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#eab354' }}>
                    <MathTex tex={String.raw`I \in \mathbb{R}^{d_I},\ T \in \mathbb{R}^{d_T}`} />（双塔原始输出）
                  </div>
                  图像塔（如 ViT）输出 <MathTex tex="d_I" /> 维向量，文本塔输出 <MathTex tex="d_T" /> 维向量，两边维度通常不一样，没法直接相乘。
                </div>
                <div className="formula-subcard">
                  <div className="formula-subcard-title" style={{ color: '#7ab3f8' }}>
                    <MathTex tex={String.raw`W_I \in \mathbb{R}^{d_I\times d},\ W_T \in \mathbb{R}^{d_T\times d}`} />（线性翻译表）
                  </div>
                  两张可学习的“翻译矩阵”，把图像和文字都压进<strong>同一个公共维度 <MathTex tex="d" /></strong>（如 CLIP 的 <code>512</code> 维，演示里取 <code>2</code> 维）。
                </div>
              </div>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：同处 d 维空间的 u, v"
            to="下一步要做：量出每条箭头各自的 L2 长度"
          >
            维度虽然对齐了，但两条箭头的“嗓门”（向量幅值长度）可能差好几倍。直接做点积，长箭头会凭长度强行反超方向更对的短箭头，所以必须先量出各自的长度。
          </FormulaBridge>

          <FormulaStepCard
            step={2}
            total={4}
            title="计算 L2 范数：量出每条箭头的真实长度"
            tone="#b497f8"
            shapeTex={String.raw`\|u\|_2, \|v\|_2 \in \mathbb{R}_{>0}`}
            tex={String.raw`\|u\|_2 = \sqrt{\sum_{k=1}^{d} u_k^2}, \qquad \|v\|_2 = \sqrt{\sum_{k=1}^{d} v_k^2}`}
            summary="L2 范数就是高维版勾股定理：把向量每一维平方求和再开根号。每一项数值越大，向量就越长，“嗓门”越响。"
            liveStrip={
              <>
                <span style={{ color: '#b497f8', fontWeight: 600 }}>三条原始箭头的长度：</span>
                <MathTex
                  tex={String.raw`\|u_{\text{猫图}}\|_2 = ${lenCi.toFixed(3)},\quad \|v_{\text{猫文}}\|_2 = ${lenCt.toFixed(3)},\quad \|v_{\text{蓝杯}}\|_2 = ${lenBt.toFixed(3)}`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="实时手算 & 几何直觉" title="展开三条向量的勾股定理长度算式" tone="#b497f8">
              <MathTex
                display
                tex={String.raw`\begin{aligned}
\|u_{\text{猫图}}\|_2 &= \sqrt{${rawCatI[0].toFixed(2)}^2 + ${rawCatI[1].toFixed(2)}^2} = ${lenCi.toFixed(3)} \\
\|v_{\text{猫文}}\|_2 &= \sqrt{${rawCatT[0].toFixed(2)}^2 + ${rawCatT[1].toFixed(2)}^2} = ${lenCt.toFixed(3)} \\
\|v_{\text{蓝杯}}\|_2 &= \sqrt{${rawCupT[0].toFixed(2)}^2 + ${rawCupT[1].toFixed(2)}^2} = ${lenBt.toFixed(3)}
\end{aligned}`}
              />
              <p>
                蓝杯文的长度（<strong>{lenBt.toFixed(3)}</strong>）是橘猫文（<strong>{lenCt.toFixed(3)}</strong>）的 <strong>{(lenBt / lenCt).toFixed(2)} 倍</strong>！不做长度归一化时，它天生占了巨大便宜。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：原始长度 ‖u‖₂, ‖v‖₂"
            to="下一步要做：除以自身长度拉回单位超球面"
          >
            知道每条箭头有多长后，只要让每一维都除以它自己的长度，就能彻底抹掉幅值差异，把所有图文向量都钉在半径为 1 的圆环 / 超球面上。
          </FormulaBridge>

          <FormulaStepCard
            step={3}
            total={4}
            title="L2 归一化：只留方向，丢掉长度"
            tone="#7ab3f8"
            shapeTex={String.raw`\|\hat{i}\|_2 = \|\hat{t}\|_2 = 1`}
            tex={String.raw`\hat{i} = \frac{u}{\|u\|_2}, \qquad \hat{t} = \frac{v}{\|v\|_2}`}
            summary="除以自身长度后，所有向量严格落在半径 r = 1 的单位圆 / 超球面上：无论原图曝光亮暗或句子长短，大家站在同一把公平尺子上。"
            liveStrip={
              <>
                <span style={{ color: normed ? '#63d48c' : '#d4735e', fontWeight: 600 }}>
                  {normed ? '已开启 L2 归一化：' : '当前未归一化（保留原长）：'}
                </span>
                <MathTex
                  tex={String.raw`\text{猫图}=[${catImgShown[0].toFixed(2)},\,${catImgShown[1].toFixed(2)}],\quad \text{猫文}=[${rows[0].shown[0].toFixed(2)},\,${rows[0].shown[1].toFixed(2)}],\quad \text{蓝杯}=[${rows[1].shown[0].toFixed(2)},\,${rows[1].shown[1].toFixed(2)}]`}
                />
              </>
            }
          >
            <FormulaDetailFold tag="反直觉拷问" title="为什么不能靠模型自己把长度学齐，非要硬除以 ‖v‖₂？" tone="#7ab3f8">
              <p>
                因为优化器极其“鸡贼”：如果允许长度自由膨胀，模型不需要费力旋转向量对齐语义，只要把高频词（如“照片”“物体”）的箭头拉长 10 倍，点积和 Loss 就能瞬间猛跌，但梯度也会跟着炸裂。
              </p>
              <p>
                <strong>硬除 <MathTex tex={String.raw`\|v\|_2`} /> 直接堵死了“靠拉长作弊”的捷径</strong>，逼着网络只能老老实实旋转语义方向。
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>

          <FormulaBridge
            from="上一步拿到：单位向量 î, t̂（长度恒为 1）"
            to="下一步要做：用点积算出纯方向相似度 cos θ"
          >
            既然所有人的长度都被锁死在 1，现在把两个向量做点积，长度因子直接变成 1×1，留下的就只剩下最纯粹的夹角余弦！
          </FormulaBridge>

          <FormulaStepCard
            step={4}
            total={4}
            title="点积退化为夹角余弦相似度 cos θ"
            tone="#63d48c"
            shapeTex={String.raw`\cos\theta \in [-1, +1]`}
            tex={String.raw`\begin{aligned} \hat{i}\cdot\hat{t} &= \|\hat{i}\|_2\,\|\hat{t}\|_2\cos\theta \\ &= 1 \times 1 \times \cos\theta = \cos\theta \end{aligned}`}
            summary="方向完全重合得 +1，彼此垂直（无关）得 0，方向相反得 −1。整个跨模态对齐问题从此变成纯粹的超球面角度几何。"
            liveStrip={
              <>
                <span style={{ color: winner === 'pos' ? '#63d48c' : '#f4a896', fontWeight: 600 }}>
                  {normed ? '实时判定（胜出 ✓）：' : '实时判定（翻车 ✗）：'}
                </span>
                <MathTex
                  tex={
                    normed
                      ? String.raw`\text{正配 } ${rows[0].score.toFixed(3)} > \text{错配 } ${rows[1].score.toFixed(3)}\ \text{（方向更近的猫文稳赢！）}`
                      : String.raw`\text{错配 } ${rows[1].score.toFixed(3)} > \text{正配 } ${rows[0].score.toFixed(3)}\ \text{（蓝杯靠长 } ${lenBt.toFixed(3)} \text{ 作弊反超！）}`
                  }
                />
              </>
            }
          >
            <FormulaDetailFold tag="实时手算验算" title={`展开当前状态（${normed ? 'L2 已开启' : '未归一化'}）两组点积逐项算式`} tone="#63d48c">
              <MathTex
                display
                tex={String.raw`\begin{aligned}
\text{正配 (猫图}\cdot\text{猫文)} &= (${catImgShown[0].toFixed(3)}\times ${rows[0].shown[0].toFixed(3)}) + (${catImgShown[1].toFixed(3)}\times ${rows[0].shown[1].toFixed(3)}) \\
&= ${rows[0].score.toFixed(3)} \qquad (\theta = ${rows[0].angle.toFixed(1)}^\circ) \\[4pt]
\text{错配 (猫图}\cdot\text{蓝杯)} &= (${catImgShown[0].toFixed(3)}\times ${rows[1].shown[0].toFixed(3)}) + (${catImgShown[1].toFixed(3)}\times ${rows[1].shown[1].toFixed(3)}) \\
&= ${rows[1].score.toFixed(3)} \qquad (\theta = ${rows[1].angle.toFixed(1)}^\circ)
\end{aligned}`}
              />
              <p style={{ color: 'var(--ink-subtle)' }}>
                {normed
                  ? '把“大嗓门”按住后，夹角更小的橘猫文（6.1°）稳稳拿下了最高分。'
                  : '点上方「L2 归一化（拉到单位圆）」按钮，立即观察蓝杯文从 2.440 跌回 0.725、橘猫文反盘！'}
              </p>
            </FormulaDetailFold>
          </FormulaStepCard>
        </div>
      </MathDeepDive>

      <div className="vlm-note-grid">
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">L2 归一化公式其实很简单</div>
          就是给每个向量 <code>v</code> 算出它的长度 <code>‖v‖ = √(v₁² + v₂² + …)</code>，然后每一维都除以它自己。无论原图曝光亮暗还是句子长短，压到单位圆后都站在同一把公平尺子上。
        </div>
        <div className="vlm-note-card">
          <div className="vlm-note-card-title">为什么下面先用 2D 圆环演示？</div>
          真实 CLIP-ViT-B/32 会把图和字压进 <code>512</code> 维空间，人眼没法画出来。我们这章直接让 PyTorch 训一对 <code>2D</code> 小双塔，你在圆环上看到的夹角就是模型内部算分的真几何。
        </div>
      </div>
    </div>
  );
}
