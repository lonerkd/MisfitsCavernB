import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The brief panel's head used to BE the facts string ("Drama · Grounded · 14 min · Festivals") set as a
// display headline — and its phase tabs read as milestone counts. These pins keep the demotion: a real
// heading, the facts as a meta line, and tabs that say they count brief answers.
const src = readFileSync(join(process.cwd(), 'components', 'brief', 'BriefPanel.tsx'), 'utf8');

describe('the brief panel head', () => {
  it('the heading is the panel’s name, and the facts string is a meta line under it', () => {
    expect(src).toContain('<h2 id="brief-title" className={b.title}>About this project</h2>');
    expect(src).toContain('<p className={b.summary}>{summary ||');
    expect(src).not.toContain('<h2 id="brief-title" className={b.title}>{summary');
  });

  it('the panel is still labelled by that heading', () => {
    expect(src).toContain('aria-labelledby="brief-title"');
  });

  it('a move card’s Answer opens the question inline, in the card', () => {
    // The Answer button used to only flip the phase tab in the brief list further
    // down the page and focus it — on a phone nothing scrolled and nothing changed
    // where the tap happened, so the button read as dead. The question now expands
    // inside the move card itself and saves through the same answer path.
    expect(src).toContain('onClick={() => (question ? onToggle() : onAsk(m.question!))}');
    expect(src).toContain('{open && question && (');
    expect(src).toContain('<Question q={question} value={value} disabled={!canEdit} onAnswer={onAnswerInline} found={found} />');
    expect(src).toContain("if (kind !== 'many') setOpenKey(null);");
  });

  it('the fallback jump to the brief list actually travels', () => {
    expect(src).toContain("el?.scrollIntoView({ block: 'center' });");
  });

  it('phase tabs say they count brief answers', () => {
    // The word is in what the tab shows, so it is in the name a screen reader or voice control hears.
    expect(src).toContain('<span className={b.tabKind}>brief</span>');
    expect(src).toContain('brief — ${done} of ${qs.length} questions answered');
    // No label that replaces the visible text: it failed WCAG 2.5.3 (label in name).
    expect(src).not.toContain('aria-label={`${p.label} brief');
  });
});
