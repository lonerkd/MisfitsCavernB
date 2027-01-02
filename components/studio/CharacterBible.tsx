'use client';

import React, { useMemo, useState } from 'react';
import { lazyPanel } from '@/components/ui/lazyPanel';
import { Pencil, Plus, Users } from 'lucide-react';
import { SearchField } from '@/components/ui/SearchField';
import { useToast } from '@/components/ui/Toast';
import { studio, useCharacterMedia, useCharacters, useSignedUrls, mediaSrc, characterMediaKey, type Media } from '@/lib/studio';
import { sceneLabel } from '@/lib/studio/scene-label';
import { CastingCallLinks, LinkedRecords, useLinkedRecordCounts, useOpenCastingCalls } from './production/LinkedRecords';
import { useStudio } from './StudioContext';
import { StageHint } from '@/components/progress/StageHint';
import { useRecordFind } from './toolFind';
import { useScriptCharacters, type ScriptCharacter } from './production/useScriptCharacters';
import { weightsByName } from '@/lib/characters/weight';
import { wardrobeOf } from '@/lib/characters/wardrobe';
import { useBreakdown } from '@/lib/breakdown';
import { MediaThumbVisual } from './media/MediaThumb';
import { MediaPicker } from './media/MediaPicker';
import { MediaDetail } from './media/MediaDetail';
import { pushUndo, undoOrigin } from '@/lib/os/undo';
import { cx } from './ui';
import { characterAnchor, hashWithPrefix } from '@/lib/os/anchors';
import { useArriveAtAnchor } from '@/lib/hooks/useArriveAtAnchor';
import { CharacterCardDetail, useCharacterDepth } from '@/components/characters/CharacterCardDetail';
import { useCanShape } from '@/lib/brief';
import { CharacterCompare } from '@/components/characters/CharacterCompare';
import { checkCharacters, warningsFor } from '@/lib/scriptos/character-checks';
import { Button } from '@/components/ui/Button';
import { VerticalFadeScroller } from '@/components/ui/fades';
import s from './studio.module.css';
import { LoadingText, SkeletonList } from '@/components/ui/Skeleton';
import { useLoadingHold } from '@/components/ui/useLoadingHold';
import { PlainButton } from '@/components/ui/PlainButton';

const CharacterInsights = lazyPanel(() => import('./CharacterInsights').then((m) => m.CharacterInsights), { loading: () => <LoadingText label="Loading what the script says" className={s.hint} /> });

/** What the breakdown says this character wears, with the scenes it is tagged on. Read-only: tag it in the breakdown. */
function Wardrobe({ items }: { items: { id: string; name: string; scenes: string[] }[] }) {
  const [all, setAll] = useState(false);
  if (items.length === 0) return null;
  const shownItems = all ? items : items.slice(0, WARDROBE_SHOWN);
  return (
    <div data-testid="card-wardrobe" className={s.mono} style={{ marginTop: 6, fontSize: 11, color: 'var(--fg-muted)', lineHeight: 1.7 }}>
      <span className={s.dim}>Wardrobe:</span> {shownItems.map((w) => `${w.name} (sc. ${w.scenes.length > SCENES_SHOWN && !all ? `${w.scenes.slice(0, SCENES_SHOWN).join(', ')} +${w.scenes.length - SCENES_SHOWN}` : w.scenes.join(', ')})`).join(' · ')}
      {(items.length > WARDROBE_SHOWN || items.some((w) => w.scenes.length > SCENES_SHOWN)) && (
        <> <Button type="button" variant="ghost" size="sm" aria-expanded={all} onClick={() => setAll((v) => !v)}>{all ? 'Show less' : 'Show all'}</Button></>
      )}
    </div>
  );
}
/** A card shows this much wardrobe and this many scene numbers per item before "Show all". */
const WARDROBE_SHOWN = 3;
const SCENES_SHOWN = 6;

type Draft = { full_name: string; age: string; arc: string; description: string };

/** Character bible for the selected script, with a look-board per character. */
export function CharacterBible() {
  const { project, userId, scriptId, scriptFormat, media, mediaById, isOwner, scenes, sceneLines, castOf } = useStudio();
  // Cards, arcs and relationships take can_shape_project in the database: others read them without controls that would be refused.
  const canShape = useCanShape(project.id, isOwner);
  const { toast } = useToast();
  const { chars, status, ensureRow, save, reading } = useScriptCharacters(scriptId, userId, scriptFormat);
  const waiting = useLoadingHold(status === 'loading');
  // While the placeholder is held, nothing that waits on the data shows under it.
  const shown = waiting ? 'loading' : status;
  // A link to one character (`#character-mara`) opens on that card, even inside the scrolling list of a long cast.
  const [linked] = useState(() => hashWithPrefix('character-'));
  useArriveAtAnchor(linked ?? '', !!linked && shown === 'ready');
  // Character weight (D-4): each card opens with what the script proves
  // about its character — speaking scenes, lines, and their span.
  const weightByName = useMemo(
    () => weightsByName(scenes.rows.map((row) => ({ sceneNumber: row.scene_number, lines: sceneLines.get(row.id) ?? [] }))),
    [scenes.rows, sceneLines],
  );
  const breakdown = useBreakdown(project.id);
  const looks = useCharacterMedia(project.id);
  const depth = useCharacterDepth(project.id);
  // What the rest of the project links to each character by id (BACKLOG 3.79): the role tools' records (costumes, makeup,
  // stills…) and the open casting calls. Those link the project's character, matched to the script's by its name.
  const storyCharacters = useCharacters(project.id);
  const storyIdOf = useMemo(() => new Map(storyCharacters.rows.map((r) => [r.name.trim().toUpperCase(), r.id])), [storyCharacters.rows]);
  const named = useLinkedRecordCounts('character_id');
  const castingCalls = useOpenCastingCalls(project.id);
  const sceneLabels = useMemo(() => new Map(scenes.rows.map((r) => [r.id, sceneLabel(r)])), [scenes.rows]);
  const checks = useMemo(() => checkCharacters(reading.lines, reading.scenes, { rejectedNames: reading.rejectedNames }), [reading]);
  const { shown: shownChars } = useRecordFind(useMemo(() => chars.map((c) => ({ name: c.name, full_name: c.row?.full_name ?? '', age: c.row?.age ?? '', arc: c.row?.arc ?? '', description: c.row?.description ?? '' })), [chars]));
  const shownNames = new Set(shownChars.map((c) => c.name));
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pickFor, setPickFor] = useState<ScriptCharacter | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  // A long cast (77 on the owner's series) is jumped to, not scrolled through:
  // one filter over name, full name, age, arc and description. It narrows the
  // cards only — compare/insights below still read the whole cast.
  const [jump, setJump] = useState('');
  const jumpQ = jump.trim().toLowerCase();
  const visible = chars.filter((c) => shownNames.has(c.name) && (!jumpQ || [c.name, c.row?.full_name, c.row?.age, c.row?.arc, c.row?.description].some((v) => v?.toLowerCase().includes(jumpQ))));

  const looksByChar = useMemo(() => {
    const m = new Map<string, Media[]>();
    for (const l of looks.rows) {
      const item = mediaById.get(l.media_id);
      if (item) m.set(l.character_id, [...(m.get(l.character_id) ?? []), item]);
    }
    return m;
  }, [looks.rows, mediaById]);
  const signed = useSignedUrls(looks.rows.map((l) => mediaById.get(l.media_id)?.storage_path));

  const startEdit = (c: ScriptCharacter) => {
    setEditing(c.name);
    setDraft({ full_name: c.row?.full_name ?? '', age: c.row?.age ?? '', arc: c.row?.arc ?? '', description: c.row?.description ?? '' });
  };

  const commit = async (c: ScriptCharacter) => {
    if (!draft) return;
    try {
      await save(c, { full_name: draft.full_name || null, age: draft.age || null, arc: draft.arc || null, description: draft.description || null });
      toast('Character saved', 'success');
      setEditing(null);
      setDraft(null);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save', 'error');
    }
  };

  const unlink = async (characterId: string, mediaId: string) => {
    const origin = undoOrigin();
    const was = looks.rows.find((l) => l.character_id === characterId && l.media_id === mediaId);
    try {
      await studio.unlinkCharacterMedia(characterId, mediaId);
      looks.removeLocal(characterMediaKey({ character_id: characterId, media_id: mediaId }));
      pushUndo('Took a look off a character', async () => {
        await studio.linkCharacterMedia(project.id, userId, characterId, mediaId, was?.position);
        await looks.reload();
      }, origin, undefined, async () => {
        await studio.unlinkCharacterMedia(characterId, mediaId);
        looks.removeLocal(characterMediaKey({ character_id: characterId, media_id: mediaId }));
      });
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not unlink', 'error');
    }
  };

  return (
    <div className={s.panel}>
      <div className={s.panelTitle}><Users size={14} /> Character bible · {chars.length} <span className={s.dim} style={{ letterSpacing: 'var(--caps-track)', textTransform: 'none' }}>from the screenplay</span></div>
      {shown === 'ready' && chars.length > 8 && (
        <div className={s.row} style={{ marginBottom: 12, flexWrap: 'wrap' }}>
          <SearchField value={jump} onChange={setJump} label="Find a character" placeholder="Jump to a character…" style={{ flex: '1 1 220px', maxWidth: 360 }} />
          <span className={s.hint} role="status">{visible.length} of {chars.length}</span>
        </div>
      )}
      {named.failed && chars.length > 0 && <p className={s.hint} role="alert" style={{ color: 'var(--warn)' }}>Couldn’t read the production records, so the records naming each character are not shown.</p>}
      {shown === 'ready' && chars.length > 0 && visible.length === 0 && <p className={s.hint}>No character matches “{jump.trim()}”.</p>}
      {shown === 'loading' && <SkeletonList label="Loading characters" rows={3} height={56} />}
      {shown === 'error' && <p className={s.hint}>Couldn’t read the script’s characters.</p>}
      {shown === 'ready' && chars.length === 0 && <><p className={s.hint}>Characters appear here once they speak in the screenplay.</p><StageHint surface="characters" /></>}
      {(() => {
        const card = (c: (typeof visible)[number]) => {
          const isEditing = editing === c.name && draft;
          const charLooks = c.row ? looksByChar.get(c.row.id) ?? [] : [];
          return (
            <div key={c.name} id={characterAnchor(c.name)} style={{ scrollMarginTop: 72, background: 'var(--sunken)', border: `1px solid ${c.color}33`, borderLeft: `3px solid ${c.color}`, borderRadius: 8, padding: 14 }}>
              <div className={s.row} style={{ justifyContent: 'space-between' }}>
                <span style={{ fontFamily: 'var(--display)', fontSize: '1.05rem', letterSpacing: '-0.02em', color: c.color }}>{c.name}</span>
                {!isEditing && <PlainButton type="button" className={s.iconBtn} onClick={() => startEdit(c)} aria-label={`Edit ${c.name}`}><Pencil size={12} /></PlainButton>}
              </div>
              {isEditing && draft ? (
                <div className={s.stack} style={{ gap: 6, marginTop: 8 }}>
                  {(['full_name', 'age', 'arc'] as const).map((k) => (
                    <input key={k} className={s.input} style={{ padding: '6px 8px', fontSize: 11 }} aria-label={k.replace('_', ' ')} placeholder={{ full_name: 'Full name', age: 'Age', arc: 'Arc' }[k]} value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} />
                  ))}
                  <textarea className={s.textarea} style={{ fontSize: 11 }} aria-label="Description" placeholder="Description" rows={3} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
                  <div className={s.row}>
                    <PlainButton type="button" className={cx(s.btnPrimary, s.small)} onClick={() => void commit(c)}>Save</PlainButton>
                    <PlainButton type="button" className={cx(s.btnGhost, s.small)} onClick={() => { setEditing(null); setDraft(null); }}>Cancel</PlainButton>
                  </div>
                </div>
              ) : (
                <div className={s.mono} style={{ marginTop: 6, fontSize: 11, color: 'var(--fg-muted)', lineHeight: 1.7 }}>
                  {c.row?.full_name && <div><span className={s.dim}>Name:</span> {c.row.full_name}</div>}
                  {c.row?.age && <div><span className={s.dim}>Age:</span> {c.row.age}</div>}
                  {c.row?.arc && <div><span className={s.dim}>Arc:</span> {c.row.arc}</div>}
                  {c.row?.description && <div style={{ marginTop: 4, color: 'var(--fg)' }}>{c.row.description}</div>}
                  {!c.row?.full_name && !c.row?.age && !c.row?.arc && !c.row?.description && <div className={s.dim}>No bio yet.</div>}
                </div>
              )}
              {(() => {
                const id = storyIdOf.get(c.name.toUpperCase());
                return id ? <><LinkedRecords name={c.name} counts={named.byId.get(id)} /><CastingCallLinks name={c.name} calls={castingCalls.byCharacter.get(id)} /></> : null;
              })()}
              <Wardrobe items={wardrobeOf(scenes.rows.filter((row) => castOf(row).includes(c.name.toUpperCase())).map((row) => row.id), scenes.rows, breakdown.categories.rows, breakdown.elements.rows, breakdown.tags.rows)} />
              {warningsFor(checks, c.name).length > 0 && <div data-testid="card-warnings" style={{ marginTop: 6, fontSize: 11, color: 'var(--warn)' }}>{warningsFor(checks, c.name).map((w) => <div key={w.id}>{w.message}</div>)}</div>}
              <div className={s.refs} style={{ marginTop: 10 }}>
                {charLooks.map((m) => (
                  <div key={m.id} className={s.ref} style={{ width: 64 }}>
                    <PlainButton type="button" className={s.refOpen} onClick={() => setOpenId(m.id)} aria-label={`Open ${m.title || 'look'}`}>
                      <MediaThumbVisual media={m} src={mediaSrc(m, signed)} />
                    </PlainButton>
                    <PlainButton type="button" className={s.refRemove} onClick={() => void unlink(c.row!.id, m.id)} aria-label={`Unlink ${m.title || 'look'}`}><span aria-hidden>×</span></PlainButton>
                  </div>
                ))}
                <PlainButton type="button" className={s.addRef} style={{ width: 64 }} onClick={() => setPickFor(c)}><Plus size={12} /> Look</PlainButton>
              </div>
              <CharacterCardDetail canShape={canShape} projectId={project.id} userId={userId} char={c} all={chars} depth={depth} ensureRow={ensureRow} weight={weightByName.get(c.name.toUpperCase()) ?? null} sceneLabels={sceneLabels} />
            </div>
          );
        };
        const gridStyle = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 12 } as const;
        const list = waiting ? [] : visible;
        if (list.length <= 12) return <div style={gridStyle}>{list.map(card)}</div>;
        // A long cast: the characters with the most scenes stay on show; everyone else scrolls in a fading window.
        const pull = (n: string) => weightByName.get(n.toUpperCase())?.scenes ?? 0;
        const top = Math.max(...list.map((c) => pull(c.name)));
        const ranked = [...list].sort((a, b) => pull(b.name) - pull(a.name));
        const lead = ranked.filter((c) => pull(c.name) >= Math.max(2, top / 2)).slice(0, 5);
        const leadNames = new Set(lead.map((c) => c.name));
        const rest = list.filter((c) => !leadNames.has(c.name));
        return (
          <div className={s.stack} style={{ gap: 12 }}>
            {lead.length > 0 && <><div className={s.hint} style={{ fontWeight: 700 }}>Leads</div><div style={gridStyle}>{lead.map(card)}</div></>}
            <div className={s.hint} style={{ fontWeight: 700 }}>{lead.length > 0 ? `Everyone else (${rest.length})` : `All characters (${rest.length})`}</div>
            <VerticalFadeScroller maxHeight="70dvh" aria-label="More characters" style={{ padding: 2 }}>
              <div style={gridStyle}>{rest.map(card)}</div>
            </VerticalFadeScroller>
          </div>
        );
      })()}

      {shown === 'ready' && chars.length > 1 && <CharacterCompare chars={chars} reading={reading} depth={depth} />}
      {shown === 'ready' && chars.length > 0 && <CharacterInsights chars={chars} reading={reading} depth={depth} />}

      {pickFor && (
        <MediaPicker
          title={`Looks for ${pickFor.name}`}
          projectId={project.id}
          userId={userId}
          media={media}
          excludeIds={new Set(pickFor.row ? (looksByChar.get(pickFor.row.id) ?? []).map((m) => m.id) : [])}
          onPick={async (ids) => {
            const row = await ensureRow(pickFor);
            for (const id of ids) await studio.linkCharacterMedia(project.id, userId, row.id, id);
            await looks.reload();
          }}
          onClose={() => setPickFor(null)}
        />
      )}
      {openId && <MediaDetail mediaId={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}
