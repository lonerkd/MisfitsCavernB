'use client';
import React, { useState } from 'react';
import { Video } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { makeMeetLink } from '@/lib/google/client';
import { useGoogleFailure } from './useGoogleFeature';

/** Makes a Google Meet link you own and hands it to the caller to save. */
export function MeetLinkButton({ onLink, label = 'Add a Meet link' }: { onLink: (link: string) => void; label?: string }) {
  const [busy, setBusy] = useState(false);
  const fail = useGoogleFailure('meet');
  return (
    <Button variant="ghost" size="sm" leftIcon={<Video aria-hidden />} disabled={busy}
      onClick={async () => { setBusy(true); try { onLink(await makeMeetLink()); } catch (e) { fail(e); } finally { setBusy(false); } }}>
      {busy ? 'Making the link…' : label}
    </Button>
  );
}
