'use client';

// The richer half of a character card (4.8 slice 2): the craft fields (occupation, want, need, flaw, fear, voice), the arc timeline and
// the named relationships. Everything here is stored (character_cards, character_arcs, character_relationships); every save checks its
// error and says so. A person who may not shape the project reads them, with no controls to change them.
import React, { useCallback, useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { undoableDelete } from '@/lib/os/undo-rows';
import { CARD_FIELDS, CARD_LABELS, draftFromCard, filledFields, listCharacterCards, saveCharacterCard, type CardDraft, type CharacterCard } from '@/lib/characters/cards';
import type { CharacterWeight } from '@/lib/characters/weight';
import {
  BEAT_STARTERS, RELATIONSHIP_KINDS, addBeat, beatsFor, deleteBeat, deleteRelationship, listBeats, listRelationships, moveBeat, nextPosition, relationshipsOf, saveRelationship, setBeatPositions,
  type ArcBeat, type NamedRelationship,
} from '@/lib/characters/arcs';
import type { ScriptCharacter, SavedCharacter } from '@/components/studio/production/useScriptCharacters';
import { cx } from '@/components/studio/ui';
import s from '@/components/studio/studio.module.css';

export interface CharacterDepth {
  cards: CharacterCard[];
  beats: ArcBeat[];
  rels: NamedRelationship[];
  status: 'loading' | 'ready' | 'error';
  reload: () => Promise<void>;
}

/** The stored card fields, arc beats and named relationships of a project, loaded together. */
export function useCharacterDepth(projectId: string): CharacterDepth {
  const [data, setData] = useState<{ cards: CharacterCard[]; beats: ArcBeat[]; rels: NamedRelationship[] }>({ cards: [], beats: [], rels: [] });
  const [status, setStatus] = useState<CharacterDepth['status']>('loading');
  const reload = useCallback(() => Promise.all([listCharacterCards(projectId), listBeats(projectId), listRelationships(projectId)]).then(([cards, beats, rels]) => {
    setData({ cards, beats, rels });
    setStatus('ready');
  }).catch(() => setStatus('error')), [projectId]);
  useEffect(() => { void reload(); }, [reload]);
  return { ...data, status, reload };
}

const area: React.CSSProperties = { fontSize: 11 };

export function CharacterCardDetail({ projectId, userId, char, all, depth, ensureRow, canShape, weight }: {
  canShape: boolean; projectId: string; userId: string; char: ScriptCharacter; all: ScriptCharacter[]; depth: CharacterDepth; ensureRow: (c: ScriptCharacter) => Promise<SavedCharacter>;
  /** What the script proves about this character (D-4) — the card's first line when it exists. */
  weight?: CharacterWeight | null;
}) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<CardDraft | null>(null);
  const [beatLabel, setBeatLabel] = useState('');
  const [beatNote, setBeatNote] = useState('');
  const [beatScene, setBeatScene] = useState('');
  const [relOther, setRelOther] = useState('');
  const [relKind, setRelKind] = useState<string>(RELATIONSHIP_KINDS[0]);
  const [busy, setBusy] = useState(false);

  const id = char.row?.id ?? null;
  const card = id ? depth.cards.find((c) => c.character_id === id) ?? null : null;
  const beats = id ? beatsFor(depth.beats, id) : [];
  const rels = id ? relationshipsOf(depth.rels, id) : [];
  const nameOf = (rowId: string) => all.find((c) => c.row?.id === rowId)?.name ?? 'Unknown';
  const others = all.filter((c) => c.name !== char.name);

  const run = async (what: string, fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try { await fn(); await depth.reload(); } catch (e) { toast(e instanceof Error ? e.message : `Could not ${what}`, 'error'); } finally { setBusy(false); }
  };

  const saveCard = () => run('save the card', async () => {
    if (!editing) return;
    const row = await ensureRow(char);
    await saveCharacterCard({ projectId, characterId: row.id, userId, draft: editing });
    toast('Card saved', 'success');
    setEditing(null);
  });

  const add = (label: string) => run('add the beat', async () => {
    const row = await ensureRow(char);
    await addBeat({ projectId, characterId: row.id, userId, label, note: beatNote, sceneRef: beatScene, position: nextPosition(beats) });
    setBeatLabel(''); setBeatNote(''); setBeatScene('');
  });

  const move = (b: ArcBeat, dir: -1 | 1) => run('move the beat', async () => {
    await setBeatPositions(moveBeat(beats, b.id, dir));
  });

  const removeBeat = async (b: ArcBeat) => {
    if (!await confirm(`Remove the beat "${b.label}"? Ctrl/⌘ Z brings it back.`)) return;
    await run('remove the beat', () => undoableDelete({ label: `Removed the beat “${b.label}”`, sources: [{ table: 'character_arcs', column: 'id', value: b.id }], remove: () => deleteBeat(b.id), after: () => depth.reload(), redoAfter: () => depth.reload() }));
  };

  const addRel = () => run('save the relationship', async () => {
    const other = others.find((c) => c.name === relOther);
    if (!other) throw new Error('Pick the other character');
    const [row, otherRow] = [await ensureRow(char), await ensureRow(other)];
    await saveRelationship({ projectId, characterId: row.id, otherId: otherRow.id, userId, kind: relKind });
    setRelOther('');
  });

  const removeRel = async (r: NamedRelationship) => {
    if (!await confirm('Remove this relationship? Ctrl/⌘ Z brings it back.')) return;
    await run('remove the relationship', () => undoableDelete({ label: 'Removed a relationship', sources: [{ table: 'character_relationships', column: 'id', value: r.id }], remove: () => deleteRelationship(r.id), after: () => depth.reload(), redoAfter: () => depth.reload() }));
  };

  const filled = filledFields(card);
  return (
    <div style={{ marginTop: 10, borderTop: '1px solid var(--border)', paddingTop: 8 }} data-testid="character-card-detail">
      <button type="button" className={s.iconBtn} style={{ width: 'auto', gap: 4, display: 'inline-flex', alignItems: 'center' }} aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? <ChevronDown size={12} aria-hidden /> : <ChevronRight size={12} aria-hidden />} Card, arc and relationships{filled.length + beats.length + rels.length ? ` · ${filled.length + beats.length + rels.length}` : ''}
      </button>
      {open && (
        <div className={s.stack} style={{ gap: 12, marginTop: 8 }}>
          {weight && (
            <p className={s.hint} style={{ margin: 0 }}>
              In the script: speaks in {weight.scenes} scene{weight.scenes === 1 ? '' : 's'} · {weight.dialogue} line{weight.dialogue === 1 ? '' : 's'} · first scene {weight.firstScene}, last {weight.lastScene}
            </p>
          )}
          {depth.status === 'error' && <p className={s.hint}>Could not load the cards. Try reloading the page.</p>}

          <section aria-label={`${char.name} card`}>
            {editing ? (
              <div className={s.stack} style={{ gap: 6 }}>
                {CARD_FIELDS.map((k) => (
                  k === 'occupation'
                    ? <input key={k} className={s.input} style={{ padding: '6px 8px', ...area }} aria-label={CARD_LABELS[k].label} placeholder={`${CARD_LABELS[k].label}: ${CARD_LABELS[k].hint}`} maxLength={CARD_LABELS[k].max} value={editing[k]} onChange={(e) => setEditing({ ...editing, [k]: e.target.value })} />
                    : <textarea key={k} className={s.textarea} style={area} aria-label={CARD_LABELS[k].label} placeholder={`${CARD_LABELS[k].label}: ${CARD_LABELS[k].hint}`} rows={2} maxLength={CARD_LABELS[k].max} value={editing[k]} onChange={(e) => setEditing({ ...editing, [k]: e.target.value })} />
                ))}
                <div className={s.row}>
                  <button type="button" className={cx(s.btnPrimary, s.small)} disabled={busy} onClick={() => void saveCard()}>Save card</button>
                  <button type="button" className={cx(s.btnGhost, s.small)} onClick={() => setEditing(null)}>Cancel</button>
                </div>
              </div>
            ) : (
              <div className={s.mono} style={{ fontSize: 11, color: 'var(--fg-muted)', lineHeight: 1.7 }}>
                {filled.length === 0 && <div className={s.dim}>No card yet{canShape ? ': what they want, need, fear, and how they talk' : ''}.</div>}
                {filled.map(([k, label, text]) => <div key={k}><span className={s.dim}>{label}:</span> <span style={{ color: 'var(--fg)' }}>{text}</span></div>)}
                {canShape && <button type="button" className={cx(s.btnGhost, s.small)} style={{ marginTop: 4 }} onClick={() => setEditing(draftFromCard(card))}>{filled.length ? 'Edit card' : 'Fill the card'}</button>}
              </div>
            )}
          </section>

          <section aria-label={`${char.name} arc`}>
            <div className={s.panelTitle} style={{ margin: 0 }}>Arc</div>
            {beats.length === 0 && <p className={s.hint} style={{ margin: '4px 0' }}>No beats yet.{canShape ? ' Start with where they begin and where they end.' : ''}</p>}
            <ol style={{ listStyle: 'none', margin: '6px 0', padding: 0, borderLeft: `2px solid ${char.color}`, display: 'grid', gap: 8 }}>
              {beats.map((b, i) => (
                <li key={b.id} data-testid="arc-beat" style={{ paddingLeft: 10, fontSize: 12 }}>
                  <div className={s.row} style={{ justifyContent: 'space-between', gap: 4 }}>
                    <span style={{ color: 'var(--fg)' }}>{b.label}{b.scene_ref ? <span className={s.dim}> · {b.scene_ref}</span> : null}</span>
                    {canShape && <span className={s.row} style={{ gap: 2 }}>
                      <button type="button" className={s.iconBtn} disabled={busy || i === 0} onClick={() => void move(b, -1)} aria-label={`Move ${b.label} earlier`}><ArrowUp size={11} /></button>
                      <button type="button" className={s.iconBtn} disabled={busy || i === beats.length - 1} onClick={() => void move(b, 1)} aria-label={`Move ${b.label} later`}><ArrowDown size={11} /></button>
                      <button type="button" className={s.iconBtn} onClick={() => void removeBeat(b)} aria-label={`Remove ${b.label}`}><Trash2 size={11} /></button>
                    </span>}
                  </div>
                  {b.note && <div style={{ color: 'var(--fg-muted)', fontSize: 11 }}>{b.note}</div>}
                </li>
              ))}
            </ol>
            {canShape && <div className={s.stack} style={{ gap: 6 }}>
              <input className={s.input} style={{ padding: '6px 8px', ...area }} aria-label="Beat" placeholder="A beat: where they change" value={beatLabel} onChange={(e) => setBeatLabel(e.target.value)} maxLength={200} />
              <div className={s.row} style={{ gap: 6 }}>
                <input className={s.input} style={{ padding: '6px 8px', ...area, flex: 1 }} aria-label="Beat note" placeholder="Note" value={beatNote} onChange={(e) => setBeatNote(e.target.value)} maxLength={1000} />
                <input className={s.input} style={{ padding: '6px 8px', ...area, width: 84 }} aria-label="Scene" placeholder="Scene" value={beatScene} onChange={(e) => setBeatScene(e.target.value)} maxLength={60} />
              </div>
              <div className={s.row} style={{ flexWrap: 'wrap', gap: 6 }}>
                <button type="button" className={cx(s.btnPrimary, s.small)} disabled={busy || !beatLabel.trim()} onClick={() => void add(beatLabel)}><Plus size={11} /> Add beat</button>
                {beats.length === 0 && BEAT_STARTERS.map((l) => <button key={l} type="button" className={cx(s.btnGhost, s.small)} disabled={busy} onClick={() => void add(l)}>{l}</button>)}
              </div>
            </div>}
          </section>

          <section aria-label={`${char.name} relationships`}>
            <div className={s.panelTitle} style={{ margin: 0 }}>Relationships</div>
            {rels.length === 0 && <p className={s.hint} style={{ margin: '4px 0' }}>None named yet. Who talks to whom is derived separately, below.</p>}
            <ul style={{ listStyle: 'none', margin: '6px 0', padding: 0, display: 'grid', gap: 4, fontSize: 12 }}>
              {rels.map(({ rel, otherId, outgoing }) => (
                <li key={rel.id} data-testid="named-relationship" className={s.row} style={{ justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--fg)' }}>{outgoing ? `${rel.kind} · ` : 'Named by '}{nameOf(otherId)}{outgoing ? '' : ` as ${rel.kind.toLowerCase()}`}</span>
                  {canShape && <button type="button" className={s.iconBtn} onClick={() => void removeRel(rel)} aria-label={`Remove ${rel.kind} with ${nameOf(otherId)}`}><Trash2 size={11} /></button>}
                </li>
              ))}
            </ul>
            {canShape && others.length > 0 && (
              <div className={s.row} style={{ flexWrap: 'wrap', gap: 6 }}>
                <select className={s.input} style={{ padding: '6px 8px', ...area }} aria-label="Relationship" value={relKind} onChange={(e) => setRelKind(e.target.value)}>
                  {RELATIONSHIP_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
                </select>
                <select className={s.input} style={{ padding: '6px 8px', ...area }} aria-label="With" value={relOther} onChange={(e) => setRelOther(e.target.value)}>
                  <option value="">With…</option>
                  {others.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                </select>
                <button type="button" className={cx(s.btnPrimary, s.small)} disabled={busy || !relOther} onClick={() => void addRel()}>Add</button>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
