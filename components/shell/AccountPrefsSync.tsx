'use client';

// Brings this device's copies of the account's choices in line with the account once it answers (lib/os/account-prefs):
// the island's states, the editor's breakdown mode, the tool beside each project and the answered "Two panes" offers.
// A device holding a choice the account never had gives it to the account, so nothing chosen before this is lost; a choice
// whose save failed is given again (the device's copy is newer); a device last used by someone else gives nothing.
// A save that fails anywhere is said once per page: the choice stays on this device.

import { useEffect } from 'react';
import { supabase } from '@/lib/supabase/client';
import { loadUiPrefs, resetUiPrefs } from '@/lib/os/uiPrefs';
import { ACCOUNT_PREF_FAILED, BREAKDOWN_MODE_KEY, OFFERS_MAX, PAIRS_MAX, deviceOwner, isAccountPath, isAccountProject, joinByProject, saveAccountPrefs, setDeviceOwner, unsavedKeys } from '@/lib/os/account-prefs';
import { hasDeviceIslandPrefs, readIslandPrefs, writeIslandPrefs, type IslandPrefs } from '@/lib/island/prefs';
import { readDeviceValue, writeDeviceValue } from '@/lib/hooks/useDeviceValue';
import { devicePartners, forgetPartner, writePartner } from '@/lib/split/pair';
import { deviceOffers, forgetOffer, readOffer, writeOffer } from '@/lib/split/offer';
import { useToast } from '@/components/ui/Toast';
import { accountChangeFilter } from '@/lib/os/auth-change';

const sameIsland = (a: IslandPrefs, b: IslandPrefs) => (Object.keys(a) as Array<keyof IslandPrefs>).every((k) => a[k] === b[k]);

async function reconcile() {
  const { data } = await supabase.auth.getSession();
  const uid = data.session?.user.id;
  if (!uid) return; // signed out: the device's copies are all there is
  const prefs = await loadUiPrefs();
  // Copies made for someone else who used this device are never given to this account; they give way to its own.
  const owner = deviceOwner();
  const foreign = owner !== null && owner !== uid;
  const unsaved = foreign ? new Set<string>() : unsavedKeys();
  const patch: Parameters<typeof saveAccountPrefs>[0] = {};

  if (unsaved.has('island') || (!prefs.island && !foreign && hasDeviceIslandPrefs())) patch.island = readIslandPrefs();
  else if (prefs.island && !sameIsland(prefs.island, readIslandPrefs())) writeIslandPrefs(prefs.island);

  const mode = readDeviceValue(BREAKDOWN_MODE_KEY);
  const deviceMode = mode === 'on' || mode === 'off' ? mode === 'on' : null;
  if (deviceMode !== null && (unsaved.has('breakdown_mode') || (prefs.breakdown_mode === null && !foreign))) patch.breakdown_mode = deviceMode;
  else if (prefs.breakdown_mode !== null && deviceMode !== prefs.breakdown_mode) writeDeviceValue(BREAKDOWN_MODE_KEY, prefs.breakdown_mode ? 'on' : 'off');

  // Pairs: joined; a device whose last pair save failed has the newer entries, so they lead.
  const devicePairs = devicePartners().filter((p) => isAccountProject(p.project) && isAccountPath(p.path));
  if (foreign) for (const p of devicePairs) if (!prefs.pairs?.some((a) => a.project === p.project)) forgetPartner(p.project);
  const pairs = foreign ? { list: prefs.pairs ?? [], changed: false }
    : unsaved.has('pairs') ? { ...joinByProject(devicePairs, prefs.pairs ?? [], PAIRS_MAX), changed: true }
    : joinByProject(prefs.pairs, devicePairs, PAIRS_MAX);
  for (const p of pairs.list) writePartner(p.project, p.path);
  if (pairs.changed) patch.pairs = pairs.list;

  const answered = deviceOffers().filter(isAccountProject);
  if (foreign) for (const project of answered) if (!prefs.pair_offers?.includes(project)) forgetOffer(project);
  const offers = foreign ? { list: [], changed: false }
    : joinByProject((prefs.pair_offers ?? null)?.map((project) => ({ project })) ?? null, answered.map((project) => ({ project })), OFFERS_MAX);
  for (const project of prefs.pair_offers ?? []) if (!readOffer(project)) writeOffer(project, 'declined');
  if (offers.changed) patch.pair_offers = offers.list.map((o) => o.project);

  setDeviceOwner(uid);
  if (Object.keys(patch).length) await saveAccountPrefs(patch);
}

export default function AccountPrefsSync() {
  const { toast } = useToast();
  useEffect(() => {
    let said = false;
    const onFailed = () => {
      if (said) return;
      said = true;
      toast('A setting could not be saved to your account, so it is kept on this device only for now.', 'error');
    };
    window.addEventListener(ACCOUNT_PREF_FAILED, onFailed);
    // A failed read changes nothing: the device keeps what it has and the next page load tries again.
    const run = () => { reconcile().catch(() => {}); };
    run();
    // Only a real change of account reads the preferences again (Supabase repeats SIGNED_IN for the same one).
    const accountChanged = accountChangeFilter();
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => { const changed = accountChanged(event, session); if (event === 'SIGNED_IN' && changed) { resetUiPrefs(); run(); } });
    return () => { window.removeEventListener(ACCOUNT_PREF_FAILED, onFailed); sub.subscription.unsubscribe(); };
  }, [toast]);
  return null;
}
