import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

// The hex-alpha suffix is banned in the hub and the toast: `${color}30` and
// `color + '30'` only build a valid colour for literal hex values. Fed a
// theme token (var(--accent)…) or a readable() string (light-dark(…)) they
// produce invalid CSS that the browser drops without a word — five of the
// six DeptWindows lost their hover border, corner glow and Open-pill fill,
// the production manager's buttons rendered untinted, the hub's hero glow
// (a beloved treatment — preserve it, fix only its implementation) rendered
// nothing, and two of the three toast types lost their border. Tints go
// through tint() in lib/util/color.ts (color-mix), which accepts any colour.
// (Design-consistency audit, Dec 3 2026: P-D1, P-D2, N-D3.)
const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');

const FILES = [
  'components/projects/hub/DeptWindow.tsx',
  'components/projects/hub/ProductionManager.tsx',
  'components/ui/Toast.tsx',
  'app/(suite)/projects/[id]/page.tsx',
];

// `${anything}` followed by two hex digits, or a `+ '30'` concatenation.
const TEMPLATE_SUFFIX = /\$\{[^}]+\}[0-9a-fA-F]{2}(?![0-9a-fA-F])/;
const CONCAT_SUFFIX = /\+\s*'[0-9a-fA-F]{2}'/;

describe('no hex-alpha suffix tints', () => {
  for (const file of FILES) {
    it(`${file} builds its tints with color-mix`, () => {
      const src = read(file);
      expect(src, file).not.toMatch(TEMPLATE_SUFFIX);
      expect(src, file).not.toMatch(CONCAT_SUFFIX);
      expect(src, file).toContain('tint(');
    });
  }
});
