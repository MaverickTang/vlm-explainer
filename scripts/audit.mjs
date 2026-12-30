import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import katex from 'katex';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'src');

// Chapters not yet upgraded to multi-line aligned display KaTeX in Step 1.
// Remove each chapter directory as it is refined in Step 2.
const WIDE_PENDING_DIRS = [];

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(js|jsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

/** Extract all String.raw`...` template contents, respecting nested ${...} and backticks. */
function extractStringRawTemplates(code) {
  const results = [];
  const needle = 'String.raw`';
  let idx = 0;
  while ((idx = code.indexOf(needle, idx)) !== -1) {
    const startIdx = idx;
    let i = idx + needle.length;
    const rawStart = i;
    let expr = '';
    while (i < code.length) {
      if (code[i] === '`') {
        results.push({ index: startIdx, raw: code.slice(rawStart, i), placeholder: expr });
        i += 1;
        break;
      }
      if (code[i] === '$' && code[i + 1] === '{') {
        i += 2;
        let depth = 1;
        while (i < code.length && depth > 0) {
          const ch = code[i];
          if (ch === '{') depth += 1;
          else if (ch === '}') depth -= 1;
          else if (ch === '`') {
            i += 1;
            while (i < code.length && code[i] !== '`') {
              if (code[i] === '\\') i += 1;
              i += 1;
            }
          } else if (ch === '\'' || ch === '"') {
            const q = ch;
            i += 1;
            while (i < code.length && code[i] !== q) {
              if (code[i] === '\\') i += 1;
              i += 1;
            }
          }
          i += 1;
        }
        expr += '0';
      } else {
        expr += code[i];
        i += 1;
      }
    }
    idx = i;
  }
  return results;
}

/** Approximate visible rendered character length of a LaTeX expression. */
function approxVisualLen(expr) {
  return expr
    .replace(/\\(?:begin|end)\{[^}]*\}/g, '')
    .replace(/\\(?:operatorname|mathrm|mathbf|mathbb|mathcal|text|textbf|textit)\{([^}]*)\}/g, '$1')
    .replace(/\\(?:left|right|big|Big|bigl|bigr|quad|qquad|,|;|!)/g, '')
    .replace(/\\(?:frac|dfrac)\{/g, '{')
    .replace(/\\(Longleftrightarrow|Longrightarrow|longrightarrow|longleftarrow|xrightarrow)/g, '=>')
    .replace(/\\[a-zA-Z]+/g, 'x')
    .replace(/[{}^_\s]/g, '')
    .length;
}

const args = process.argv.slice(2);
const strictAll = args.includes('--strict-all');
let files = [];
const filesFlagIdx = args.indexOf('--files');
if (filesFlagIdx >= 0) {
  files = args
    .slice(filesFlagIdx + 1)
    .filter((f) => !f.startsWith('--'))
    .map((f) => path.resolve(rootDir, f));
} else {
  files = walk(srcDir);
}

let errors = 0;
let pendingWarnings = 0;
let checkedLatex = 0;

function fail(msg) {
  console.error('✗', msg);
  errors += 1;
}

const BAD_DOUBLE_RE = /\\\\(text|frac|dfrac|mathrm|operatorname|max|min|le|ge|approx|times|cdot|left|right|begin|end|sum|sqrt|partial|mathbb|alpha|beta|gamma|sigma|Delta|underbrace|overbrace|;)/;
const MULTILINE_ENV_RE = /\\begin\{(aligned|cases|array|bmatrix|pmatrix)\}/;

for (const file of files) {
  if (!fs.existsSync(file)) {
    fail(`File not found: ${path.relative(rootDir, file)}`);
    continue;
  }
  const rel = path.relative(rootDir, file).split(path.sep).join('/');
  const content = fs.readFileSync(file, 'utf8');

  // 1. Forbid legacy .math-formula and <details className="math-deep-dive">
  if (/math-formula/.test(content)) {
    fail(`${rel}: found legacy .math-formula`);
  }
  if (/<details[^>]*math-deep-dive/.test(content)) {
    fail(`${rel}: found legacy <details className="math-deep-dive">`);
  }

  // 2. Validate every String.raw`...` KaTeX template
  const isPendingDir = !strictAll && WIDE_PENDING_DIRS.some((d) => rel.includes(`/stages/${d}/`));
  for (const tpl of extractStringRawTemplates(content)) {
    const rawExpr = tpl.raw;
    const expr = tpl.placeholder;
    const lineNum = content.slice(0, tpl.index).split('\n').length;

    const badDouble = rawExpr.match(BAD_DOUBLE_RE);
    if (badDouble) {
      fail(`${rel}:${lineNum}: accidental double backslash command "${badDouble[0]}" in String.raw`);
    }

    const beforeShort = content.slice(Math.max(0, tpl.index - 80), tpl.index);
    const beforeCard = content.slice(Math.max(0, tpl.index - 420), tpl.index);
    const isDisplay =
      /<MathTex\b[^>]*\bdisplay\b[^>]*tex=\{\s*$/.test(beforeShort) ||
      /formulaTex:\s*$/.test(beforeShort) ||
      (/\btex=\{\s*$/.test(beforeShort) &&
        /<FormulaStepCard\b/.test(beforeCard) &&
        !/shapeTex=\{\s*$/.test(beforeShort) &&
        !/<MathTex\b(?![^>]*\bdisplay\b)[^>]*$/.test(beforeShort) &&
        beforeCard.lastIndexOf('<FormulaStepCard') > beforeCard.lastIndexOf('<MathTex'));

    try {
      katex.renderToString(expr, { displayMode: isDisplay, throwOnError: true, strict: 'ignore' });
      checkedLatex += 1;
    } catch (err) {
      fail(`${rel}:${lineNum}: KaTeX parse error -> ${err.message}`);
    }

    if (isDisplay && !MULTILINE_ENV_RE.test(expr)) {
      const visLen = approxVisualLen(expr);
      const hasWideArrow = /\\(qquad|Longleftrightarrow|Longrightarrow)/.test(expr);
      if (visLen > 46 || (hasWideArrow && visLen > 36)) {
        if (isPendingDir) {
          pendingWarnings += 1;
        } else {
          fail(`${rel}:${lineNum}: wide single-line display KaTeX (~${visLen} visual chars without aligned/cases/array)`);
        }
      }
    }
  }
}

// 3. Structural invariants
const appPath = path.join(srcDir, 'App.jsx');
if (fs.existsSync(appPath)) {
  const appText = fs.readFileSync(appPath, 'utf8');
  if (!appText.includes('vlm-explainer-completed-v1')) {
    fail('src/App.jsx: missing required progress key vlm-explainer-completed-v1');
  }
  if (!/addEventListener\(\s*['"]storage['"]/.test(appText)) {
    fail('src/App.jsx: missing cross-tab storage event listener');
  }
}

const siteContentPath = path.join(srcDir, 'data/siteContent.js');
if (fs.existsSync(siteContentPath)) {
  const scText = fs.readFileSync(siteContentPath, 'utf8');
  if (!scText.includes('https://mavericreate.top/ai-infra/')) {
    fail('src/data/siteContent.js: missing cross-site link to https://mavericreate.top/ai-infra/');
  }
  if (!scText.includes('https://mavericreate.top/ai-agent/')) {
    fail('src/data/siteContent.js: missing cross-site link to https://mavericreate.top/ai-agent/');
  }
}

const stepCtrlPath = path.join(srcDir, 'components/StepControls.jsx');
if (fs.existsSync(stepCtrlPath)) {
  const ctrlText = fs.readFileSync(stepCtrlPath, 'utf8');
  if (/ChapterPipelineLocator/.test(ctrlText)) {
    fail('src/components/StepControls.jsx: removed ChapterPipelineLocator reappeared');
  }
  if (/自动播放/.test(ctrlText)) {
    fail('src/components/StepControls.jsx: removed slideshow 自动播放 button reappeared');
  }
}

// 4. Trained PyTorch JSON & MANIFEST.json integrity check
const manifestPath = path.join(srcDir, 'data/trained/MANIFEST.json');
if (!fs.existsSync(manifestPath)) {
  fail('src/data/trained/MANIFEST.json: missing manifest file');
} else {
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (manifest.allPassed !== true) {
      fail('src/data/trained/MANIFEST.json: allPassed is not true');
    }
    if (!Array.isArray(manifest.files) || manifest.files.length !== 6) {
      fail(`src/data/trained/MANIFEST.json: expected 6 entries, got ${manifest.files?.length}`);
    } else {
      for (const entry of manifest.files) {
        const fp = path.join(srcDir, 'data/trained', entry.file);
        if (!fs.existsSync(fp)) {
          fail(`src/data/trained/${entry.file}: missing file listed in MANIFEST.json`);
          continue;
        }
        const stat = fs.statSync(fp);
        if (stat.size !== entry.sizeBytes) {
          fail(`src/data/trained/${entry.file}: size mismatch (disk=${stat.size}, manifest=${entry.sizeBytes})`);
          continue;
        }
        try {
          JSON.parse(fs.readFileSync(fp, 'utf8'));
        } catch (err) {
          fail(`src/data/trained/${entry.file}: invalid JSON -> ${err.message}`);
        }
      }
    }
  } catch (err) {
    fail(`src/data/trained/MANIFEST.json: invalid JSON -> ${err.message}`);
  }
}

console.log(`Scanned ${files.length} source file(s), verified ${checkedLatex} KaTeX String.raw expression(s).`);
if (pendingWarnings > 0) {
  console.log(`ℹ ${pendingWarnings} wide single-line display KaTeX expression(s) pending in [${WIDE_PENDING_DIRS.join(', ')}] (use --strict-all to fail).`);
}
if (errors > 0) {
  console.error(`\nAudit failed with ${errors} error(s).`);
  process.exit(1);
}
console.log('✓ All static audits passed!');
