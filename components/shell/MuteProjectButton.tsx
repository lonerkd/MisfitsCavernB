'use client';

import React from 'react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { setProjectMuted } from '@/lib/supabase/notifications';

/**
 * "Mute this project" under a notification's "Why this?" (BACKLOG 3.53). Saves the mute, then tells the bell
 * so it drops that project's rows (the always-on kinds stay). Loaded only when the panel opens, so the bell
 * stays light on every page. Settings › Notifications lists muted projects and brings one back.
 */
export default function MuteProjectButton({ userId, projectId, onMuted }: { userId: string; projectId: string; onMuted: (projectId: string) => void }) {
  const { toast } = useToast();
  const [busy, setBusy] = React.useState(false);
  const mute = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setBusy(true);
    try {
      await setProjectMuted(userId, projectId, true);
    } catch {
      setBusy(false);
      toast('Could not mute that project. Try again.', 'error');
      return;
    }
    onMuted(projectId);
    toast('Project muted. Settings, under Notifications, brings it back.');
  };
  return <Button variant="ghost" size="sm" onClick={(e) => void mute(e)} disabled={busy} style={{ marginTop: 4 }}>Mute this project</Button>;
}
