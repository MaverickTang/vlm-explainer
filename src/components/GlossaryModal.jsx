import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookMarked, Search, X } from 'lucide-react';
import { GLOSSARY_CATEGORIES, GLOSSARY_TERMS } from '../data/glossary.js';

export default function GlossaryModal({ open, onClose, onJumpChapter }) {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('全部');

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GLOSSARY_TERMS.filter((t) => {
      const catOk = cat === '全部' || t.cat === cat;
      if (!catOk) return false;
      if (!q) return true;
      return (
        t.term.toLowerCase().includes(q) ||
        t.zh.toLowerCase().includes(q) ||
        t.desc.toLowerCase().includes(q)
      );
    });
  }, [query, cat]);

  if (!open) return null;

  return (
    <div
      className="glossary-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="多模态与视觉核心术语速查"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="glossary-modal anim-pop">
        <div className="glossary-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <BookMarked size={17} style={{ color: 'var(--accent)', flexShrink: 0 }} />
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 500 }}>
              VLM Explainer 核心术语速查（{GLOSSARY_TERMS.length} 词）
            </h3>
          </div>
          <button type="button" className="ctrl-btn" onClick={onClose} aria-label="关闭术语词典">
            <X size={14} /> 关闭
          </button>
        </div>

        <div className="glossary-controls">
          <div className="glossary-search-wrap">
            <Search size={14} className="glossary-search-icon" />
            <input
              type="text"
              className="glossary-search-input"
              placeholder="搜索：ViT、CLIP、SigLIP、AnyRes、CFG、adaLN-Zero、Flow Matching..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="sub-toolbar" style={{ marginBottom: 0 }}>
            {GLOSSARY_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                className={`seg-btn ${cat === c ? 'active' : ''}`}
                onClick={() => setCat(c)}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="glossary-list">
          {filtered.length === 0 ? (
            <div style={{ padding: 20, textAlign: 'center', color: 'var(--ink-subtle)', fontSize: 13 }}>
              没有找到匹配术语，换个关键词试试。
            </div>
          ) : (
            filtered.map((item) => (
              <div key={item.term} className="glossary-item">
                <div className="glossary-item-top">
                  <div>
                    <div className="glossary-term">{item.term}</div>
                    <div className="glossary-zh">{item.zh}</div>
                  </div>
                  <button
                    type="button"
                    className="locator-chip active"
                    onClick={() => {
                      onClose?.();
                      onJumpChapter?.(item.chId);
                    }}
                  >
                    <span>去{item.chLabel}</span>
                    <ArrowRight size={11} />
                  </button>
                </div>
                <p className="glossary-desc">{item.desc}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
