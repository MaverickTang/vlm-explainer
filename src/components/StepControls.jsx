import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Gauge, Pause, Play, RotateCcw } from 'lucide-react';
import { ChapterPipelineLocator } from './PipelineMap.jsx';

export default function StepControls({
  steps,
  stepIndex,
  onStepChange,
  shapes = [],
  locatorId,
  onJumpChapter,
  onStepVisited,
  children,
}) {
  const [playing, setPlaying] = useState(false);
  const [slowMode, setSlowMode] = useState(false);
  const visitedRef = useRef(false);

  useEffect(() => {
    if (!playing) return undefined;
    const timer = setInterval(() => {
      onStepChange((prev) => {
        if (prev >= steps.length - 1) return prev;
        return prev + 1;
      });
    }, slowMode ? 4000 : 2200);
    return () => clearInterval(timer);
  }, [playing, slowMode, steps.length, onStepChange]);

  useEffect(() => {
    if (playing && stepIndex >= steps.length - 1) {
      setPlaying(false);
    }
  }, [playing, stepIndex, steps.length]);

  useEffect(() => {
    if (stepIndex >= steps.length - 1 && !visitedRef.current) {
      visitedRef.current = true;
      onStepVisited?.();
    }
  }, [stepIndex, steps.length, onStepVisited]);

  const current = steps[stepIndex] || steps[0];

  const handleReset = () => {
    setPlaying(false);
    onStepChange(0);
  };

  return (
    <div className="step-shell">
      {locatorId && <ChapterPipelineLocator activeId={locatorId} onJumpChapter={onJumpChapter} />}

      <div className="step-toolbar">
        <div className="btn-group">
          <button
            type="button"
            className="ctrl-btn"
            onClick={() => {
              setPlaying(false);
              onStepChange(Math.max(0, stepIndex - 1));
            }}
            disabled={stepIndex === 0}
          >
            <ChevronLeft size={14} /> 上一步
          </button>

          <button
            type="button"
            className={`ctrl-btn ${playing ? 'playing' : 'primary'}`}
            onClick={() => {
              if (!playing && stepIndex >= steps.length - 1) {
                onStepChange(0);
              }
              setPlaying((p) => !p);
            }}
          >
            {playing ? (
              <>
                <Pause size={13} /> 暂停
              </>
            ) : (
              <>
                <Play size={13} /> {stepIndex >= steps.length - 1 ? '重播' : '自动播放'}
              </>
            )}
          </button>

          <button
            type="button"
            className="ctrl-btn"
            onClick={() => {
              setPlaying(false);
              onStepChange(Math.min(steps.length - 1, stepIndex + 1));
            }}
            disabled={stepIndex === steps.length - 1}
          >
            下一步 <ChevronRight size={14} />
          </button>

          <button type="button" className="ctrl-btn" onClick={handleReset} title="回到第一步">
            <RotateCcw size={13} /> 重置
          </button>
        </div>

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            className={`speed-btn ${slowMode ? 'active' : ''}`}
            onClick={() => setSlowMode((s) => !s)}
          >
            <Gauge size={12} />
            <span>{slowMode ? '0.5× 慢速' : '1× 标准'}</span>
          </button>
          <span className="mono" style={{ fontSize: 11.5, color: 'var(--ink-subtle)' }}>
            {stepIndex + 1} / {steps.length}
          </span>
        </div>
      </div>

      <div className="step-pills">
        {steps.map((s, idx) => (
          <button
            key={s.title}
            type="button"
            className={`step-pill ${idx === stepIndex ? 'active' : idx < stepIndex ? 'visited' : ''}`}
            onClick={() => {
              setPlaying(false);
              onStepChange(idx);
            }}
          >
            <span>{idx + 1}.</span>
            <span>{s.short || s.title}</span>
          </button>
        ))}
      </div>

      <div className="step-explain">
        <div className="step-explain-head">
          <div className="step-explain-text">
            <h4 className="step-explain-title">{current.title}</h4>
            {current.desc && <p className="step-explain-desc">{current.desc}</p>}
          </div>
          {shapes.length > 0 && (
            <div className="shape-ribbon">
              {shapes.map((item) => (
                <span key={item.label} className={`shape-badge ${item.tone || ''}`}>
                  {item.label}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="stage-canvas">{children}</div>
    </div>
  );
}
