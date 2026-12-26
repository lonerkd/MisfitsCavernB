'use client';

import { Users, Lock, Settings as SettingsIcon, Pin, Search, ChevronLeft } from 'lucide-react';
import type { Lounge } from '@/components/lounge/useLounge';
import { MeetLinkButton } from '@/components/google/MeetLinkButton';

export function ChatHeader({ l }: { l: Lounge }) {
  const { activeChannel, setShowManage, dmTarget, setDmTarget, messages, crewList, onlineIds, setShowSearch, setShowPinned, setPane, setThreadParent, canManageActive, canPost, postLine } = l;
  return (
    <div className="mc-lounge-chathead" style={{ padding: '12px 32px', borderBottom: '1px solid rgba(var(--ink-rgb), 0.04)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(var(--ink-rgb), 0.01)' }}>
       <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
         <button type="button" className="mc-phone-only mc-lounge-back" onClick={() => { setThreadParent(null); setPane('list'); }} aria-label="Back to channels and people"><ChevronLeft size={20} aria-hidden /></button>
         {dmTarget ? (
           <>
             <span style={{ fontSize: 11, color: 'var(--ok)', fontFamily: 'var(--mono)', letterSpacing: 'var(--caps-track)', background: 'rgba(var(--ok-rgb), 0.12)', padding: '2px 6px', borderRadius: 9999, flexShrink: 0 }}>DIRECT</span>
             <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--fg-strong)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>@{dmTarget.name}</span>
             {onlineIds.has(dmTarget.id) && <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--ok)', boxShadow: '0 0 8px rgba(var(--ok-rgb), 0.8)' }} />}
           </>
         ) : activeChannel ? (
           <>
             {activeChannel.is_private && <Lock size={12} color="var(--fg-dim)" />}
             <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--fg-strong)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{activeChannel.type === 'voice' ? '🔊 ' : '#'}{activeChannel.name}</span>
             {activeChannel.post_policy === 'managers' && <span style={{ fontSize: 11, color: 'var(--warn)', fontFamily: 'var(--mono)', letterSpacing: 'var(--caps-track)', background: 'rgba(var(--warn-rgb), 0.12)', padding: '2px 6px', borderRadius: 9999, flexShrink: 0 }}>ANNOUNCE</span>}
           </>
         ) : (
           <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--fg-dim)' }}>No channels</span>
         )}
         <div className="mc-hide-phone" style={{ width: 1, height: 14, background: 'var(--fill-strong)', margin: '0 4px' }} />
         {/* The topic is one line or nothing on a phone: beside the name it wrapped into a tall column of its own. */}
         <span className="mc-lounge-topic" style={{ fontSize: 11, color: 'var(--fg-muted)', fontFamily: 'var(--mono)' }}>{activeChannel?.topic || `${messages.length} message${messages.length === 1 ? '' : 's'}`}</span>
       </div>
       <div style={{ display: 'flex', gap: 12, alignItems: 'center', fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-muted)', flexShrink: 0 }}>
          {dmTarget ? (
            <button className="mc-hide-phone" onClick={() => setDmTarget(null)} style={{ background: 'transparent', border: '1px solid rgba(var(--ink-rgb), 0.12)', color: 'var(--fg-muted)', borderRadius: 8, padding: '4px 10px', cursor: 'pointer', fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)' }}>← CHANNELS</button>
          ) : (
            <><Users size={14} color="var(--fg-dim)" /> {crewList.length}</>
          )}
          <button type="button" onClick={() => { setShowPinned(false); setShowSearch(true); }} aria-label="Search messages" title="Search"
            style={{ background: 'transparent', border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 8, padding: '4px 8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, color: 'var(--fg-muted)', fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)' }}>
            <Search size={12} /> <span className="mc-hide-phone mc-lounge-label">SEARCH</span>
          </button>
          {!dmTarget && activeChannel && activeChannel.type !== 'voice' && (
            <button type="button" onClick={() => { setShowSearch(false); setShowPinned(true); }} aria-label={`Pinned${messages.some((m) => m.pinned) ? ` · ${messages.filter((m) => m.pinned).length}` : ''} messages in #${activeChannel.name}`} title="Pinned"
              style={{ background: 'transparent', border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 8, padding: '4px 8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, color: 'var(--fg-muted)', fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)' }}>
              <Pin size={12} /> <span className="mc-hide-phone mc-lounge-label">PINNED</span>{messages.some((m) => m.pinned) ? ` · ${messages.filter((m) => m.pinned).length}` : ''}
            </button>
          )}
          {!dmTarget && activeChannel && activeChannel.type !== 'voice' && canPost && (
            <MeetLinkButton label="Start a Meet" onLink={(link) => void postLine(`Started a Google Meet for #${activeChannel.name}: ${link}`)} />
          )}
          {!dmTarget && activeChannel && canManageActive && (
            <button onClick={() => setShowManage(true)} title="Manage channel" style={{ background: 'transparent', border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 8, padding: '4px 8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, color: 'var(--fg-muted)', fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)' }}>
              <SettingsIcon size={12} /> <span className="mc-hide-phone mc-lounge-label">MANAGE</span>
            </button>
          )}
       </div>
    </div>
  );
}
