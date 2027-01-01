import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Layout by container, not viewport (design upgrade 3.72): a surface that can be
// narrow inside a wide window answers the width it actually has.
const read = (...p: string[]) => readFileSync(join(process.cwd(), ...p), 'utf8');
const css = read('app', 'globals.css');

describe('the editor rails answer their own width', () => {
  const page = read('app', '(suite)', 'editor', 'page.tsx');
  it('both rails are named containers', () => {
    expect(css).toContain('.mc-rail { container: rail / inline-size; }');
    expect(page.match(/className="mc-rail"/g)?.length).toBe(2);
  });
  it('rail grids step from two to four columns as the rail is dragged wider', () => {
    expect(css).toMatch(/\.mc-rail-grid \{[^}]*repeat\(2, minmax\(0, 1fr\)\)/);
    expect(css).toMatch(/@container rail \(min-width: 400px\) \{ \.mc-rail-grid \{ grid-template-columns: repeat\(3/);
    expect(css).toMatch(/@container rail \(min-width: 560px\) \{ \.mc-rail-grid \{ grid-template-columns: repeat\(4/);
    expect(read('components', 'editor', 'SceneReferencesPanel.tsx')).toContain('className="mc-rail-grid"');
    expect(read('components', 'editor', 'EditorSidePanels.tsx')).toContain('className="mc-rail-grid"');
  });
});

describe('the project hub rooms', () => {
  it('load and arrive in one grid that answers its column', () => {
    expect(css).toContain('.mc-hub { container: hub / inline-size; }');
    expect(css).toMatch(/@container hub \(max-width: 480px\)/);
    expect(read('components', 'projects', 'hub', 'ProjectCavern.tsx')).toContain('className="mc-hub-rooms"');
    const skeleton = read('components', 'projects', 'hub', 'ProjectHubSkeleton.tsx');
    expect(skeleton).toContain('className="mc-hub-rooms"');
    expect(skeleton).not.toContain("'repeat(4, 1fr)'");
  });
});
