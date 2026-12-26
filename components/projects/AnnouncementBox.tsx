'use client';

import React, { useState } from 'react';
import { Megaphone } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { ANNOUNCEMENT_MAX, postAnnouncement } from '@/lib/supabase/announcements';
import { Textarea } from '@/components/ui/Textarea';

/** The owner's "tell the team" box: it goes to the project's announcements channel and to each crew member's bell. */
export function AnnouncementBox({ projectId, projectTitle, userId }: { projectId: string; projectTitle: string; userId: string }) {
  const { toast } = useToast();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const post = async () => {
    if (busy || !text.trim()) return;
    setBusy(true);
    try {
      const { notified, failed } = await postAnnouncement({ projectId, projectTitle, userId, text });
      setText('');
      if (failed) toast(`Posted, but ${failed} ${failed === 1 ? 'person' : 'people'} could not be told. They will still see it in the Lounge.`, 'error');
      else toast(notified ? `Posted, and ${notified} ${notified === 1 ? 'person' : 'people'} told.` : 'Posted to the announcements channel.', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not post the announcement. Try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Announcement" style={{ display: 'flex', flexDirection: 'column', gap: 8, margin: '0 0 24px', maxWidth: 640 }}>
      <label htmlFor="announcement" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--fg-muted)' }}>
        <Megaphone size={14} aria-hidden /> Tell the team
      </label>
      <Textarea
        id="announcement"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={ANNOUNCEMENT_MAX}
        rows={2}
        placeholder="Call moved to 6am. New location. Wrap party on Friday."
        
      />
      <div><Button onClick={post} disabled={busy || !text.trim()}>{busy ? 'Posting…' : 'Post announcement'}</Button></div>
    </section>
  );
}
