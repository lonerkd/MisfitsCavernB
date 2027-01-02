'use client';

// The shoot, packaged for the editor: which take of each shot to use, the sound and camera records, the cards, and what the editor
// cannot use yet. Read from the records the crew already keep (script supervisor, camera, sound, media offload); nothing is entered
// here. Prints through the print suite (PDF or CSV).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PackageCheck, Send } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { getProjectCrew } from '@/lib/supabase/crew-management';
import { loadCrafts } from '@/lib/crafts/crafts';
import { notify } from '@/lib/supabase/notifications';
import { editorialRecipients, handoffMessage } from '@/lib/studio/editor-handoff';
import { useSettingsList } from './useSettingsList';
import { useRecordTargets } from './RecordLinks';
import { editorPackage, nextPackageVersion, packageRecord, packageSummary, type PackageInput } from '@/lib/studio/editor-package';
import type { Entry } from './EditorialView';
import { editorPackageDoc } from '@/lib/studio/editor-package-print';
import type { ScriptTake } from '@/lib/studio/lined-script';
import { takeSpan } from '@/lib/studio/lined-script';
import { PrintButton } from '@/components/ui/PrintButton';
import { useStudio } from '../StudioContext';
import s from '../studio.module.css';
import { sceneLabel } from '@/lib/studio/scene-label';
import { Button } from '@/components/ui/Button';
import { AssemblyList } from '../post/AssemblyList';

/** A new package id: a UUID where the browser has one, so two sends in the same millisecond cannot collide. */
let packageIdSeq = 0;
function newPackageId(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return `ed-${c.randomUUID()}`;
  if (c && typeof c.getRandomValues === 'function') {
    const bytes = c.getRandomValues(new Uint8Array(16));
    return `ed-${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
  }
  packageIdSeq += 1;
  return `ed-${Date.now()}-${packageIdSeq}`;
}

export function EditorPackagePanel({ editorialItems, onSaveEditorial }: { editorialItems: ReadonlyArray<Entry>; onSaveEditorial: (next: Entry[]) => Promise<boolean> }) {
  const { project, shots, userId } = useStudio();
  // The send awaits the crew read and the confirm dialog: read the latest list when it actually saves, not the render it started from.
  const latest = useRef({ editorialItems, onSaveEditorial });
  useEffect(() => { latest.current = { editorialItems, onSaveEditorial }; }, [editorialItems, onSaveEditorial]);
  const { toast } = useToast();
  const confirm = useConfirm();
  const [sending, setSending] = useState(false);
  const t = useRecordTargets();
  const takes = useSettingsList('scriptNotes', { find: false }).items as unknown as ScriptTake[];
  const camera = useSettingsList('cameraReports', { find: false }).items as unknown as PackageInput['camera'];
  const sound = useSettingsList('soundReports', { find: false }).items as unknown as PackageInput['sound'];
  const offloads = useSettingsList('mediaOffloads', { find: false }).items as unknown as PackageInput['offloads'];

  const pkg = useMemo(() => editorPackage({
    scenes: t.scenes, shots: shots.rows.map((x) => ({ id: x.id, scene_id: x.scene_id, shot_number: x.shot_number, description: x.description })),
    takes, camera, sound, offloads, scriptNotes: takes,
  }), [t.scenes, shots.rows, takes, camera, sound, offloads]);

  const doc = () => editorPackageDoc(pkg, { project: project.title, accent: project.accent_color, logo: project.logo_url, version: nextPackageVersion(editorialItems), generated: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) });

  const send = async () => {
    if (sending) return;
    setSending(true);
    try {
      const [crew, crafts] = await Promise.all([getProjectCrew(project.id), loadCrafts()]);
      const to = editorialRecipients(crew.map((c) => ({ user_id: c.user_id, username: c.username, craft: c.craft, status: c.status })), crafts, userId);
      if (to.length === 0) { toast('No confirmed editor on the crew yet. Add one in Crew (an Editorial craft).', 'error'); return; }
      const version = nextPackageVersion(latest.current.editorialItems);
      const summary = packageSummary(pkg, to.length, new Date().toISOString());
      const ok = await confirm({
        title: `Send to ${to.length} ${to.length === 1 ? 'person' : 'people'}?`,
        message: `${to.map((r) => `${r.name} (${r.craft})`).join(', ')} get Package v${version}: a notification with what is ready and what is not, linked to this package.${pkg.ready ? '' : ` ${pkg.attention.length} thing${pkg.attention.length === 1 ? ' is' : 's are'} not ready yet; they are told.`}`,
        confirmLabel: 'Send',
      });
      if (!ok) return;
      const current = latest.current.editorialItems;
      const savedVersion = nextPackageVersion(current);
      const record: Entry = { ...packageRecord({ version: savedVersion, summary }), version: `v${savedVersion}`, id: newPackageId(), due: '', notes: '' };
      const saved = await latest.current.onSaveEditorial([...current, record]);
      if (!saved) { toast('Could not log the package. Nothing was sent. Try again.', 'error'); return; }
      const m = handoffMessage(pkg, project.title, undefined, savedVersion);
      let sent = 0;
      let failed = 0;
      for (const r of to) {
        const err = await notify(r.user_id, { type: 'crew', title: m.title, body: m.body, link: `/studio?project=${project.id}&tab=post&view=editorial` }, userId);
        if (err) failed++; else sent++;
      }
      if (sent === 0) {
        // Nobody was reached: un-log the package so an unsent send does not read as sent (deep review #1911 P3).
        await latest.current.onSaveEditorial(latest.current.editorialItems.filter((i) => i.id !== record.id));
        toast(`Could not reach anyone. Package v${savedVersion} was not sent and has been removed from the list; try again.`, 'error');
        return;
      }
      toast(failed ? `Sent to ${sent}; could not reach ${failed}. Package v${savedVersion} is logged; try again for the rest.` : `Sent to ${sent} ${sent === 1 ? 'person' : 'people'}. Package v${savedVersion} logged.`, failed ? 'error' : 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not send the package. Try again.', 'error');
    } finally { setSending(false); }
  };

  return (
    <>
    <section className={s.panel} style={{ padding: 12 }} aria-labelledby="ed-package">
      <div className={s.row} style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <h3 id="ed-package" className={s.panelTitle} style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 6 }}><PackageCheck size={14} aria-hidden /> Package for the editor</h3>
        <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 6 }}>
          {pkg.scenes.length > 0 && <Button type="button" variant="quiet" size="sm" onClick={() => void send()} disabled={sending} aria-label="Send to editor: the package"><Send size={12} aria-hidden /> Send to editor</Button>}
          <PrintButton label="the editor's package" build={doc} />
        </span>
      </div>

      {pkg.scenes.length === 0 ? (
        <p className={s.hint} style={{ marginTop: 8 }}>Nothing has been logged on set yet. Takes (Script supervisor), camera reports and sound reports show up here, scene by scene, as the crew log them.</p>
      ) : (
        <>
          <p role="status" className={s.hint} style={{ margin: '8px 0', color: pkg.ready ? undefined : 'var(--warn)' }}>
            {pkg.ready ? 'Everything logged is ready for editorial.' : `${pkg.attention.length} thing${pkg.attention.length === 1 ? '' : 's'} the editor cannot use yet.`}
          </p>
          {pkg.attention.length > 0 && <ul aria-label="Not ready" style={{ margin: '0 0 8px', paddingLeft: 16 }}>{pkg.attention.map((a) => <li key={a} className={s.hint} style={{ color: 'var(--warn)' }}>{a}</li>)}</ul>}
          <ul aria-label="Scenes in the package" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
            {pkg.scenes.map((sc) => (
              <li key={sc.scene_id}>
                <strong>Scene {sceneLabel(sc)}{sc.heading ? ` · ${sc.heading}` : ''}</strong>
                <span className={s.hint}> · {sc.takes} take{sc.takes === 1 ? '' : 's'} · {sc.soundReports} sound · {sc.cameraReports} camera{sc.soundReports && sc.roomTone ? ' · room tone' : ''}{sc.wildTrack ? ' · wild track' : ''}</span>
                <ul style={{ listStyle: 'none', margin: '2px 0 0', padding: 0 }}>
                  {sc.shots.map((sh) => {
                    const span = sh.selected?.from_line ? takeSpan(sh.selected, 99999) : null;
                    return (
                      <li key={sh.shot_id ?? 'none'} className={s.hint}>
                        {sh.shot}: {sh.selected ? <>use take {sh.selected.take}{sh.selected.slate ? ` (${sh.selected.slate})` : ''}{span ? ` · lines ${span.from === span.to ? span.from : `${span.from}–${span.to}`}` : ''}</> : <span style={{ color: 'var(--warn)' }}>none selected</span>}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>
          <p className={s.hint} style={{ marginTop: 8 }}>Cards: {pkg.offloads.total} logged · {pkg.offloads.verified} verified · {pkg.offloads.archived} archived{pkg.offloads.pending.length ? ` · not verified: ${pkg.offloads.pending.join(', ')}` : ''}</p>
        </>
      )}
    </section>
    {/* One hook per record kind on this page: a second subscription to the same channel would fail, so the takes are passed down. */}
    <AssemblyList takes={takes} />
    </>
  );
}
