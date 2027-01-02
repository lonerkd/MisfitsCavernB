'use client';

// The Scenes room's lead: a card per scene (number, heading, mood colour, its music or a plain "No music yet" with one tap to find some).
// The headline counts the scenes still to score and the filter narrows to them. The timeline below stays the tool for shaping.
import { useState } from 'react';
import { Search } from 'lucide-react';
import { filterCards, scoreHeadline, type CardFilter, type SceneCard } from '@/lib/audio/scene-cards';
import { formatMinutes } from '@/lib/audio/timeline';
import { moodQuery } from '@/lib/spotify/moods';
import { Button } from '@/components/ui/Button';

export function SceneCards({ cards, selected, onSelect, onFind }: {
  cards: SceneCard[]; selected: string | null; onSelect: (id: string) => void; onFind: (query: string, sceneId: string) => void;
}) {
  const [filter, setFilter] = useState<CardFilter>('all');
  const silent = cards.filter((c) => c.music.length === 0).length;
  const shown = filterCards(cards, filter);
  const chip = (id: CardFilter, label: string) => (
    <Button variant="bare" type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}
      className={`mc-text text-xs rounded-full border px-3 min-h-[44px] ${filter === id ? 'border-[var(--fg-strong)] text-[var(--fg-strong)]' : 'border-[rgba(var(--ink-rgb),0.14)] text-[var(--fg-dim)]'}`}>{label}</Button>
  );
  return (
    <section aria-label="Scenes and their music" data-testid="scene-cards">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h3 className="mc-title text-lg">{scoreHeadline(cards)}</h3>
        <div className="flex gap-2" role="group" aria-label="Show scenes">{chip('all', `All (${cards.length})`)}{chip('silent', `No music (${silent})`)}</div>
      </div>
      {shown.length === 0 ? (
        <p className="mc-text text-sm text-[var(--fg-dim)]">Every scene has music.</p>
      ) : (
        <ul className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(15rem, 1fr))' }}>
          {shown.map((c) => (
            <li key={c.id} className="rounded-xl border border-[rgba(var(--ink-rgb),0.1)] p-3 flex flex-col gap-2" style={{ borderLeft: `4px solid ${c.color}`, background: selected === c.id ? 'rgba(var(--ink-rgb),0.05)' : undefined }}>
              <Button variant="bare" type="button" onClick={() => onSelect(c.id)} className="text-left min-h-[44px]">
                <span className="mc-title text-sm block truncate">{c.number}. {c.heading}</span>
                <span className="mc-text text-xs text-[var(--fg-dim)]">{c.mood} · {formatMinutes(c.minutes)}</span>
              </Button>
              {c.music.length ? (
                <p className="mc-text text-xs text-[var(--fg)] truncate">{c.music.join(' · ')}</p>
              ) : (
                <Button variant="bare" type="button" onClick={() => onFind(moodQuery(c.mood), c.id)} className="mc-text text-xs inline-flex items-center gap-2 self-start rounded-full border border-[rgba(var(--ink-rgb),0.14)] px-3 min-h-[44px] text-[var(--fg)]">
                  <Search size={12} aria-hidden /> No music yet · Find some
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
