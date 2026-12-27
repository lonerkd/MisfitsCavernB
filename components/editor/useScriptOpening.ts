import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { getAllScripts, getScript, createNewScript, setCurrentScriptId, rememberedScriptId, listScriptChoices, type StoredScript } from '@/lib/scriptos/storage';
import { createProjectScript, latestScriptId } from '@/lib/supabase/scripts';
import { loadTitlePage, withScriptTitle, type TitlePage } from '@/lib/scriptos/titlepage';
import { loadCharacterProfiles, type CharacterProfile } from '@/lib/scriptos/bible';
import { awaitOSUser, osState, studioScriptPrefKey } from '@/lib/os';
import { readDeviceValue, writeDeviceValue } from '@/lib/hooks/useDeviceValue';
import { defaultScriptFormat, findFormat, loadFormats } from '@/lib/formats/formats';
import { logAuditAction } from '@/lib/supabase/audit';

/** The longest the editor holds its loading frame for the first script before showing what it has. */
export const OPEN_GRACE_MS = 10_000;

type ToastFn = (message: string, type?: 'success' | 'error' | 'info') => void;
type ProjectLike = { id: string; title: string; project_type?: string | null; settings?: { defaultScriptFormat?: string } };

// Which script the editor opens, and keeping it following the session's
// project (restructure phase 7 — moved out of the editor page unchanged).
// A script opened by link (?script=<id>) wins; otherwise the active
// project's script; otherwise the writer's latest, or a fresh one. Every
// path goes through getScript/getAllScripts, which prefer unsynced local
// edits over the server copy.
export function useScriptOpening({ currentScript, activeProject, setCurrentScript, setContent, setScripts, setTitlePage, setCharProfiles, setSessionStartWords, toast, toastRef, flushSave }: {
  currentScript: StoredScript | null;
  activeProject: ProjectLike | null | undefined;
  setCurrentScript: Dispatch<SetStateAction<StoredScript | null>>;
  setContent: Dispatch<SetStateAction<string>>;
  setScripts: Dispatch<SetStateAction<StoredScript[]>>;
  setTitlePage: Dispatch<SetStateAction<TitlePage>>;
  setCharProfiles: Dispatch<SetStateAction<CharacterProfile[]>>;
  setSessionStartWords: Dispatch<SetStateAction<number>>;
  toast: ToastFn;
  toastRef: { current: ToastFn };
  /** Save the open script's pending text before a switch replaces the buffer (useScriptSaving). */
  flushSave: () => Promise<'saved' | 'device' | 'failed'>;
}) {
  const currentScriptRef = useRef<StoredScript | null>(null);
  useLayoutEffect(() => { currentScriptRef.current = currentScript; });
  // False until the first open has finished one way or the other (a script loaded, or the open failed and said so),
  // so the page can keep its loading frame up instead of flashing an empty "Untitled Script" with no scenes
  // (owner's walk, Dec 12). A slow or stuck lookup still ends: after OPEN_GRACE_MS the page shows what it has.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSettled(true), OPEN_GRACE_MS);
    return () => clearTimeout(t);
  }, []);
  const handleLoadScript = useCallback(async (script: StoredScript): Promise<boolean> => {
    // Flush-before-switch (Dec 12 2026): a switch inside the autosave
    // debounce used to drop the last keystrokes. Save the open script first;
    // on-device-only still switches (getScript prefers that copy), but a
    // save that stored nothing blocks the switch rather than lose the text.
    if (currentScriptRef.current && currentScriptRef.current.id !== script.id) {
      const flushed = await flushSave();
      if (flushed === 'failed') {
        toastRef.current('Last edits could not be saved — script not switched. Save first.', 'error');
        return false;
      }
      if (flushed === 'device') toastRef.current('Saved on this device; will sync when reachable.', 'info');
    }
    setSettled(true);
    setCurrentScript(script);
    setCurrentScriptId(script.id);
    // The Studio's chosen script for this project is this one now, so a
    // Studio pane (or the next visit) opens the same script — one script
    // identity across panes, written whichever side switched.
    if (script.project_id) writeDeviceValue(studioScriptPrefKey(script.project_id), script.id);
    // The address says which screenplay is open, so a reload or a shared link comes back to it.
    try { const u = new URL(window.location.href); u.searchParams.set('script', script.id); window.history.replaceState(window.history.state, '', u); } catch { /* not in a browser */ }
    setContent(script.content || '');
    loadTitlePage(script.id).then((tp) => setTitlePage(withScriptTitle(tp, script.title, script.updatedAt)));
    loadCharacterProfiles(script.id).then(setCharProfiles);
    setSessionStartWords((script.content || '').split(/\s+/).filter(Boolean).length);
    // The view is preserved across a script/project switch: changing the
    // document must not change the room (Dec 12 identity spec).
    return true;
  }, [setContent, setCurrentScript, setTitlePage, setCharProfiles, setSessionStartWords, flushSave, toastRef]);

  // Read synchronously so the project effect (which runs first) can't race it.
  const linkedScriptId = useRef<string | null>(typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('script') : null);
  const projectAtLink = useRef<string | null>(null);
  const latestPick = useRef(0); // the newest list pick, so a slower earlier one cannot overwrite it

  /** Open a project's most recent script (creating one if it has none). */
  const openProjectScript = useCallback(async (project: ProjectLike, isCancelled: () => boolean = () => false) => {
    // A failed lookup is not "this project has no script": creating one then
    // would give the project a second, empty screenplay.
    let id: string | null;
    try {
      // The screenplay the person last chose wins over "newest", which an autosave elsewhere can change: the
      // Studio's pick for this project first (so a project switch opens the script the Studio was showing),
      // then the editor's own remembered one.
      const picks = [readDeviceValue(studioScriptPrefKey(project.id)), rememberedScriptId(project.id)];
      // Online: only a screenplay the server lists for this project now (a cached copy of one the person has lost access to
      // is not reopened, and a stale pref naming another project's script never opens). Offline: the copies this
      // person keeps on this device, newest first (a project kept offline).
      const offline = typeof navigator !== 'undefined' && !navigator.onLine;
      const choices = picks.some(Boolean) || offline ? await listScriptChoices(project.id) : [];
      const chosen = picks.find((p) => p && choices.some((c) => c.id === p)) ?? null;
      if (chosen) id = chosen;
      else if (offline) {
        id = choices[0]?.id ?? null;
        if (!id) { toastRef.current('This project has no script on this device. Keep it offline from the project page while connected.', 'error'); return false; }
      } else id = await latestScriptId(project.id);
    }
    catch (e) {
      console.error('Could not look up the project’s script:', e);
      toastRef.current('Couldn’t open this project’s script — check your connection and try again.', 'error');
      return false;
    }
    if (!id) {
      const uid = (await awaitOSUser())?.id ?? null;
      const format = findFormat(await loadFormats().catch(() => []), project.project_type);
      const created = await createProjectScript({ projectId: project.id, title: project.title, format: defaultScriptFormat(format, project.settings?.defaultScriptFormat), userId: uid })
        .catch((e) => { console.error('Could not start the project’s script:', e); return null; });
      id = created?.id ?? null;
      if (created && uid) logAuditAction(uid, 'script_created', 'script', created.id, { title: created.title, project_id: project.id });
    }
    if (isCancelled() || !id || currentScriptRef.current?.id === id) return false;
    // getScript prefers unsynced local edits — never open a stale server copy.
    const script = await getScript(id);
    if (isCancelled() || !script) return false;
    return (await handleLoadScript(script)) ? (script.title || 'Untitled Script') : false;
  }, [handleLoadScript, toastRef]);

  // Runs once: open the linked script, else the latest, else a fresh one.
  const loadScript = useEffectEvent((s: StoredScript) => handleLoadScript(s));
  const openScriptFor = useEffectEvent((p: Parameters<typeof openProjectScript>[0]) => openProjectScript(p));
  useEffect(() => {
    const init = async () => {
      const all = await getAllScripts();
      setScripts(all);
      const wanted = linkedScriptId.current;
      if (wanted) {
        const linked = await getScript(wanted);
        if (linked) { loadScript(linked); return; }
        linkedScriptId.current = null;
        toastRef.current('That script couldn’t be opened — it may have been deleted, or it isn’t shared with you.', 'error');
        const project = osState().project.active;
        if (project && (await openScriptFor(project))) return;
      }
      if (osState().project.active?.id) return; // the project effect below opens its script
      if (currentScriptRef.current) { setSettled(true); return; }
      if (all.length > 0) {
        const latest = all[0];
        setCurrentScript(latest);
        setContent(latest.content || '');
        loadTitlePage(latest.id).then((tp) => setTitlePage(withScriptTitle(tp, latest.title, latest.updatedAt)));
        loadCharacterProfiles(latest.id).then(setCharProfiles);
        setSessionStartWords((latest.content || '').split(/\s+/).filter(Boolean).length);
        setSettled(true);
      } else {
        const fresh = await createNewScript('My First Screenplay');
        if (fresh) {
          setCurrentScript(fresh);
          setScripts([fresh]);
          setContent('');
          setSessionStartWords(0);
        } else {
          // Without a script, autosave has nothing to write to — say so rather
          // than letting the writer type into a buffer that is never saved.
          toastRef.current('Could not open a script — your writing will not be saved. Reload to try again.', 'error');
        }
        setSettled(true);
      }
    };
    void init().catch((e) => {
      console.error('Could not open a script:', e);
      toastRef.current('Could not open a script. Reload to try again.', 'error');
      setSettled(true);
    });
  }, [setScripts, setContent, setCurrentScript, setTitlePage, setCharProfiles, setSessionStartWords, toastRef]);

  // A script opened by link stays open while the session's project loads;
  // switching to a different project afterwards opens that project's script.
  const followProject = useEffectEvent(() => {
    if (!activeProject?.id) return;
    if (linkedScriptId.current) {
      if (projectAtLink.current === null || projectAtLink.current === activeProject.id) { projectAtLink.current = activeProject.id; return; }
      linkedScriptId.current = null;
    }
    // The open script is already this project's: leave it, unless the person had chosen a different one here (the editor can open
    // the newest before the project is known).
    const remembered = readDeviceValue(studioScriptPrefKey(activeProject.id)) ?? rememberedScriptId(activeProject.id);
    if (currentScriptRef.current?.project_id === activeProject.id && (!remembered || remembered === currentScriptRef.current.id)) { setSettled(true); return; }
    let cancelled = false;
    openProjectScript(activeProject, () => cancelled)
      .then((opened) => { if (opened) toast(`Now editing ${activeProject.title} › ${opened}`, 'info'); })
      .catch((e) => console.error('Failed to load project script:', e))
      .finally(() => { if (!cancelled) setSettled(true); });
    return () => { cancelled = true; };
  });
  useEffect(() => { latestPick.current += 1; return followProject(); }, [activeProject?.id]);

  /** Open a screenplay the person picked from the list. */
  const openScriptById = useCallback(async (id: string) => {
    if (currentScriptRef.current?.id === id) return;
    latestPick.current += 1;
    const mine = latestPick.current;
    const script = await getScript(id);
    if (mine !== latestPick.current) return; // a newer pick (or a project change) came in while this one loaded
    if (!script) { toastRef.current('That screenplay couldn’t be opened — it may have been deleted, or it isn’t shared with you.', 'error'); return; }
    await handleLoadScript(script);
  }, [handleLoadScript, toastRef]);

  /** Open the script the other split pane chose (identity sync: linked or not, the panes share one script). */
  const openScriptFromSplit = useCallback(async (id: string) => {
    if (currentScriptRef.current?.id === id) return;
    latestPick.current += 1;
    const mine = latestPick.current;
    let script: StoredScript | null = null;
    try { script = await getScript(id); } catch { script = null; }
    if (mine !== latestPick.current) return; // a newer pick (or a project change) came in while this one loaded
    if (!script) { toastRef.current('That screenplay couldn’t be opened — it may have been deleted, or it isn’t shared with you.', 'error'); return; }
    // It is the linked script now: the project effect must not reopen the
    // remembered/latest one over it, and a later project switch still
    // opens that project's script.
    if (await handleLoadScript(script)) {
      linkedScriptId.current = script.id;
      projectAtLink.current = script.project_id ?? null;
    }
  }, [handleLoadScript, toastRef]);
  return { openScriptById, openScript: handleLoadScript, openScriptFromSplit, settled };
}
