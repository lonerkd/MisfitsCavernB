'use client';

// The client's side of a review: read each version, comment, approve or ask for
// changes. They give a name (nothing else); the page says so. Every action goes
// through the review RPCs with the link's token. A version can be of a script, of
// a board (its cards, frames and pinned notes) or of any thing in the project (its
// fields, and its file when it has one, such as a cut); when the link also holds the
// version before it of the same thing, the card says what changed.

import React, { useState } from 'react';
import { guestComment, guestDecide, type GuestReview, type GuestVersion } from '@/lib/review/versions';
import { parseCopy } from '@/lib/ad/copy';
import { audienceOf } from '@/lib/review/audiences';
import { readVersionData, thingFields, versionChanges, type BoardData, type ThingData } from '@/lib/review/compare';
import { readableKind } from '@/lib/studio/canvas';

const field: React.CSSProperties = { background: 'rgba(var(--ink-rgb), 0.05)', border: '1px solid rgba(var(--ink-rgb), 0.14)', borderRadius: 8, padding: '8px 12px', color: 'var(--fg-strong)', fontSize: 15, width: '100%' };
const btn = (primary: boolean): React.CSSProperties => ({
  padding: '10px 16px', borderRadius: 8, fontSize: 14, cursor: 'pointer', fontWeight: 600,
  border: `1px solid ${primary ? 'var(--accent)' : 'rgba(var(--ink-rgb), 0.2)'}`,
  background: primary ? 'var(--accent)' : 'transparent', color: primary ? 'var(--bg)' : 'var(--fg)',
});
const stamp = (at: string) => new Date(at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const panel: React.CSSProperties = { background: 'rgba(var(--ink-rgb), 0.04)', borderRadius: 8, padding: 12 };

function ThingBody({ d, urls }: { d: ThingData; urls: Record<string, string> }) {
  const fields = thingFields(d);
  const src = d.media?.storage_path ? urls[d.media.storage_path] : d.media?.external_url;
  return (
    <div style={{ display: 'grid', gap: 12, marginBottom: 16 }}>
      {d.media && (
        <div style={panel}>
          {src && d.media.kind === 'video' && <video controls preload="metadata" src={src} style={{ width: '100%', borderRadius: 4 }} />}
          {src && d.media.kind === 'audio' && <audio controls preload="metadata" src={src} style={{ width: '100%' }} />}
          {/* eslint-disable-next-line @next/next/no-img-element -- a signed storage URL or an image from any host */}
          {src && d.media.kind === 'image' && <img src={src} alt={d.label} style={{ maxWidth: '100%', borderRadius: 4 }} referrerPolicy="no-referrer" />}
          {src && !['video', 'audio', 'image'].includes(d.media.kind ?? '') && <a href={src} target="_blank" rel="noopener noreferrer nofollow">Open the file</a>}
          {!src && <span style={{ color: 'var(--fg-muted)' }}>The file can’t be shown here.</span>}
        </div>
      )}
      {fields.length > 0 && (
        <dl style={{ ...panel, margin: 0, display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: '6px 14px' }}>
          {fields.map((f) => (
            <React.Fragment key={f.key}>
              <dt style={{ fontSize: 13, color: 'var(--fg-muted)' }}>{f.name}</dt>
              <dd style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{f.value}</dd>
            </React.Fragment>
          ))}
        </dl>
      )}
      {!d.media && fields.length === 0 && <p style={{ ...panel, margin: 0, color: 'var(--fg-muted)' }}>Nothing more than its name was sent.</p>}
    </div>
  );
}

function BoardBody({ d, urls }: { d: BoardData; urls: Record<string, string> }) {
  const inFrame = new Map<string, typeof d.items>();
  const loose: typeof d.items = [];
  for (const c of d.items) {
    const g = c.group_id && d.groups.some((x) => x.id === c.group_id) ? c.group_id : null;
    if (g) inFrame.set(g, [...(inFrame.get(g) ?? []), c]); else loose.push(c);
  }
  const tile = (c: BoardData['items'][number]) => {
    const src = c.media?.kind === 'image' ? (c.media.storage_path ? urls[c.media.storage_path] : c.media.external_url) : null;
    return (
      <li key={c.id} style={{ ...panel, listStyle: 'none', display: 'grid', gap: 6, alignContent: 'start' }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a signed storage URL or an image from any host */}
        {src && <img src={src} alt={c.media?.title ?? ''} loading="lazy" referrerPolicy="no-referrer" style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', borderRadius: 4 }} />}
        {c.entity && <span style={{ fontSize: 12, color: 'var(--fg-muted)' }}>{readableKind(c.entity.kind)}</span>}
        <span style={{ whiteSpace: 'pre-wrap' }}>{c.entity ? c.entity.label : c.note || c.media?.title || 'A card'}</span>
        {(c.pins ?? []).length > 0 && (
          <ol style={{ margin: 0, paddingLeft: 16, fontSize: 13, color: 'var(--fg-muted)' }}>{(c.pins ?? []).map((p) => <li key={p.id}>{p.text}</li>)}</ol>
        )}
      </li>
    );
  };
  const grid: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 10, margin: 0, padding: 0 };
  return (
    <div style={{ display: 'grid', gap: 16, marginBottom: 16 }}>
      {d.items.length === 0 && <p style={{ ...panel, margin: 0, color: 'var(--fg-muted)' }}>The board was empty when this version was saved.</p>}
      {d.groups.filter((g) => inFrame.has(g.id)).map((g) => (
        <section key={g.id} aria-label={g.label}>
          <h3 style={{ margin: '0 0 6px', fontSize: 13, color: 'var(--fg-muted)' }}>{g.label}</h3>
          <ul style={grid}>{(inFrame.get(g.id) ?? []).map(tile)}</ul>
        </section>
      ))}
      {loose.length > 0 && <ul style={grid}>{loose.map(tile)}</ul>}
    </div>
  );
}

function VersionCard({ token, v, previous, urls, name, canComment, canDecide }: { token: string; v: GuestVersion; previous: GuestVersion | null; urls: Record<string, string>; name: string; canComment: boolean; canDecide: boolean }) {
  const [decision, setDecision] = useState(v.decision);
  const [comments, setComments] = useState(v.comments);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const copy = v.script_format === 'copy' ? parseCopy(v.snapshot) : null;
  const data = readVersionData(v.snapshot_data);
  const changes = previous ? versionChanges(previous, v) : null;
  const kindLabel = data?.type === 'board' ? 'Board' : data?.type === 'thing' ? (data.kind === 'media' ? 'From the library' : readableKind(data.kind)) : null;

  const needName = () => {
    if (!name.trim()) { setNote('Add your name first, so the team knows who you are.'); return true; }
    return false;
  };
  const comment = async () => {
    if (needName() || !text.trim()) return;
    setBusy(true);
    const ok = await guestComment(token, v.id, name.trim(), text.trim());
    setBusy(false);
    if (!ok) { setNote('We couldn’t send that. The link may have closed, or the comment is too long.'); return; }
    setComments((c) => [...c, { name: name.trim(), from_team: false, body: text.trim(), at: new Date().toISOString() }]);
    setText('');
    setNote(null);
  };
  const decide = async (d: 'approved' | 'changes_requested') => {
    if (needName()) return;
    setBusy(true);
    const ok = await guestDecide(token, v.id, d, name.trim(), text.trim());
    setBusy(false);
    if (!ok) { setNote('We couldn’t record that. The link may have closed, or the team has already confirmed this version.'); return; }
    if (text.trim()) setComments((c) => [...c, { name: name.trim(), from_team: false, body: text.trim(), at: new Date().toISOString() }]);
    setDecision(d);
    setText('');
    setNote(null);
  };

  return (
    <article aria-label={`${v.script_title}, version ${v.number}`} style={{ border: '1px solid rgba(var(--ink-rgb), 0.14)', borderRadius: 14, padding: 16, marginBottom: 24 }}>
      <header style={{ marginBottom: 12 }}>
        <h2 style={{ fontFamily: 'var(--display)', fontSize: '1.3rem', margin: 0 }}>{v.script_title}</h2>
        <div style={{ fontSize: 13, color: 'var(--fg-muted)' }}>{kindLabel ? `${kindLabel} · ` : ''}Version {v.number}{v.label ? ` · ${v.label}` : ''}{v.sent_at ? ` · sent ${stamp(v.sent_at)}` : ''}</div>
      </header>
      {changes && previous && (
        <section aria-label={`What changed since version ${previous.number}`} style={{ ...panel, marginBottom: 12, border: '1px solid rgba(var(--accent-rgb), 0.3)' }}>
          <h3 style={{ margin: '0 0 6px', fontSize: 13 }}>{changes.length ? `What changed since version ${previous.number}` : `The same as version ${previous.number}`}</h3>
          {changes.length > 0 && <ul style={{ margin: 0, paddingLeft: 16 }}>{changes.map((line, i) => <li key={i}>{line}</li>)}</ul>}
        </section>
      )}
      {data?.type === 'thing' ? <ThingBody d={data} urls={urls} /> : data?.type === 'board' ? <BoardBody d={data} urls={urls} /> : copy ? (
        <div style={{ display: 'grid', gap: 12, marginBottom: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
            {(['VISUAL', 'VO', 'SFX'] as const).map((section) => (
              <section key={section} style={{ background: 'rgba(var(--ink-rgb), 0.04)', borderRadius: 8, padding: 12 }}>
                <h3 style={{ margin: '0 0 6px', fontSize: 12, color: 'var(--fg-muted)' }}>{section === 'VISUAL' ? 'Picture' : section === 'VO' ? 'Voice-over' : 'Sound effects'}</h3>
                <div style={{ whiteSpace: 'pre-wrap' }}>{copy[section] || '—'}</div>
              </section>
            ))}
          </div>
          {(['HEADLINE', 'BODY', 'CTA'] as const).map((section) => copy[section] && (
            <section key={section} style={{ background: 'rgba(var(--ink-rgb), 0.04)', borderRadius: 8, padding: 12 }}>
              <h3 style={{ margin: '0 0 6px', fontSize: 12, color: 'var(--fg-muted)' }}>{section === 'CTA' ? 'Call to action' : section === 'BODY' ? 'Body copy' : 'Headline'}</h3>
              <div style={{ whiteSpace: 'pre-wrap' }}>{copy[section]}</div>
            </section>
          ))}
        </div>
      ) : <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'var(--script)', fontSize: 15, lineHeight: 1.5, background: 'rgba(var(--ink-rgb), 0.04)', borderRadius: 8, padding: 14, margin: '0 0 16px', overflowX: 'auto' }}>{v.snapshot || '(empty)'}</pre>}

      {decision && (
        <p role="status" style={{ margin: '0 0 12px', fontWeight: 600, color: decision === 'approved' ? 'var(--ok, var(--accent))' : 'var(--warn)' }}>
          {decision === 'approved' ? 'You approved this version.' : 'You asked for changes.'} The team has been told.
        </p>
      )}

      {comments.length > 0 && (
        <ol style={{ listStyle: 'none', margin: '0 0 12px', padding: 0, display: 'grid', gap: 8 }}>
          {comments.map((c, i) => (
            <li key={i} style={{ padding: 10, borderRadius: 8, border: '1px solid var(--line)', background: c.from_team ? 'rgba(var(--accent-rgb), 0.06)' : 'transparent' }}>
              <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>{c.from_team ? `${c.name} (the team)` : c.name} · {stamp(c.at)}</div>
              <div style={{ whiteSpace: 'pre-wrap' }}>{c.body}</div>
            </li>
          ))}
        </ol>
      )}

      {(canComment || canDecide) && (
        <div style={{ display: 'grid', gap: 8 }}>
          <label style={{ display: 'grid', gap: 4, fontSize: 12, color: 'var(--fg-muted)' }}>{canDecide ? 'Your comment (optional with a decision)' : 'Your comment'}
            <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} rows={3} style={field} />
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {canDecide && <button type="button" style={btn(true)} disabled={busy} onClick={() => void decide('approved')}>Approve this version</button>}
            {canDecide && <button type="button" style={btn(false)} disabled={busy} onClick={() => void decide('changes_requested')}>Ask for changes</button>}
            {canComment && <button type="button" style={btn(false)} disabled={busy || !text.trim()} onClick={() => void comment()}>Send comment</button>}
          </div>
          {note && <p role="alert" style={{ margin: 0, color: 'var(--danger)' }}>{note}</p>}
        </div>
      )}
    </article>
  );
}

/** The version just before this one of the same thing, when the link holds it too. */
function previousOnLink(versions: GuestVersion[], v: GuestVersion): GuestVersion | null {
  const key = (x: GuestVersion) => `${x.subject ?? 'script'}:${x.subject_id ?? x.script_title}`;
  let best: GuestVersion | null = null;
  for (const o of versions) if (o.id !== v.id && key(o) === key(v) && o.number < v.number && (!best || o.number > best.number)) best = o;
  return best;
}

export function ReviewClient({ token, review, urls = {} }: { token: string; review: GuestReview; urls?: Record<string, string> }) {
  const [name, setName] = useState('');
  const audience = audienceOf(review.layer);
  return (
    <div style={{ maxWidth: 760, margin: '0 auto', padding: '32px 16px 96px', color: 'var(--fg)' }}>
      <h1 style={{ fontFamily: 'var(--display)', fontSize: 'var(--display-4)', fontWeight: 800, margin: '0 0 4px' }}>{review.label || 'For your review'}</h1>
      <p style={{ color: 'var(--fg-muted)', margin: '0 0 20px', maxWidth: '60ch' }}>
        {audience.canDecide
          ? 'Read each version, then approve it, ask for changes, or leave a comment. You don’t need an account — we only ask for your name, which the team sees next to what you write. Anyone with this link can do the same.'
          : audience.canComment
            ? 'Read each version and leave a comment if you have one. You don’t need an account — we only ask for your name, which the team sees next to what you write. This link is for reading and comments: approval is the client’s.'
            : 'Read each version. This link is for reading only. You don’t need an account.'}
      </p>
      {audience.canComment && (
        <label style={{ display: 'grid', gap: 4, fontSize: 12, color: 'var(--fg-muted)', maxWidth: 320, marginBottom: 24 }}>Your name
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" style={field} />
        </label>
      )}
      {review.versions.length === 0 && <p style={{ color: 'var(--fg-muted)' }}>Nothing has been sent on this link yet.</p>}
      {review.versions.map((v) => <VersionCard key={v.id} token={token} v={v} previous={previousOnLink(review.versions, v)} urls={urls} name={name} canComment={audience.canComment} canDecide={audience.canDecide} />)}
    </div>
  );
}
