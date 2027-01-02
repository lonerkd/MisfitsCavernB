'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { usePhoneLayout } from '@/lib/os/usePhone';
import { loungeSplit } from '@/lib/lounge/rail';
import { LoungeWelcome } from '@/components/lounge/LoungeEmpty';
import GrainOverlay from '@/components/ui/GrainOverlay';
import { LoungeSearch, PinnedPanel } from '@/components/lounge/LoungePanels';
import { createChannel, canManageChannel } from '@/lib/supabase/channels';
import { VoiceRoom } from '@/components/lounge/VoiceRoom';
import { lazyPanel } from '@/components/ui/lazyPanel';
// The channel dialogs are click-time weight: lazy, so the Lounge's first load does not carry them.
const NewChannelModal = lazyPanel(() => import('@/components/lounge/ChannelModals').then((m) => m.NewChannelModal), { dialog: true });
const ManageChannelModal = lazyPanel(() => import('@/components/lounge/ChannelModals').then((m) => m.ManageChannelModal), { dialog: true });
import { useLounge } from '@/components/lounge/useLounge';
import { LoungeTopBar } from '@/components/lounge/LoungeTopBar';
import { ChannelRail } from '@/components/lounge/ChannelRail';
import { ChatHeader } from '@/components/lounge/ChatHeader';
import { MessagePane } from '@/components/lounge/MessagePane';
import { Composer } from '@/components/lounge/Composer';
import { CrewList } from '@/components/lounge/CrewList';
import { ThreadPanel } from '@/components/lounge/ThreadPanel';
import LoungeLoading from './loading';
import { PlainButton } from '@/components/ui/PlainButton';

export default function LoungePage() {
  const l = useLounge();
  // The Lounge's own width is the room it has: the page's safe-area padding has already narrowed it, so a phone held sideways
  // shows the rail beside the conversation only when 700 px are really left (iPhone 15 Pro: about 734).
  const { phone, landscape } = usePhoneLayout();
  const root = useRef<HTMLDivElement>(null);
  const [usable, setUsable] = useState(0);
  // On a phone's list pane the channels and the crew are two stops, not one long scroll (BACKLOG 3.59; the call is easy to flip: the
  // default tab, or removing the switch, restores the single stack).
  const [listTab, setListTab] = useState<'channels' | 'crew'>('channels');
  const mounted = !l.isLoading;
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const read = () => setUsable(el.clientWidth);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mounted]);
  const split = phone && loungeSplit(phone, landscape, usable);
  const { isLoading, toast, activeProject, activeChannel, setActiveChannel, setPerms, showNewChannel, setShowNewChannel, showManage, setShowManage, dmTarget, threadParent, messages, currentUser, myProfile, showSearch, setShowSearch, showPinned, setShowPinned, setFocusId, pane, reloadChannels, canManageActive, unpinById, jumpTo } = l;
  // Never a blank void: hold the route loader's own frame until the Lounge is
  // ready, so the shaped wait the router showed carries straight on (3.68).
  if (isLoading) return <LoungeLoading />;

  // Exactly one screen tall: each pane scrolls on its own, so a long channel
  // list never pushes the composer down under the island.
  return (
    <div ref={root} className="mc-lounge" style={{ background: 'var(--bg)', color: 'var(--fg)', height: 'calc(100dvh - var(--mc-safe-top))', boxSizing: 'border-box', display: 'flex', flexDirection: 'column' }}>
      <h1 className="sr-only">Lounge{activeProject ? ` — ${activeProject.title}` : ''}</h1>
      <GrainOverlay />

      <LoungeTopBar l={l} />
      <LoungeWelcome />

      <div className="mc-lounge-body" data-pane={pane} data-split={split || undefined} data-tab={listTab} style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

        <div className="mc-lounge-listtabs" role="tablist" aria-label="Lounge list">
          {(['channels', 'crew'] as const).map((t) => (
            <PlainButton key={t} type="button" role="tab" aria-selected={listTab === t} data-on={listTab === t || undefined} onClick={() => setListTab(t)}>
              {t === 'channels' ? 'Channels' : 'Crew & people'}
            </PlainButton>
          ))}
        </div>

        <ChannelRail l={l} />

        {/* The island floats over this column alone, so only it makes room; the lists either side run to the foot of the screen. */}
        <div className="mc-lounge-chat" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', paddingBottom: 'var(--taskbar-height, 0px)' }}>
          <ChatHeader l={l} />

          {activeChannel?.type === 'voice' && !dmTarget ? (
            <VoiceRoom channel={activeChannel} me={currentUser ? { id: currentUser.id, name: myProfile?.username || 'You', avatar: myProfile?.avatar_url } : null} />
          ) : (
          <>
          <MessagePane l={l} />

          {(activeChannel || dmTarget) && <Composer l={l} />}
          </>
          )}
        </div>

        <CrewList l={l} />
      </div>

      <AnimatePresence>
        {threadParent && <ThreadPanel l={l} />}
      </AnimatePresence>

      <AnimatePresence>
        {showSearch && (
          <LoungeSearch channel={!dmTarget && activeChannel && activeChannel.type !== 'voice' ? { id: activeChannel.id, name: activeChannel.name } : null}
            meId={currentUser?.id} onClose={() => setShowSearch(false)} onJump={jumpTo} />
        )}
        {showPinned && !dmTarget && activeChannel && (
          <PinnedPanel channel={{ id: activeChannel.id, name: activeChannel.name }} refreshKey={messages}
            canUnpin={canManageActive} onUnpin={(id) => void unpinById(id)} onClose={() => setShowPinned(false)}
            onJump={(id) => { setShowPinned(false); setFocusId(id); }} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showNewChannel && (showNewChannel === 'community' || activeProject) && (
          <NewChannelModal
            projectTitle={showNewChannel === 'community' ? 'Community · everyone on The Cavern' : activeProject!.title}
            scope={showNewChannel}
            onClose={() => setShowNewChannel(false)}
            onCreate={async (vals) => {
              const { channel, error } = await createChannel({ project_id: showNewChannel === 'community' ? null : activeProject!.id, ...vals });
              if (error) { toast(error, 'error'); return; }
              toast(`Created #${channel?.name}`, 'success');
              setShowNewChannel(false);
              await reloadChannels();
              if (channel) setActiveChannel(channel);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showManage && activeChannel && (
          <ManageChannelModal
            channel={activeChannel}
            meId={currentUser?.id}
            onClose={() => setShowManage(false)}
            onChanged={async () => {
              await reloadChannels();
              if (activeChannel) { const id = activeChannel.id; canManageChannel(id).then((manage) => setPerms((p) => (p?.id === id ? { ...p, manage } : p))); }
            }}
          />
        )}
      </AnimatePresence>

      <style>{`
        textarea::placeholder { color: rgba(var(--fg-rgb), 0.18); }
      `}</style>
    </div>
  );
}
