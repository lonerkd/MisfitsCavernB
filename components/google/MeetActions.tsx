'use client';
// A Meet link's actions wherever one is kept (a Lounge message, an audition day, a meeting's card): Join, Who joined (only the
// person who made the link can read it from Google), and Post to the Lounge, which also reaches the channel's Discord webhook.
import React, { useEffect, useState } from 'react';
import { Users, MessageSquare } from 'lucide-react';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { meetAttendance } from '@/lib/google/client';
import { attendanceLine, meetCode, type MeetCall } from '@/lib/google/meet';
import { listChannels, type Channel } from '@/lib/supabase/channels';
import { sendChannelMessage } from '@/lib/supabase/messages';
import { supabase } from '@/lib/supabase/client';
import { useGoogleFailure } from './useGoogleFeature';

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const clock = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '');

export function MeetActions({ link, mine, projectId, postText, onPostAttendance }: {
  link: string;
  /** The signed-in person made this link, so Google will tell them who joined. */
  mine: boolean;
  /** Offers "Post to the Lounge" into one of this project's text channels. */
  projectId?: string | null;
  /** What "Post to the Lounge" says; the link is added when it is missing. */
  postText?: string;
  /** In the Lounge itself: posts the attendance line into the channel the link was shared in. */
  onPostAttendance?: (line: string) => Promise<void>;
}) {
  const { toast } = useToast();
  const fail = useGoogleFailure('meet');
  const [calls, setCalls] = useState<MeetCall[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [channels, setChannels] = useState<Channel[] | null>(null);
  const [target, setTarget] = useState('');
  const code = meetCode(link);

  useEffect(() => {
    if (!projectId) return;
    let live = true;
    listChannels(projectId).then((all) => {
      if (!live) return;
      const own = all.filter((c) => c.project_id === projectId && c.type === 'text');
      setChannels(own);
      setTarget(own[0]?.id ?? '');
    }, () => { if (live) setChannels([]); });
    return () => { live = false; };
  }, [projectId]);

  if (!code) return null;
  const who = async () => {
    setBusy(true);
    try { setCalls(await meetAttendance(code)); } catch (e) { fail(e); } finally { setBusy(false); }
  };
  const line = calls ? attendanceLine(calls, day) : null;
  const post = async (text: string) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user || !target) { toast('Pick a channel first.', 'error'); return; }
    setBusy(true);
    try {
      await sendChannelMessage(data.user.id, text, target);
      toast(`Posted to #${channels?.find((c) => c.id === target)?.name ?? 'the channel'}`, 'success');
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not post it. Try again.', 'error'); }
    finally { setBusy(false); }
  };
  const share = postText ? (postText.includes(link) ? postText : `${postText}\n${link}`) : link;

  return (
    <div style={{ display: 'grid', gap: 6 }} data-testid="meet-actions">
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        <a href={link} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, color: 'var(--accent)' }}>Join the Meet ↗</a>
        {mine && <Button variant="ghost" size="sm" leftIcon={<Users aria-hidden />} disabled={busy} onClick={() => void who()}>Who joined</Button>}
        {projectId && channels && channels.length > 0 && (
          <>
            <Select size="sm" value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Lounge channel">
              {channels.map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}
            </Select>
            <Button variant="ghost" size="sm" leftIcon={<MessageSquare aria-hidden />} disabled={busy} onClick={() => void post(share)}>Post to the Lounge</Button>
          </>
        )}
      </div>
      {calls && (
        <div style={{ fontSize: 12, color: 'var(--fg-muted)', display: 'grid', gap: 4 }}>
          <span>{line}</span>
          {calls[0]?.people.length ? (
            <ul style={{ margin: 0, paddingLeft: 16 }}>
              {calls[0].people.map((p, i) => <li key={i}>{p.name}{p.joined ? `, ${clock(p.joined)}${p.left ? ` to ${clock(p.left)}` : ''}` : ''}</li>)}
            </ul>
          ) : null}
          {line && (onPostAttendance || (projectId && target)) && (
            <div><Button variant="ghost" size="sm" disabled={busy} onClick={() => void (onPostAttendance ? onPostAttendance(line) : post(line))}>Post who joined</Button></div>
          )}
        </div>
      )}
    </div>
  );
}
