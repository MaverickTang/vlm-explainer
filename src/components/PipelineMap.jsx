import { createContext, useId, useMemo, useState } from 'react';
import { ArrowRight, Map, Maximize2 } from 'lucide-react';
import { CHAPTERS, KNOWLEDGE_EDGES, SITE_META, VLM_GROUPS } from '../data/siteContent.js';

/**
 * Shared live location context so the active chapter & step highlight both
 * the desktop sticky sidebar MiniVlmPipelineMap and the centered zoom modal.
 */
export const PipelineLocationContext = createContext({
  activeChId: 'ch1',
  stepShort: '',
  setStepInfo: () => {},
  openMapModal: () => {},
});

// Fixed node geometry inside viewBox="0 0 960 364"
const GRAPH_NODES = {
  cnn: { x: 14, y: 100, w: 104, h: 66, col: 'upstream', num: 'L0 ↗', title: 'CNN 卷积', sub: 'dl-foundations' },
  llm: { x: 14, y: 224, w: 104, h: 66, col: 'upstream', num: 'L1 ↗', title: 'LLM 底座', sub: 'llm-explainer' },

  ch1: { x: 194, y: 98, w: 162, h: 68, col: 'encoding', num: '01', title: 'CNN 到 ViT', sub: 'Patch / 双向注意力' },
  ch2: { x: 194, y: 222, w: 162, h: 68, col: 'encoding', num: '02', title: 'CLIP 与 SigLIP', sub: '双塔对齐 / 零样本' },

  ch3: { x: 412, y: 160, w: 162, h: 68, col: 'fusion', num: '03', title: 'VLM 融合架构', sub: 'Projector / 混合掩码' },

  ch4: { x: 638, y: 76, w: 158, h: 64, col: 'generation', num: '04', title: '潜空间扩散', sub: 'VAE / 去噪 / CFG' },
  ch5: { x: 638, y: 164, w: 158, h: 64, col: 'generation', num: '05', title: 'DiT 与流匹配', sub: 'adaLN-Zero / 直线流' },
  ch6: { x: 638, y: 252, w: 158, h: 64, col: 'generation', num: '06', title: 'Any-to-Any 统一', sub: 'VQ / 混合 / 双编码' },

  vla: { x: 842, y: 160, w: 104, h: 68, col: 'next', num: 'NEXT', title: '具身 VLA', sub: '动作 Token 化' },
};

const COL_STYLE = {
  upstream: { stroke: 'rgba(255,255,255,0.28)', bg: 'rgba(255,255,255,0.04)', badge: '#a19f9a' },
  encoding: { stroke: '#7ab3f8', bg: 'rgba(122,179,248,0.09)', badge: '#7ab3f8' },
  fusion: { stroke: '#eab354', bg: 'rgba(234,179,84,0.09)', badge: '#eab354' },
  generation: { stroke: '#b497f8', bg: 'rgba(180,151,248,0.09)', badge: '#b497f8' },
  next: { stroke: '#52d1a0', bg: 'rgba(82,209,160,0.1)', badge: '#52d1a0' },
};

function computeEdgeGeometry(fromId, toId) {
  const a = GRAPH_NODES[fromId];
  const b = GRAPH_NODES[toId];
  if (!a || !b) return { d: '', lx: 0, ly: 0 };

  if (a.x === b.x) {
    const x = a.x + a.w / 2;
    const y1 = a.y + a.h;
    const y2 = b.y;
    return { d: `M${x},${y1} L${x},${y2 - 2}`, lx: x + 48, ly: (y1 + y2) / 2 + 3 };
  }

  // Long jump edge ch1 -> ch5 routes cleanly above all lane headers, then drops down the empty gap x=606
  if (fromId === 'ch1' && toId === 'ch5') {
    const x1 = a.x + a.w / 2;
    const y1 = a.y;
    const x2 = b.x;
    const y2 = b.y + b.h / 2;
    const topY = 18;
    const gapX = 606;
    return {
      d: `M${x1},${y1} L${x1},${topY + 12} Q${x1},${topY} ${x1 + 12},${topY} L${gapX - 12},${topY} Q${gapX},${topY} ${gapX},${topY + 12} L${gapX},${y2 - 12} Q${gapX},${y2} ${gapX + 12},${y2} L${x2 - 2},${y2}`,
      lx: (x1 + gapX) / 2,
      ly: topY,
    };
  }

  const x1 = a.x + a.w;
  const y1 = a.y + a.h / 2;
  const x2 = b.x;
  const y2 = b.y + b.h / 2;
  const dx = Math.max(24, (x2 - x1) * 0.48);

  return {
    d: `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2 - 2},${y2}`,
    lx: (x1 + x2) / 2,
    ly: (y1 + y2) / 2 - (fromId === 'ch3' && toId === 'ch6' ? -14 : 6),
  };
}

const NODE_META = Object.fromEntries(CHAPTERS.map((c) => [c.id, c]));

export function GlobalPipelineMap({ activeChId, onJumpChapter }) {
  const [hoverId, setHoverId] = useState(null);
  const arrowMuted = useId();
  const arrowHot = useId();

  const focusedId = hoverId || activeChId || 'ch1';

  const { relatedNodes, relatedEdges, upstreamList, downstreamList } = useMemo(() => {
    const rNodes = new Set([focusedId]);
    const rEdges = new Set();
    const up = [];
    const down = [];
    KNOWLEDGE_EDGES.forEach((e) => {
      if (e.from === focusedId) {
        rEdges.add(e.id);
        rNodes.add(e.to);
        down.push(e);
      }
      if (e.to === focusedId) {
        rEdges.add(e.id);
        rNodes.add(e.from);
        up.push(e);
      }
    });
    return { relatedNodes: rNodes, relatedEdges: rEdges, upstreamList: up, downstreamList: down };
  }, [focusedId]);

  const focusedLabel =
    focusedId === 'cnn'
      ? 'L0 CNN 卷积网络'
      : focusedId === 'llm'
        ? 'L1 LLM 底座'
        : focusedId === 'vla'
          ? 'Agent & 具身 VLA'
          : `${NODE_META[focusedId]?.num || ''} ${GRAPH_NODES[focusedId]?.title || ''}`;

  const handleNodeClick = (id) => {
    if (id === 'cnn') {
      window.location.href = `${SITE_META.dlUrl}#ch8`;
      return;
    }
    if (id === 'llm') {
      window.location.href = SITE_META.llmUrl;
      return;
    }
    if (id === 'vla') {
      window.location.href = SITE_META.atlasUrl;
      return;
    }
    onJumpChapter?.(id);
  };

  return (
    <div className="roadmap-box" aria-label="多模态与视觉知识点关联路线图">
      <div className="roadmap-head">
        <div className="roadmap-title">
          <span className="eyebrow-dot" style={{ animation: 'none' }} />
          <span>多模态演进因果路线图</span>
        </div>
        <span className="mono" style={{ fontSize: 11, color: 'var(--ink-subtle)' }}>
          悬停节点查看上下游 · 点击直达章节或前置站
        </span>
      </div>

      {/* Desktop interactive causal SVG graph */}
      <div className="roadmap-svg-desktop">
        <svg viewBox="0 0 960 364" role="img" aria-label="6 章多模态与视觉因果关联图">
          <defs>
            <marker id={arrowMuted} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
              <path d="M0,0 L7,3.5 L0,7 Z" fill="rgba(255,255,255,0.28)" />
            </marker>
            <marker id={arrowHot} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
              <path d="M0,0 L7,3.5 L0,7 Z" fill="#d4735e" />
            </marker>
          </defs>

          {/* Column lanes */}
          <rect x="182" y="38" width="186" height="310" fill="rgba(122,179,248,0.03)" stroke="rgba(122,179,248,0.14)" />
          <text x="194" y="60" fill="#7ab3f8" fontSize="10.2" fontFamily="monospace" letterSpacing="0.08em">01 · 视觉编码</text>

          <rect x="400" y="38" width="186" height="310" fill="rgba(234,179,84,0.03)" stroke="rgba(234,179,84,0.14)" />
          <text x="412" y="60" fill="#eab354" fontSize="10.2" fontFamily="monospace" letterSpacing="0.08em">02 · 跨模态融合</text>

          <rect x="626" y="38" width="182" height="310" fill="rgba(180,151,248,0.03)" stroke="rgba(180,151,248,0.14)" />
          <text x="638" y="60" fill="#b497f8" fontSize="10.2" fontFamily="monospace" letterSpacing="0.08em">03 · 生成与统一</text>

          {/* Edges (drawn below nodes) */}
          {KNOWLEDGE_EDGES.map((edge) => {
            const { d } = computeEdgeGeometry(edge.from, edge.to);
            const active = relatedEdges.has(edge.id);
            const isJump = edge.from === 'ch1' && edge.to === 'ch5';
            const isExternal = edge.from === 'cnn' || edge.from === 'llm' || edge.to === 'vla';
            return (
              <g key={edge.id} style={{ opacity: active ? 1 : 0.25, transition: 'opacity 0.18s ease' }}>
                <path
                  d={d}
                  fill="none"
                  stroke={active ? '#d4735e' : 'rgba(255,255,255,0.28)'}
                  strokeWidth={active ? 1.9 : 1.2}
                  strokeDasharray={isExternal || isJump ? '4 3' : undefined}
                  markerEnd={`url(#${active ? arrowHot : arrowMuted})`}
                />
              </g>
            );
          })}

          {/* Nodes */}
          {Object.entries(GRAPH_NODES).map(([id, n]) => {
            const st = COL_STYLE[n.col];
            const isFocused = focusedId === id;
            const isRelated = relatedNodes.has(id);
            return (
              <g
                key={id}
                transform={`translate(${n.x}, ${n.y})`}
                style={{ cursor: 'pointer', opacity: isRelated ? 1 : 0.42, transition: 'opacity 0.18s ease' }}
                onMouseEnter={() => setHoverId(id)}
                onMouseLeave={() => setHoverId(null)}
                onClick={() => handleNodeClick(id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleNodeClick(id);
                  }
                }}
              >
                <rect
                  width={n.w}
                  height={n.h}
                  fill={isFocused ? '#1c1817' : st.bg}
                  stroke={isFocused ? '#d4735e' : st.stroke}
                  strokeWidth={isFocused ? 1.8 : 1}
                />
                <text x="10" y="20" fill={isFocused ? '#d4735e' : st.badge} fontSize="9.6" fontFamily="monospace">
                  {n.num === 'L0 ↗' || n.num === 'L1 ↗' || n.num === 'NEXT' ? n.num : `CH ${n.num}`}
                </text>
                <text x="10" y="38" fill="#f2efe9" fontSize="12" fontWeight="500">
                  {n.title}
                </text>
                <text x="10" y={n.h - 10} fill="#a19f9a" fontSize="9.4" fontFamily="monospace">
                  {n.sub}
                </text>
              </g>
            );
          })}

          {/* Active edge pill labels (drawn on top so never clipped by nodes) */}
          {KNOWLEDGE_EDGES.map((edge) => {
            if (!relatedEdges.has(edge.id)) return null;
            const { lx, ly } = computeEdgeGeometry(edge.from, edge.to);
            const approxW = [...edge.label].reduce((acc, ch) => acc + (ch.charCodeAt(0) > 127 ? 9.6 : 5.6), 0);
            const pillW = Math.max(52, Math.ceil(approxW + 14));
            return (
              <g key={`${edge.id}-lbl`} style={{ pointerEvents: 'none' }}>
                <rect
                  x={lx - pillW / 2}
                  y={ly - 9}
                  width={pillW}
                  height="18"
                  rx="9"
                  fill="#0b0b0c"
                  stroke="rgba(212,115,94,0.68)"
                />
                <text x={lx} y={ly + 3.2} textAnchor="middle" fill="#f2efe9" fontSize="9" fontFamily="sans-serif">
                  {edge.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Mobile stacked flow cards */}
      <div className="roadmap-mobile-cards">
        {VLM_GROUPS.map((group) => (
          <div key={group.id} className={`roadmap-m-group tone-${group.tone}`}>
            <div className="roadmap-m-head mono">{group.code} · {group.title}</div>
            <div className="roadmap-m-list">
              {group.chapters.map((ch) => {
                const isActive = activeChId === ch.chId;
                return (
                  <button
                    key={ch.chId}
                    type="button"
                    className={`pillar-ch-btn ${isActive ? 'active' : ''}`}
                    onClick={() => onJumpChapter?.(ch.chId)}
                  >
                    <div className="pillar-ch-top">
                      <span className="pillar-ch-num mono">CH {ch.num}</span>
                      <span className="pillar-ch-label">{ch.label}</span>
                    </div>
                    <div className="pillar-ch-role">{ch.role}</div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Live focus relation summary bar */}
      <div className="roadmap-summary">
        <div className="roadmap-sum-group">
          <span className="roadmap-sum-k mono">上游</span>
          {upstreamList.length === 0 ? (
            <span className="roadmap-sum-empty">外部起点</span>
          ) : (
            upstreamList.map((e) => (
              <button key={e.id} type="button" className="locator-chip" onClick={() => handleNodeClick(e.from)}>
                <span>{GRAPH_NODES[e.from]?.title}</span>
              </button>
            ))
          )}
        </div>

        <div className="roadmap-sum-mid mono">
          <span>当前：{focusedLabel}</span>
        </div>

        <div className="roadmap-sum-group">
          <span className="roadmap-sum-k mono">下游</span>
          {downstreamList.length === 0 ? (
            <span className="roadmap-sum-empty">进入 AI 星图</span>
          ) : (
            downstreamList.map((e) => (
              <button key={e.id} type="button" className="locator-chip active" onClick={() => handleNodeClick(e.to)}>
                <span>{GRAPH_NODES[e.to]?.title}</span>
                <ArrowRight size={10} />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

const MINI_MAP_NODES = [
  { id: 'ch1', x: 6, y: 26, w: 66, h: 30, label: '① ViT', sub: '切块', baseFill: '#121824', activeFill: '#1a2d47', baseStroke: '#284061', activeStroke: '#7ab3f8', activeText: '#7ab3f8' },
  { id: 'ch2', x: 6, y: 66, w: 66, h: 30, label: '② CLIP', sub: '双塔', baseFill: '#121824', activeFill: '#1a2d47', baseStroke: '#284061', activeStroke: '#7ab3f8', activeText: '#7ab3f8' },
  { id: 'ch3', x: 86, y: 46, w: 62, h: 32, label: '③ VLM', sub: '融合', baseFill: '#1c1710', activeFill: '#332712', baseStroke: '#52401f', activeStroke: '#eab354', activeText: '#eab354' },
  { id: 'ch4', x: 162, y: 12, w: 68, h: 28, label: '④ 扩散', sub: 'VAE/CFG', baseFill: '#181422', activeFill: '#2a1f47', baseStroke: '#413263', activeStroke: '#b497f8', activeText: '#b497f8' },
  { id: 'ch5', x: 162, y: 48, w: 68, h: 28, label: '⑤ DiT', sub: '直线流', baseFill: '#181422', activeFill: '#2a1f47', baseStroke: '#413263', activeStroke: '#b497f8', activeText: '#b497f8' },
  { id: 'ch6', x: 162, y: 84, w: 68, h: 28, label: '⑥ 统一', sub: 'Any2Any', baseFill: '#101d17', activeFill: '#153827', baseStroke: '#23523a', activeStroke: '#52d1a0', activeText: '#52d1a0' },
];

/**
 * Compact schematic mini-map engineered for the sticky desktop sidebar.
 * Mirrors GlobalPipelineMap across all 6 chapters and opens the zoom modal on click.
 */
export function MiniVlmPipelineMap({ activeChId = 'ch1', stepShort = '', onOpenModal }) {
  const activeMeta = CHAPTERS.find((c) => c.id === activeChId) || CHAPTERS[0];
  const captionLabel = stepShort || activeMeta.short;

  return (
    <button
      type="button"
      className="mini-map-card"
      onClick={onOpenModal}
      aria-label="展开多模态全景路线图"
      title="点击放大查看完整多模态全景路线图"
    >
      <div className="mini-map-head">
        <span className="mini-map-title">
          <Map size={12} />
          <span>全景定位</span>
        </span>
        <span className="mini-map-zoom mono">
          <Maximize2 size={10} />
          <span>放大</span>
        </span>
      </div>

      <svg viewBox="0 0 236 122" className="mini-map-svg" aria-hidden="true">
        {/* Subtle dashed top shortcut: ch1 -> ch5 (Patchify reuse) */}
        <path
          d="M 39 26 L 39 8 Q 39 5 43 5 L 154 5 Q 158 5 158 9 L 158 56 Q 158 59 162 59"
          fill="none"
          stroke={activeChId === 'ch1' || activeChId === 'ch5' ? 'rgba(212,115,94,0.68)' : '#2f2f36'}
          strokeWidth={activeChId === 'ch1' || activeChId === 'ch5' ? '1.3' : '0.9'}
          strokeDasharray="3 2"
        />

        {/* ch1 -> ch2 */}
        <line
          x1="39"
          y1="56"
          x2="39"
          y2="66"
          stroke={activeChId === 'ch1' || activeChId === 'ch2' ? '#7ab3f8' : '#3a3a42'}
          strokeWidth="1.2"
        />

        {/* ch2 -> ch3 */}
        <path
          d="M 72 81 C 79 81 79 62 86 62"
          fill="none"
          stroke={activeChId === 'ch2' || activeChId === 'ch3' ? '#eab354' : '#3a3a42'}
          strokeWidth="1.2"
        />

        {/* ch3 -> ch4 */}
        <path
          d="M 148 56 C 155 56 155 26 162 26"
          fill="none"
          stroke={activeChId === 'ch3' || activeChId === 'ch4' ? '#b497f8' : '#3a3a42'}
          strokeWidth="1.2"
        />

        {/* ch4 -> ch5 */}
        <line
          x1="196"
          y1="40"
          x2="196"
          y2="48"
          stroke={activeChId === 'ch4' || activeChId === 'ch5' ? '#b497f8' : '#3a3a42'}
          strokeWidth="1.2"
        />

        {/* ch3 -> ch6 */}
        <path
          d="M 148 68 C 155 68 155 98 162 98"
          fill="none"
          stroke={activeChId === 'ch3' || activeChId === 'ch6' ? '#52d1a0' : '#3a3a42'}
          strokeWidth="1.2"
        />

        {/* ch5 -> ch6 */}
        <line
          x1="196"
          y1="76"
          x2="196"
          y2="84"
          stroke={activeChId === 'ch5' || activeChId === 'ch6' ? '#52d1a0' : '#3a3a42'}
          strokeWidth="1.2"
        />

        {/* 6 Chapter Nodes */}
        {MINI_MAP_NODES.map((n) => {
          const active = activeChId === n.id;
          return (
            <g key={n.id}>
              <rect
                x={n.x}
                y={n.y}
                width={n.w}
                height={n.h}
                rx="4"
                fill={active ? n.activeFill : n.baseFill}
                stroke={active ? n.activeStroke : n.baseStroke}
                strokeWidth={active ? 2 : 1}
              />
              <text
                x={n.x + n.w / 2}
                y={n.y + (n.h > 29 ? 13 : 12.5)}
                textAnchor="middle"
                fontSize="8.4"
                fontWeight="700"
                fill={active ? n.activeText : '#9c9a94'}
              >
                {n.label}
              </text>
              <text
                x={n.x + n.w / 2}
                y={n.y + (n.h > 29 ? 24 : 22.5)}
                textAnchor="middle"
                fontSize="7"
                fontFamily="monospace"
                fill={active ? '#f2efe9' : '#65635f'}
              >
                {n.sub}
              </text>
            </g>
          );
        })}

        {/* Bottom lane micro labels */}
        <text x="39" y="114" textAnchor="middle" fontSize="6.7" fontFamily="monospace" fill="#5b6f8a">
          视觉编码
        </text>
        <text x="117" y="114" textAnchor="middle" fontSize="6.7" fontFamily="monospace" fill="#7a6642">
          跨模态
        </text>
        <text x="196" y="120" textAnchor="middle" fontSize="6.4" fontFamily="monospace" fill="#5f5578">
          生成与统一
        </text>
      </svg>

      <div className="mini-map-caption">
        <span className="mini-map-dot" aria-hidden="true" />
        <span className="mini-map-caption-text">{`当前：${activeMeta.num} · ${captionLabel}`}</span>
      </div>
    </button>
  );
}
