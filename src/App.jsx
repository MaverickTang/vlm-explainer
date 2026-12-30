import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, BookMarked, CheckCircle2, Map, X } from 'lucide-react';
import { CHAPTERS, HERO_CONTENT, SITE_META, VLM_GROUPS } from './data/siteContent.js';
import {
  GlobalPipelineMap,
  MiniVlmPipelineMap,
  PipelineLocationContext,
} from './components/PipelineMap.jsx';
import ChapterQuiz from './components/ChapterQuiz.jsx';
import GlossaryModal from './components/GlossaryModal.jsx';
import VitStage from './components/stages/VitStage.jsx';
import ClipSiglipStage from './components/stages/ClipSiglipStage.jsx';
import VlmArchStage from './components/stages/VlmArchStage.jsx';
import LatentDiffusionStage from './components/stages/LatentDiffusionStage.jsx';
import DitFlowStage from './components/stages/DitFlowStage.jsx';
import UnifiedStage from './components/stages/UnifiedStage.jsx';

const COMPLETED_STORAGE_KEY = 'vlm-explainer-completed-v1';

const STAGE_MAP = {
  ch1: VitStage,
  ch2: ClipSiglipStage,
  ch3: VlmArchStage,
  ch4: LatentDiffusionStage,
  ch5: DitFlowStage,
  ch6: UnifiedStage,
};

const CHAPTER_ID_SET = new Set(CHAPTERS.map((c) => c.id));

function readCompleted() {
  try {
    const raw = window.localStorage.getItem(COMPLETED_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function parseHashChapter(rawHash) {
  const clean = String(rawHash || '').replace(/^#/, '').trim().toLowerCase();
  return CHAPTER_ID_SET.has(clean) ? clean : null;
}

function readInitialChapter() {
  try {
    return parseHashChapter(window.location.hash) || 'ch1';
  } catch {
    return 'ch1';
  }
}

export default function App() {
  const [completed, setCompleted] = useState(readCompleted);
  const [activeChId, setActiveChId] = useState(readInitialChapter);
  const [stepInfo, setStepInfo] = useState({ activeChId: 'ch1', stepShort: '' });
  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [glossaryOpen, setGlossaryOpen] = useState(false);

  useEffect(() => {
    try {
      const nextRaw = JSON.stringify(completed);
      if (window.localStorage.getItem(COMPLETED_STORAGE_KEY) !== nextRaw) {
        window.localStorage.setItem(COMPLETED_STORAGE_KEY, nextRaw);
      }
    } catch {
      // Ignore storage quota or privacy mode errors
    }
  }, [completed]);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === COMPLETED_STORAGE_KEY || e.key === null) {
        setCompleted(readCompleted());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const chId = parseHashChapter(window.location.hash);
      if (!chId) return;
      setActiveChId(chId);
      requestAnimationFrame(() => {
        const el = document.getElementById('chapter-focus-anchor');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (!mapModalOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMapModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mapModalOpen]);

  const openMapModal = useCallback(() => setMapModalOpen(true), []);

  const pipelineCtxValue = useMemo(
    () => ({
      activeChId,
      stepShort: stepInfo.activeChId === activeChId ? stepInfo.stepShort : '',
      setStepInfo,
      openMapModal,
    }),
    [activeChId, stepInfo, openMapModal],
  );

  const toggleDone = useCallback((id) => {
    setCompleted((prev) => {
      const next = { ...prev };
      if (next[id]) delete next[id];
      else next[id] = true;
      return next;
    });
  }, []);

  const markVisited = useCallback((id) => {
    setCompleted((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  }, []);

  const selectChapter = useCallback((id) => {
    if (!CHAPTER_ID_SET.has(id)) return;
    setActiveChId(id);
    setStepInfo({ activeChId: id, stepShort: '' });
    try {
      window.history.replaceState(null, '', `#${id}`);
    } catch {
      // Ignore history errors
    }
    requestAnimationFrame(() => {
      const el = document.getElementById('chapter-focus-anchor');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, []);

  const activeIdx = CHAPTERS.findIndex((ch) => ch.id === activeChId);
  const activeCh = CHAPTERS[activeIdx] || CHAPTERS[0];
  const prevCh = activeIdx > 0 ? CHAPTERS[activeIdx - 1] : null;
  const nextCh = activeIdx < CHAPTERS.length - 1 ? CHAPTERS[activeIdx + 1] : null;
  const StageComp = STAGE_MAP[activeCh.id];
  const isDone = Boolean(completed[activeCh.id]);

  const doneCount = CHAPTERS.filter((ch) => Boolean(completed[ch.id])).length;
  const progressPct = Math.round((doneCount / CHAPTERS.length) * 100);

  return (
    <div className="app-shell">
      <header className="top-nav">
        <div className="top-nav-inner">
          <a href={SITE_META.homeUrl} className="brand-link">
            <span className="brand-name">{SITE_META.brand}</span>
            <span className="brand-sep">/</span>
            <span className="brand-sub">{SITE_META.product}</span>
          </a>

          <div className="nav-right">
            <nav className="nav-ext-links" aria-label="主站与系列导航">
              <a href={SITE_META.atlasUrl} className="nav-ext-link">AI 星图 ↗</a>
              <a href={SITE_META.dlUrl} className="nav-ext-link">DL 地基 ↗</a>
              <a href={SITE_META.llmUrl} className="nav-ext-link">LLM 底座 ↗</a>
              <a href={SITE_META.infraUrl} className="nav-ext-link">AI Infra ↗</a>
              <a href={SITE_META.agentUrl} className="nav-ext-link">AI Agent ↗</a>
              <a href={SITE_META.homeUrl} className="nav-ext-link">Home ↗</a>
              <a href={SITE_META.githubUrl} className="nav-ext-link" target="_blank" rel="noreferrer">GitHub ↗</a>
            </nav>

            <button
              type="button"
              className="capsule-btn"
              onClick={() => setGlossaryOpen(true)}
            >
              <BookMarked size={13} />
              <span>术语速查</span>
            </button>
          </div>
        </div>
      </header>

      <nav className="mobile-nav" aria-label="章节导航">
        <button
          type="button"
          className="mobile-pill"
          onClick={() => setGlossaryOpen(true)}
        >
          <BookMarked size={13} />
          <span>术语</span>
        </button>
        {VLM_GROUPS.map((group) =>
          group.chapters.map((ch) => (
            <button
              key={ch.chId}
              type="button"
              className={`mobile-pill ${activeChId === ch.chId ? 'active' : ''}`}
              onClick={() => selectChapter(ch.chId)}
            >
              <span className="mono">{ch.num}</span>
              <span>{ch.label}</span>
            </button>
          )),
        )}
      </nav>

      <div className="main-layout">
        <aside className="sidebar" aria-label="学习路线">
          <div className="sidebar-title">
            <span>学习路线</span>
            <span className="mono">{doneCount}/{CHAPTERS.length}</span>
          </div>
          <div className="sidebar-progress-track">
            <div className="progress-fill" style={{ width: `${progressPct}%` }} />
          </div>

          <div className="sidebar-act-list">
            {VLM_GROUPS.map((group) => {
              const isGroupActive = group.chapters.some((c) => c.chId === activeChId);
              return (
                <div
                  key={group.id}
                  className={`sidebar-act-group tone-${group.tone} ${isGroupActive ? 'is-active' : ''}`}
                >
                  <div className="sidebar-act-head">
                    <span className="sidebar-act-code mono">{group.shortCode}</span>
                    <span className="sidebar-act-title">{group.title}</span>
                  </div>

                  <div className="sidebar-ch-tree">
                    {group.chapters.map((ch) => {
                      const isActive = activeChId === ch.chId;
                      const chDone = Boolean(completed[ch.chId]);
                      return (
                        <button
                          key={ch.chId}
                          type="button"
                          className={`sidebar-ch-item ${isActive ? 'active' : ''}`}
                          onClick={() => selectChapter(ch.chId)}
                        >
                          <span className="sidebar-ch-num mono">{ch.num}</span>
                          <span className="sidebar-ch-text">
                            <span className="sidebar-ch-label">{ch.label}</span>
                          </span>
                          {chDone && <CheckCircle2 size={14} className="sidebar-ch-done" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <MiniVlmPipelineMap
            activeChId={activeChId}
            stepShort={stepInfo.activeChId === activeChId ? stepInfo.stepShort : ''}
            onOpenModal={openMapModal}
          />

          <div className="sidebar-tools">
            <button
              type="button"
              className="ctrl-btn"
              style={{ width: '100%', justifyContent: 'center' }}
              onClick={() => setGlossaryOpen(true)}
            >
              <BookMarked size={14} /> 术语速查词典
            </button>
          </div>

          <div className="sidebar-legend">
            <div className="sidebar-title" style={{ marginBottom: 4 }}>
              <span>三大板块图例</span>
            </div>
            <div className="sidebar-legend-grid">
              <span className="legend-chip tone-q">01 · 视觉编码</span>
              <span className="legend-chip tone-v">02 · 跨模态理解</span>
              <span className="legend-chip tone-w">03 · 生成与统一</span>
            </div>
          </div>
        </aside>

        <main className="content-col">
          <header className="hero hero-compact">
            <div className="eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />
              <span>{HERO_CONTENT.eyebrow}</span>
            </div>
            <h1 className="hero-title">{HERO_CONTENT.title}</h1>
            <p className="hero-subtitle">{HERO_CONTENT.subtitle}</p>
          </header>

          <section key={activeCh.id} id="chapter-focus-anchor" className="chapter-section">
            <div className="chapter-head">
              <div>
                <div className="chapter-code">
                  <span>{activeCh.code}</span>
                </div>
                <h2 className="chapter-title">{activeCh.title}</h2>
              </div>

              <button
                type="button"
                className={`capsule-btn ${isDone ? 'active' : ''}`}
                onClick={() => toggleDone(activeCh.id)}
              >
                <CheckCircle2 size={13} />
                <span>{isDone ? '已掌握本章' : '标记已掌握'}</span>
              </button>
            </div>

            <p className="chapter-lead">{activeCh.lead}</p>

            <div className="analogy-box">
              <span className="analogy-tag">类比</span>
              <span>{activeCh.analogy}</span>
            </div>

            <PipelineLocationContext.Provider value={pipelineCtxValue}>
              <StageComp
                key={activeCh.id}
                onJumpChapter={selectChapter}
                onStepVisited={() => markVisited(activeCh.id)}
              />
            </PipelineLocationContext.Provider>

            <ChapterQuiz key={activeCh.id} quiz={activeCh.quiz} />

            <nav className="chapter-pager" aria-label="上一章与下一章">
              {prevCh ? (
                <button
                  type="button"
                  className={`pager-btn ${!nextCh ? 'is-solo' : ''}`}
                  onClick={() => selectChapter(prevCh.id)}
                >
                  <ArrowLeft size={15} />
                  <span className="pager-btn-meta">
                    <span className="mono pager-dir">上一章</span>
                    <span className="pager-name">{`${prevCh.num} · ${prevCh.short}`}</span>
                  </span>
                </button>
              ) : (
                <span />
              )}

              {nextCh ? (
                <button
                  type="button"
                  className={`pager-btn is-next ${!prevCh ? 'is-solo' : ''}`}
                  onClick={() => selectChapter(nextCh.id)}
                >
                  <span className="pager-btn-meta" style={{ textAlign: 'right' }}>
                    <span className="mono pager-dir">下一章</span>
                    <span className="pager-name">{`${nextCh.num} · ${nextCh.short}`}</span>
                  </span>
                  <ArrowRight size={15} />
                </button>
              ) : (
                <span />
              )}
            </nav>
          </section>

          {activeCh.id === 'ch6' && (
            <section className="bridge-card" aria-label="下一站导航">
              <div style={{ maxWidth: 620 }}>
                <div className="chapter-code" style={{ marginBottom: 4 }}>NEXT STOP · EMBODIED VLA</div>
                <h3 style={{ margin: '0 0 6px', fontSize: '1.15rem', fontWeight: 500 }}>
                  看懂了图文理解与生成，下一步让模型长出手脚
                </h3>
                <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
                  只要把连续的机械臂关节位姿分桶离散成动作 Token，与 ViT 视觉 Patch 和语言指令拼进同一序列，多模态模型就直接演进为具身 VLA（Vision-Language-Action）。
                </p>
              </div>
              <div className="bridge-actions">
                <a href={SITE_META.atlasUrl} className="bridge-link primary">
                  <span>返回 AI 学科星图</span>
                  <ArrowRight size={14} />
                </a>
                <a href={SITE_META.llmUrl} className="bridge-link">
                  <span>回看 LLM 底座（7 章）</span>
                </a>
              </div>
            </section>
          )}
        </main>
      </div>

      <footer className="site-footer">
        <div>{SITE_META.footerLeft}</div>
        <div className="footer-links">
          <a href={SITE_META.atlasUrl}>AI 星图</a>
          <a href={SITE_META.dlUrl}>DL 地基</a>
          <a href={SITE_META.llmUrl}>LLM 底座</a>
          <a href={SITE_META.infraUrl}>AI Infra</a>
          <a href={SITE_META.agentUrl}>AI Agent</a>
          <a href={SITE_META.homeUrl}>Home</a>
          <a href={SITE_META.blogUrl} target="_blank" rel="noreferrer">Blog</a>
          <a href={SITE_META.githubUrl} target="_blank" rel="noreferrer">GitHub</a>
        </div>
      </footer>

      {mapModalOpen && (
        <div
          className="map-modal-backdrop"
          role="dialog"
          aria-modal="true"
          id="global-map-modal"
          aria-label="多模态与视觉 6 章全景路线图"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMapModalOpen(false);
          }}
        >
          <div className="map-modal-panel anim-pop">
            <div className="map-modal-header">
              <div className="map-modal-title-group">
                <Map size={16} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                <h3>多模态与视觉（VLM）全景路线图</h3>
                <span className="shape-badge q">{`${activeCh.num} · ${activeCh.short}`}</span>
              </div>
              <button
                type="button"
                className="ctrl-btn"
                onClick={() => setMapModalOpen(false)}
                aria-label="关闭全景路线图"
              >
                <X size={15} /> 关闭
              </button>
            </div>
            <div className="map-modal-body">
              <p className="map-modal-hint">
                高亮模块即当前聚焦章节；点击任意节点可跳转对应章节或前置站点（按 Esc 也可关闭）。
              </p>
              <GlobalPipelineMap
                activeChId={activeChId}
                onJumpChapter={(id) => {
                  selectChapter(id);
                  setMapModalOpen(false);
                }}
              />
            </div>
          </div>
        </div>
      )}

      <GlossaryModal
        open={glossaryOpen}
        onClose={() => setGlossaryOpen(false)}
        onJumpChapter={(id) => {
          selectChapter(id);
          setGlossaryOpen(false);
        }}
      />
    </div>
  );
}
