'use client';

// The paper edit: the story told from the transcripts before anything is cut.
// Lines starred in a recording's transcript (Studio › Library) land here, in
// order across every recording; move them until the story reads, then copy or
// download it for the edit.

import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Copy, Download, FileText, X } from 'lucide-react';
import EmptyState from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { studio, useTranscriptLines, paperEdit, paperRuntime, paperEditText, moveSelect, formatStamp } from '@/lib/studio';
import { useStudio } from '../StudioContext';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import s from '../studio.module.css';
import t from '../media/transcript.module.css';

export function PaperEdit() {
  const { project, mediaById, goTo } = useStudio();
  const { toast } = useToast();
  const lines = useTranscriptLines(project.id);
  const selects = useMemo(() => paperEdit(lines.rows), [lines.rows]);
  const { ms, untimed } = paperRuntime(selects);
  const [saving, setSaving] = useState(false);
  const titleOf = (mediaId: string) => mediaById.get(mediaId)?.title || 'Untitled recording';

  const save = async (ids: string[]) => {
    setSaving(true);
    try {
      await studio.setPaperEdit(project.id, ids);
      for (const l of lines.rows) {
        const at = ids.indexOf(l.id);
        const want = at < 0 ? null : at;
        if (l.paper_order !== want) lines.upsertLocal({ ...l, paper_order: want });
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save the paper edit', 'error');
    } finally {
      setSaving(false);
    }
  };
  const ids = selects.map((l) => l.id);

  const text = () => paperEditText(selects, titleOf);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text()); toast('Paper edit copied', 'success'); } catch { toast('Could not copy', 'error'); }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([text()], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(project.title || 'project').replace(/[^\w-]+/g, '-')}-paper-edit.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (lines.status === 'loading') return <p className={s.hint}>Loading transcripts…</p>;
  if (selects.length === 0) {
    return (
      <EmptyState
        icon={<FileText size={22} aria-hidden />}
        title="No paper edit yet"
        subtitle="Star the lines that tell the story, from any transcript."
        action={<Button type="button" variant="primary" size="sm" leftIcon={<FileText aria-hidden />} onClick={() => goTo('library')}>Open the Library</Button>}
      />
    );
  }

  return (
    <section className={s.stack} aria-label="Paper edit">
      <div className={s.row} style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <span className={t.total} aria-live="polite">
          {selects.length} select{selects.length === 1 ? '' : 's'} · about {formatStamp(ms)}{untimed ? ` + ${untimed} untimed` : ''}{saving ? ' · saving…' : ''}
        </span>
        <div className={s.row}>
          <Button type="button" variant="quiet" size="sm" leftIcon={<Copy aria-hidden />} onClick={copy}>Copy</Button>
          <Button type="button" variant="quiet" size="sm" leftIcon={<Download aria-hidden />} onClick={download}>Download .txt</Button>
        </div>
      </div>
      <ol className={t.paper}>
        {selects.map((l, i) => (
          <li key={l.id} className={t.select}>
            <span className={t.num}>{i + 1}</span>
            <div>
              <p className={t.source}>
                {titleOf(l.media_id)} · {l.start_ms === null ? 'untimed' : `${formatStamp(l.start_ms)}${l.end_ms !== null ? `–${formatStamp(l.end_ms)}` : ''}`}
              </p>
              <p className={t.words}>{l.speaker && <span className={t.speaker}>{l.speaker}</span>}{l.text}</p>
            </div>
            <span className={t.acts}>
              <IconButton size="sm" disabled={i === 0 || saving} onClick={() => void save(moveSelect(ids, l.id, -1))} label={`Move select ${i + 1} up`}><ArrowUp size={14} aria-hidden /></IconButton>
              <IconButton size="sm" disabled={i === selects.length - 1 || saving} onClick={() => void save(moveSelect(ids, l.id, 1))} label={`Move select ${i + 1} down`}><ArrowDown size={14} aria-hidden /></IconButton>
              <IconButton size="sm" tone="danger" disabled={saving} onClick={() => void save(ids.filter((x) => x !== l.id))} label={`Take select ${i + 1} out`}><X size={14} aria-hidden /></IconButton>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
