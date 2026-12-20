'use client';

// In Find: what this project already has that the search is about, above the Spotify results, so a track already saved (and the scene
// it is tagged to) is found before another is added. Plays in place, and a saved song is tagged to a scene in place (S3):
// one conditional write (`moveAudioRefScene`), so it never overwrites a newer tag.
import { useEffect, useMemo, useState } from 'react';
import { Play } from 'lucide-react';
import { useSpotify } from '@/lib/os/SpotifyContext';
import { buildLibrary, matchesQuery } from '@/lib/audio/library';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { moveAudioRefScene, listAudioRefs, listProjectSfx, listSceneChoices, type AudioReference, type SfxAsset } from '@/lib/supabase/audio';

export function ProjectMatches({ projectId, query }: { projectId: string; query: string }) {
  const { playUri } = useSpotify();
  const [data, setData] = useState<{ projectId: string; refs: AudioReference[]; sfx: SfxAsset[]; scenes: { id: string; label: string }[] } | null>(null);
  useEffect(() => {
    let live = true;
    Promise.all([listAudioRefs(projectId), listProjectSfx(projectId), listSceneChoices(projectId)])
      .then(([refs, sfx, scenes]) => { if (live) setData({ projectId, refs, sfx, scenes }); })
      .catch(() => { if (live) setData({ projectId, refs: [], sfx: [], scenes: [] }); }); // the Library tab says when the read fails
    return () => { live = false; };
  }, [projectId]);
  const { toast } = useToast();
  const tagTo = async (refId: string, from: string | null, to: string | null) => {
    try {
      if (!(await moveAudioRefScene(refId, from, to))) { toast('Someone changed this track’s scene first — reload to see it', 'error'); return; }
      setData((d) => (d ? { ...d, refs: d.refs.map((r) => (r.id === refId ? { ...r, for_scene: to } : r)) } : d));
      toast(to ? 'Tagged to the scene' : 'Taken off its scene', 'success');
    } catch (e) {
      toast(`Could not tag: ${e instanceof Error ? e.message : String(e)}`, 'error');
    }
  };
  const ready = data && data.projectId === projectId ? data : null;
  const found = useMemo(() => (ready ? matchesQuery(buildLibrary(ready.refs, ready.sfx), query).filter((i) => i.kind === 'song').slice(0, 6) : []), [ready, query]);
  if (!found.length) return null;
  return (
    <section aria-label="Already in this project" className="mb-6 rounded-xl border border-[rgba(var(--ink-rgb),0.1)] p-3" data-testid="project-matches">
      <h3 className="mc-title text-sm mb-2">Already in this project</h3>
      <ul className="space-y-1">
        {found.map((i) => {
          const scene = i.sceneId ? ready?.scenes.find((s) => s.id === i.sceneId)?.label : null;
          return (
            <li key={i.key} className="flex items-center gap-3 min-h-[44px]">
              <button type="button" aria-label={`Play ${i.title}`} onClick={() => playUri(i.uri)} className="w-11 h-11 shrink-0 rounded-full bg-[rgba(var(--ink-rgb),0.05)] flex items-center justify-center"><Play size={16} /></button>
              <span className="min-w-0">
                <span className="mc-title text-sm block truncate">{i.title}</span>
                <span className="mc-text text-xs text-[var(--fg-dim)] block truncate">{[i.subtitle, scene ? `in ${scene}` : 'not in a scene yet', ...i.tags].filter(Boolean).join(' · ')}</span>
              </span>
              {i.refId && ready && ready.scenes.length > 0 && (
                <Select size="lg" aria-label={`Tag ${i.title} to a scene`} value={i.sceneId ?? ''} onChange={(e) => void tagTo(i.refId!, i.sceneId, e.target.value || null)} className="ml-auto max-w-[45%]">
                  <option value="">No scene</option>
                  {ready.scenes.map((sc) => <option key={sc.id} value={sc.id}>{sc.label}</option>)}
                </Select>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
