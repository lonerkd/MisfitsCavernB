import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// A native `input` listener in the capture phase that changes state makes React flush its waiting renders between the browser
// writing the typed text and React's own handler reading it: a controlled field then gets its old value back and the text is
// lost (the script supervisor saved takes without their lines, BACKLOG 3.37). Listen in the bubble phase instead.
const sources = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? sources(join(dir, e.name)) : /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [join(dir, e.name)] : []);

describe('native input listeners', () => {
  it('none of the app listens for typed input in the capture phase', () => {
    const capture = /addEventListener\(\s*['"](?:beforeinput|input)['"]\s*,[^;]*?,\s*(?:true|\{[^}]*capture\s*:\s*true[^}]*\})\s*\)/;
    const found = ['app', 'components', 'lib'].flatMap((d) => sources(join(process.cwd(), d))).filter((f) => capture.test(readFileSync(f, 'utf8')));
    expect(found).toEqual([]);
  });
});
