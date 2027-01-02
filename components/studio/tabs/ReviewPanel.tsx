'use client';

// Review: save a script, a board or any thing in the project (a track, a scene,
// a character, a cut in the Library) as a numbered version, send it to a client
// by a link they open without an account, and see what they say. Each version
// says what changed since the one before it. Anyone on the project can save a
// version; people who shape the project send, make links and confirm. A sent
// version never changes.

import React, { useMemo, useState } from 'react';
import { Check, Copy, Link2, Send, Trash2 } from 'lucide-react';
import { audienceOf, REVIEW_AUDIENCES, REVIEW_LAYERS, type ReviewLayer } from '@/lib/review/audiences';
import { useToast } from '@/components/ui/Toast';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import { useConfirm } from '@/components/ui/Confirm';
import { pushUndo, undoOrigin, UndoRefused } from '@/lib/os/undo';
import { useLoad } from '@/lib/hooks/useLoad';
import { useCanShape } from '@/lib/brief';
import {
  addTeamComment, confirmVersion, createLink, deleteDraft, restoreDraft, linkLive, listComments, listLinks, listVersions, reviewUrl,
  revokeLink, saveVersion, sendVersion, STATE_LABEL, subjectKey, subjectOf, versionState, type VersionRow, type VersionSubject,
} from '@/lib/review/versions';
import { previousOf, readVersionData, thingFields, thingLinks, versionChanges, type BoardData } from '@/lib/review/compare';
import { BoardVersionMap } from './BoardVersionMap';
import { readableKind } from '@/lib/studio/canvas';
import { listEntities } from '@/lib/film/links';
import { studio } from '@/lib/studio';
import { useStudio } from '../StudioContext';
import s from '../studio.module.css';
import { SkeletonList } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';

/** The things a version can be of, in the picker: everything but margin notes (they belong to their script) and deliverables (their copy is a script). */
const PICKABLE = (kind: string) => kind !== 'note' && kind !== 'deliverable';

type Choice = { value: string; label: string; subject: VersionSubject };
type ChoiceGroup = { label: string; choices: Choice[] };

const parseChoice = (value: string): VersionSubject | null => {
  const [kind, id] = value.split(':');
  if (!id) return null;
  if (kind === 'script' || kind === 'board' || kind === 'thing') return { kind, id };
  return null;
};

export function ReviewPanel() {
  const { project, isOwner, scripts, cuts } = useStudio();
  const { toast } = useToast();
  const confirm = useConfirm();
  const canShape = useCanShape(project.id, isOwner);
  const key = `review:${project.id}`;
  const versions = useLoad(key, () => listVersions(project.id));
  const links = useLoad(key && canShape ? `${key}:links` : null, () => listLinks(project.id));
  const comments = useLoad(key && versions.data ? `${key}:comments:${versions.data.map((v) => v.id).join(',')}` : null, () => listComments((versions.data ?? []).map((v) => v.id)));
  const things = useLoad(`${key}:things`, () => listEntities(project.id));
  const boards = useLoad(`${key}:boards`, () => studio.listMoodBoards(project.id));
  const [label, setLabel] = useState('');
  const [subjectValue, setSubjectValue] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [linkLabel, setLinkLabel] = useState('');
  const [audience, setAudience] = useState<ReviewLayer>('guest');
  const [reply, setReply] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const scriptTitle = useMemo(() => new Map(scripts.map((x) => [x.id, x.title])), [scripts]);
  // What can be versioned: the scripts, the boards, the cuts (their file in the Library), and every thing the project keeps, by kind.
  const groups = useMemo<ChoiceGroup[]>(() => {
    const out: ChoiceGroup[] = [];
    if (scripts.length) out.push({ label: 'Scripts', choices: scripts.map((x) => ({ value: `script:${x.id}`, label: x.title || 'Untitled script', subject: { kind: 'script', id: x.id } })) });
    const boardRows = (boards.data ?? []).filter((b) => !b.folded_at);
    if (boardRows.length) out.push({ label: 'Boards', choices: boardRows.map((b) => ({ value: `board:${b.id}`, label: b.name, subject: { kind: 'board', id: b.id } })) });
    const cutRows = (cuts.rows ?? []).filter((c) => !!c.media_id);
    if (cutRows.length) out.push({ label: 'Cuts', choices: cutRows.map((c) => ({ value: `thing:${c.media_id}`, label: c.title || 'Untitled cut', subject: { kind: 'thing', id: c.media_id as string } })) });
    const cutMedia = new Set(cutRows.map((c) => c.media_id));
    const byKind = new Map<string, Choice[]>();
    for (const e of things.data ?? []) {
      if (!PICKABLE(e.kind) || cutMedia.has(e.id)) continue;
      const list = byKind.get(e.kind) ?? [];
      list.push({ value: `thing:${e.id}`, label: e.label || 'Untitled', subject: { kind: 'thing', id: e.id } });
      byKind.set(e.kind, list);
    }
    for (const [kind, list] of Array.from(byKind.entries()).sort((a, b) => readableKind(a[0]).localeCompare(readableKind(b[0])))) {
      out.push({ label: kind === 'media' ? 'Library' : readableKind(kind), choices: list.sort((a, b) => a.label.localeCompare(b.label)) });
    }
    return out;
  }, [scripts, boards.data, cuts.rows, things.data]);
  const firstChoice = groups[0]?.choices[0]?.value ?? '';
  const chosenValue = subjectValue && groups.some((g) => g.choices.some((c) => c.value === subjectValue)) ? subjectValue : firstChoice;
  const chosen = parseChoice(chosenValue);

  /** What a version is of, as its row says: the script's title, or the label the thing or board had when it was taken. */
  const titleOf = (v: VersionRow): string => {
    const subject = subjectOf(v);
    if (subject.kind === 'script') return scriptTitle.get(subject.id) ?? 'Script';
    const data = readVersionData(v.snapshot_data);
    const kind = data?.type === 'board' ? 'Board' : data?.type === 'thing' ? (data.kind === 'media' ? 'Library' : readableKind(data.kind)) : 'Thing';
    return `${kind}: ${data?.label || 'Untitled'}`;
  };

  const reloadAll = () => { versions.reload(); links.reload(); comments.reload(); };
  const run = async (work: () => Promise<string | null>, ok: string, fail: string) => {
    setBusy(true);
    const error = await work();
    setBusy(false);
    if (error) { toast(`${fail}: ${error}`, 'error'); return false; }
    toast(ok, 'success');
    reloadAll();
    return true;
  };

  const save = async () => {
    if (!chosen) return;
    if (await run(() => saveVersion(project.id, chosen, label), 'Version saved', 'Could not save the version')) setLabel('');
  };
  const send = async (v: VersionRow) => {
    const ok = await confirm({ title: `Send version ${v.number}?`, message: 'It can’t be changed after it’s sent. You choose who sees it by making a link.', confirmLabel: 'Send' });
    if (ok) await run(() => sendVersion(v.id), 'Version sent', 'Could not send it');
  };
  const remove = async (v: VersionRow) => {
    const ok = await confirm({ title: `Delete the draft of version ${v.number}?`, message: 'Only drafts can be deleted. Ctrl/⌘ Z brings it back as it was (the same number and words, and its comments) while you stay in this session.', confirmLabel: 'Delete' });
    if (!ok) return;
    const origin = undoOrigin();
    if (await run(() => deleteDraft(v.id), 'Draft deleted', 'Could not delete it')) {
      pushUndo(`Deleted the draft of version ${v.number}`, async () => {
        const failed = await restoreDraft(v.id);
        if (failed) {
          // 23505: a newer version took the number; 23503: the script is gone; 42501 / P0002: not allowed, or nothing kept (a day passed).
          if (['23505', '23503', '42501', 'P0002'].includes(failed.code ?? '')) throw new UndoRefused(failed.code === '23505' ? 'A newer version has taken that number, so the draft was not put back.' : failed.error);
          throw new Error(failed.error);
        }
        reloadAll();
      }, origin, undefined, async () => {
        const failed = await deleteDraft(v.id);
        if (failed) throw new UndoRefused(failed);
        reloadAll();
      });
    }
  };
  const makeLink = async () => {
    const ids = Array.from(picked);
    if (!ids.length) { toast('Pick at least one sent version for the link', 'error'); return; }
    setBusy(true);
    const res = await createLink(project.id, ids, linkLabel, audience);
    setBusy(false);
    if ('error' in res) { toast(`Could not make the link: ${res.error}`, 'error'); return; }
    setPicked(new Set()); setLinkLabel('');
    try { await navigator.clipboard.writeText(reviewUrl(window.location.origin, res.link.token)); toast('Link made and copied', 'success'); }
    catch { toast('Link made — copy it from the list', 'success'); }
    reloadAll();
  };
  const copy = async (token: string) => {
    try { await navigator.clipboard.writeText(reviewUrl(window.location.origin, token)); setCopied(token); setTimeout(() => setCopied(null), 1500); }
    catch { toast('Could not copy — select the link and copy it', 'error'); }
  };
  const revoke = async (id: string) => {
    const ok = await confirm({ title: 'Revoke this link?', message: 'The client can’t open it any more. Their comments and decision stay.', confirmLabel: 'Revoke' });
    if (ok) await run(() => revokeLink(id), 'Link revoked', 'Could not revoke it');
  };
  const say = async (v: VersionRow) => {
    const text = reply[v.id] ?? '';
    if (await run(() => addTeamComment(v.id, text), 'Comment added', 'Could not add the comment')) setReply((r) => ({ ...r, [v.id]: '' }));
  };

  const list = useMemo(() => versions.data ?? [], [versions.data]);
  const sentList = list.filter((v) => v.status === 'sent');
  const commentsOf = (id: string) => (comments.data ?? []).filter((c) => c.version_id === id);
  const keyed = useMemo(() => list.map((v) => ({ id: v.id, number: v.number, key: subjectKey(v), v })), [list]);
  /** What changed since the version before it of the same thing (null for a first version). */
  const changesOf = (v: VersionRow): { from: number; lines: string[]; boards?: { before: BoardData; after: BoardData } } | null => {
    const mine = keyed.find((k) => k.id === v.id);
    const prev = mine ? previousOf(keyed, mine) : null;
    if (!prev) return null;
    const a = readVersionData(prev.v.snapshot_data);
    const b = readVersionData(v.snapshot_data);
    return { from: prev.number, lines: versionChanges(prev.v, v), boards: a?.type === 'board' && b?.type === 'board' ? { before: a, after: b } : undefined };
  };

  return (
    <div className={s.panel}>
      <div className={s.panelTitle}>Versions and review</div>
      <p className={s.hint}>Save a numbered version of a script, a board or anything in the project (a track, a scene, a character, a cut), see what changed since the last one, send it, and give a client, investor, distributor or the press a link to it. A client can also approve or ask for changes; the others read, and comment where their role allows. No account needed. A sent version never changes.</p>

      <div className={s.linkBox} style={{ margin: '12px 0', flexWrap: 'wrap' }}>
        <label className={s.srOnly} htmlFor="rv-script">What to save a version of</label>
        <Select id="rv-script" size="sm" value={chosenValue} onChange={(e) => setSubjectValue(e.target.value)} disabled={groups.length === 0}>
          {groups.length === 0 && <option value="">Nothing in this project yet</option>}
          {groups.map((g) => (
            <optgroup key={g.label} label={g.label}>
              {g.choices.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </optgroup>
          ))}
        </Select>
        <label className={s.srOnly} htmlFor="rv-label">Label</label>
        <Input id="rv-label" size="sm" placeholder="Label, e.g. Round 1" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={120} />
        <Button type="button" variant="primary" size="sm" onClick={() => void save()} disabled={busy || !chosen}>Save version</Button>
      </div>

      {versions.data === undefined && !versions.error && <SkeletonList label="Loading versions" rows={2} height={44} />}
      {versions.error != null && <p className={s.hint} style={{ color: 'var(--danger)' }}>Could not load the versions. <Button type="button" variant="quiet" size="sm" onClick={versions.reload}>Try again</Button></p>}
      {versions.data && list.length === 0 && <p className={s.hint}>No versions yet.</p>}

      <div className={s.stack} style={{ gap: 10 }}>
        {list.map((v) => {
          const state = versionState(v);
          const changes = changesOf(v);
          const data = readVersionData(v.snapshot_data);
          const fields = data?.type === 'thing' ? thingFields(data) : [];
          const links = data?.type === 'thing' ? thingLinks(data) : [];
          return (
            <div key={v.id} className={s.publishRow} style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <div style={{ minWidth: 0, flex: '1 1 260px' }}>
                <div className={s.cardTitle}>{titleOf(v)} · version {v.number}{v.label ? ` · ${v.label}` : ''}</div>
                <div className={s.hint}>{STATE_LABEL[state]}{v.guest_name && v.guest_decision ? ` — ${v.guest_name}` : ''}</div>
                {changes && (
                  <details style={{ marginTop: 6 }}>
                    <summary className={s.hint} style={{ cursor: 'pointer' }}>
                      {changes.lines.length === 0 ? `The same as version ${changes.from}` : `What changed since version ${changes.from} (${changes.lines.length})`}
                    </summary>
                    {changes.boards && <BoardVersionMap before={changes.boards.before} after={changes.boards.after} fromNumber={changes.from} toNumber={v.number} />}
                    {changes.lines.length > 0 && <ul className={s.hint} style={{ margin: '4px 0 0', paddingLeft: 16 }}>{changes.lines.map((line, i) => <li key={i}>{line}</li>)}</ul>}
                  </details>
                )}
                {data && (
                  <details style={{ marginTop: 6 }}>
                    <summary className={s.hint} style={{ cursor: 'pointer' }}>What this version holds</summary>
                    {data.type === 'thing'
                      ? (fields.length || links.length
                        ? <>
                          {fields.length > 0 && <dl className={s.hint} style={{ margin: '4px 0 0', display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: '2px 10px' }}>{fields.map((f) => <React.Fragment key={f.key}><dt>{f.name}</dt><dd style={{ margin: 0 }}>{f.value}</dd></React.Fragment>)}</dl>}
                          {links.length > 0 && <ul className={s.hint} style={{ margin: '4px 0 0', paddingLeft: 16 }}>{links.map((l, i) => <li key={i}>{l}</li>)}</ul>}
                        </>
                        : <p className={s.hint} style={{ margin: '4px 0 0' }}>Its name{data.media ? ' and its file' : ''}.</p>)
                      : <p className={s.hint} style={{ margin: '4px 0 0' }}>{data.items.length} card{data.items.length === 1 ? '' : 's'}{data.groups.length ? ` in ${data.groups.length} frame${data.groups.length === 1 ? '' : 's'}` : ''}. People on the board are left out of what a link shows.</p>}
                  </details>
                )}
                {commentsOf(v.id).map((c) => (
                  <div key={c.id} className={s.hint} style={{ marginTop: 6 }}><strong>{c.guest_name ?? 'Team'}:</strong> {c.body}</div>
                ))}
                {v.status === 'sent' && (
                  <div className={s.linkBox} style={{ marginTop: 8 }}>
                    <label className={s.srOnly} htmlFor={`rv-reply-${v.id}`}>Comment on version {v.number}</label>
                    <Input id={`rv-reply-${v.id}`} size="sm" placeholder="Comment for the client" value={reply[v.id] ?? ''} onChange={(e) => setReply((r) => ({ ...r, [v.id]: e.target.value }))} maxLength={2000} />
                    <Button type="button" variant="quiet" size="sm" onClick={() => void say(v)} disabled={busy || !(reply[v.id] ?? '').trim()}>Comment</Button>
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {v.status === 'draft' && canShape && <Button type="button" variant="primary" size="sm" onClick={() => void send(v)} disabled={busy}><Send size={12} aria-hidden /> Send</Button>}
                {v.status === 'draft' && canShape && <Button type="button" variant="quiet" size="sm" aria-label={`Delete draft of version ${v.number}`} onClick={() => void remove(v)} disabled={busy}><Trash2 size={12} aria-hidden /></Button>}
                {v.status === 'sent' && canShape && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', fontSize: 13 }}>
                    <DiscSwitch compact hideState label={`For the link: ${v.label ?? 'version'}`} text="For the link" on={picked.has(v.id)}
                      onChange={(next) => setPicked((p) => { const n = new Set(p); if (next) n.add(v.id); else n.delete(v.id); return n; })} />
                  </span>
                )}
                {state === 'approved' || state === 'changes-requested'
                  ? (canShape && <Button type="button" variant="quiet" size="sm" onClick={() => void run(() => confirmVersion(v.id), 'Confirmed', 'Could not confirm it')} disabled={busy}><Check size={12} aria-hidden /> Confirm</Button>)
                  : null}
              </div>
            </div>
          );
        })}
      </div>

      {canShape && sentList.length > 0 && (
        <div className={s.linkBox} style={{ marginTop: 14 }}>
          <label className={s.srOnly} htmlFor="rv-link-label">Link label</label>
          <Input id="rv-link-label" size="sm" placeholder="Link title they see, e.g. Spring campaign" value={linkLabel} onChange={(e) => setLinkLabel(e.target.value)} maxLength={120} />
          <label className={s.srOnly} htmlFor="rv-link-audience">Who the link is for</label>
          <Select id="rv-link-audience" size="sm" value={audience} onChange={(e) => setAudience(e.target.value as ReviewLayer)}>
            {REVIEW_LAYERS.map((l) => <option key={l} value={l}>For a {REVIEW_AUDIENCES[l].label.toLowerCase()}: {REVIEW_AUDIENCES[l].blurb}</option>)}
          </Select>
          <Button type="button" variant="primary" size="sm" onClick={() => void makeLink()} disabled={busy || picked.size === 0}><Link2 size={12} aria-hidden /> Make a link for {picked.size || 'the picked'} version{picked.size === 1 ? '' : 's'}</Button>
        </div>
      )}

      {canShape && (links.data ?? []).length > 0 && (
        <div className={s.stack} style={{ gap: 6, marginTop: 14 }}>
          <div className={s.panelTitle}>Links</div>
          {(links.data ?? []).map((l) => (
            <div key={l.id} className={s.publishRow}>
              <div style={{ minWidth: 0 }}>
                <div className={s.cardTitle}>{l.label || 'Review link'} · {audienceOf(l.layer).label} · {l.version_ids.length} version{l.version_ids.length === 1 ? '' : 's'}</div>
                <div className={s.hint}>{linkLive(l) ? 'Open' : l.revoked_at ? 'Revoked' : 'Expired'}</div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {linkLive(l) && <Button type="button" variant="quiet" size="sm" onClick={() => void copy(l.token)}>{copied === l.token ? <><Check size={12} aria-hidden /> Copied</> : <><Copy size={12} aria-hidden /> Copy</>}</Button>}
                {linkLive(l) && <Button type="button" variant="quiet" size="sm" onClick={() => void revoke(l.id)} disabled={busy}>Revoke</Button>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
