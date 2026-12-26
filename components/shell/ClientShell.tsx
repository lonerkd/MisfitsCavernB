'use client';

import { lazyPanel } from '@/components/ui/lazyPanel';
import { usePathname } from 'next/navigation';

const CustomCursor = lazyPanel(() => import('@/components/shell/CustomCursor').then((m) => m.default), { silent: true });
const EcosystemTaskbar = lazyPanel(() => import('@/components/shell/EcosystemTaskbar').then((m) => m.default), { silent: true });
const CommandPalette = lazyPanel(() => import('@/components/shell/CommandPalette').then((m) => m.default), { silent: true });
const ShortcutsOverlay = lazyPanel(() => import('@/components/shell/ShortcutsOverlay').then((m) => m.default), { silent: true });
const UndoKeys = lazyPanel(() => import('@/components/shell/UndoKeys').then((m) => m.default), { silent: true });
const ErrorReporter = lazyPanel(() => import('@/components/shell/ErrorReporter').then((m) => m.default), { silent: true });
const ThemeInitializer = lazyPanel(() => import('@/components/shell/ThemeInitializer').then((m) => m.default), { silent: true });
const AccountPrefsSync = lazyPanel(() => import('@/components/shell/AccountPrefsSync').then((m) => m.default), { silent: true });
const PhoneKeyboard = lazyPanel(() => import('@/components/phone/PhoneKeyboard').then((x) => x.PhoneKeyboard), { silent: true });
const MobileTabBar = lazyPanel(() => import('@/components/mobile/MobileTabBar').then((m) => m.default), { silent: true });
const PlaceTracker = lazyPanel(() => import('@/components/mobile/Continue').then((x) => x.PlaceTracker), { silent: true });
const OutboxFlusher = lazyPanel(() => import('@/components/mobile/Capture').then((x) => x.OutboxFlusher), { silent: true });
const ContinueOffer = lazyPanel(() => import('@/components/mobile/Continue').then((x) => x.ContinueOffer), { silent: true });

import { ServiceWorkerRegister } from '@/components/shell/ServiceWorkerRegister';
import { KeptRefresher } from '@/components/shell/KeptRefresher';
import { PaneReporter, SplitShortcut } from '@/components/split/PaneShell';
import { useInPane } from '@/lib/split/pane';

export default function ClientShell() {
  const isSplit = usePathname() === '/split';
  // In a split-screen pane the split page is the chrome; the page is just its surface.
  // Each pane gets its own custom cursor (the parent's overlay cannot track inside a frame).
  if (useInPane()) return <><PaneReporter /><UndoKeys /><CustomCursor /></>;
  return (
    <>
      <ErrorReporter />
      <SplitShortcut />
      <UndoKeys />
      <ServiceWorkerRegister />
      <KeptRefresher />
      {!isSplit && <CustomCursor />}
      <CommandPalette />
      <ShortcutsOverlay />
      <ThemeInitializer />
      <AccountPrefsSync />
      <EcosystemTaskbar />
      <MobileTabBar />
      <PhoneKeyboard />
      <PlaceTracker />
      <OutboxFlusher />
      <ContinueOffer />
    </>
  );
}
