import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Frost reaches a surface only through its inline style: globals.css gives a
// backdrop blur to elements whose style attribute carries `background:
// var(--surface)` (or --surface-2 / --glass), and redefines those tokens
// translucent under [data-frosted]. A Tailwind `bg-[var(--sunken)]` class is
// invisible to those selectors and --sunken is never redefined, so any Sound
// surface painted that way stayed flat while the rest of the suite frosted
// (audit S-D1 / F-D6). These pins keep the Deck, the Library rows, the search
// cards and the SceneTimeline detail — plus their loading skeletons — on
// inline --surface paint, and the island player on the --frost token instead
// of a hard-coded blur (S-D7).

const read = (rel: string) => readFileSync(join(process.cwd(), rel), 'utf8');

const deck = read('components/audio/SoundDeck.tsx');
const library = read('components/audio/SoundLibrary.tsx');
const timeline = read('components/audio/SceneTimeline.tsx');
const page = read('app/(suite)/soundtrack/page.tsx');
const widget = read('components/shell/GlobalAudioWidget.tsx');

describe('sound surfaces frost (S-D1 / F-D6)', () => {
  it('no sound surface paints with the Tailwind --sunken class frost cannot reach', () => {
    for (const src of [deck, library, timeline, page]) {
      expect(src).not.toContain('bg-[var(--sunken)]');
    }
  });

  it('the Deck paints both of its states with inline --surface', () => {
    expect(deck.match(/background: 'var\(--surface\)'/g)).toHaveLength(2);
  });

  it('the Library row and its skeleton paint with inline --surface', () => {
    expect(library.match(/background: 'var\(--surface\)'/g)).toHaveLength(2);
  });

  it('the SceneTimeline detail and its skeleton paint with inline --surface', () => {
    expect(timeline.match(/background: 'var\(--surface\)'/g)).toHaveLength(2);
  });

  it('the search cards and the page’s loading skeletons paint with inline --surface', () => {
    expect(page.match(/background: 'var\(--surface\)'/g)).toHaveLength(3);
  });
});

describe('the island player’s blur follows the frost switches (S-D7)', () => {
  it('no hard-coded blur remains on the player panel', () => {
    expect(widget).not.toContain("backdropFilter: 'blur(30px)'");
  });

  it('the panel reads the --frost token, with the suite’s none fallback', () => {
    expect(widget).toContain("backdropFilter: 'var(--frost, none)'");
    expect(widget).toContain("WebkitBackdropFilter: 'var(--frost, none)'");
  });
});
