'use client';

import React, { useState } from 'react';
import { staggerDelay } from '@/lib/ui/motion';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { m, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { useEscapeKey } from '@/lib/hooks/useEscapeKey';
import Avatar from '@/components/ui/Avatar';
import { usePillZone } from '@/lib/os/PillContext';
import { searchProfiles, inviteToCrew } from '@/lib/supabase/profiles';
import { Trash2, Search } from 'lucide-react';
import { CraftPicker } from '@/components/crafts/CraftPicker';
import { RoleSentence } from '@/components/roles/RoleSentence';
import type { CrewRole } from '@/lib/supabase/crew-management';
import { PlainButton } from '@/components/ui/PlainButton';

export function BeatCard({ beat, index, onDelete, onPush, pushing }: { beat: any; index: number; onDelete?: (id: string) => void; onPush?: (beat: any) => void; pushing?: boolean }) {
  return (
    <m.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4 }}
      transition={{ delay: staggerDelay(index, 0.05) }}
      style={{
        padding: 20,
        background: 'rgba(var(--ink-rgb), 0.03)',
        border: `1px solid ${beat.color || 'rgba(var(--ink-rgb), 0.06)'}`,
        borderTop: `4px solid ${beat.color || 'var(--accent)'}`,
        borderRadius: 8,
        minHeight: 140,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        position: 'relative',
        transition: 'box-shadow 0.3s',
      }}
      onMouseEnter={e => (e.currentTarget.style.boxShadow = `0 12px 36px rgba(var(--scrim-rgb), 0.6), 0 0 24px ${beat.color || 'rgba(var(--accent-rgb), 0.08)'}`)}
      onMouseLeave={e => (e.currentTarget.style.boxShadow = 'none')}
    >
      <div style={{ position: 'absolute', top: 12, right: 12, display: 'flex', gap: 8 }}>
        {onDelete && (
          <Button aria-label="Delete Beat"
            onClick={() => onDelete(beat.id)}
            variant="ghost" size="sm"
            title="Delete Beat"
            onMouseEnter={e => e.currentTarget.style.color = '#ff4444'}
            onMouseLeave={e => e.currentTarget.style.color = '#444'}
          >
            <Trash2 size={12} />
          </Button>
        )}
      </div>
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)', marginBottom: 8, color: 'var(--fg)' }}>{beat.title}</div>
        </div>
        <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--fg-muted)' }}>{beat.content}</div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 12 }}>
        <div style={{ fontSize: 11, color: 'var(--fg-subtle)', fontFamily: 'var(--mono)' }}>SEQ: {index + 1}</div>
        {beat.script_id ? (
          <Link href={`/editor?script=${beat.script_id}`} style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--ok)', textDecoration: 'none' }}>In the script ↗</Link>
        ) : onPush ? (
          <PlainButton type="button" onClick={() => onPush(beat)} disabled={pushing} title="Add this beat to the end of the project's script, as a note to write it up"
            style={{ fontSize: 11, fontFamily: 'var(--mono)', background: 'none', border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 8, padding: '3px 8px', color: 'var(--fg-muted)', cursor: pushing ? 'wait' : 'pointer' }}>
            {pushing ? 'Adding…' : 'Add to script'}
          </PlainButton>
        ) : null}
      </div>
    </m.div>
  );
}

export function CrewMemberCard({ member, index, isOnline, away, craft, onCraftChange, rights, records }: {
  member: any; index: number; isOnline?: boolean; away?: string | null;
  /** Their craft on this project, and (for the owner) a way to change it. */
  craft?: string | null; onCraftChange?: (craft: string | null) => void;
  /** The owner's controls for this person's other crafts and rights, shown under the craft. */
  rights?: React.ReactNode;
  /** The production records that name this person. */
  records?: React.ReactNode;
}) {
  const router = useRouter();

  const zoneHandlers = usePillZone(member.userId ? {
    module: 'studio',
    title: member.name,
    accent: isOnline ? '#10b981' : undefined,
    fields: [
      { label: 'Role', value: member.role || '—' },
      { label: 'Status', value: isOnline ? 'Online' : (member.status || 'pending'), color: isOnline ? 'var(--ok)' : undefined },
    ],
    actions: [
      { id: 'message-crew', slot: 'people', label: '→ Message in Lounge', onClick: () => router.push('/lounge') },
    ],
  } : null, 2);

  return (
    <m.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      whileHover={{ x: 2 }}
      transition={{ delay: staggerDelay(index, 0.05) }}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        padding: 16,
        background: 'rgba(var(--ink-rgb), 0.02)',
        border: '1px solid rgba(var(--ink-rgb), 0.05)',
        borderRadius: 14,
        transition: 'border-color 0.3s, box-shadow 0.3s',
        // The hover shift leaves a transform, which makes this card its own layer: a craft list opened inside it has to sit above the cards and controls that follow.
        position: 'relative',
      }}
      onMouseEnter={e => { e.currentTarget.style.zIndex = '2'; e.currentTarget.style.borderColor = 'rgba(var(--accent-rgb), 0.25)'; e.currentTarget.style.boxShadow = '0 8px 24px rgba(var(--scrim-rgb), 0.5)'; zoneHandlers.onMouseEnter(e); }}
      onMouseLeave={e => { e.currentTarget.style.zIndex = ''; e.currentTarget.style.borderColor = 'rgba(var(--ink-rgb), 0.05)'; e.currentTarget.style.boxShadow = 'none'; zoneHandlers.onMouseLeave(e); }}
      onFocusCapture={(e) => { e.currentTarget.style.zIndex = '2'; }}
      onBlurCapture={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) e.currentTarget.style.zIndex = ''; }}
      onClick={zoneHandlers.onClick}
      onPointerDown={zoneHandlers.onPointerDown}
      onPointerMove={zoneHandlers.onPointerMove}
      onPointerUp={zoneHandlers.onPointerUp}
      onPointerCancel={zoneHandlers.onPointerCancel}
      onPointerLeave={zoneHandlers.onPointerLeave}
      onContextMenu={zoneHandlers.onContextMenu}
    >
      <div style={{ position: 'relative', flexShrink: 0 }}>
        <Avatar src={member.avatar} name={member.name} size={44} />
        {isOnline && (
          <span title="Online now" style={{ position: 'absolute', bottom: 0, right: 0, width: 11, height: 11, borderRadius: '50%', background: 'var(--success)', border: '2px solid #0a0a0a', boxShadow: '0 0 6px rgba(var(--ok-rgb), 0.8)' }} />
        )}
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--fg-strong)' }}>{member.name}</div>
        {/* The owner's picker already says the craft; the line is for the tier when there is none. */}
        {!(onCraftChange && craft) && <div style={{ fontSize: 11, color: 'var(--fg-subtle)', textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)' }}>{member.role}</div>}
        {away && <div style={{ fontSize: 11, color: 'var(--warn)', marginTop: 3 }}>Away {away}</div>}
        {onCraftChange && (
          <div style={{ marginTop: 8, maxWidth: 260 }} onClick={(e) => e.stopPropagation()}>
            <CraftPicker label={`${member.name}'s craft`} value={craft ?? null} onChange={onCraftChange} placeholder="Set their craft" noneLabel="No craft" />
          </div>
        )}
        {rights}
        {records}
      </div>
      <div style={{ fontSize: 11, padding: '4px 8px', background: member.status === 'confirmed' ? 'rgba(0,255,100,0.1)' : 'rgba(var(--ink-rgb), 0.05)', color: member.status === 'confirmed' ? 'var(--ok)' : 'var(--fg-dim)', borderRadius: 4, textTransform: 'var(--caps)' }}>
        {member.status || 'pending'}
      </div>
    </m.div>
  );
}

export function RecruitModal({ isOpen, onClose, projectId, onSuccess }: { isOpen: boolean; onClose: () => void; projectId: string; onSuccess: () => void }) {
  useEscapeKey(onClose, isOpen);
  const { toast } = useToast();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  // Two choices, because they are two things: what they do (a craft) and what they may do here (access).
  const [craft, setCraft] = useState<string | null>(null);
  const [access, setAccess] = useState<CrewRole>('contributor');

  const handleSearch = async () => {
    if (!query) return;
    setLoading(true);
    const users = await searchProfiles(query);
    setResults(users);
    setLoading(false);
  };

  const handleInvite = async () => {
    if (!selectedUser || !projectId) return;
    setLoading(true);
    try {
      await inviteToCrew(projectId, selectedUser.id, access, craft,
        (reason) => toast(`Invited, but ${selectedUser.username || 'they'} wasn’t notified: ${reason}`, 'error'));
      toast(`Invited ${selectedUser.username || 'member'}${craft ? ` as ${craft}` : ' to the crew'}`, 'success');
      onSuccess();
      onClose();
    } catch (err: any) {
      console.error(err);
      toast(err?.message || 'Failed to invite', 'error');
    } finally {
      setLoading(false);
    }
  };

  if (typeof document === 'undefined') return null;
  // Portalled above the Studio header and the suite dock.
  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <m.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          style={{ position: 'fixed', inset: 0, zIndex: 'var(--z-modal)', background: 'rgba(var(--scrim-rgb), 0.95)', backdropFilter: 'var(--blur-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'calc(16px + var(--mc-safe-top)) calc(16px + var(--mc-safe-right)) calc(16px + var(--mc-safe-bottom) + var(--kb, 0px)) calc(16px + var(--mc-safe-left))' }}
          onClick={onClose}
        >
          <m.div
            initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
            onClick={e => e.stopPropagation()}
            style={{ width: 500, maxWidth: '100%', maxHeight: '100%', overflowY: 'auto', background: 'var(--bg-3)', border: '1px solid var(--line)', borderRadius: 14, padding: 32 }}
          >
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>Recruit Talent</h2>
            <p style={{ fontSize: 12, color: 'var(--fg-muted)', marginBottom: 24 }}>Search The Cavern for crew members and cast.</p>

            {!selectedUser ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ position: 'relative' }}>
                  <input
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleSearch()}
                    placeholder="Search by username..."
                    style={{ width: '100%', background: 'var(--bg-2)', border: '1px solid rgba(var(--ink-rgb), 0.2)', color: 'var(--fg-strong)', padding: '12px 40px 12px 16px', borderRadius: 8, fontSize: 13 }}
                  />
                  <Search size={16} style={{ position: 'absolute', right: 14, top: 14, color: 'var(--fg-dim)' }} />
                </div>

                <div style={{ minHeight: 200, maxHeight: 300, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {loading ? <div style={{ textAlign: 'center', padding: 40, color: 'var(--fg-dim)' }}>Searching...</div> :
                   results.map(u => (
                    <div
                      key={u.id}
                      onClick={() => setSelectedUser(u)}
                      style={{ padding: 12, background: 'rgba(var(--ink-rgb), 0.03)', borderRadius: 8, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 12 }}
                      onMouseEnter={e => e.currentTarget.style.background = 'rgba(var(--ink-rgb), 0.06)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'rgba(var(--ink-rgb), 0.03)'}
                    >
                      <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--accent)', color: 'var(--on-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700 }}>
                        {u.username.charAt(0).toUpperCase()}
                      </div>
                      <div style={{ fontSize: 14 }}>{u.username}</div>
                    </div>
                  ))}
                  {results.length === 0 && !loading && query && <div style={{ textAlign: 'center', padding: 40, color: 'var(--fg-dim)' }}>No results found.</div>}
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                 <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 16, background: 'rgba(var(--ink-rgb), 0.03)', borderRadius: 14 }}>
                    <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--accent)', color: 'var(--on-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, fontWeight: 700 }}>
                      {selectedUser.username.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 700 }}>{selectedUser.username}</div>
                      {selectedUser.role && <div style={{ fontSize: 12, color: 'var(--accent)' }}>{selectedUser.role}</div>}
                    </div>
                 </div>

                 <div>
                   <label style={{ fontSize: 11, textTransform: 'var(--caps)', color: 'var(--fg-dim)', marginBottom: 6, display: 'block' }}>What they do</label>
                   <CraftPicker label="Their craft" value={craft} onChange={setCraft} placeholder="Choose their craft (optional)" noneLabel="No craft yet" />
                 </div>

                 <div>
                   <label htmlFor="recruit-access" style={{ fontSize: 11, textTransform: 'var(--caps)', color: 'var(--fg-dim)', marginBottom: 6, display: 'block' }}>What they can do here</label>
                   <select
                     id="recruit-access"
                     value={access}
                     onChange={e => setAccess(e.target.value as CrewRole)}
                     style={{ width: '100%', background: 'var(--bg-2)', border: '1px solid rgba(var(--ink-rgb), 0.2)', color: 'var(--fg-strong)', padding: 12, borderRadius: 8, fontSize: 13 }}
                   >
                     <option value="contributor">Crew — can add and edit</option>
                     <option value="lead">Lead — can add and edit</option>
                     <option value="viewer">View only</option>
                   </select>
                   <RoleSentence craft={craft} tier={access} label="What this person will be able to do" />
                 </div>

                 <div style={{ display: 'flex', gap: 12 }}>
                    <Button variant="outline" onClick={() => setSelectedUser(null)} style={{ flex: 1 }}>Back</Button>
                    <Button onClick={handleInvite} disabled={loading} isLoading={loading} style={{ flex: 2 }}>
                      Send Invitation
                    </Button>
                 </div>
              </div>
            )}
          </m.div>
        </m.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
