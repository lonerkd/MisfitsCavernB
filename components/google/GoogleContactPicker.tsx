'use client';
import React, { useState } from 'react';
import { Contact } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { searchContacts } from '@/lib/google/client';
import type { GoogleContact } from '@/lib/google/contacts';
import { useGoogleFailure } from './useGoogleFeature';

/** "From Google contacts": search your own contacts (on Enter, never per key) and pick one. Read only. */
export function GoogleContactPicker({ onPick }: { onPick: (c: GoogleContact) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<GoogleContact[] | null>(null);
  const fail = useGoogleFailure('contacts');
  const run = async () => {
    if (q.trim().length < 2) return;
    setBusy(true);
    try { setFound(await searchContacts(q.trim())); } catch (e) { fail(e); } finally { setBusy(false); }
  };
  if (!open) return <Button variant="ghost" size="sm" leftIcon={<Contact aria-hidden />} onClick={() => setOpen(true)}>From Google contacts</Button>;
  return (
    <div role="group" aria-label="Google contacts" style={{ display: 'grid', gap: 6 }}>
      <div style={{ display: 'flex', gap: 6 }}>
        <Input size="sm" aria-label="Search your Google contacts" value={q} placeholder="Name or email, then Enter" autoFocus
          onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void run(); if (e.key === 'Escape') setOpen(false); }} />
        <Button variant="ghost" size="sm" onClick={() => void run()} disabled={busy || q.trim().length < 2}>{busy ? 'Searching…' : 'Search'}</Button>
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>Close</Button>
      </div>
      {found && found.length === 0 && <span style={{ fontSize: 11, color: 'var(--fg-dim)' }}>No contact matches.</span>}
      {found?.map((c) => (
        <Button key={`${c.name}|${c.email}`} variant="ghost" size="sm" style={{ justifyContent: 'flex-start', height: 'auto', minHeight: 32, textAlign: 'left' }}
          onClick={() => { onPick(c); setOpen(false); setFound(null); setQ(''); }}>
          {c.name}{c.email && c.email !== c.name ? ` · ${c.email}` : ''}{c.phone ? ` · ${c.phone}` : ''}
        </Button>
      ))}
    </div>
  );
}
