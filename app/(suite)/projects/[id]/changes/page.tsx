'use client';

// The project's Changes page (BACKLOG 3.88, build pack slice 3, 3.4): what changed in the project, newest first, read
// from the event log through GET /api/v1/projects/{id}/events. Shapers only; anyone else sees the not-found state.
// Quick runs of edits by one person on one thing read as one line (lib/changes/projection). Above the list, the
// sandboxes waiting for review (components/changes/ReviewSection, 3.88 slice 12).
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import { PanelLoading } from '@/components/ui/Loading';
import { useToast } from '@/components/ui/Toast';
import { mergePages, project as projectLines, type ApiEvent, type ChangeLine } from '@/lib/changes/projection';
import { dayHeading, sentence } from '@/lib/changes/sentence';
import { ago } from '@/lib/pocket/places';
import { useOSGate } from '@/lib/os';
import { ReviewSection } from '@/components/changes/ReviewSection';

type Load = { kind: 'loading' } | { kind: 'missing' } | { kind: 'failed' } | { kind: 'ready' };
interface Page { items: ApiEvent[]; next: string | null }

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const dayOf = (d: Date, timeZone: string) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

async function readPage(projectId: string, before: string | null): Promise<Page | 'missing'> {
  const url = `/api/v1/projects/${encodeURIComponent(projectId)}/events?limit=50${before ? `&before=${encodeURIComponent(before)}` : ''}`;
  const res = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
  if (res.status === 403 || res.status === 404) return 'missing';
  if (!res.ok) throw new Error(`events ${res.status}`);
  return (await res.json()) as Page;
}

export default function ChangesPage() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const { user } = useOSGate();
  const timeZone = useMemo(() => zone(), []);
  const [state, setState] = useState<Load>({ kind: 'loading' });
  const [events, setEvents] = useState<ApiEvent[]>([]);
  const [lines, setLines] = useState<ChangeLine[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [older, setOlder] = useState(false);

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const page = await readPage(id, null);
        if (!alive) return;
        if (page === 'missing') { setState({ kind: 'missing' }); return; }
        setEvents(page.items);
        setLines(projectLines(page.items, { timeZone }));
        setNext(page.next);
        setState({ kind: 'ready' });
      } catch {
        if (alive) setState({ kind: 'failed' });
      }
    };
    void load();
    return () => { alive = false; };
  }, [id, timeZone, attempt]);

  function retry() {
    setState({ kind: 'loading' });
    setAttempt((n) => n + 1);
  }

  async function showOlder() {
    if (!next || older) return;
    setOlder(true);
    try {
      const page = await readPage(id, next);
      if (page === 'missing') { setState({ kind: 'missing' }); return; }
      setLines(mergePages(events, page.items, { timeZone }));
      setEvents((e) => [...e, ...page.items]);
      setNext(page.next);
    } catch {
      toast('Couldn’t load older changes. Try again.', 'error');
    } finally {
      setOlder(false);
    }
  }

  const now = new Date();
  const today = dayOf(now, timeZone);
  const yesterday = dayOf(new Date(now.getTime() - 86_400_000), timeZone);
  const days: { day: string; lines: ChangeLine[] }[] = [];
  for (const l of lines) {
    if (days[days.length - 1]?.day !== l.day) days.push({ day: l.day, lines: [] });
    days[days.length - 1].lines.push(l);
  }
  const oldest = events[events.length - 1];

  return (
    <div style={{ maxWidth: 760, margin: '0 auto', padding: '24px 20px 48px' }}>
      <p style={{ margin: 0 }}>
        <Link href={`/projects/${id}`} style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)' }}>Back to the project</Link>
      </p>
      <h1 style={{ fontFamily: 'var(--ui)', fontSize: 24, fontWeight: 700, letterSpacing: '-0.01em', color: 'var(--fg)', margin: '8px 0 4px' }}>Changes</h1>
      <p style={{ margin: '0 0 20px' }}>
        <Link href={`/projects/${id}/drafts`} style={{ fontSize: 13, color: 'var(--fg)', textDecoration: 'underline', textUnderlineOffset: 3 }}>Your drafts</Link>
      </p>

      {state.kind === 'loading' && <PanelLoading label="Loading the changes" />}

      {state.kind === 'missing' && (
        <EmptyState icon={null} title="Nothing was found here" subtitle="This project’s changes are for the people who shape it." action={<Button href={`/projects/${id}`} variant="quiet" size="sm">Back to the project</Button>} />
      )}

      {state.kind === 'failed' && (
        <EmptyState icon={null} title="Couldn’t load the changes" action={<Button onClick={retry} size="sm">Retry</Button>} />
      )}

      {state.kind === 'ready' && <ReviewSection projectId={id} me={user?.id ?? null} onApplied={retry} />}

      {state.kind === 'ready' && !lines.length && (
        <EmptyState icon={null} title="No changes yet" subtitle="Edits to this project show here." />
      )}

      {state.kind === 'ready' && lines.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {days.map(({ day, lines: dayLines }) => (
            <section key={day} aria-label={dayHeading(day, today, yesterday)}>
              <h2 style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)', margin: '0 0 8px' }}>
                {dayHeading(day, today, yesterday)}
              </h2>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                {dayLines.map((l) => (
                  <li key={l.key} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--hairline)' }}>
                    <span style={{ fontSize: 14, color: 'var(--fg)', minWidth: 0, overflowWrap: 'anywhere' }}>{sentence(l)}</span>
                    <time dateTime={l.at} title={new Date(l.at).toLocaleString()} style={{ flex: 'none', fontSize: 12, color: 'var(--fg-muted)' }}>{ago(l.at, now)}</time>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {next ? (
            <div><Button onClick={() => void showOlder()} isLoading={older} variant="quiet" size="sm">Show older</Button></div>
          ) : oldest ? (
            <p style={{ fontSize: 12, color: 'var(--fg-muted)', margin: 0 }}>
              Changes are recorded from {new Date(oldest.at).toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric' })}.
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
