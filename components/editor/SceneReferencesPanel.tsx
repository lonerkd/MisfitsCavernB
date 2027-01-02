'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, ImagePlus, X } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { pushUndo, undoOrigin } from '@/lib/os/undo';
import { CARD_COLORS } from '@/lib/scriptos/sceneVisuals';
import { studio, useProjectMedia, useSceneMedia, useSignedUrls, mediaSrc, sceneMediaKey, type Media, type SceneRow, type SyncState } from '@/lib/studio';
import { MediaPicker } from '@/components/studio/media/MediaPicker';
import { MediaThumbVisual } from '@/components/studio/media/MediaThumb';
import { MediaViewer } from '@/components/studio/media/MediaViewer';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';

const label: React.CSSProperties = { fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)', marginBottom: 8 };
// Names for CARD_COLORS, by index — a swatch a person can say out loud.
const COLOUR_NAMES = ['Ember', 'Sky', 'Verdant', 'Rose', 'Amber', 'Violet', 'Tangerine', 'Lagoon'];
const colourName = (c: string | null) => (c ? COLOUR_NAMES[CARD_COLORS.indexOf(c)] : undefined);
const hint: React.CSSProperties = { fontFamily: 'var(--mono)', fontSize: 11, lineHeight: 1.6, color: 'var(--fg-muted)' };

/**
 * The current scene's visual references, note and colour — the same data the
 * Studio shows, live. Add from the project library, or upload on the spot.
 */
export function SceneReferencesPanel({
  projectId, userId, sceneNumber, sceneLabel, heading, row, note, color, onNote, onTag, syncState,
}: {
  projectId: string | null;
  userId: string | null;
  sceneNumber: number | null;
  /** What the script calls the scene (its locked number, `12A`); the position when it has none. */
  sceneLabel?: string | null;
  heading: string | null;
  row: SceneRow | null;
  note: string;
  color: string | null;
  onNote: (note: string) => Promise<boolean>;
  onTag: (color: string) => Promise<boolean>;
  syncState: SyncState;
}) {
  const { toast } = useToast();
  const media = useProjectMedia(projectId);
  const links = useSceneMedia(projectId);
  const [picking, setPicking] = useState(false);
  const [viewing, setViewing] = useState<Media | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [noteSave, setNoteSave] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  const [tagSave, setTagSave] = useState<'idle' | 'saving' | 'failed'>('idle');

  const refs = useMemo(() => {
    if (!row) return [];
    const byId = new Map(media.rows.map((m) => [m.id, m]));
    return links.rows.filter((l) => l.scene_id === row.id).map((l) => byId.get(l.media_id)).filter(Boolean) as Media[];
  }, [row, links.rows, media.rows]);
  const signed = useSignedUrls([...refs.map((m) => m.storage_path), viewing?.storage_path]);

  if (!projectId || !userId) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={label}>Scene references</div>
        <p style={hint}>References live in a project’s library, shared with its crew. Open this script from a project to attach photos, clips and notes to its scenes.</p>
        <Link href="/projects" style={{ ...hint, color: 'var(--accent)', textDecoration: 'none' }}>Your projects →</Link>
      </div>
    );
  }
  if (sceneNumber === null) {
    return <p style={hint}>Put the cursor in a scene (a heading like INT. KITCHEN - NIGHT) to see its references.</p>;
  }

  const unlink = async (m: Media) => {
    if (!row) return;
    const origin = undoOrigin();
    const sceneId = row.id;
    try {
      await studio.unlinkMedia(sceneId, m.id);
      links.removeLocal(sceneMediaKey({ scene_id: sceneId, media_id: m.id }));
      if (projectId && userId) pushUndo(`Unlinked “${m.title || 'a reference'}” from the scene`, async () => { links.upsertLocal(await studio.linkMedia(projectId, userId, sceneId, m.id)); }, origin, undefined, async () => { await studio.unlinkMedia(sceneId, m.id); links.removeLocal(sceneMediaKey({ scene_id: sceneId, media_id: m.id })); });
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not unlink', 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <div style={label}>Scene {sceneLabel ?? sceneNumber}</div>
        <div style={{ fontFamily: 'var(--mono)', fontSize: 12, fontWeight: 600, color: 'var(--fg)', textTransform: 'var(--caps)', lineHeight: 1.4 }}>{heading}</div>
        {!row && (
          <div style={{ ...hint, marginTop: 6 }}>{syncState === 'error' ? 'Couldn’t save the scene list — check your connection.' : 'Saving this scene…'}</div>
        )}
      </div>

      <div>
        <div style={label}>References</div>
        <div className="mc-rail-grid">
          {refs.map((m) => (
            <div key={m.id} style={{ position: 'relative', aspectRatio: '16 / 10', borderRadius: 8, overflow: 'hidden', border: '1px solid rgba(var(--fg-rgb), 0.12)', background: 'var(--sunken)' }}>
              <button type="button" onClick={() => setViewing(m)} title={m.title} aria-label={`Open ${m.title || 'reference'}`} style={{ width: '100%', height: '100%', padding: 0, border: 0, background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--fg-dim)' }}>
                <MediaThumbVisual media={m} src={mediaSrc(m, signed)} />
              </button>
              <button type="button" onClick={() => void unlink(m)} aria-label={`Unlink ${m.title || 'reference'}`} style={{ position: 'absolute', top: 4, right: 4, width: 20, height: 20, borderRadius: '50%', border: 0, background: 'rgba(var(--scrim-rgb), 0.7)', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <X size={12} />
              </button>
            </div>
          ))}
          <button
            type="button"
            disabled={!row}
            onClick={() => setPicking(true)}
            style={{ aspectRatio: '16 / 10', borderRadius: 8, border: '1px dashed rgba(99,102,241,0.45)', background: 'transparent', color: 'var(--violet)', cursor: row ? 'pointer' : 'not-allowed', opacity: row ? 1 : 0.5, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)' }}
          >
            <ImagePlus size={16} /> Add
          </button>
        </div>
      </div>

      <div>
        <div style={{ ...label, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span>Note</span>
          <span role="status" style={{ textTransform: 'none', letterSpacing: 0, color: noteSave === 'failed' ? 'var(--danger)' : 'var(--fg-dim)' }}>
            {draft !== null && draft !== note ? 'Unsaved' : noteSave === 'saving' ? 'Saving…' : noteSave === 'saved' ? 'Saved' : noteSave === 'failed' ? 'Couldn’t save' : ''}
          </span>
        </div>
        <textarea
          value={draft ?? note}
          disabled={!row}
          placeholder="What this scene needs — tone, intent, what the references are for"
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            if (draft === null) return;
            const value = draft;
            setDraft(null);
            if (value === note) return;
            setNoteSave('saving');
            void onNote(value).then((ok) => setNoteSave(ok ? 'saved' : 'failed'));
          }}
          rows={3}
          style={{ width: '100%', resize: 'vertical', background: 'var(--sunken)', border: '1px solid rgba(var(--fg-rgb), 0.12)', borderRadius: 8, padding: '8px 10px', color: 'var(--fg)', fontFamily: 'var(--mono)', fontSize: 11, lineHeight: 1.5, outline: 'none' }}
        />
      </div>

      <div>
        <div style={{ ...label, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span>Colour</span>
          <span role="status" style={{ textTransform: 'none', letterSpacing: 0, color: tagSave === 'failed' ? 'var(--danger)' : 'var(--fg-dim)' }}>
            {tagSave === 'saving' ? 'Saving…' : tagSave === 'failed' ? 'Couldn’t save' : color ? `${colourName(color) ?? 'Tagged'} — tap again to clear` : ''}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {CARD_COLORS.map((c, ci) => (
            <Button key={c} type="button" variant="ghost" size="sm" disabled={!row} aria-label={`Colour ${COLOUR_NAMES[ci] ?? c}`} aria-pressed={color === c} title={COLOUR_NAMES[ci] ?? c}
              onClick={() => { setTagSave('saving'); void onTag(c).then((ok) => setTagSave(ok ? 'idle' : 'failed')); }}
              style={{ width: 28, height: 28, minHeight: 28, borderRadius: '50%', background: c, padding: 0, border: color === c ? '3px solid var(--fg)' : '3px solid transparent', boxShadow: color === c ? '0 0 0 1px rgba(var(--fg-rgb), 0.4)' : undefined }} />
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <Link href={`/studio?tab=library&section=find&scene=${sceneNumber}`} style={{ ...hint, color: 'var(--violet)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <ExternalLink size={12} /> Find references for scene {sceneLabel ?? sceneNumber} — stills, clips, films, music
        </Link>
        <Link href="/studio?tab=story&section=scenes" style={{ ...hint, color: 'var(--violet)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <ExternalLink size={12} /> All scenes in the Studio
        </Link>
      </div>

      {picking && row && (
        <MediaPicker
          title={`References for scene ${sceneLabel ?? sceneNumber}`}
          projectId={projectId}
          userId={userId}
          media={media}
          excludeIds={new Set(refs.map((m) => m.id))}
          onPick={async (ids) => {
            for (const id of ids) links.upsertLocal(await studio.linkMedia(projectId, userId, row.id, id));
          }}
          onClose={() => setPicking(false)}
        />
      )}
      {viewing && (
        <Modal title={viewing.title || 'Reference'} size="lg" onClose={() => setViewing(null)}>
          <MediaViewer media={viewing} src={mediaSrc(viewing, signed)} />
          {viewing.notes && <p style={{ ...hint, marginTop: 12 }}>{viewing.notes}</p>}
        </Modal>
      )}
    </div>
  );
}
