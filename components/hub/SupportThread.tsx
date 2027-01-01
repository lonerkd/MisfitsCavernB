'use client';

// A support case's conversation and a reply box — the same for the person who
// opened it (/help/[id]) and for admins (/admin/support). The database
// moves the case's status and notifies the other side on each message.

import { useState } from 'react';
import { useLoad } from '@/lib/hooks/useLoad';
import { listMessages, screenshotUrls, sendMessage, type SupportCase } from '@/lib/hub/support';
import { Button } from '@/components/ui/Button';
import { FileButton } from '@/components/ui/FileButton';
import { useToast } from '@/components/ui/Toast';
import { SkeletonList } from '@/components/ui/Skeleton';
import { Textarea } from '@/components/ui/Textarea';
import { useLoadingHold } from '@/components/ui/useLoadingHold';

const stamp = (at: string) => new Date(at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function SupportThread({ kase, viewer, onChange }: { kase: SupportCase; viewer: 'person' | 'admin'; onChange: () => void }) {
  const { toast } = useToast();
  const messages = useLoad(`support-messages:${kase.id}`, () => listMessages(kase.id));
  const shots = useLoad(`support-shots:${kase.id}:${messages.data?.length ?? 0}`, () => screenshotUrls((messages.data ?? []).flatMap((m) => (m.attachment_path ? [m.attachment_path] : []))));
  const [file, setFile] = useState<File | null>(null);
  const waiting = useLoadingHold(messages.loading && !messages.data);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setBusy(true);
    const error = await sendMessage(kase.id, text, file);
    setBusy(false);
    if (error) { toast(`Could not send it: ${error}`, 'error'); return; }
    setText('');
    setFile(null);
    messages.reload();
    onChange();
  };

  const who = (fromAdmin: boolean) => (fromAdmin ? (viewer === 'admin' ? 'Support (admin)' : 'Misfits Cavern support') : viewer === 'admin' ? 'Them' : 'You');

  return (
    <section aria-label="Conversation" style={{ display: 'grid', gap: 12 }}>
      {messages.error != null && (
        <p role="alert" style={{ color: 'var(--danger)' }}>
          Could not load the conversation. <Button type="button" onClick={messages.reload} variant="ghost" size="sm">Try again</Button>
        </p>
      )}
      {waiting && messages.error == null && <SkeletonList label="Loading the conversation" rows={2} height={64} />}
      <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 10 }}>
        {(waiting ? [] : messages.data ?? []).map((m) => (
          <li key={m.id} style={{ padding: 12, borderRadius: 14, border: '1px solid var(--line)', background: m.from_admin ? 'rgba(var(--accent-rgb), 0.06)' : 'var(--glass)' }}>
            <div style={{ fontSize: 12, color: 'var(--fg-muted)', marginBottom: 4 }}>{who(m.from_admin)} · {stamp(m.created_at)}</div>
            <div style={{ whiteSpace: 'pre-wrap', color: 'var(--fg-strong)' }}>{m.body}</div>
            {m.attachment_path && (shots.data?.[m.attachment_path]
              ? <a href={shots.data[m.attachment_path]} target="_blank" rel="noreferrer"><img src={shots.data[m.attachment_path]} alt="Screenshot attached to this message" style={{ marginTop: 8, maxWidth: '100%', maxHeight: 240, borderRadius: 8 }} /></a>
              : <div style={{ marginTop: 8, fontSize: 12, color: 'var(--fg-muted)' }}>Screenshot attached</div>)}
          </li>
        ))}
      </ol>
      <form onSubmit={(e) => { e.preventDefault(); void send(); }} style={{ display: 'grid', gap: 8 }}>
        <label style={{ display: 'grid', gap: 4, fontSize: 12, color: 'var(--fg-muted)' }}>
          {viewer === 'admin' ? 'Answer' : kase.status === 'resolved' ? 'Reply (this reopens the case)' : 'Reply'}
          <Textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={5000} rows={4}  />
        </label>
        {viewer === 'person' && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, color: 'var(--fg-muted)' }}>
            <FileButton label="Attach a screenshot (optional)" accept="image/png,image/jpeg,image/webp,image/gif" onFile={setFile}>
              {file ? 'Change screenshot' : 'Attach a screenshot'}
            </FileButton>
            {file && <><span>{file.name}</span><Button type="button" variant="ghost" size="sm" onClick={() => setFile(null)}>Remove</Button></>}
          </div>
        )}
        <div><Button type="submit" disabled={busy || !text.trim()}>{busy ? 'Sending…' : 'Send'}</Button></div>
      </form>
    </section>
  );
}
