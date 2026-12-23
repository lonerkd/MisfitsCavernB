import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { areaOfRegistration, areasOf, buildCoverage, deckKeys, registrationsIn } from './coverage';

const ROOT = process.cwd();
const FILE = join(ROOT, '.cavern-intelligence', 'island-coverage.md');
// `npm run island:coverage` sets this to write the file. It is ignored in CI, so a stale file is always caught there.
const writing = process.env.UPDATE_ISLAND_COVERAGE === '1' && !process.env.CI;

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { if (name !== 'node_modules' && name !== '.next') walk(p, out); }
    else if (/\.(tsx|ts)$/.test(name) && !/(?:\.test\.|\.d\.ts$)/.test(name)) out.push(p);
  }
  return out;
}

describe('registrationsIn', () => {
  it('reads a page stage: module, title, fields, toggles and actions', () => {
    const src = `
      usePillStage(
        {
          module: 'portfolio',
          title: tab === 'mine' ? 'My Jobs' : 'Jobs Board',
          fields: [
            { label: 'Open', value: \`\${jobs.length}\` },
            { label: 'Mine', value: '1' },
          ],
          toggles: [{ id: 'focus', label: 'Focus mode', active: on, onToggle: () => {} }],
          actions: user ? [
            { id: 'post-job', label: '+ Post Position', onClick: () => setShowPost(true) },
          ] : [],
        }
      );`;
    const [r] = registrationsIn('app/(suite)/jobs/page.tsx', src);
    expect(r).toMatchObject({ kind: 'stage', module: 'portfolio', fields: ['Open', 'Mine'], toggles: ['Focus mode'], actions: [{ id: 'post-job', label: '+ Post Position (conditional)' }] });
  });

  it('reads a zone, and ignores the hook definitions and imports', () => {
    const src = `import { usePillZone } from '@/lib/os/PillContext';
      export function usePillZone(descriptor: PillDescriptor | null, depth = 1) { return {}; }
      const z = usePillZone(m.userId ? { module: 'studio', title: m.name, actions: [{ id: 'x', label: 'Go' }] } : null, 2);`;
    const regs = registrationsIn('components/studio/CrewBoards.tsx', src);
    expect(regs).toHaveLength(1);
    expect(regs[0]).toMatchObject({ kind: 'zone', module: 'studio', title: '(computed)', actions: [{ id: 'x', label: 'Go' }] });
  });

  it('keeps a brace inside a string from ending the object early', () => {
    const [r] = registrationsIn('a.tsx', "usePillStage({ module: 'm', title: 'A } B', actions: [{ id: 'a', label: 'One' }] });");
    expect(r.title).toBe('A } B');
    expect(r.actions).toEqual([{ id: 'a', label: 'One' }]);
  });
});

describe('PillZone JSX registrations', () => {
  it('reads a wrapped thing: module, title, fields, toggles and slotted actions', () => {
    const src = `<PillZone key={x.id} descriptor={{ module: 'studio', title: x.name, fields: [{ label: 'Status', value: 'Paid' }], toggles: [{ id: 't', label: 'In the lookbook', active: on, onToggle: () => {} }], actions: [
      { id: 'mark-paid', slot: 'create', label: 'Mark paid', onClick: () => void markPaid(x) },
      ...(ok ? [{ id: 'remove', slot: 'more' as const, label: 'Remove spend', onClick: () => {} }] : []),
    ] }}><li>{x.name}</li></PillZone>`;
    const regs = registrationsIn('components/studio/production/MoneyView.tsx', src);
    expect(regs).toHaveLength(1);
    expect(regs[0]).toMatchObject({ kind: 'zone', module: 'studio', fields: ['Status'], toggles: ['In the lookbook'] });
    expect(regs[0].actions).toEqual([
      { id: 'mark-paid', label: 'Mark paid', slot: 'create' },
      { id: 'remove', label: 'Remove spend (conditional)', slot: 'more' },
    ]);
  });

  it('reads the object branch of a conditional descriptor and ignores a null one', () => {
    const src = `<PillZone descriptor={isSelf ? null : { module: 'lounge', title: m.name, actions: [{ id: 'm', slot: 'people', label: 'Message' }] }}><div /></PillZone>
      <PillZone descriptor={null}><span style={{ color: 'red' }}>Plain</span></PillZone>`;
    const regs = registrationsIn('components/lounge/CrewList.tsx', src);
    expect(regs).toHaveLength(1);
    expect(regs[0]).toMatchObject({ kind: 'zone', module: 'lounge', actions: [{ id: 'm', label: 'Message', slot: 'people' }] });
  });

  it('the deeper tool-internal zones are registered, with their verb slots', () => {
    // The named slice (backlog, Caps remainder): mood boards, money rows,
    // share links, stripboard strips and breakdown elements each own the
    // digit row while hovered — read from the source, not remembered.
    const read = (f: string) => registrationsIn(f, readFileSync(join(ROOT, f), 'utf8')).filter((r) => r.kind === 'zone');
    const slotsOf = (f: string) => read(f).flatMap((r) => r.actions.map((a) => `${a.id}:${a.slot ?? 'free'}`));
    expect(slotsOf('components/studio/boards/BoardsPanel.tsx')).toEqual(expect.arrayContaining([
      'open-board-…:open', 'rename-board-…:edit', 'share-board-…:share', 'delete-board-…:more',
      'select-card-…:open', 'edit-card-…:edit', 'front-card-…:view', 'remove-card-…:more',
    ]));
    expect(slotsOf('components/studio/production/MoneyView.tsx')).toEqual(expect.arrayContaining([
      'mark-paid-…:create', 'remove-spend-…:more', 'approve-hours-…:create', 'reject-hours-…:more',
    ]));
    expect(slotsOf('components/studio/tabs/ShareTab.tsx')).toEqual(expect.arrayContaining([
      'set-visibility-…:share', 'copy-share-link:share', 'preview-share-link:open',
    ]));
    expect(read('components/studio/tabs/ShareTab.tsx').flatMap((r) => r.toggles)).toContain('In the lookbook (conditional)');
    expect(slotsOf('components/studio/production/StripboardView.tsx')).toEqual(expect.arrayContaining([
      'open-strip-…:open', 'mark-strip-…:create', 'move-later-strip-…:more', 'move-earlier-strip-…:more',
    ]));
    expect(slotsOf('components/studio/production/BreakdownView.tsx')).toEqual(expect.arrayContaining([
      'open-element-…:open',
    ]));
  });
});

describe('spread and conditional entries', () => {
  it('keeps the controls a descriptor offers only sometimes, marked as conditional', () => {
    const src = `usePillStage({ module: 'm', title: 'T', fields: [{ label: 'Open', value: '1' }, ...(user ? [{ label: 'Mine', value: '2' }] : [])], actions: [...(ok ? [{ id: 'a', label: 'Go' }] : [])] });`;
    const [r] = registrationsIn('a.tsx', src);
    expect(r.fields).toEqual(['Open', 'Mine (conditional)']);
    expect(r.actions).toEqual([{ id: 'a', label: 'Go (conditional)' }]);
  });
});

describe('deckKeys', () => {
  it('fills unslotted controls with free keys, toggles then actions, marking what a conditional control moves', () => {
    expect(deckKeys({ toggles: ['Focus'], actions: [{ id: 'a', label: 'Open' }, { id: 'b', label: 'Go' }] })).toEqual({ toggles: ['1'], actions: ['2', '3'] });
    expect(deckKeys({ toggles: [], actions: [{ id: 'a', label: 'One (conditional)' }, { id: 'b', label: 'Two' }] })).toEqual({ toggles: [], actions: ['1', '≈2'] });
  });

  it('gives a slotted contextual action its slot key, and the unslotted ones the keys left', () => {
    expect(deckKeys({ toggles: ['Focus'], actions: [{ id: 'm', label: 'Message', slot: 'people' }] })).toEqual({ toggles: ['1'], actions: ['5'] });
    expect(deckKeys({ toggles: [], actions: [{ id: 'm', label: 'Message', slot: 'people' }] })).toEqual({ toggles: [], actions: ['5'] });
  });

  it('never hands out an island verb or app key (Tab project, Q–P apps, 0 Map, Z undo)', () => {
    const keys = deckKeys({ toggles: ['A', 'B'], actions: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }, { id: 'c', label: 'C' }, { id: 'd', label: 'D' }] });
    for (const k of [...keys.toggles, ...keys.actions]) expect(['1', '2', '3', '4', '5', '6', '7', '8', '9']).toContain(k.replace('≈', ''));
  });
});

describe('slots in a registration', () => {
  it('are read from the source, including a literal typed `as const`', () => {
    const [r] = registrationsIn('a.tsx', "usePillStage({ module: 'm', title: 'T', actions: [{ id: 'a', slot: 'create', label: 'New', onClick: x }, ...(y ? [{ id: 'b', slot: 'view' as const, label: 'See', onClick: z }] : [])] });");
    expect(r.actions).toEqual([{ id: 'a', label: 'New', slot: 'create' }, { id: 'b', label: 'See (conditional)', slot: 'view' }]);
  });
});

describe('areaOfRegistration', () => {
  it('uses the folder, or the area whose files import the registering component', () => {
    expect(areaOfRegistration('app/(suite)/jobs/page.tsx', {})).toBe('jobs');
    expect(areaOfRegistration('components/lounge/useLounge.ts', { 'app/(suite)/lounge/page.tsx': "import { useLounge } from '@/components/lounge/useLounge';" })).toBe('lounge');
    expect(areaOfRegistration('components/lounge/useLounge.ts', {})).toBeUndefined();
  });
});

describe('areasOf', () => {
  it('lists the route areas that have a page', () => {
    expect(areasOf(['app/(suite)/jobs/page.tsx', 'app/(suite)/admin/users/page.tsx', 'app/(suite)/page.tsx', 'app/(suite)/layout.tsx'])).toEqual(['admin', 'jobs']);
  });
});

describe('stages carry no controls (the ratchet)', () => {
  it('reads jumps off a stage, apostrophes in descriptor comments included', () => {
    const src = `usePillStage({ module: 'studio', title: 'Studio', fields: [{ label: 'Tab', value: 'x' }],
      // the brain's next-ups stay; the page's own controls do not
      jumps: brain.map((c) => ({ id: c.id, label: c.label, onClick: () => go(c) })) });`;
    const [r] = registrationsIn('app/(suite)/studio/page.tsx', src);
    expect(r.jumps).toEqual([{ id: '(computed)', label: '(computed)' }]);
    expect(r.toggles).toEqual([]);
    expect(r.actions).toEqual([]);
  });

  it('no stage in the suite publishes toggles or actions — only zones may', () => {
    const walkAll = (dir: string, out: string[] = []): string[] => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) { if (name !== 'node_modules' && name !== '.next') walkAll(p, out); }
        else if (/\.(tsx|ts)$/.test(name) && !/(?:\.test\.|\.d\.ts$)/.test(name)) out.push(p);
      }
      return out;
    };
    const offenders: string[] = [];
    for (const f of [...walkAll(join(ROOT, 'app')), ...walkAll(join(ROOT, 'components'))]) {
      const src = readFileSync(f, 'utf8');
      if (!/usePill(Stage|Zone)\(/.test(src)) continue;
      for (const r of registrationsIn(relative(ROOT, f), src)) {
        if (r.kind === 'stage' && (r.toggles.length > 0 || r.actions.length > 0)) offenders.push(`${r.file}: toggles=${r.toggles} actions=${r.actions.map((a) => a.id)}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});

describe('the island coverage reference', () => {
  const sources = (): { files: Record<string, string>; pageFiles: string[]; appSources: Record<string, string> } => {
    const all = [...walk(join(ROOT, 'app')), ...walk(join(ROOT, 'components'))].map((f) => relative(ROOT, f).split('\\').join('/'));
    const files: Record<string, string> = {};
    for (const f of all) {
      const src = readFileSync(join(ROOT, f), 'utf8');
      if (/usePill(Stage|Zone)\(|<PillZone\b/.test(src)) files[f] = src;
    }
    const appSources: Record<string, string> = {};
    for (const f of all) if (f.startsWith('app/(suite)/')) appSources[f] = readFileSync(join(ROOT, f), 'utf8');
    return { files, pageFiles: all.filter((f) => /\/page\.tsx$/.test(f)), appSources };
  };

  it.skipIf(writing)('is the committed file (run `npm run island:coverage` after a page changes what it tells the island)', () => {
    expect(existsSync(FILE), 'run `npm run island:coverage` to create it').toBe(true);
    expect(readFileSync(FILE, 'utf8').replace(/\r\n/g, '\n')).toBe(buildCoverage(sources()));
  });

  it.skipIf(!writing)('writes the committed file', () => {
    writeFileSync(FILE, buildCoverage(sources()));
  });
});
