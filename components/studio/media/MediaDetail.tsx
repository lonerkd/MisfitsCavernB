'use client';

import { useMemo, useState } from 'react';
import { ExternalLink, Globe, Trash2, X } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { ReportButton } from '@/components/ui/ReportButton';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { studio, useSignedUrls, mediaSrc, MEDIA_BUCKET, type Media } from '@/lib/studio';
import { undoableDelete } from '@/lib/os/undo-rows';
import { useStudio } from '../StudioContext';
import { Toggle, cx } from '../ui';
import { Modal } from '@/components/ui/Modal';
import { useCanShape } from '@/lib/brief';
import { MediaViewer } from './MediaViewer';
import { MediaVersions } from './MediaVersions';
import { TranscriptPanel } from './TranscriptPanel';
import { kindLabel } from './MediaThumb';
import s from '../studio.module.css';
import { sceneLabel } from '@/lib/studio/scene-label';

function formatBytes(n: number | null) {
  if (!n) return null;
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

type Field = 'title' | 'board' | 'notes';

/** Everything about one library item: preview, details, scene links, publishing. */
export function MediaDetail({ mediaId, onClose }: { mediaId: string; onClose: () => void }) {
  const { project, userId, isOwner, media, links, scenes, mediaById, scenesByMedia, openCard } = useStudio();
  const canShape = useCanShape(project.id, isOwner);
  // Approving a version is the owner's alone (3.91, owner decision 2026-12-26: the owner reviews first).
  const canApprove = isOwner;
  const { toast } = useToast();
  const confirm = useConfirm();
  const item = mediaById.get(mediaId);
  const signed = useSignedUrls([item?.storage_path]);

  // A field shows the live item (teammates' edits arrive as they happen)
  // except while it's being edited here, when it shows the draft.
  const [drafts, setDrafts] = useState<Partial<Record<Field, string>>>({});
  const title = drafts.title ?? item?.title ?? '';
  const board = drafts.board ?? item?.board ?? '';
  const notes = drafts.notes ?? item?.notes ?? '';
  const edit = (field: Field, value: string) => setDrafts((d) => ({ ...d, [field]: value }));
  /** Drops a field's draft once its save is done — unless it's being edited again. */
  const settle = (field: Field) => {
    if (document.activeElement?.getAttribute('name') === field) return;
    setDrafts(({ [field]: _done, ...rest }) => rest);
  };
  const [saving, setSaving] = useState(false);
  const [linkTo, setLinkTo] = useState('');
  const [player, setPlayer] = useState<HTMLMediaElement | null>(null);


  const boards = useMemo(() => Array.from(new Set(media.rows.map((m) => m.board).filter(Boolean) as string[])).sort(), [media.rows]);
  const linkedSceneIds = scenesByMedia.get(mediaId) ?? [];
  const sceneById = useMemo(() => new Map(scenes.rows.map((sc) => [sc.id, sc])), [scenes.rows]);
  const linkable = scenes.rows.filter((sc) => !linkedSceneIds.includes(sc.id));

  if (!item) {
    return (
      <Modal title="Item removed" onClose={onClose}>
        <p className={s.hint}>This item was deleted — possibly by a teammate.</p>
      </Modal>
    );
  }

  const save = async (patch: Partial<Pick<Media, 'title' | 'notes' | 'board' | 'shared' | 'lifecycle'>>) => {
    setSaving(true);
    try {
      media.upsertLocal(await studio.updateMedia(item.id, patch));
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save', 'error');
      setDrafts({});
    } finally {
      setSaving(false);
    }
  };

  const link = async (sceneId: string) => {
    if (!sceneId) return;
    try {
      links.upsertLocal(await studio.linkMedia(project.id, userId, sceneId, item.id));
      setLinkTo('');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not link', 'error');
    }
  };

  const unlink = async (sceneId: string) => {
    try {
      await studio.unlinkMedia(sceneId, item.id);
      links.removeLocal(`${sceneId}:${item.id}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not unlink', 'error');
    }
  };

  const canDelete = isOwner || item.created_by === userId;
  const remove = async () => {
    const n = linkedSceneIds.length;
    const ok = await confirm({
      title: 'Delete from library?',
      message: `${n ? `“${item.title || 'Untitled'}” is linked to ${n} scene${n === 1 ? '' : 's'}; those links go too.` : `“${item.title || 'Untitled'}” will be removed for everyone on the project.`} Ctrl/⌘ Z brings it back, with its links, while you stay in this session.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await undoableDelete({
        label: `Deleted “${item.title || 'Untitled'}” from the library`,
        sources: [
          { table: 'media', column: 'id', value: item.id },
          { table: 'scene_media', column: 'media_id', value: item.id, orderBy: 'created_at' },
          { table: 'character_media', column: 'media_id', value: item.id, orderBy: 'created_at' },
          { table: 'casting_candidate_photos', column: 'media_id', value: item.id, orderBy: 'created_at' },
          { table: 'mood_board_items', column: 'media_id', value: item.id },
          { table: 'post_cuts', column: 'media_id', value: item.id },
          { table: 'post_notes', column: 'cut_id', fromTable: 'post_cuts', defer: ['resolved_at', 'resolved_by'] },
          { table: 'transcript_lines', column: 'media_id', value: item.id },
          { table: 'expenses', column: 'receipt_media_id', value: item.id, relink: true },
          { table: 'post_items', column: 'asset_media_id', value: item.id, relink: true },
          { table: 'scene_states', column: 'media_id', value: item.id, relink: true },
          { table: 'set_log', column: 'media_id', value: item.id, relink: true },
          { table: 'shots', column: 'frame_media_id', value: item.id, relink: true },
        ],
        // The stored file stays until Undo is let go of, so a restored item still plays.
        file: item.storage_path ? { bucket: MEDIA_BUCKET, path: item.storage_path, table: 'media', id: item.id } : undefined,
        remove: () => studio.deleteMedia(item, { keepFile: true }),
        after: () => Promise.all([media.reload(), links.reload()]),
        redoAfter: () => { media.removeLocal(item.id); return links.reload(); },
      });
      media.removeLocal(item.id);
      toast('Deleted', 'success');
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not delete', 'error');
    }
  };

  const src = mediaSrc(item, signed);
  const details = [kindLabel(item.kind), formatBytes(item.size_bytes), item.width && item.height ? `${item.width}×${item.height}` : null, item.duration_seconds ? `${Math.round(item.duration_seconds)}s` : null].filter(Boolean).join(' · ');

  return (
    <Modal
      title={item.title || 'Untitled'}
      size="lg"
      onClose={onClose}
      actions={
        <>
          {saving && <span className={cx(s.hint)} aria-live="polite">Saving…</span>}
          <Button type="button" variant="quiet" size="sm" onClick={() => { onClose(); openCard(item.id); }}>Card</Button>
          {src && (
            <a className={cx(s.btn, s.small)} href={src} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={12} /> Open original
            </a>
          )}
        </>
      }
    >
      <div className={s.detail}>
        <div className={s.stack}>
          <MediaViewer media={item} src={src} playerRef={setPlayer} />
          <div className={s.hint}>{details}</div>
          {(item.kind === 'video' || item.kind === 'audio') && <TranscriptPanel item={item} player={player} />}
        </div>

        <div className={s.stack}>
          <label className={s.field}>
            <span className={s.label}>Title</span>
            <Input name="title" value={title} maxLength={200} onChange={(e) => edit('title', e.target.value)} onBlur={() => { if (title.trim() !== item.title) void save({ title }).then(() => settle('title')); else settle('title'); }} />
          </label>
          <label className={s.field}>
            <span className={s.label}>Board</span>
            <Input name="board" value={board} maxLength={60} placeholder="e.g. Lighting, Wardrobe, Locations" list="studio-boards" onChange={(e) => edit('board', e.target.value)} onBlur={() => { if ((board.trim() || null) !== item.board) void save({ board }).then(() => settle('board')); else settle('board'); }} />
            <datalist id="studio-boards">{boards.map((b) => <option key={b} value={b} />)}</datalist>
          </label>
          <label className={s.field}>
            <span className={s.label}>{item.kind === 'note' ? 'The note · team only' : 'Notes · team only'}</span>
            <Textarea name="notes" value={notes} maxLength={5000} rows={item.kind === 'note' ? 8 : undefined} placeholder={item.kind === 'note' ? 'A line, an idea, what someone said' : 'Why this reference — what to take from it'} onChange={(e) => edit('notes', e.target.value)} onBlur={() => { if ((notes || null) !== (item.notes || null)) void save({ notes: notes || null }).then(() => settle('notes')); else settle('notes'); }} />
          </label>

          <div className={s.divider} />

          <div>
            <span className={s.label}>Linked scenes</span>
            <div className={s.linkedList}>
              {linkedSceneIds.length === 0 && <span className={s.hint}>Not linked to any scene yet.</span>}
              {linkedSceneIds.map((sid) => {
                const sc = sceneById.get(sid);
                return (
                  <div key={sid} className={s.linkedItem}>
                    <span>{sc ? `${sceneLabel(sc)}. ${sc.heading ?? sc.title}` : 'A scene in another script'}</span>
                    <Button type="button" variant="icon" size="sm" onClick={() => unlink(sid)} aria-label="Unlink from scene"><X size={14} /></Button>
                  </div>
                );
              })}
            </div>
            {linkable.length > 0 && (
              <div className={s.row} style={{ marginTop: 8 }}>
                <Select value={linkTo} onChange={(e) => { setLinkTo(e.target.value); void link(e.target.value); }} aria-label="Link to a scene">
                  <option value="">Link to a scene…</option>
                  {linkable.map((sc) => <option key={sc.id} value={sc.id}>{sceneLabel(sc)}. {sc.heading ?? sc.title}</option>)}
                </Select>
              </div>
            )}
          </div>

          {item.kind !== 'note' && (
            <>
              <div className={s.divider} />
              <div className={s.row} style={{ justifyContent: 'space-between' }}>
                <div>
                  <div className={s.optionName}><Globe size={14} /> Include in share link</div>
                  <div className={s.hint}>{item.lifecycle === 'archived' ? 'Archived items are not shared. Restore it first.' : isOwner ? 'Viewers of your share link see this item (never the notes).' : 'Only the project owner decides what is shared.'}</div>
                </div>
                 <Toggle on={item.shared} disabled={!isOwner || item.lifecycle === 'archived'} label="Include in share link" onChange={(next) => void save({ shared: next })} />
              </div>
            </>
          )}

          {canShape && (
            <>
              <div className={s.divider} />
              <div className={s.row} style={{ justifyContent: 'space-between' }}>
                <div>
                  <div className={s.optionName}>{item.lifecycle === 'archived' ? 'Archived' : 'Archive'}</div>
                  <div className={s.hint}>{item.lifecycle === 'archived' ? 'Kept, hidden from the library until shown. Restore it to bring it back.' : 'Keeps it, hides it from the library and takes it off the share link. You can restore it.'}</div>
                </div>
                <Button type="button" variant="quiet" size="sm" disabled={saving}
                  onClick={() => void save(item.lifecycle === 'archived' ? { lifecycle: 'working' } : { lifecycle: 'archived', shared: false })}>
                  {item.lifecycle === 'archived' ? 'Restore' : 'Archive'}
                </Button>
              </div>
            </>
          )}

          <div className={s.divider} />
          <MediaVersions mediaId={item.id} canShape={canShape} canApprove={canApprove} />

          {item.created_by && item.created_by !== userId && (
            <>
              <div className={s.divider} />
              <div className={s.row} style={{ justifyContent: 'space-between' }}>
                <div className={s.hint}>Something wrong with this item? Tell the admins.</div>
                <ReportButton kind="media" targetId={item.id} />
              </div>
            </>
          )}

          {canDelete && (
            <>
              <div className={s.divider} />
              <Button type="button" variant="danger" size="sm" onClick={remove}><Trash2 size={12} /> Delete from library</Button>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
