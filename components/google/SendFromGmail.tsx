'use client';
import React, { useState } from 'react';
import { Mail } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { sendGmail } from '@/lib/google/client';
import { validateMail } from '@/lib/google/mail';
import { useGoogleFailure } from './useGoogleFeature';

/** Preview a message, then send it from your own Gmail on an explicit press. Nothing is sent before Send. */
export function SendFromGmail({ subject, body, label = 'Email from my Gmail' }: { subject: string; body: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState('');
  const [text, setText] = useState(body);
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();
  const fail = useGoogleFailure('gmail');
  const problem = validateMail({ to, subject, body: text });
  const send = async () => {
    setBusy(true);
    try { await sendGmail({ to, subject, body: text }); toast(`Sent to ${to}.`, 'success'); setOpen(false); }
    catch (e) { fail(e); } finally { setBusy(false); }
  };
  return (
    <>
      <Button variant="ghost" size="sm" leftIcon={<Mail aria-hidden />} onClick={() => { setText(body); setOpen(true); }}>{label}</Button>
      {open && (
        <Modal title="Send from your Gmail" onClose={() => setOpen(false)} actions={
          <Button variant="primary" size="sm" disabled={busy || !!problem} onClick={() => void send()}>{busy ? 'Sending…' : 'Send'}</Button>}>
          <div style={{ display: 'grid', gap: 8 }}>
            <Input aria-label="To" type="email" placeholder="To (one address)" value={to} onChange={(e) => setTo(e.target.value)} />
            <div style={{ fontSize: 12, color: 'var(--fg-dim)' }}>Subject: {subject}</div>
            <Textarea aria-label="Message" rows={10} value={text} maxLength={20000} onChange={(e) => setText(e.target.value)}
              style={{ width: '100%', fontFamily: 'var(--mono)', fontSize: 12 }} />
            <div style={{ fontSize: 11, color: 'var(--fg-dim)' }}>Goes from your own Google address. The Cavern cannot read your mail.</div>
          </div>
        </Modal>
      )}
    </>
  );
}
