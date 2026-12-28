'use client';

// The Lounge's channel dialogs, on the suite primitives (design upgrade
// Wave 2 proof migration): Modal chrome, SegmentedControl, Card options,
// Chip toggles — no hand-rolled veil, no raw buttons, sentence case.

import { DiscSwitch } from '@/components/ui/DiscSwitch';
import React, { useState, useEffect, useCallback } from 'react';
import { Hash, X, Volume2 } from 'lucide-react';
import { audienceOptions, defaultPostPolicy, type ChannelAudience } from '@/lib/lounge/audience';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Card } from '@/components/ui/Card';
import { supabase } from '@/lib/supabase/client';
import { findPeopleByName } from '@/lib/supabase/profiles';
import { listChannelMembers, addChannelMember, removeChannelMember, updateChannel, deleteChannel, hasDiscordWebhook, setDiscordWebhook, removeDiscordWebhook, learnDiscordChannel, setChannelMemberRights, type Channel, type ChannelMember } from '@/lib/supabase/channels';
import { useConfirm } from '@/components/ui/Confirm';
import { LoadingText } from '@/components/ui/Skeleton';

const label: React.CSSProperties = { fontSize: 11, fontWeight: 600, color: 'var(--fg-muted)', display: 'block', marginBottom: 8 };
const hint: React.CSSProperties = { display: 'block', fontSize: 11, color: 'var(--fg-dim)', marginTop: 2, lineHeight: 1.35 };

export function NewChannelModal({ projectTitle, scope, onClose, onCreate }: {
  projectTitle: string; scope: 'project' | 'community'; onClose: () => void;
  onCreate: (v: { name: string; type: 'text' | 'voice'; audience: ChannelAudience; is_private: boolean; post_policy: 'viewers' | 'members' | 'managers' }) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [type, setType] = useState<'text' | 'voice'>('text');
  const [audience, setAudience] = useState<ChannelAudience>(scope === 'community' ? 'users' : 'team');
  const [isPrivate, setIsPrivate] = useState(false);
  const [postPolicy, setPostPolicy] = useState<'viewers' | 'members' | 'managers'>('viewers');
  const [busy, setBusy] = useState(false);
  const submit = async () => { if (!name.trim() || busy) return; setBusy(true); try { await onCreate({ name, type, audience, is_private: isPrivate, post_policy: postPolicy }); } finally { setBusy(false); } };
  return (
    <Modal title="New channel" eyebrow={projectTitle} onClose={onClose} actions={<>
      <Button variant="quiet" size="sm" onClick={onClose}>Cancel</Button>
      <Button size="sm" onClick={submit} disabled={!name.trim() || busy} isLoading={busy}>Create channel</Button>
    </>}>
      <div style={{ marginBottom: 16 }}>
        <span style={label}>Type</span>
        <SegmentedControl label="Channel type" layoutId="new-channel-type" value={type} onChange={setType} options={[
          { value: 'text', label: <><Hash size={14} aria-hidden /> Text</> },
          { value: 'voice', label: <><Volume2 size={14} aria-hidden /> Voice</> },
        ]} />
      </div>

      <Input
        autoFocus
        label="Name"
        value={name}
        onChange={e => setName(e.target.value)}
        onKeyDown={e => e.key === 'Enter' && submit()}
        placeholder="e.g. writers-room"
      />

      <div style={{ marginBottom: 16 }} role="radiogroup" aria-label="Who it’s for">
        <span style={label}>Who it’s for</span>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {audienceOptions(scope).map((o) => (
            <Card key={o.id} size="sm" selected={audience === o.id} role="radio" aria-checked={audience === o.id}
              onClick={() => { setAudience(o.id); setPostPolicy(defaultPostPolicy(o.id)); }}>
              <span style={{ display: 'block', fontSize: 12 }}>{o.label}</span>
              <span style={hint}>{o.hint}</span>
            </Card>
          ))}
        </div>
      </div>

      <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div><div style={{ fontSize: 12, color: 'var(--fg)' }}>Private channel</div><div style={{ fontSize: 11, color: 'var(--fg-dim)', marginTop: 2 }}>Invite-only, within who it’s for</div></div>
        <DiscSwitch on={isPrivate} onChange={setIsPrivate} label="Private channel" />
      </div>

      {type === 'text' && (
        <div>
          <span style={label}>Who can post</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }} role="radiogroup" aria-label="Who can post">
            {([['viewers', 'Everyone who can see it'], ['members', 'Only explicit members'], ['managers', 'Only managers (announcements)']] as const).map(([v, d]) => (
              <Card key={v} size="sm" selected={postPolicy === v} role="radio" aria-checked={postPolicy === v} onClick={() => setPostPolicy(v)}>
                <span style={{ fontSize: 12 }}>{d}</span>
              </Card>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}

export function ManageChannelModal({ channel, meId, onClose, onChanged }: { channel: Channel; meId?: string; onClose: () => void; onChanged: () => void }) {
  const [members, setMembers] = useState<ChannelMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  // People found for a query, tagged with it: "searching" is a query without its answer yet.
  const [found, setFound] = useState<{ q: string; users: { id: string; username: string }[] } | null>(null);
  const [postPolicy, setPostPolicy] = useState(channel.post_policy);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [discordConnected, setDiscordConnected] = useState(false);
  const [discordInput, setDiscordInput] = useState('');
  const [discordBusy, setDiscordBusy] = useState(false);
  const confirm = useConfirm();

  const refresh = useCallback(async () => { setMembers(await listChannelMembers(channel.id)); setLoading(false); }, [channel.id]);
  useEffect(() => {
    let alive = true;
    listChannelMembers(channel.id).then((m) => { if (alive) { setMembers(m); setLoading(false); } });
    return () => { alive = false; };
  }, [channel.id]);
  useEffect(() => { hasDiscordWebhook(channel.id).then(setDiscordConnected); }, [channel.id]);

  const q = query.trim();
  const results = q && found ? found.users.filter(u => !members.some(m => m.user_id === u.id)) : [];
  const searching = !!q && found?.q !== q;
  useEffect(() => {
    if (!q) return;
    let live = true;
    const t = setTimeout(async () => {
      const users = await findPeopleByName(q).catch(() => { if (live) setErr('Could not search people.'); return []; });
      if (live) setFound({ q, users });
    }, 220);
    return () => { live = false; clearTimeout(t); };
  }, [q]);

  const doAdd = async (u: { id: string; username: string }) => {
    setBusy(true); setErr(null);
    const e = await addChannelMember(channel.id, u.id, { can_post: true, can_manage: false });
    setBusy(false); setQuery('');
    if (e) { setErr(e); return; }
    await refresh(); onChanged();
  };
  const doRemove = async (m: ChannelMember) => { setBusy(true); const e = await removeChannelMember(m.id); setBusy(false); if (e) { setErr(e); return; } await refresh(); onChanged(); };
  const toggle = async (m: ChannelMember, field: 'can_post' | 'can_manage') => {
    setBusy(true); setErr(null);
    const e = await setChannelMemberRights(m.id, { [field]: !m[field] });
    setBusy(false);
    if (e) setErr(e);
    await refresh();
  };
  const savePolicy = async (p: 'viewers' | 'members' | 'managers') => {
    const was = postPolicy; setPostPolicy(p); setErr(null);
    const e = await updateChannel(channel.id, { post_policy: p });
    if (e) { setPostPolicy(was); setErr(e); return; }
    onChanged();
  };
  const [audience, setAudience] = useState<ChannelAudience>(channel.audience);
  const saveAudience = async (a: ChannelAudience) => {
    const was = audience; setAudience(a); setErr(null);
    const e = await updateChannel(channel.id, { audience: a });
    if (e) { setAudience(was); setErr(e); return; }
    onChanged();
  };
  const saveDiscordWebhook = async () => {
    const url = discordInput.trim();
    if (!url) return;
    setDiscordBusy(true);
    setErr(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setErr('Your session has expired — sign in again to connect a webhook.');
        setDiscordBusy(false);
        return;
      }

      const testRes = await fetch('/api/discord/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ webhookUrl: url }),
      });
      const test = await testRes.json();
      if (!test.ok) { setErr(test.error || 'Could not verify that webhook.'); setDiscordBusy(false); return; }
    } catch {
      setErr('Could not reach the server to verify that webhook.'); setDiscordBusy(false); return;
    }
    const e = await setDiscordWebhook(channel.id, url);
    if (e) { setDiscordBusy(false); setErr(e); return; }
    const learned = await learnDiscordChannel(channel.id);
    setDiscordBusy(false);
    setDiscordInput(''); setDiscordConnected(true);
    if (learned === 'taken') setErr('Connected: messages go out to Discord. That Discord channel is already connected to another Lounge channel, so /post and the bot keep posting there, not here.');
  };
  const clearDiscordWebhook = async () => {
    setDiscordBusy(true);
    const e = await removeDiscordWebhook(channel.id);
    setDiscordBusy(false);
    if (e) { setErr(e); return; }
    setDiscordConnected(false);
  };
  const doDelete = async () => {
    if (!await confirm({ title: `Delete #${channel.name}?`, message: 'All its messages will be removed. This cannot be undone.', confirmLabel: 'Delete' })) return;
    setBusy(true); const e = await deleteChannel(channel.id); setBusy(false);
    if (e) { setErr(e); return; }
    onChanged(); onClose();
  };

  return (
    <Modal title={channel.name} eyebrow="Manage channel" onClose={onClose} closeLabel="Close manage channel" actions={<>
      <Button variant="danger" size="sm" onClick={doDelete} disabled={busy} style={{ marginRight: 'auto' }}>Delete channel</Button>
      <Button size="sm" onClick={onClose}>Done</Button>
    </>}>
      <div style={{ marginBottom: 16 }} role="radiogroup" aria-label="Who it’s for">
        <span style={label}>Who it’s for</span>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {audienceOptions(channel.project_id ? 'project' : 'community').map((o) => (
            <Card key={o.id} size="sm" selected={audience === o.id} role="radio" aria-checked={audience === o.id}
              onClick={() => void saveAudience(o.id)}>
              <span style={{ fontSize: 12 }}>{o.label}</span>
            </Card>
          ))}
        </div>
      </div>

      {channel.type === 'text' && (
        <div style={{ marginBottom: 20 }}>
          <span style={label}>Who can post</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }} role="radiogroup" aria-label="Who can post">
            {([['viewers', 'Everyone who can see it'], ['members', 'Only explicit members'], ['managers', 'Only managers (announcements)']] as const).map(([v, d]) => (
              <Card key={v} size="sm" selected={postPolicy === v} role="radio" aria-checked={postPolicy === v} onClick={() => savePolicy(v)}>
                <span style={{ fontSize: 12 }}>{d}</span>
              </Card>
            ))}
          </div>
        </div>
      )}

      {channel.type === 'text' && (
        <div style={{ marginBottom: 20 }}>
          <span style={label}>Discord bridge</span>
          <div style={{ fontSize: 11, color: 'var(--fg-muted)', marginBottom: 8 }}>
            Messages posted here also go to a Discord channel through its webhook. Once it is connected, people with a linked Discord account can post back from Discord with /post and /meet, and with the Cavern’s bot, by typing there. The webhook URL is write-only once set: it can be replaced but never viewed again.
          </div>
          {discordConnected ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 8, background: 'color-mix(in srgb, var(--ok) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--ok) 25%, transparent)' }}>
              <span style={{ fontSize: 12, color: 'var(--ok)' }}>● Connected</span>
              <Button variant="quiet" size="sm" onClick={clearDiscordWebhook} disabled={discordBusy} style={{ marginLeft: 'auto' }}>Disconnect</Button>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
              <div style={{ flex: 1 }}><Input label="Webhook URL" value={discordInput} onChange={e => setDiscordInput(e.target.value)} type="password" /></div>
              <Button size="sm" onClick={saveDiscordWebhook} disabled={discordBusy || !discordInput.trim()} isLoading={discordBusy}>Connect</Button>
            </div>
          )}
        </div>
      )}

      {channel.is_private && (
        <div style={{ marginBottom: 20 }}>
          <Input label="Add member" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by username…" />
          {(searching || results.length > 0) && (
            <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {searching && <div style={{ fontSize: 11, color: 'var(--fg-dim)', padding: 6 }}>Searching…</div>}
              {results.map(u => (
                <Card key={u.id} size="sm" disabled={busy} onClick={() => doAdd(u)}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ width: 26, height: 26, borderRadius: '50%', background: 'var(--accent)', color: 'var(--on-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700 }}>{u.username.charAt(0).toUpperCase()}</span>
                    <span style={{ fontSize: 13 }}>{u.username}</span>
                    <span style={{ marginLeft: 'auto', fontSize: 11, fontWeight: 600, color: 'var(--accent)' }}>Add</span>
                  </span>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      <span style={label}>{channel.is_private ? `Members (${members.length})` : 'Roster'}</span>
      {loading ? (
        <div style={{ fontSize: 11, color: 'var(--fg-dim)', padding: 12 }}><LoadingText label="Loading members" /></div>
      ) : members.length === 0 ? (
        <div style={{ fontSize: 11, color: 'var(--fg-dim)', padding: 12 }}>{channel.is_private ? 'No explicit members yet — add someone above.' : 'Public channel — everyone with project access can see it.'}</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {members.map(m => (
            <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 8, background: 'rgba(var(--ink-rgb), 0.03)', border: '1px solid rgba(var(--ink-rgb), 0.06)' }}>
              <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'rgba(var(--ink-rgb), 0.1)', color: 'var(--fg-strong)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700 }}>{(m.profiles?.username || '?').charAt(0).toUpperCase()}</div>
              <span style={{ fontSize: 13, color: 'var(--fg-strong)' }}>{m.profiles?.username || 'unknown'}{m.user_id === meId && <span style={{ color: 'var(--fg-dim)', fontSize: 11 }}> (you)</span>}</span>
              <div style={{ marginLeft: 'auto', display: 'flex', gap: 6, alignItems: 'center' }}>
                <DiscSwitch compact hideState label={`Can post: ${m.profiles?.username || 'member'}`} text="Post" title="Can post"
                  on={m.can_post} disabled={busy} onChange={() => toggle(m, 'can_post')} />
                <DiscSwitch compact hideState label={`Can manage: ${m.profiles?.username || 'member'}`} text="Manage" title="Can manage"
                  on={m.can_manage} disabled={busy} onChange={() => toggle(m, 'can_manage')} />
                <Button variant="icon" size="sm" aria-label="Remove" title="Remove" disabled={busy} onClick={() => doRemove(m)}><X size={14} aria-hidden /></Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {err && <div style={{ marginTop: 12, fontSize: 11, color: 'var(--danger)' }} role="alert">{err}</div>}
    </Modal>
  );
}
