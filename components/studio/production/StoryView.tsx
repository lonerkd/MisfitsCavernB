'use client';

import React, { useState } from 'react';
import EmptyState from '@/components/ui/EmptyState';
import { StageHint } from '@/components/progress/StageHint';
import { BookOpen, Plus } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { useProject } from '@/lib/os';
import { logActivity } from '@/lib/supabase/activity';
import { createProjectBeat, deleteProjectBeat, restoreProjectBeat, updateProjectBeat } from '@/lib/supabase/studio';
import { useProjectScenes } from '@/lib/studio';
import { sceneLabel } from '@/lib/studio/scene-label';
import { Select } from '@/components/ui/Select';
import { pushUndo, undoOrigin } from '@/lib/os/undo';
import { pushBeatToScript } from '@/lib/scriptos/beats';
import { BeatCard } from '../CrewBoards';
import { useStudio } from '../StudioContext';
import s from '../studio.module.css';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { ToolHeader } from '../ToolHeader';

/** The beat board header's line of counts ("4 beats · 3 tied to a scene"). */
export function beatSummary(beats: ReadonlyArray<{ linked_scene_id?: string | null }>): string {
  if (!beats.length) return 'No beats yet';
  const tied = beats.filter((b) => b.linked_scene_id).length;
  return `${beats.length} beat${beats.length === 1 ? '' : 's'} · ${tied === beats.length ? 'every one' : tied === 0 ? 'none' : tied} tied to a scene`;
}

/** The story outline (beats). The character bible is its own Story section now; this keeps only the door to it. */
export function StoryView({ onOpenCharacters }: { onOpenCharacters?: () => void }) {
  const { project, userId } = useStudio();
  const { refreshProject } = useProject();
  const { toast } = useToast();
  const confirm = useConfirm();
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [busy, setBusy] = useState(false);
  const beats = project.beats ?? [];
  const scenes = useProjectScenes(project.id);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    try {
      await createProjectBeat({ project_id: project.id, title: title.trim(), content: content.trim(), created_by: userId, order_index: beats.length });
      logActivity(`added the beat "${title.trim()}"`, 'project', project.id);
      await refreshProject(project.id);
      setTitle(''); setContent(''); setAdding(false);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not add the beat', 'error');
    } finally {
      setBusy(false);
    }
  };

  // Adds the beat to the end of the project's script (a section + synopsis
  // the writer turns into scenes); safe with the script open elsewhere.
  const [pushing, setPushing] = useState<string | null>(null);
  const push = async (beat: { id: string; title: string | null; content: string | null }) => {
    if (pushing) return;
    setPushing(beat.id);
    try {
      await pushBeatToScript(beat, { id: project.id, title: project.title, project_type: project.project_type, settings: project.settings ?? undefined }, userId);
      logActivity(`added the beat "${beat.title ?? 'Untitled'}" to the script`, 'project', project.id);
      await refreshProject(project.id);
      toast('Added to the end of the script', 'success');
    } catch (err) {
      toast((err as { message?: string })?.message || 'Could not add it to the script', 'error');
    } finally {
      setPushing(null);
    }
  };

  // A beat names the scene it became: the link is the scene's id, so a renumbered scene still reads right.
  const [linking, setLinking] = useState<string | null>(null);
  const linkScene = async (beatId: string, sceneId: string) => {
    if (linking) return;
    setLinking(beatId);
    try {
      await updateProjectBeat(beatId, { linked_scene_id: sceneId || null });
      await refreshProject(project.id);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not link the scene', 'error');
    } finally {
      setLinking(null);
    }
  };

  const remove = async (id: string) => {
    if (!(await confirm({ title: 'Delete this beat?', message: 'It will be removed for everyone on the project. Ctrl/⌘ Z brings it back.', confirmLabel: 'Delete', danger: true }))) return;
    const beat = beats.find((b) => b.id === id);
    const origin = undoOrigin();
    try {
      await deleteProjectBeat(id);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete', 'error');
      return;
    }
    // The delete worked: the inverse is registered before the view refreshes, so a failed refresh cannot lose it.
    if (beat) pushUndo(`Deleted the beat “${beat.title}”`, async () => { await restoreProjectBeat({ ...beat, project_id: project.id }); await refreshProject(project.id); }, origin, undefined, async () => { await deleteProjectBeat(beat.id); await refreshProject(project.id); });
    try {
      await refreshProject(project.id);
    } catch (err) {
      toast(err instanceof Error ? `Deleted, but the list could not refresh: ${err.message}` : 'Deleted, but the list could not refresh.', 'error');
    }
  };

  return (
    <div className={s.stack} style={{ gap: 32 }}>
      <div>
        <ToolHeader icon={<BookOpen size={16} />} title="Beat board" purpose="The story in beats, each one tied to the scene that plays it."
          summary={beatSummary(beats)}
          actions={<Button type="button" variant="quiet" size="sm" leftIcon={<Plus aria-hidden />} aria-expanded={adding} onClick={() => setAdding((a) => !a)}>New beat</Button>} />
        {adding && (
          <form onSubmit={add} className={s.panel} style={{ marginBottom: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label className={s.srOnly} htmlFor="beat-title">Beat title</label>
            <Input id="beat-title" autoFocus size="sm" placeholder="Beat title — e.g. “The match goes out”" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
            <label className={s.srOnly} htmlFor="beat-content">What happens</label>
            <Textarea id="beat-content"  placeholder="What happens in this beat?" value={content} onChange={(e) => setContent(e.target.value)} />
            <div className={s.row}>
              <Button type="submit" variant="primary" size="sm" disabled={busy || !title.trim()}>{busy ? 'Adding…' : 'Add beat'}</Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setAdding(false)}>Cancel</Button>
            </div>
          </form>
        )}
        {beats.length ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
            {beats.map((beat, i) => (
              <div key={beat.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <BeatCard beat={beat} index={i} onDelete={remove} onPush={push} pushing={pushing === beat.id} />
                <Select
                  size="sm"
                  aria-label={`Scene for the beat ${beat.title ?? 'Untitled'}`}
                  value={beat.linked_scene_id ?? ''}
                  disabled={linking === beat.id || (scenes.status === 'loading' && scenes.rows.length === 0)}
                  onChange={(e) => void linkScene(beat.id, e.target.value)}
                >
                  <option value="">No scene yet</option>
                  {scenes.rows.map((sc) => <option key={sc.id} value={sc.id}>{`Scene ${sceneLabel(sc)} · ${sc.heading ?? ''}`.trim()}</option>)}
                </Select>
              </div>
            ))}
          </div>
        ) : (
          <><EmptyState icon={<BookOpen size={26} />} title="No beats yet" subtitle="Break the story into beats." /><StageHint surface="story" /></>
        )}
      </div>
      {onOpenCharacters && (
        <Card onClick={onOpenCharacters} style={{ padding: 16 }}>
          <span style={{ display: 'block', fontWeight: 600 }}>Characters</span>
          <span className={s.hint} style={{ display: 'block', marginTop: 4 }}>
            The character bible — everyone who speaks, their arcs, looks and relationships — has its own place beside Scenes and World.
          </span>
        </Card>
      )}
    </div>
  );
}
