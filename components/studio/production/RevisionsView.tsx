'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { FileText } from 'lucide-react';
import EmptyState from '@/components/ui/EmptyState';
import { REVISION_COLORS, diffSnapshots, loadRevisionsDB, type Revision } from '@/lib/scriptos/revisions';
import { useStudio } from '../StudioContext';
import { useSettingsList } from './useSettingsList';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { touchedByRevision } from '@/lib/studio/revision-touched';
import { noteForRevision, revisionNoteDraft } from '@/lib/studio/change-impact';
import { PrintButton } from '@/components/ui/PrintButton';
import { revisionsDoc } from '@/lib/studio/revisions-print';
import { ToolHeader } from '../ToolHeader';
import s from '../studio.module.css';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import { SkeletonList } from '@/components/ui/Skeleton';
import { useLoadingHold } from '@/components/ui/useLoadingHold';

/**
 * The script's locked revisions, as the editor made them (Lock revision → `script_revisions`, the coloured pages and the
 * diff view). Read-only: a revision is locked in the editor, so this list can never disagree with the script.
 */
export function RevisionsView() {
  const { project, scripts, scriptId, scriptsStatus, scenes } = useStudio();
  const notebook = useSettingsList('directorNotes', { find: false });
  const { toast } = useToast();
  const waiting = useLoadingHold(scriptsStatus === 'loading');
  const script = scripts.find((sc) => sc.id === scriptId) ?? null;
  const [got, setGot] = useState<{ scriptId: string; rows: Revision[] | null; error: string | null } | null>(null);

  useEffect(() => {
    if (!scriptId) return;
    let live = true;
    loadRevisionsDB(scriptId)
      .then((rows) => { if (live) setGot({ scriptId, rows, error: null }); })
      .catch((e: unknown) => { if (live) setGot({ scriptId, rows: null, error: e instanceof Error ? e.message : 'Could not load the locked revisions' }); });
    return () => { live = false; };
  }, [scriptId]);

  if (waiting) return <div className={s.stack}><SkeletonList label="Loading revisions" rows={3} height={56} /></div>;
  if (!script || !scriptId) {
    return <EmptyState icon={<FileText size={26} />} title="No script yet" subtitle="Revisions are locked from a script in the editor." />;
  }
  const mine = got?.scriptId === scriptId ? got : null;
  if (!mine) return <div className={s.stack}><p className={s.hint}>Loading revisions…</p></div>;
  if (mine.error) return <div className={s.stack}><p className={s.hint} role="alert">{mine.error}</p></div>;

  const rows = mine.rows ?? [];
  const editorHref = `/editor?script=${scriptId}`;
  // Lines changed since the previous locked revision (null for the first lock), from the stored snapshots.
  const linesChanged = new Map<string, number | null>(
    rows.map((r, i) => [r.id, i === 0 ? null : diffSnapshots(rows[i - 1].snapshot, r.snapshot).length]),
  );
  // The latest lock against the one before it: the scenes it touched and the Changes the plan note it proposes (written only when asked).
  const latest = rows.length > 1 ? rows[rows.length - 1] : null;
  const draft = latest ? revisionNoteDraft({
    revisionId: latest.id,
    colour: REVISION_COLORS[latest.colorIndex % REVISION_COLORS.length].name,
    touched: touchedByRevision(rows[rows.length - 2].snapshot, latest.snapshot, scenes.rows.map((r) => ({ id: r.id, ordinal: r.ordinal ?? 0, scene_number: r.scene_number })), script.format),
    headingOf: (id) => scenes.rows.find((r) => r.id === id)?.heading ?? '',
  }) : null;
  const already = latest ? noteForRevision(notebook.items, latest.id) : null;
  const addNote = async () => {
    if (!draft) return;
    const ok = await notebook.save([...notebook.items, { ...draft, id: `dn-${Date.now()}`, createdAt: new Date().toISOString(), scene: '', reference: '' }]);
    if (ok) toast('Added to the Director’s notebook. Send it from there when you are ready.', 'success');
  };
  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 900 }}>
      <ToolHeader icon={<FileText size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.revisions} title="Script revisions" purpose="The script’s locked revisions and what changed." summary={<>{script.title} · {rows.length} locked</>} actions={<><div style={{ display: 'flex', gap: 8 }}>
          {rows.length > 0 && <PrintButton label="the revision history" build={() => revisionsDoc({
            project: project.title, accent: project.accent_color, logo: project.logo_url, script: script.title,
            revisions: rows.map((r) => ({ colour: REVISION_COLORS[r.colorIndex % REVISION_COLORS.length].name, label: r.label, date: r.date ? new Date(r.date).toLocaleDateString() : null })),
            generated: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }),
          })} />}
          <Link className={s.btn} href={editorHref}>Open in the editor</Link>
        </div></>} />
      {draft && (
        <section className={s.panel} style={{ padding: 12 }} data-testid="revision-proposal" aria-label="What the latest revision changes">
          <p style={{ fontWeight: 600, margin: 0 }}>{draft.title}</p>
          <pre className={s.hint} style={{ whiteSpace: 'pre-wrap', margin: '6px 0 0', font: 'inherit' }}>{draft.notes}</pre>
          {already ? (
            <p className={s.hint} style={{ marginTop: 8 }}>Already in the Director’s notebook.</p>
          ) : notebook.canWrite ? (
            <div style={{ marginTop: 8 }}><Button size="sm" onClick={() => void addNote()}>Add as a “Changes the plan” note</Button></div>
          ) : null}
        </section>
      )}
      {rows.length === 0 ? (
        <EmptyState
          icon={<FileText size={26} />}
          title="No locked revisions yet"
          subtitle="Lock a draft in the editor (Lock revision) and it appears here with its colour; the editor shows what changed page by page."
        />
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {[...rows].reverse().map((r) => {
            const c = REVISION_COLORS[r.colorIndex % REVISION_COLORS.length];
            return (
              <li key={r.id} className={s.panel} style={{ padding: 12 }}>
                <div className={s.row} style={{ gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span className={s.tagText} style={{ color: c.color }}>{c.name}</span>
                  <span style={{ fontWeight: 600, flex: 1, minWidth: 0 }}>{r.label}</span>
                  <span className={s.hint}>{r.date ? new Date(r.date).toLocaleDateString() : ''}</span>
                  <span className={s.hint}>{(() => { const n = linesChanged.get(r.id); return n == null ? 'first lock' : `${n} line${n === 1 ? '' : 's'} changed`; })()}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
