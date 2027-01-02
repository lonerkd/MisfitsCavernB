'use client';

// /admin/hub — write the hub's posts (public.hub_posts): drafts, publish and
// take back, pin, mark important (publishing an important post notifies every
// account, and so pushes to their phones). Only admins may write (RLS).

import React, { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useLoad } from '@/lib/hooks/useLoad';
import {
  listPosts, createPost, updatePost, setPublished, deletePost, checkPost, isPublished,
  HUB_AUDIENCES, HUB_KINDS, HUB_VIEWERS, AUDIENCE_LABEL, KIND_LABEL, VIEWER_LABEL, SEVERITIES, type HubPost, type HubPostInput,
} from '@/lib/hub/posts';
import { HubMarkdown } from '@/components/hub/HubMarkdown';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { countBroadcastAudience, broadcastMessage } from '@/lib/hub/broadcast';
import { SEVERITY_LABEL } from '@/lib/hub/status';
import { listConsentingProjects } from '@/lib/hub/caseStudies';
import { SkeletonList } from '@/components/ui/Skeleton';
import { DiscSwitch, SteppedDisc } from '@/components/ui/DiscSwitch';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { useLoadingHold } from '@/components/ui/useLoadingHold';

const label: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--fg-muted)' };
const EMPTY: HubPostInput = { kind: 'update', audience: 'everyone', viewer: 'everyone', title: '', body: '', cover_url: null, important: false, pinned: false };

const toInput = (p: HubPost): HubPostInput => ({ kind: p.kind, audience: p.audience, viewer: p.viewer, title: p.title, body: p.body, cover_url: p.cover_url, important: p.important, pinned: p.pinned, severity: p.severity, project_id: p.project_id });

export default function AdminHubPage() {
  const { toast } = useToast();
  const confirm = useConfirm();
  const loaded = useLoad('admin-hub', listPosts);
  const posts = useMemo(() => loaded.data ?? [], [loaded.data]);
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [draft, setDraft] = useState<HubPostInput>(EMPTY);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const productions = useLoad('admin-hub-productions', listConsentingProjects);

  const open = (p: HubPost | null) => {
    setEditing(p ? p.id : 'new');
    setDraft(p ? toInput(p) : EMPTY);
    setPreview(false);
  };

  const save = async () => {
    const checked = checkPost(draft);
    if (!checked.ok) { toast(checked.error, 'error'); return; }
    setBusy(true);
    if (editing === 'new') {
      const res = await createPost(checked.value);
      setBusy(false);
      if ('error' in res) { toast(`Could not save it: ${res.error}`, 'error'); return; }
      setEditing(res.id);
      toast('Draft saved', 'success');
    } else if (editing) {
      const error = await updatePost(editing, checked.value);
      setBusy(false);
      if (error) { toast(`Could not save it: ${error}`, 'error'); return; }
      toast('Saved', 'success');
    }
    loaded.reload();
  };

  const publish = async (p: HubPost, on: boolean) => {
    if (on && (p.important || p.kind === 'incident')) {
      const audience = !p.viewer || p.viewer === 'everyone' ? await countBroadcastAudience() : null;
      const ok = await confirm({ title: `Publish “${p.title}”?`, message: broadcastMessage(p, audience), confirmLabel: 'Publish and notify', danger: false });
      if (!ok) return;
    }
    if (!on) {
      const ok = await confirm({ title: `Take “${p.title}” back to draft?`, message: 'It disappears from the hub until you publish it again.', confirmLabel: 'Unpublish' });
      if (!ok) return;
    }
    const error = await setPublished(p.id, on);
    if (error) { toast(`Could not ${on ? 'publish' : 'unpublish'} it: ${error}`, 'error'); return; }
    toast(on ? 'Published' : 'Back to draft', 'success');
    loaded.reload();
  };

  const remove = async (p: HubPost) => {
    const ok = await confirm({ title: `Delete “${p.title}”?`, message: 'This removes it for everyone and can’t be undone.', confirmLabel: 'Delete' });
    if (!ok) return;
    const error = await deletePost(p.id);
    if (error) { toast(`Could not delete it: ${error}`, 'error'); return; }
    if (editing === p.id) setEditing(null);
    toast('Deleted', 'success');
    loaded.reload();
  };

  const current = editing && editing !== 'new' ? posts.find((p) => p.id === editing) ?? null : null;
  const waiting = useLoadingHold(loaded.loading && !loaded.data);
  const state = loaded.error ? 'error' : waiting ? 'loading' : 'ready';

  return (
    <>
      <p style={{ color: 'var(--fg-muted)', margin: '0 0 20px', maxWidth: '60ch' }}>What’s new and Learn, for everyone or one audience. Drafts are only visible to admins. Publishing a post marked important notifies every account.</p>
      <Button onClick={() => open(null)}><Plus size={14} aria-hidden /> New post</Button>

      {editing && (
        <form onSubmit={(e) => { e.preventDefault(); void save(); }} aria-label={editing === 'new' ? 'New post' : 'Edit post'} style={{ display: 'grid', gap: 12, margin: '20px 0 32px', padding: 16, borderRadius: 14, border: '1px solid rgba(var(--ink-rgb), 0.12)' }}>
          <label style={label}>Title
            <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} maxLength={200} size="sm" required />
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <label style={{ ...label, flex: '1 1 160px' }}>Section
              <Select value={draft.kind} onChange={(e) => { const kind = e.target.value as HubPostInput['kind']; setDraft({ ...draft, kind, severity: kind === 'incident' ? draft.severity ?? 'minor' : null, project_id: kind === 'case_study' ? draft.project_id ?? null : null }); }} size="sm">
                {HUB_KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
              </Select>
            </label>
            {draft.kind === 'incident' && (
              <span style={{ ...label, flex: '1 1 140px' }}>Severity
                <SteppedDisc compact label="Severity" value={draft.severity ?? 'minor'}
                  options={SEVERITIES.map((sv) => ({ value: sv, label: SEVERITY_LABEL[sv] }))}
                  onChange={(sv) => setDraft({ ...draft, severity: sv })} />
              </span>
            )}
            {draft.kind === 'case_study' && (
              <label style={{ ...label, flex: '2 1 240px' }}>Production (only owners who agreed)
                <Select value={draft.project_id ?? ''} onChange={(e) => setDraft({ ...draft, project_id: e.target.value || null })} size="sm">
                  <option value="">None</option>
                  {(productions.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                </Select>
              </label>
            )}
            <label style={{ ...label, flex: '1 1 160px' }}>Audience
              <Select value={draft.audience} onChange={(e) => setDraft({ ...draft, audience: e.target.value as HubPostInput['audience'] })} size="sm">
                {HUB_AUDIENCES.map((a) => <option key={a} value={a}>{AUDIENCE_LABEL[a]}</option>)}
              </Select>
            </label>
            <label style={{ ...label, flex: '1 1 160px' }}>Shown to
              <Select value={draft.viewer ?? 'everyone'} onChange={(e) => setDraft({ ...draft, viewer: e.target.value as HubPostInput['viewer'], important: e.target.value === 'everyone' ? draft.important : false })} size="sm">
                {HUB_VIEWERS.map((v) => <option key={v} value={v}>{VIEWER_LABEL[v]}</option>)}
              </Select>
            </label>
            <label style={{ ...label, flex: '2 1 240px' }}>Cover image (https link, optional)
              <Input value={draft.cover_url ?? ''} onChange={(e) => setDraft({ ...draft, cover_url: e.target.value })} placeholder="https://…" size="sm" />
            </label>
          </div>
          <div style={{ display: 'flex', gap: 8, fontSize: 13 }}>
            <button type="button" onClick={() => setPreview(false)} aria-pressed={!preview} style={{ background: 'none', border: 'none', color: preview ? 'var(--fg-muted)' : 'var(--fg-strong)', cursor: 'pointer', textDecoration: preview ? 'none' : 'underline' }}>Write</button>
            <button type="button" onClick={() => setPreview(true)} aria-pressed={preview} style={{ background: 'none', border: 'none', color: preview ? 'var(--fg-strong)' : 'var(--fg-muted)', cursor: 'pointer', textDecoration: preview ? 'underline' : 'none' }}>Preview</button>
          </div>
          {preview
            ? <div style={{ minHeight: 200, padding: 12, borderRadius: 8, border: '1px solid rgba(var(--ink-rgb), 0.08)' }}><HubMarkdown source={draft.body} /></div>
            : (
              <label style={label}>Body, in markdown: # heading, **bold**, *italic*, - list, [link](https://…)
                <Textarea value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} rows={14} maxLength={50000} autoResize={false} style={{ '--ui': 'var(--mono)' } as React.CSSProperties} />
              </label>
            )}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: 13 }}>
            <DiscSwitch compact hideState label="Pinned to the top" text="Pinned to the top" on={draft.pinned} onChange={(next) => setDraft({ ...draft, pinned: next })} />
            <DiscSwitch compact hideState label="Important: notify everyone when published" text="Important: notify everyone when published" on={draft.important} onChange={(next) => setDraft({ ...draft, important: next })} />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button type="submit" disabled={busy}>{busy ? 'Saving…' : editing === 'new' ? 'Save draft' : 'Save'}</Button>
            {current && <Button type="button" variant="ghost" onClick={() => void publish(current, !isPublished(current))}>{isPublished(current) ? 'Unpublish' : 'Publish now'}</Button>}
            <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Close</Button>
          </div>
        </form>
      )}

      {state === 'loading' && <SkeletonList label="Loading posts" rows={3} height={64} style={{ marginTop: 20 }} />}
      {state === 'error' && <p role="alert" style={{ color: 'var(--danger)', marginTop: 20 }}>Could not load the posts. <Button type="button" onClick={loaded.reload} variant="ghost" size="sm">Try again</Button></p>}
      {state === 'ready' && posts.length === 0 && <p style={{ color: 'var(--fg-muted)', marginTop: 20 }}>No posts yet.</p>}
      {state === 'ready' && posts.length > 0 && (
        <ul style={{ listStyle: 'none', margin: '20px 0 0', padding: 0, display: 'grid', gap: 8 }}>
          {posts.map((p) => (
            <li key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', borderRadius: 8, border: '1px solid var(--line)' }}>
              <button type="button" onClick={() => open(p)} style={{ flex: 1, textAlign: 'left', background: 'none', border: 'none', color: 'var(--fg-strong)', cursor: 'pointer', fontSize: 15 }}>
                {p.title}
                <span style={{ display: 'block', fontSize: 12, color: 'var(--fg-muted)' }}>
                  {KIND_LABEL[p.kind]} · {AUDIENCE_LABEL[p.audience]} · {isPublished(p) ? `Published ${new Date(p.published_at!).toLocaleDateString()}` : p.published_at ? 'Scheduled' : 'Draft'}{p.pinned ? ' · Pinned' : ''}{p.important ? ' · Important' : ''}
                </span>
              </button>
              <Button type="button" variant="ghost" onClick={() => void publish(p, !isPublished(p))}>{isPublished(p) ? 'Unpublish' : 'Publish'}</Button>
              <Button type="button" variant="danger" size="sm" aria-label={`Delete ${p.title}`} onClick={() => void remove(p)}><Trash2 size={14} aria-hidden /> Delete</Button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
