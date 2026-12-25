import { DUR, EASE_EXPO } from '@/lib/ui/motion';
import React, { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { lazyPanel } from '@/components/ui/lazyPanel';
import { motion, AnimatePresence } from 'framer-motion';
import { Users, X } from 'lucide-react';
import { Textarea } from '@/components/ui/Textarea';
import { Button } from '@/components/ui/Button';
import { CARD_COLORS } from '@/lib/scriptos/sceneVisuals';
import { mergeProfiles, saveCharacterProfiles, type CharacterProfile } from '@/lib/scriptos/bible';
import type { CharacterStats } from '@/lib/scriptos/characters';
import type { ScriptLine, Scene as ParsedScene } from '@/lib/scriptos/types';
import type { StoredScript } from '@/lib/scriptos/storage';
import { RelationshipMap } from '@/components/characters/RelationshipMap';
import type { Relationship } from '@/lib/characters/depth';
import { deleteRelationship, listRelationships, saveRelationship, type NamedRelationship } from '@/lib/characters/arcs';
import { undoableDelete } from '@/lib/os/undo-rows';
import { awaitOSUser } from '@/lib/os';
import { useToast } from '@/components/ui/Toast';
import { ErrorBar } from '@/components/studio/ui';
import { NotCharacterButton, RejectedNames } from '@/components/editor/ReadingCorrections';
import type { useScriptCasting } from '@/components/editor/useScriptCasting';
import type { useReadingCorrections } from '@/lib/studio';

// The character warnings (and their parser) load the first time the bible opens.
const CharacterWarnings = lazyPanel(() => import('@/components/editor/CharacterWarnings').then((m) => m.CharacterWarnings));

// The Character Bible modal (restructure phase 7 — moved out of the editor
// page unchanged). Always mounted, like the page's block was, so the
// selection and the relationship map survive closing and reopening it.
export function CharacterBibleModal({ open, onClose, chars, charProfiles, setCharProfiles, charStats, castings, projectCrew, crewKnown = true, crewFailed = false, onRetryCrew, nameToId, onCastCharacter, currentScript, corrections, onRefreshWriterMemory, lines, scenes, onJumpToLine, initialSelected = null }: {
  open: boolean;
  onClose: () => void;
  chars: string[];
  charProfiles: CharacterProfile[];
  setCharProfiles: Dispatch<SetStateAction<CharacterProfile[]>>;
  charStats: CharacterStats[];
  castings: ReturnType<typeof useScriptCasting>['castings'];
  projectCrew: ReturnType<typeof useScriptCasting>['projectCrew'];
  /** False until the crew has been read, so an unread crew is not shown as none. */
  crewKnown?: boolean;
  crewFailed?: boolean;
  onRetryCrew?: () => void;
  nameToId: Map<string, string>;
  onCastCharacter: (characterId: string, characterName: string, crewUserId: string) => void;
  currentScript: StoredScript | null;
  corrections: ReturnType<typeof useReadingCorrections>;
  onRefreshWriterMemory: () => void;
  lines: ScriptLine[];
  scenes: ParsedScene[];
  onJumpToLine: (line: number) => void;
  /** Open with this character's profile expanded (the cue card's Bible verb). */
  initialSelected?: string | null;
}) {
  // The cue card's Bible verb names a character; a manual pick overrides it
  // until the verb names someone else.
  const [pickedProfile, setPickedProfile] = useState<{ name: string | null; forInitial: string | null } | null>(null);
  const selectedCharProfile = pickedProfile && pickedProfile.forInitial === initialSelected ? pickedProfile.name : initialSelected;
  const setSelectedCharProfile = (name: string | null) => setPickedProfile({ name, forInitial: initialSelected });
  const [profileSave, setProfileSave] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  const saveSeq = useRef(0);
  /** The character's first spoken line (the dialogue after their first cue), for the jump. */
  const firstLineOf = (name: string) => {
    const cue = lines.findIndex((l) => l.type === 'character' && l.text.trim().toUpperCase().replace(/\s*\(.*\)\s*$/, '') === name.toUpperCase());
    if (cue < 0) return -1;
    const spoken = lines.findIndex((l, i) => i > cue && l.type === 'dialogue');
    return spoken >= 0 ? spoken : cue;
  };
  // Relationships are real rows (character_relationships, the same store the
  // Studio character cards use) — they used to live in useState and vanish
  // on reload (S5 lying-UI fix). Names map through nameToId both ways.
  const { toast } = useToast();
  const [relRows, setRelRows] = useState<NamedRelationship[]>([]);
  const projectId = currentScript?.project_id ?? null;
  const nameOfId = useCallback((id: string) => {
    for (const [upper, cid] of nameToId) if (cid === id) return chars.find((c) => c.toUpperCase() === upper) ?? upper;
    return null;
  }, [nameToId, chars]);
  const reloadRels = useCallback(() => {
    if (!projectId) return;
    listRelationships(projectId).then(setRelRows).catch(() => setRelRows([]));
  }, [projectId]);
  useEffect(() => {
    if (!open || !projectId) return;
    let live = true;
    listRelationships(projectId)
      .then((rows) => { if (live) setRelRows(rows); })
      .catch(() => { if (live) setRelRows([]); });
    return () => { live = false; };
  }, [open, projectId]);
  const relationships: Relationship[] = relRows.flatMap((r) => {
    const a = nameOfId(r.character_id); const b = nameOfId(r.other_id);
    return a && b ? [{ a, b, kind: r.kind, note: r.note ?? '' }] : [];
  });
  const relBusy = useRef(false);
  const onRelationshipsChange = async (next: Relationship[]) => {
    if (!projectId || relBusy.current) return;
    relBusy.current = true;
    try {
      const key = (r: Relationship) => `${r.a.toUpperCase()}|${r.b.toUpperCase()}|${r.kind}`;
      const before = new Map(relationships.map((r) => [key(r), r]));
      const after = new Map(next.map((r) => [key(r), r]));
      const user = await awaitOSUser();
      for (const [k, r] of after) {
        if (before.has(k)) continue;
        const characterId = nameToId.get(r.a.toUpperCase());
        const otherId = nameToId.get(r.b.toUpperCase());
        if (!characterId || !otherId) throw new Error(`Both names must be characters in the script (${!characterId ? r.a : r.b} is not)`);
        if (!user) throw new Error('Sign in to save relationships');
        await saveRelationship({ projectId, characterId, otherId, userId: user.id, kind: r.kind, note: r.note });
      }
      for (const [k, r] of before) {
        if (after.has(k)) continue;
        const row = relRows.find((x) => nameOfId(x.character_id)?.toUpperCase() === r.a.toUpperCase()
          && nameOfId(x.other_id)?.toUpperCase() === r.b.toUpperCase() && x.kind === r.kind);
        if (row) await undoableDelete({ label: 'Removed a relationship', sources: [{ table: 'character_relationships', column: 'id', value: row.id }],
          remove: () => deleteRelationship(row.id), after: () => reloadRels(), redoAfter: () => reloadRels() });
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save the relationship', 'error');
    } finally {
      relBusy.current = false;
      reloadRels();
    }
  };
  // One list per change of the rows, so the warnings below are not worked out again on every render of the open modal.
  const rejectedNames = useMemo(() => corrections.rows.filter((r) => r.kind === 'not_character').map((r) => r.name), [corrections.rows]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'fixed', inset: 0, background: 'var(--scrim-flat-strong)', zIndex: 'var(--z-modal)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'calc(16px + var(--mc-safe-top)) calc(16px + var(--mc-safe-right)) calc(16px + var(--mc-safe-bottom) + var(--kb, 0px)) calc(16px + var(--mc-safe-left))' }} onClick={onClose}>
          <motion.div initial={{ scale: 0.94, opacity: 0, y: 12 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.94, opacity: 0, y: 12 }} transition={{ duration: DUR.slow, ease: EASE_EXPO }} onClick={e => e.stopPropagation()} style={{ background: 'var(--surface)', backdropFilter: 'var(--blur-island)', border: '1px solid rgba(var(--ink-rgb), 0.09)', borderRadius: 20, padding: 32, width: 680, maxWidth: '100%', maxHeight: '100%', overflowY: 'auto', boxShadow: '0 32px 80px rgba(var(--scrim-rgb), 0.7)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--fg-strong)', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}><Users size={20} /> Character Bible</h2>
              <Button aria-label="Close" onClick={onClose} variant="ghost" size="sm"><X size={16} /></Button>
            </div>
            {chars.length === 0 ? (
              <div style={{ color: 'var(--fg-muted)', fontStyle: 'italic', textAlign: 'center', padding: 40 }}>No characters detected yet. Start writing dialogue!</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div role="group" aria-label="Cast" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {chars.map((name, i) => {
                    const cast = castings[name.toUpperCase()];
                    const active = selectedCharProfile === name;
                    return (
                      <Button key={name} type="button" variant="ghost" size="sm" aria-pressed={active} aria-label={`Open ${name}${cast?.username ? `, played by ${cast.username}` : ''}`}
                        onClick={() => setSelectedCharProfile(active ? null : name)}
                        style={{ borderRadius: 9999, border: `1px solid ${active ? 'rgba(var(--ink-rgb), 0.3)' : 'rgba(var(--ink-rgb), 0.12)'}`, background: active ? 'rgba(var(--ink-rgb), 0.08)' : 'transparent', color: active ? 'var(--fg-strong)' : 'var(--fg-muted)', fontWeight: 600 }}>
                        <span aria-hidden style={{ width: 8, height: 8, borderRadius: '50%', background: CARD_COLORS[i % CARD_COLORS.length], display: 'inline-block', marginRight: 6 }} />
                        {name}{cast?.username ? <span style={{ color: 'var(--ok)', fontWeight: 500 }}> · {cast.username}</span> : null}
                      </Button>
                    );
                  })}
                </div>
                {chars.map((name, i) => {
                  const profile = charProfiles.find(p => p.name.toUpperCase() === name.toUpperCase());
                  const isSelected = selectedCharProfile === name;
                  const stat = charStats.find(cs => cs.name === name);
                  const cast = castings[name.toUpperCase()];
                  return (
                    <div key={name} style={{ background: 'rgba(var(--ink-rgb), 0.02)', border: `1px solid ${isSelected ? 'rgba(var(--ink-rgb), 0.2)' : 'rgba(var(--ink-rgb), 0.06)'}`, borderRadius: 8, overflow: 'hidden' }}>
                      <button onClick={() => setSelectedCharProfile(isSelected ? null : name)} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--fg-strong)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{ width: 8, height: 8, borderRadius: '50%', background: CARD_COLORS[i % CARD_COLORS.length] }} />
                          <span style={{ fontSize: 13, fontWeight: 700 }}>{name}</span>
                          {cast?.username && (
                            <span style={{ fontSize: 11, color: 'var(--ok)', background: 'color-mix(in srgb, var(--ok) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--ok) 30%, transparent)', borderRadius: 4, padding: '2px 6px' }}>
                              Playing: {cast.username}
                            </span>
                          )}
                        </div>
                        <span style={{ fontSize: 11, color: 'var(--fg-muted)' }}>{stat ? `${stat.dialogueLines} lines · ${stat.scenesIn.length} scenes` : ''}</span>
                      </button>
                      {isSelected && (
                        <div style={{ padding: '0 16px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                            {firstLineOf(name) >= 0 && (
                              <Button type="button" variant="ghost" size="sm" aria-label={`Jump to ${name}'s first line`} onClick={() => { onClose(); onJumpToLine(firstLineOf(name)); }}
                                style={{ padding: 0, height: 'auto', minHeight: 24, color: 'var(--violet)', fontSize: 12, textDecoration: 'underline' }}>
                                First line →
                              </Button>
                            )}
                            <span role="status" style={{ fontSize: 11, color: profileSave === 'failed' ? 'var(--danger)' : 'var(--fg-dim)' }}>
                              {profileSave === 'saving' ? 'Saving…' : profileSave === 'saved' ? 'Saved' : profileSave === 'failed' ? 'Couldn’t save — check your connection' : ''}
                            </span>
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: 11, color: 'var(--fg-muted)', textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)', marginBottom: 4 }}>Cast as</label>
                            <select
                              aria-label="Cast as"
                              value={cast?.crew_user_id || ''}
                              onChange={e => onCastCharacter(nameToId.get(name.toUpperCase()) ?? name, name, e.target.value)}
                              disabled={projectCrew.length === 0}
                              style={{ width: '100%', background: 'rgba(var(--ink-rgb), 0.03)', border: '1px solid rgba(var(--ink-rgb), 0.08)', borderRadius: 8, padding: '6px 10px', color: 'var(--fg-muted)', fontSize: 12, outline: 'none' }}
                            >
                              <option value="">— Not cast —</option>
                              {projectCrew.map(m => (
                                <option key={m.user_id} value={m.user_id}>{m.username || m.user_id}</option>
                              ))}
                            </select>
                            {crewFailed && <div style={{ marginTop: 4 }}><ErrorBar message="Could not read the project’s crew." onRetry={onRetryCrew} /></div>}
                            {crewKnown && !crewFailed && projectCrew.length === 0 && (
                              <div style={{ fontSize: 11, color: 'var(--fg-dim)', marginTop: 4, fontStyle: 'italic' }}>No crew on this project yet — hire from the Jobs board or add crew in Studio.</div>
                            )}
                          </div>
                          {(['description', 'backstory', 'motivation', 'arc', 'notes'] as const).map(field => (
                            <Textarea
                              key={field}
                              label={field}
                              value={profile?.[field] || ''}
                              rows={2}
                              onChange={e => {
                                const updated = mergeProfiles(chars, charProfiles);
                                const idx = updated.findIndex(p => p.name.toUpperCase() === name.toUpperCase());
                                if (idx >= 0) updated[idx] = { ...updated[idx], [field]: e.target.value };
                                setCharProfiles(updated);
                                if (currentScript) {
                                  const seq = ++saveSeq.current;
                                  setProfileSave('saving');
                                  void saveCharacterProfiles(currentScript.id, updated).then((ok) => {
                                    if (saveSeq.current === seq) setProfileSave(ok ? 'saved' : 'failed');
                                  });
                                }
                              }}
                            />
                          ))}
                          {currentScript?.project_id && <NotCharacterButton projectId={currentScript.project_id} name={name} onSaved={corrections.upsertLocal} />}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            <CharacterWarnings
              lines={lines} scenes={scenes} rejectedNames={rejectedNames}
              storageKey={currentScript?.id ?? ''} onJump={(line) => { onClose(); onJumpToLine(line); }}
            />
            <div style={{ marginTop: 16 }}>
              <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--fg-strong)', margin: '0 0 8px' }}>Relationships</h3>
              {projectId
                ? <RelationshipMap relationships={relationships} onChange={(r) => void onRelationshipsChange(r)} />
                : <div style={{ fontSize: 11, color: 'var(--fg-dim)', fontStyle: 'italic' }}>Relationships live on the project&rsquo;s characters — open this script from a project to name them.</div>}
            </div>
            {currentScript?.project_id && <RejectedNames rows={corrections.rows.filter((r) => r.kind === 'not_character')} onRemoved={(id) => { corrections.removeLocal(id); onRefreshWriterMemory(); }} />}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
