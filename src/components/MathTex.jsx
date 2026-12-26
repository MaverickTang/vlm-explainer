import { useMemo } from 'react';
import katex from 'katex';

export default function MathTex({ tex, display = false, className = '' }) {
  const html = useMemo(
    () =>
      katex.renderToString(String(tex || ''), {
        displayMode: display,
        throwOnError: false,
        strict: 'ignore',
        output: 'htmlAndMathml',
      }),
    [tex, display],
  );

  if (display) {
    return (
      <div
        className={`math-tex-display ${className}`.trim()}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <span
      className={`math-tex-inline ${className}`.trim()}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
