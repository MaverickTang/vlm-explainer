import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, BookMarked, CheckCircle2, ExternalLink, Map } from 'lucide-react';
import { CHAPTERS, HERO_CONTENT, SITE_META, VLM_GROUPS } from './data/siteContent.js';
import { GlobalPipelineMap } from './components/PipelineMap.jsx';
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

export default function App() {
  const [completed, setCompleted] = useState(readCompleted);
  const [activeChId, setActiveChId] = useState('ch1');
  const [glossaryOpen, setGlossaryOpen] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(COMPLETED_STORAGE_KEY, JSON.stringify(completed));
    } catch {
      // Ignore storage quota or privacy mode errors
    }
  }, [completed]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveChId(entry.target.id);
          }
        });
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: 0.05 },
    );

    CHAPTERS.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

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

  const jumpToId = useCallback((id) => {
    if (STAGE_MAP[id]) setActiveChId(id);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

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
          <span>术语速查</span>
        </button>
        {VLM_GROUPS.map((group) =>
          group.chapters.map((ch) => (
            <button
              key={ch.chId}
              type="button"
              className={`mobile-pill ${activeChId === ch.chId ? 'active' : ''}`}
              onClick={() => jumpToId(ch.chId)}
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
                    <span className="sidebar-act-code mono">{group.code}</span>
                    <span className="sidebar-act-title">{group.title}</span>
                  </div>

                  <div className="sidebar-ch-tree">
                    {group.chapters.map((ch) => {
                      const isActive = activeChId === ch.chId;
                      const isDone = Boolean(completed[ch.chId]);
                      return (
                        <button
                          key={ch.chId}
                          type="button"
                          className={`sidebar-ch-item ${isActive ? 'active' : ''}`}
                          onClick={() => jumpToId(ch.chId)}
                        >
                          <span className="sidebar-ch-num mono">{ch.num}</span>
                          <span className="sidebar-ch-text">
                            <span className="sidebar-ch-label">{ch.label}</span>
                          </span>
                          {isDone && <CheckCircle2 size={14} className="sidebar-ch-done" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="sidebar-tools">
            <button
              type="button"
              className="ctrl-btn"
              style={{ width: '100%', justifyContent: 'center' }}
              onClick={() => jumpToId('hero-top')}
            >
              <Map size={14} /> 知识关联总图
            </button>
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
            <div className="sidebar-title" style={{ marginBottom: 6 }}>
              <span>三大板块图例</span>
            </div>
            <div className="sidebar-legend-grid">
              <span className="legend-chip tone-q">01 · 视觉编码</span>
              <span className="legend-chip tone-v">02 · 跨模态融合</span>
              <span className="legend-chip tone-w">03 · 生成与统一</span>
            </div>
          </div>
        </aside>

        <main className="content-col">
          <section id="hero-top" className="hero" style={{ scrollMarginTop: 'calc(var(--nav-h) + 20px)' }}>
            <div className="eyebrow">
              <span className="eyebrow-dot" />
              <span>{HERO_CONTENT.eyebrow}</span>
            </div>
            <h1 className="hero-title">{HERO_CONTENT.title}</h1>
            <p className="hero-subtitle">{HERO_CONTENT.subtitle}</p>

            <div className="hero-meta-row">
              <span className="meta-pill accent">L2 · 6 章演进主线</span>
              <a href={SITE_META.atlasUrl} className="meta-pill">
                所属：Mavericreate AI 星图 <ExternalLink size={11} />
              </a>
              <a href={SITE_META.llmUrl} className="meta-pill">
                前置：llm-explainer (7 章) <ExternalLink size={11} />
              </a>
            </div>

            <GlobalPipelineMap activeChId={activeChId} onJumpChapter={jumpToId} />
          </section>

          {CHAPTERS.map((ch) => {
            const StageComp = STAGE_MAP[ch.id];
            const isDone = Boolean(completed[ch.id]);
            return (
              <section key={ch.id} id={ch.id} className="chapter-section">
                <div className="chapter-head">
                  <div>
                    <div className="chapter-code">
                      <span>{ch.code}</span>
                    </div>
                    <h2 className="chapter-title">{ch.title}</h2>
                  </div>

                  <button
                    type="button"
                    className={`capsule-btn ${isDone ? 'active' : ''}`}
                    onClick={() => toggleDone(ch.id)}
                  >
                    <CheckCircle2 size={13} />
                    <span>{isDone ? '已掌握' : '标记已掌握'}</span>
                  </button>
                </div>

                <p className="chapter-lead">{ch.lead}</p>

                <div className="analogy-box">
                  <span className="analogy-tag">类比</span>
                  <span>{ch.analogy}</span>
                </div>

                <StageComp
                  onJumpChapter={jumpToId}
                  onStepVisited={() => markVisited(ch.id)}
                />

                <ChapterQuiz quiz={ch.quiz} />
              </section>
            );
          })}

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
        </main>
      </div>

      <footer className="site-footer">
        <div>{SITE_META.footerLeft}</div>
        <div className="footer-links">
          <a href={SITE_META.homeUrl}>Home</a>
          <a href={SITE_META.atlasUrl}>AI Atlas</a>
          <a href={SITE_META.dlUrl}>DL Foundations</a>
          <a href={SITE_META.llmUrl}>LLM Explainer</a>
          <a href={SITE_META.blogUrl} target="_blank" rel="noreferrer">Blog</a>
          <a href={SITE_META.githubUrl} target="_blank" rel="noreferrer">GitHub</a>
        </div>
      </footer>

      <GlossaryModal
        open={glossaryOpen}
        onClose={() => setGlossaryOpen(false)}
        onJumpChapter={jumpToId}
      />
    </div>
  );
}
