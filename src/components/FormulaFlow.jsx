import { useState } from 'react';
import { ArrowDown, ChevronDown, ChevronRight } from 'lucide-react';
import MathTex from './MathTex.jsx';

export function FormulaStepCard({
  step,
  total,
  title,
  tone = '#7ab3f8',
  shapeTex,
  tex,
  summary,
  liveStrip,
  children,
}) {
  return (
    <article className="formula-step-card" style={{ '--step-tone': tone }}>
      <header className="formula-step-head">
        <div className="formula-step-head-left">
          <span className="formula-step-num mono">{`第 ${step} 步 / ${total}`}</span>
          <h4 className="formula-step-title">{title}</h4>
        </div>
        {shapeTex && (
          <span className="formula-step-shape">
            <MathTex tex={shapeTex} />
          </span>
        )}
      </header>

      <MathTex display tex={tex} />

      {summary && <p className="formula-step-summary">{summary}</p>}

      {liveStrip && <div className="formula-live-strip">{liveStrip}</div>}

      {children && <div className="formula-folds">{children}</div>}
    </article>
  );
}

export function FormulaDetailFold({
  title,
  tag,
  tone = '#b497f8',
  defaultOpen = false,
  children,
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className={`formula-fold ${open ? 'is-open' : ''}`} style={{ '--fold-tone': tone }}>
      <button
        type="button"
        className="formula-fold-toggle"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="formula-fold-toggle-left">
          {tag && <span className="formula-fold-tag mono">{tag}</span>}
          <span className="formula-fold-title">{title}</span>
        </span>
        <span className="formula-fold-action">
          <span>{open ? '收起' : '展开'}</span>
          {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </span>
      </button>

      {open && <div className="formula-fold-body anim-pop">{children}</div>}
    </div>
  );
}

export function FormulaBridge({ from, to, children }) {
  return (
    <div className="formula-bridge">
      <div className="formula-bridge-stem" />
      <div className="formula-bridge-box">
        {(from || to) && (
          <div className="formula-bridge-tags">
            {from && <span className="formula-bridge-from">{from}</span>}
            {from && to && <span className="formula-bridge-arrow" aria-hidden="true">→</span>}
            {to && <span className="formula-bridge-to">{to}</span>}
          </div>
        )}
        <div className="formula-bridge-text">{children}</div>
      </div>
      <div className="formula-bridge-stem-end">
        <span className="formula-bridge-stem" />
        <ArrowDown size={14} className="formula-bridge-icon" />
      </div>
    </div>
  );
}
