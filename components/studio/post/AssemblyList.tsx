'use client';

// The Assembly list: the takes the script supervisor circled, in script order, for the editor to lay in. Read from the supervisor's
// records; nothing is entered or written to a cut here. Prints (PDF, CSV) through the print suite, and saves a plain marker list
// whose timecode is estimated from the logged lengths.
import React, { useMemo } from 'react';
import { ListOrdered, Download } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { PrintButton } from '@/components/ui/PrintButton';
import { downloadText } from '@/lib/print/download';
import { assemblyList, assemblyTable, markerText } from '@/lib/studio/assembly';
import type { ScriptTake } from '@/lib/studio/lined-script';
import { useStudio } from '../StudioContext';
import s from '../studio.module.css';

export function AssemblyList({ takes }: { takes: ScriptTake[] }) {
  const { project, scenes, shots } = useStudio();
  const { toast } = useToast();
  const a = useMemo(() => assemblyList(
    takes,
    scenes.rows.map((x) => ({ id: x.id, scene_number: x.scene_number, heading: x.heading, title: x.title })),
    shots.rows.map((x) => ({ id: x.id, scene_id: x.scene_id, shot_number: x.shot_number, order_index: (x as { order_index?: number | null }).order_index ?? null })),
  ), [takes, scenes.rows, shots.rows]);
  const table = useMemo(() => assemblyTable(a), [a]);

  const doc = () => ({
    title: 'Assembly list', kind: project.title, accent: project.accent_color, logo: project.logo_url,
    meta: [['Takes', a.takes], ['Run time', table.totals.duration || null]] as Array<[string, string | number | null]>,
    blocks: [
      ...(a.uncircledScenes.length ? [{ type: 'note' as const, tone: 'warn' as const, text: `No take circled yet for scene${a.uncircledScenes.length === 1 ? '' : 's'} ${a.uncircledScenes.join(', ')}.` }] : []),
      ...(a.unlogged ? [{ type: 'note' as const, tone: 'info' as const, text: `${a.unlogged} take${a.unlogged === 1 ? ' has' : 's have'} no logged length, so the run time is short by that much.` }] : []),
      { type: 'table' as const, columns: table.columns, rows: table.rows, totals: table.totals, empty: 'No take is circled yet.' },
    ],
    footer: project.title,
    generated: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }),
  });
  const saveMarkers = () => {
    if (!downloadText(`${project.title.replace(/[^\w-]+/g, '-')}-assembly.txt`, markerText(a, project.title), 'text/plain;charset=utf-8')) toast('Could not save the marker list in this browser.', 'error');
  };

  return (
    <section className={s.panel} style={{ padding: 12 }} aria-labelledby="ed-assembly" data-testid="assembly-list">
      <div className={s.row} style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <h3 id="ed-assembly" className={s.panelTitle} style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 6 }}><ListOrdered aria-hidden /> Assembly list</h3>
        <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 6 }}>
          {a.takes > 0 && <Button type="button" variant="quiet" size="sm" onClick={saveMarkers}><Download aria-hidden /> Marker list</Button>}
          <PrintButton label="the assembly list" build={doc} />
        </span>
      </div>
      {a.takes === 0 ? (
        <p className={s.hint} style={{ marginTop: 8 }}>No take is circled yet. The script supervisor circles the take the editor should use; they appear here in script order.</p>
      ) : (
        <>
          <p role="status" className={s.hint} style={{ margin: '8px 0' }}>
            {a.takes} circled take{a.takes === 1 ? '' : 's'} · {table.totals.duration || 'no length logged'}{a.unlogged ? ` · ${a.unlogged} with no length` : ''}
            {a.uncircledScenes.length ? ` · scene${a.uncircledScenes.length === 1 ? '' : 's'} ${a.uncircledScenes.join(', ')} still ha${a.uncircledScenes.length === 1 ? 's' : 've'} no circled take` : ''}
          </p>
          <ol aria-label="Circled takes in script order" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 4 }}>
            {a.rows.map((r) => (
              <li key={r.take_id} className={s.hint} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <strong>Sc {r.scene || '?'}</strong><span>{r.shot || 'No shot'} · take {r.take}{r.slate ? ` (${r.slate})` : ''}</span>
                {r.lines && <span>{r.lines}{r.off_camera ? ', off camera' : ''}</span>}
                <span style={{ marginLeft: 'auto' }}>{table.rows[a.rows.indexOf(r)].duration || '—'}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
