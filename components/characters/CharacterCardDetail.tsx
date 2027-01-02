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
  BEAT_STARTERS, RELATIONSHIP_KINDS, addBeat, arcSceneText, beatsFor, deleteBeat, deleteRelationship, listBeats, listRelationships, moveBeat, nextPosition, relationshipReading, relationshipsOf, saveRelationship, setBeatPositions,
  type ArcBeat, type NamedRelationship, type RelView,
} from '@/lib/characters/arcs';
import { useVoiceRecorder } from '@/lib/characters/useVoiceRecorder';
import { MAX_VOICE_SAMPLES, addVoiceSample, listVoiceSamples, removeVoiceSample, samplesOf, voiceLabelFromFile, voiceSampleUrl, type VoiceSample } from '@/lib/characters/voice';
import type { ScriptCharacter, SavedCharacter } from '@/components/studio/production/useScriptCharacters';
import s from '@/components/studio/studio.module.css';
import { IconButton } from '@/components/ui/IconButton';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';

export interface CharacterDepth {
  cards: CharacterCard[];
  beats: ArcBeat[];
  rels: NamedRelationship[];
  voices: VoiceSample[];
  status: 'loading' | 'ready' | 'error';
  reload: () => Promise<void>;
}

/** The stored card fields, arc beats and named relationships of a project, loaded together. */
export function useCharacterDepth(projectId: string): CharacterDepth {
  const [data, setData] = useState<{ cards: CharacterCard[]; beats: ArcBeat[]; rels: NamedRelationship[]; voices: VoiceSample[] }>({ cards: [], beats: [], rels: [], voices: [] });
  const [status, setStatus] = useState<CharacterDepth['status']>('loading');
  const reload = useCallback(() => Promise.all([listCharacterCards(projectId), listBeats(projectId), listRelationships(projectId), listVoiceSamples(projectId)]).then(([cards, beats, rels, voices]) => {
    setData({ cards, beats, rels, voices });
    setStatus('ready');
  }).catch(() => setStatus('error')), [projectId]);
  useEffect(() => { void reload(); }, [reload]);
  return { ...data, status, reload };
}

const area: React.CSSProperties = { fontSize: 11 };

export function CharacterCardDetail({ projectId, userId, char, all, depth, ensureRow, canShape, weight, sceneLabels }: {
  canShape: boolean; projectId: string; userId: string; char: ScriptCharacter; all: ScriptCharacter[]; depth: CharacterDepth; ensureRow: (c: ScriptCharacter) => Promise<SavedCharacter>;
  /** What the script proves about this character (D-4) — the card's first line when it exists. */
  weight?: CharacterWeight | null;
  /** scene id → its current label, so a beat linked to a scene shows what the scene is called now. */
  sceneLabels?: ReadonlyMap<string, string>;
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
  const [relBack, setRelBack] = useState('');
  const [busy, setBusy] = useState(false);

  const id = char.row?.id ?? null;
  const card = id ? depth.cards.find((c) => c.character_id === id) ?? null : null;
  const beats = id ? beatsFor(depth.beats, id) : [];
  const rels = id ? relationshipsOf(depth.rels, id) : [];
  const nameOf = (rowId: string) => all.find((c) => c.row?.id === rowId)?.name ?? 'Unknown';
  const others = all.filter((c) => c.name !== char.name);

  const run = async (what: string, fn: () => Promise<unknown>) => {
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
    await saveRelationship({ projectId, characterId: row.id, otherId: otherRow.id, userId, kind: relKind, kindBack: relBack });
    setRelOther(''); setRelBack('');
  });

  const reading = (rv: RelView) => relationshipReading(rv, char.name, nameOf(rv.otherId));
  const voices = id ? samplesOf(depth.voices ?? [], id) : [];
  const [voiceFile, setVoiceFile] = useState<File | null>(null);
  const [voiceLabel, setVoiceLabel] = useState('');
  const [voiceInputKey, setVoiceInputKey] = useState(0); // a file input cannot be cleared from outside: a new key gives a fresh one after each save
  const pickVoice = (f: File | null) => { setVoiceFile(f); setVoiceLabel(f ? voiceLabelFromFile(f.name) : ''); };
  const recorder = useVoiceRecorder((f) => { setVoiceFile(f); setVoiceLabel(''); setVoiceInputKey((k) => k + 1); });
  const addVoice = () => run('add the voice sample', async () => {
    if (!voiceFile) throw new Error('Choose a recording first');
    const row = await ensureRow(char);
    await addVoiceSample({ projectId, characterId: row.id, userId, file: voiceFile, label: voiceLabel, held: voices.length });
    pickVoice(null);
    setVoiceInputKey((k) => k + 1);
    toast('Voice sample added', 'success');
  });
  const removeVoice = async (v: VoiceSample) => {
    if (!await confirm(`Remove the voice sample "${v.label}"? This deletes the recording.`)) return;
    await run('remove the voice sample', () => removeVoiceSample(v));
  };

  const removeRel = async (r: NamedRelationship) => {
    if (!await confirm('Remove this relationship? Ctrl/⌘ Z brings it back.')) return;
    await run('remove the relationship', () => undoableDelete({ label: 'Removed a relationship', sources: [{ table: 'character_relationships', column: 'id', value: r.id }], remove: () => deleteRelationship(r.id), after: () => depth.reload(), redoAfter: () => depth.reload() }));
  };

  const filled = filledFields(card);
  return (
    <div style={{ marginTop: 10, borderTop: '1px solid var(--border)', paddingTop: 8 }} data-testid="character-card-detail">
      <Button type="button" variant="ghost" size="sm" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? <ChevronDown size={12} aria-hidden /> : <ChevronRight size={12} aria-hidden />} Card, arc and relationships{filled.length + beats.length + rels.length ? ` · ${filled.length + beats.length + rels.length}` : ''}
      </Button>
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
                    ? <Input key={k} size="sm" style={{ ...area }} aria-label={CARD_LABELS[k].label} placeholder={`${CARD_LABELS[k].label}: ${CARD_LABELS[k].hint}`} maxLength={CARD_LABELS[k].max} value={editing[k]} onChange={(e) => setEditing({ ...editing, [k]: e.target.value })} />
                    : <Textarea key={k} style={area} aria-label={CARD_LABELS[k].label} placeholder={`${CARD_LABELS[k].label}: ${CARD_LABELS[k].hint}`} rows={2} maxLength={CARD_LABELS[k].max} value={editing[k]} onChange={(e) => setEditing({ ...editing, [k]: e.target.value })} />
                ))}
                <div className={s.row}>
                  <Button type="button" variant="primary" size="sm" disabled={busy} onClick={() => void saveCard()}>Save card</Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(null)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <div className={s.mono} style={{ fontSize: 11, color: 'var(--fg-muted)', lineHeight: 1.7 }}>
                {filled.length === 0 && <div className={s.dim}>No card yet{canShape ? ': what they want, need, fear, and how they talk' : ''}.</div>}
                {filled.map(([k, label, text]) => <div key={k}><span className={s.dim}>{label}:</span> <span style={{ color: 'var(--fg)' }}>{text}</span></div>)}
                {canShape && <Button type="button" variant="ghost" size="sm" style={{ marginTop: 4 }} onClick={() => setEditing(draftFromCard(card))}>{filled.length ? 'Edit card' : 'Fill the card'}</Button>}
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
                    <span style={{ color: 'var(--fg)' }}>{b.label}{arcSceneText(b, sceneLabels) ? <span className={s.dim}> · {arcSceneText(b, sceneLabels)}</span> : null}</span>
                    {canShape && <span className={s.row} style={{ gap: 2 }}>
                      <IconButton label={`Move ${b.label} earlier`} size="sm" disabled={busy || i === 0} onClick={() => void move(b, -1)}><ArrowUp size={11} /></IconButton>
                      <IconButton label={`Move ${b.label} later`} size="sm" disabled={busy || i === beats.length - 1} onClick={() => void move(b, 1)}><ArrowDown size={11} /></IconButton>
                      <IconButton label={`Remove ${b.label}`} size="sm" onClick={() => void removeBeat(b)}><Trash2 size={11} /></IconButton>
                    </span>}
                  </div>
                  {b.note && <div style={{ color: 'var(--fg-muted)', fontSize: 11 }}>{b.note}</div>}
                </li>
              ))}
            </ol>
            {canShape && <div className={s.stack} style={{ gap: 6 }}>
              <Input size="sm" style={{ ...area }} aria-label="Beat" placeholder="A beat: where they change" value={beatLabel} onChange={(e) => setBeatLabel(e.target.value)} maxLength={200} />
              <div className={s.row} style={{ gap: 6 }}>
                <Input size="sm" style={{ ...area, flex: 1 }} aria-label="Beat note" placeholder="Note" value={beatNote} onChange={(e) => setBeatNote(e.target.value)} maxLength={1000} />
                <Input size="sm" style={{ ...area, width: 84 }} aria-label="Scene" placeholder="Scene" value={beatScene} onChange={(e) => setBeatScene(e.target.value)} maxLength={60} />
              </div>
              <div className={s.row} style={{ flexWrap: 'wrap', gap: 6 }}>
                <Button type="button" variant="primary" size="sm" disabled={busy || !beatLabel.trim()} onClick={() => void add(beatLabel)}><Plus size={11} /> Add beat</Button>
                {beats.length === 0 && BEAT_STARTERS.map((l) => <Button key={l} type="button" variant="ghost" size="sm" disabled={busy} onClick={() => void add(l)}>{l}</Button>)}
              </div>
            </div>}
          </section>

          <section aria-label={`${char.name} relationships`}>
            <div className={s.panelTitle} style={{ margin: 0 }}>Relationships</div>
            {rels.length === 0 && <p className={s.hint} style={{ margin: '4px 0' }}>None named yet. Who talks to whom is derived separately, below.</p>}
            <ul style={{ listStyle: 'none', margin: '6px 0', padding: 0, display: 'grid', gap: 4, fontSize: 12 }}>
              {rels.map((rv) => { const { rel, otherId } = rv; return (
                <li key={rel.id} data-testid="named-relationship" className={s.row} style={{ justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--fg)' }}>
                    {reading(rv).main}
                    {reading(rv).back && <span style={{ color: 'var(--fg-muted)' }}> · {reading(rv).back}</span>}
                  </span>
                  {canShape && <IconButton label={`Remove ${rel.kind} with ${nameOf(otherId)}`} size="sm" onClick={() => void removeRel(rel)}><Trash2 size={11} /></IconButton>}
                </li>
              ); })}
            </ul>
            {canShape && others.length > 0 && (
              <div className={s.row} style={{ flexWrap: 'wrap', gap: 6 }}>
                <Select size="sm" style={area} aria-label="Relationship" value={relKind} onChange={(e) => setRelKind(e.target.value)}>
                  {RELATIONSHIP_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
                </Select>
                <Select size="sm" style={area} aria-label="With" value={relOther} onChange={(e) => setRelOther(e.target.value)}>
                  <option value="">With…</option>
                  {others.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                </Select>
                <Input size="sm" style={{ ...area, width: 150 }} aria-label="What they are to you (optional)" placeholder="And back, e.g. Student" maxLength={60} value={relBack} onChange={(e) => setRelBack(e.target.value)} />
                <Button type="button" variant="primary" size="sm" disabled={busy || !relOther} onClick={() => void addRel()}>Add</Button>
              </div>
            )}
          </section>

          <section aria-label={`${char.name} voice samples`} data-testid="voice-samples">
            <div className={s.panelTitle} style={{ margin: 0 }}>Voice samples</div>
            {voices.length === 0 && <p className={s.hint} style={{ margin: '4px 0' }}>{canShape ? `None yet. Add up to ${MAX_VOICE_SAMPLES} short recordings of how ${char.name} sounds.` : 'None yet.'}</p>}
            <ul style={{ listStyle: 'none', margin: '6px 0', padding: 0, display: 'grid', gap: 6, fontSize: 12 }}>
              {voices.map((v) => <VoiceSampleRow key={v.id} sample={v} onRemove={canShape ? () => void removeVoice(v) : undefined} />)}
            </ul>
            {canShape && voices.length < MAX_VOICE_SAMPLES && (
              <div className={s.row} style={{ flexWrap: 'wrap', gap: 6 }}>
                <Input key={voiceInputKey} size="sm" type="file" accept="audio/*" style={area} aria-label={`A recording of ${char.name}`} onChange={(e) => pickVoice(e.target.files?.[0] ?? null)} />
                {recorder.state !== 'unsupported' && (recorder.state === 'recording'
                  ? <Button type="button" variant="danger" size="sm" style={{ flexShrink: 0 }} onClick={recorder.stop}>Stop · {Math.floor(recorder.seconds / 60)}:{String(recorder.seconds % 60).padStart(2, '0')}</Button>
                  : <Button type="button" variant="quiet" size="sm" style={{ flexShrink: 0 }} disabled={busy} aria-label={`Record a voice sample of ${char.name}`} onClick={() => void recorder.start()}>Record</Button>)}
                {voiceFile && <Input size="sm" style={{ ...area, width: 170 }} aria-label="Name this sample" placeholder="Name this recording" maxLength={80} value={voiceLabel} onChange={(e) => setVoiceLabel(e.target.value)} />}
                <Button type="button" variant="primary" size="sm" disabled={busy || !voiceFile || !voiceLabel.trim()} onClick={() => void addVoice()}>Add sample</Button>
              </div>
            )}
            {canShape && recorder.state === 'denied' && <p role="status" className={s.hint} style={{ margin: '4px 0 0' }}>The microphone is blocked. Allow it for this site to record, or choose a recording instead.</p>}
          </section>
        </div>
      )}
    </div>
  );
}

/** One recording: its name and length, with a player that asks for a short-lived link only when the person presses it. */
function VoiceSampleRow({ sample, onRemove }: { sample: VoiceSample; onRemove?: () => void }) {
  const { toast } = useToast();
  const [url, setUrl] = useState<string | null>(null);
  const load = async () => {
    try { setUrl(await voiceSampleUrl(sample.storage_path)); } catch (e) { toast(e instanceof Error ? e.message : 'Could not open the recording', 'error'); }
  };
  const length = sample.duration_seconds != null ? ` · ${Math.floor(Number(sample.duration_seconds) / 60)}:${String(Math.round(Number(sample.duration_seconds) % 60)).padStart(2, '0')}` : '';
  return (
    <li data-testid="voice-sample" className={s.row} style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
      <span style={{ color: 'var(--fg)' }}>{sample.label}<span style={{ color: 'var(--fg-muted)' }}>{length}</span></span>
      <span className={s.row} style={{ gap: 6 }}>
        {url
          ? <audio controls autoPlay preload="none" src={url} aria-label={sample.label} style={{ height: 28, maxWidth: 220 }} />
          : <Button type="button" variant="ghost" size="sm" onClick={() => void load()}>Play</Button>}
        {onRemove && <Button type="button" size="sm" variant="quiet" aria-label={`Remove the voice sample ${sample.label}`} onClick={onRemove}>Remove</Button>}
      </span>
    </li>
  );
}
