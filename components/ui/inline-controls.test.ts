import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

// Design batch 6 moved every raw button/input/select/textarea whose inline
// style was only cosmetic literals (colour, border, padding, type) onto the
// shared primitives. A new one written the old way fails here: use Button,
// Input, Select or Textarea from components/ui.
const COSMETIC = /^(background|backgroundColor|border|borderRadius|padding\w*|color|fontSize|fontFamily|fontWeight|letterSpacing|textTransform)$/;
const SKIP = /^(components[\\/](ui|island|shell|phone|mobile)[\\/])/;

function walk(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) { if (n !== 'node_modules' && n !== '.next') walk(p, out); }
    else if (/\.tsx$/.test(n) && !/\.test\./.test(n)) out.push(p);
  }
  return out;
}

describe('no raw control with a cosmetic-only inline style', () => {
  it('app and components', () => {
    const bad: string[] = [];
    for (const f of [...walk('app'), ...walk('components')]) {
      if (SKIP.test(f)) continue;
      const src = readFileSync(f, 'utf8');
      if (!/<(button|input|select|textarea)\b/.test(src)) continue;
      const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      const visit = (n: ts.Node) => {
        const o = ts.isJsxSelfClosingElement(n) ? n : ts.isJsxOpeningElement(n) ? n : null;
        if (o && ['button', 'input', 'select', 'textarea'].includes(o.tagName.getText())) {
          const attrs = o.attributes.properties;
          const has = (k: string) => attrs.some((a) => ts.isJsxAttribute(a) && a.name.getText() === k);
          const st = attrs.find((a) => ts.isJsxAttribute(a) && a.name.getText() === 'style') as ts.JsxAttribute | undefined;
          const ex = st?.initializer && ts.isJsxExpression(st.initializer) ? st.initializer.expression : undefined;
          if (ex && ts.isObjectLiteralExpression(ex) && !has('className') && !has('role') && !attrs.some(ts.isJsxSpreadAttribute)) {
            const props = ex.properties.filter(ts.isPropertyAssignment);
            const allLiteral = props.length === ex.properties.length;
            const cosmetic = props.filter((p) => COSMETIC.test(p.name.getText()));
            const rest = props.filter((p) => !COSMETIC.test(p.name.getText()));
            const literals = cosmetic.every((p) => ts.isStringLiteral(p.initializer) || ts.isNumericLiteral(p.initializer));
            if (allLiteral && cosmetic.length && literals && rest.length === 0) bad.push(`${f}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}`);
          }
        }
        ts.forEachChild(n, visit);
      };
      visit(sf);
    }
    expect(bad).toEqual([]);
  }, 30_000); // parses every component: about 1 s alone, past the 5 s default under coverage on a busy runner
});
