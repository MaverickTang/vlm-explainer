import { rgbCss } from '../data/scenes.js';

export default function PixelGrid({ grid, size = 'md', highlightBox = null, label = null }) {
  const cols = grid[0]?.length || 8;
  const cls = size === 'sm' ? 'pixel-cell sm' : size === 'xs' ? 'pixel-cell xs' : size === 'lg' ? 'pixel-cell lg' : 'pixel-cell';
  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 5, maxWidth: '100%' }}>
      <div className="pixel-grid-wrap" style={{ gridTemplateColumns: `repeat(${cols}, auto)` }}>
        {grid.map((row, r) =>
          row.map((rgb, c) => {
            const inBox =
              highlightBox &&
              r >= highlightBox.r0 &&
              r <= highlightBox.r1 &&
              c >= highlightBox.c0 &&
              c <= highlightBox.c1;
            const isCenter =
              highlightBox &&
              highlightBox.cr === r &&
              highlightBox.cc === c;
            return (
              <span
                key={`${r}-${c}`}
                className={cls}
                style={{
                  background: rgbCss(rgb),
                  outline: isCenter
                    ? '2px solid #d4735e'
                    : inBox
                      ? '1px solid rgba(234,179,84,0.85)'
                      : 'none',
                  outlineOffset: isCenter ? '-1px' : '0px',
                  opacity: highlightBox && !inBox ? 0.34 : 1,
                }}
                title={`(${r},${c}) RGB(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])})`}
              />
            );
          }),
        )}
      </div>
      {label && (
        <span className="mono" style={{ fontSize: 10.5, color: 'var(--ink-subtle)', textAlign: 'center' }}>
          {label}
        </span>
      )}
    </div>
  );
}
