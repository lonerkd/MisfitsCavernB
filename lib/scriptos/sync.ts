import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { get, set } from 'idb-keyval';
import * as Y from 'yjs';
import { supabase } from '@/lib/supabase/client';
import { awaitOSUser } from '@/lib/os';
import { useToast } from '@/components/ui/Toast';
import { markScriptPending, markScriptSynced } from './storage';
import {
  holdScriptLive,
  applyScriptText,
  decodeScriptTextUpdate,
  encodeScriptUpdate,
  encodeScriptTextUpdate,
  encodeScriptTextState,
  LOCAL_EDIT_ORIGIN,
  mapThroughDelta,
  mergeScriptTexts,
  unionWithoutBase,
  rebaseSeededDoc,
  reconcileOpenedScript,
  REMOTE_EDIT_ORIGIN,
  restoreScriptTextState,
  SCRIPT_TEXT_FIELD,
  scriptTextStateKey,
  seedScriptText,
  YJS_SYNC_EVENT,
  YJS_SYNC_REQUEST_EVENT,
  YJS_UPDATE_EVENT,
  type PersistedScriptText,
} from './cowriting';
import { ChunkReassembler, MAX_PAYLOAD_CHARS, MAX_UPDATE_BYTES, toWirePayloads } from './chunks';
import { BroadcastGate, isPermanentSaveFailure, saveRetryDelay } from './send-gate';

export interface Collaborator {
  userId: string;
  username: string;
  color: string;
  line?: number;
}

const CURSOR_COLORS = ['#ff6b00', '#00cc66', '#0099ff', '#a855f7', '#ec4899', '#eab308'];
const colorForUser = (userId: string) => CURSOR_COLORS[Math.abs(userId.split('').reduce((a, c) => a + c.charCodeAt(0), 0)) % CURSOR_COLORS.length];

export function useScriptSync(scriptId: string, localContent: string, onRemoteChange: (content: string, mapIndex?: (index: number) => number) => void) {
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);

  const channelRef = useRef<any>(null);
  const usernameRef = useRef('Anonymous');
  const textRef = useRef<Y.Text | null>(null);
  const undoManagerRef = useRef<Y.UndoManager | null>(null);
  const readyRef = useRef(false);
  // Which script the live text belongs to. When a different script is opened, the new id and its text arrive in one render and
  // the effect below runs before the old script's text is torn down: without this it wrote the new script's words into the old one.
  const readyForRef = useRef('');
  const localContentRef = useRef(localContent);
  const pendingContentRef = useRef<string | null>(null);
  const lastCursorSentRef = useRef(0);
  useLayoutEffect(() => { localContentRef.current = localContent; });

  const applyRemote = useEffectEvent((content: string, mapIndex?: (index: number) => number) => onRemoteChange(content, mapIndex));
  const { toast } = useToast();
  const tellSaveStuck = useEffectEvent(() => toast('This script is not saving. Your words are kept on this device and sent again when the server answers.', 'error'));
  const tellSaveBack = useEffectEvent(() => toast('The script is saving again.', 'success'));
  const tellSaveBlocked = useEffectEvent(() => toast('The copy of this script on the server cannot be read, so it is not being saved over. Your words are kept on this device. Reload the page to try again.', 'error'));

  useEffect(() => {
    if (!scriptId) return;
    let cancelled = false;
    // Sends follow connection health, not just the subscription: a window whose websocket stays
    // open while its saves cannot reach the server must not broadcast edits its stored state knows
    // nothing of (BACKLOG 3.33 leftover (i)). Held sends owe one full-state resync on recovery.
    const gate = new BroadcastGate(typeof navigator !== 'undefined' ? navigator.onLine : true);
    let saveTimer: ReturnType<typeof setTimeout> | null = null;
    let doc: Y.Doc | null = null;
    let text: Y.Text | null = null;
    let undoManager: Y.UndoManager | null = null;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let baseContent = '';
    // The words this session seeded the document from, while no stored shared state existed. If the
    // server's state turns out to be built on different words, the seed is rebased, not merged.
    let seededContent: string | null = null;
    let releaseLive: (() => void) | null = null;
    pendingContentRef.current = null;

    const publish = (content: string, mapIndex?: (index: number) => number) => {
      pendingContentRef.current = content;
      applyRemote(content, mapIndex);
    };

    const reassembler = new ChunkReassembler();

    // A broadcast the channel refused reached nobody, and nothing else would tell the other windows: owe
    // one full-state resync and try to pay it soon (BACKLOG 3.33). The retry timer is one at a time.
    let resyncTimer: ReturnType<typeof setTimeout> | null = null;
    const refused = () => {
      gate.noteDropped();
      if (resyncTimer || cancelled) return;
      resyncTimer = setTimeout(() => { resyncTimer = null; if (!cancelled) flushResync(); }, 1500);
    };

    /** Send one encoded update, in numbered chunks when it is too large for one Realtime message. */
    const sendEncoded = (event: string, encoded: string, what: string) => {
      if (!channel || !gate.allowSend()) return;
      // A receiver drops anything past the shared size line without a word (chunks.ts), so sending it
      // anyway would mark a sync that never arrives. The words are not lost: the stored shared state
      // carries them, and an open editor merges that at its next save.
      if (encoded.length > MAX_PAYLOAD_CHARS) {
        console.warn(`[Script Sync] Not broadcasting ${what}: past the size a receiver will take.`);
        return;
      }
      const ch = channel;
      void (async () => {
        try {
          for (const payload of toWirePayloads(encoded)) {
            const status = await ch.send({ type: 'broadcast', event, payload });
            if (status !== 'ok') { refused(); return; }
          }
          setLastSyncedAt(new Date());
        } catch (error) { console.warn(`[Script Sync] Could not broadcast ${what}:`, error); refused(); }
      })();
    };

    const sendUpdate = (update: Uint8Array) => sendEncoded(YJS_UPDATE_EVENT, encodeScriptUpdate(update), 'a Yjs update');

    const sendState = () => {
      if (!doc) return;
      sendEncoded(YJS_SYNC_EVENT, encodeScriptTextUpdate(doc), 'Yjs state');
    };

    /** Answer a held send's debt once health returns: one full state, and ask the room for theirs. */
    const flushResync = () => {
      if (!doc || !gate.consumeResync()) return;
      sendState();
      void channel?.send({ type: 'broadcast', event: YJS_SYNC_REQUEST_EVENT, payload: {} });
    };

    const onOnline = () => { if (gate.setOnline(true)) flushResync(); };
    const onOffline = () => { gate.setOnline(false); };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const receiveUpdate = ({ payload }: { payload?: unknown }) => {
      const encoded = reassembler.accept(payload);
      if (encoded === null || encoded.length > MAX_PAYLOAD_CHARS) return;
      const update = decodeScriptTextUpdate(encoded);
      if (!update || update.length > MAX_UPDATE_BYTES) return;
      try { Y.applyUpdate(doc!, update, REMOTE_EDIT_ORIGIN); }
      catch (error) { console.warn('[Script Sync] Ignored an invalid Yjs update:', error); }
    };

    const persist = () => {
      if (!doc) return;
      void set(scriptTextStateKey(scriptId), encodeScriptTextState(doc, baseContent))
        .catch((error) => console.warn('[Script Sync] Could not persist local Yjs state:', error));
    };

    /**
     * Write the script, merging in what the server holds first: another writer (the offline queue run from some
     * other page, another device) may have written since we last heard, and our copy alone would erase it.
     * The merge happens in a scratch copy, never in the live document: the live one is being typed into and
     * already gets other writers' edits through the channel. If somebody writes between our read and our write
     * the write finds out and we read again; after three tries it writes regardless, so a save is never lost
     * to a timestamp that will not match.
     */
    const writeMerged = async (userId: string): Promise<{ error: { message: string; code?: string }; permanent?: boolean } | { written: string } | null> => {
      for (let attempt = 0; attempt < 3; attempt++) {
        if (cancelled || !doc || !text) return null;
        const { data: row, error: readError } = await supabase.from('scripts').select('yjs_state, updated_at').eq('id', scriptId).maybeSingle();
        if (readError) return { error: readError };
        if (cancelled || !doc || !text) return null;
        const scratch = new Y.Doc();
        let storedState: Uint8Array | null = null;
        Y.applyUpdate(scratch, Y.encodeStateAsUpdate(doc));
        if (row?.yjs_state) {
          // A stored shared document we cannot read is not ours to overwrite: report it and write nothing.
          const serverState = decodeScriptTextUpdate(row.yjs_state);
          try {
            if (!serverState) throw new Error('unreadable');
            Y.applyUpdate(scratch, serverState);
            storedState = serverState;
          } catch {
            scratch.destroy();
            return { error: { message: 'The shared document stored for this script cannot be read; not saving over it.' }, permanent: true };
          }
        }
        const content = scratch.getText(SCRIPT_TEXT_FIELD).toString();
        const write = supabase.from('scripts').update({
          content,
          yjs_state: encodeScriptTextUpdate(scratch),
          updated_at: new Date().toISOString(),
          last_edited_by: userId,
        }).eq('id', scriptId);
        scratch.destroy();
        // Guarded on every attempt (a null timestamp is guarded with `is null`): losing the race means read again.
        const { data: written, error } = await (row?.updated_at ? write.eq('updated_at', row.updated_at) : write.is('updated_at', null)).select('id');
        if (error) return { error };
        if (written?.length) {
          // What this save wrote includes the stored words; a broadcast that never reached this window must not
          // leave them out of the live text. Applying the same state again changes nothing (BACKLOG 3.33).
          if (storedState && doc && !cancelled) {
            try { Y.applyUpdate(doc, storedState, REMOTE_EDIT_ORIGIN); }
            catch (applyError) { console.warn('[Script Sync] Could not fold in the stored state:', applyError); }
          }
          return { written: content };
        }
      }
      return { error: { message: 'The script kept changing under this save; it will be tried again.' } };
    };

    // A save that keeps failing (a policy refusal, the network gone for minutes) must not leave the send gate
    // shut until the writer happens to type again: after a few quick tries, keep trying on a slower timer and
    // say so once, then say so again when a save lands (BACKLOG 3.55).
    // A broadcast can be lost on the way in as well as on the way out, and then this window would never learn
    // the other writer's last words (they are stored, but nothing here would read them). A little after a save
    // lands, read the stored shared state (three times, four seconds apart) and fold it in; it is a no-op when nothing
    // was missed, and what it finds saves again and starts the checks over, so it ends once the two agree.
    let settleTimer: ReturnType<typeof setTimeout> | null = null;
    const settleCheck = (checksLeft = 3) => {
      if (settleTimer) clearTimeout(settleTimer);
      settleTimer = setTimeout(async () => {
        settleTimer = null;
        if (cancelled || !doc) return;
        const { data } = await supabase.from('scripts').select('yjs_state').eq('id', scriptId).maybeSingle();
        const stored = !cancelled && doc && data?.yjs_state ? decodeScriptTextUpdate(data.yjs_state) : null;
        if (!stored) { if (!cancelled && checksLeft > 1) settleCheck(checksLeft - 1); return; }
        try { Y.applyUpdate(doc, stored, REMOTE_EDIT_ORIGIN); }
        catch (applyError) { console.warn('[Script Sync] Could not fold in the stored state:', applyError); }
        // The other writer's own save may still be on its way: look a couple more times.
        if (checksLeft > 1) settleCheck(checksLeft - 1);
      }, 4000);
    };
    let saveRetries = 0;
    let stuckTold = false;
    const saveContent = (delay = 1200) => {
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(async () => {
        if (!text || cancelled) return;
        const user = await awaitOSUser();
        if (!user || cancelled) return;
        setIsSyncing(true);
        let failed = false;
        let blocked = false;
        try {
          const result = await writeMerged(user.id);
          if (cancelled) return;
          if (result && 'error' in result) {
            failed = true;
            // Retrying cannot fix an unreadable stored document or a refused permission: stop and say what is wrong.
            blocked = isPermanentSaveFailure(result);
            console.warn('[Script Sync] Could not save the merged script:', result.error);
          } else {
            if (gate.recordSave(true)) flushResync();
            settleCheck();
            saveRetries = 0;
            if (stuckTold) { stuckTold = false; tellSaveBack(); }
            // What the column holds now is the ancestor the next open reconciles against.
            if (result) { baseContent = result.written; persist(); }
            setLastSyncedAt(new Date());
            void markScriptSynced(scriptId, text?.toString() ?? '');
          }
        } catch (error) {
          failed = true;
          if (!cancelled) console.warn('[Script Sync] Could not save the merged script:', error);
        } finally {
          if (!cancelled) setIsSyncing(false);
        }
        if (failed && !cancelled) {
          // The server is not being reached, however open the channel looks: hold broadcasts
          // until a save lands again, so live edits and stored state cannot part ways.
          gate.recordSave(false);
          void markScriptPending(scriptId);
          if (blocked) {
            if (!stuckTold) { stuckTold = true; tellSaveBlocked(); }
            return;
          }
          saveRetries++;
          if (saveRetries >= 3 && !stuckTold) { stuckTold = true; tellSaveStuck(); }
          saveContent(saveRetryDelay(saveRetries));
        }
      }, delay);
    };

    // What was on screen as the script opened. Anything typed while it loads is the difference from this.
    const openedContent = localContentRef.current;

    const setup = async () => {
      const user = await awaitOSUser();
      if (!user || cancelled) return;

      const [savedState, profileResult, scriptResult] = await Promise.all([
        get<PersistedScriptText>(scriptTextStateKey(scriptId)).catch(() => undefined),
        supabase.from('profiles').select('username').eq('id', user.id).single(),
        supabase.from('scripts').select('content,yjs_state').eq('id', scriptId).maybeSingle(),
      ]);
      if (cancelled) return;

      doc = new Y.Doc();
      text = doc.getText(SCRIPT_TEXT_FIELD);
      // The document was just seeded from the script's text column. The screen may be an older copy of it (a collaborator
      // wrote to the column alone since this device last saw it), so an older copy only goes in when this device holds words the
      // server has not seen (the copy is waiting to sync); a screen that shows the column itself always goes in. Words typed since the script opened are not written over
      // the column here: the three-way merge below keeps both sides.
      const screenIntoSeed = async () => {
        if (localContentRef.current !== openedContent) return;
        // The screen shows the column itself (or the column's words the state lacks): it is the newest copy, it goes in.
        if (localContentRef.current === scriptResult.data?.content) { applyScriptText(text!, localContentRef.current, REMOTE_EDIT_ORIGIN); return; }
        const stored = await get<{ syncPending?: boolean }>(`script_${scriptId}`).catch(() => undefined);
        // No base text to compare the device's copy with: keep both sides' words, never the one over the other.
        if (stored?.syncPending) applyScriptText(text!, unionWithoutBase(localContentRef.current, text!.toString()), REMOTE_EDIT_ORIGIN);
      };
      const initialServerContent = scriptResult.data?.content ?? localContentRef.current;
      baseContent = savedState?.baseContent ?? initialServerContent;
      const seed = (content: string) => {
        seededContent = content;
        seedScriptText(doc!, content);
      };
      if (savedState?.state?.length) {
        try { restoreScriptTextState(doc, savedState); }
        catch (error) {
          console.warn('[Script Sync] Ignored invalid local Yjs state:', error);
          seed(initialServerContent);
          await screenIntoSeed();
        }
      }
      else if (scriptResult.data?.yjs_state) {
        const remoteState = decodeScriptTextUpdate(scriptResult.data.yjs_state);
        if (remoteState) {
          try { Y.applyUpdate(doc, remoteState, REMOTE_EDIT_ORIGIN); }
          catch { seed(initialServerContent); }
        } else seed(initialServerContent);
      } else {
        seed(initialServerContent);
        await screenIntoSeed();
      }
      if (savedState && scriptResult.data?.yjs_state) {
        const remoteState = decodeScriptTextUpdate(scriptResult.data.yjs_state);
        if (remoteState) {
          // A document seeded in this session (its saved state was unreadable) may rest on
          // different words than the server's state: rebase it rather than merge two baselines.
          const rebased = seededContent !== null && rebaseSeededDoc(doc, seededContent, remoteState);
          if (!rebased) {
            try { Y.applyUpdate(doc, remoteState, REMOTE_EDIT_ORIGIN); }
            catch (error) { console.warn('[Script Sync] Ignored invalid stored Yjs state:', error); }
          }
        }
      } else if (!savedState && text.toString() !== localContentRef.current) {
        await screenIntoSeed();
      }
      // Words that reached the script's plain-text column without reaching its shared document — a beat
      // appended while no editor was open writes the column alone (`append_to_script`) — are in neither
      // the restored state nor the server's, and the next save would write the document back over them.
      // Fold them in against the saved state's base before anything is published or saved (BACKLOG 3.33).
      if (savedState?.state?.length && scriptResult.data?.content) {
        baseContent = reconcileOpenedScript(doc, baseContent, scriptResult.data.content);
      }

      undoManager = new Y.UndoManager(text, { trackedOrigins: new Set([LOCAL_EDIT_ORIGIN]), captureTimeout: 600 });
      textRef.current = text;
      undoManagerRef.current = undoManager;

      const onTextChange = (event: Y.YTextEvent, transaction: Y.Transaction) => {
        const content = text!.toString();
        // A change from another writer moves the text under this one's caret.
        const mapIndex = transaction.origin === REMOTE_EDIT_ORIGIN ? (i: number) => mapThroughDelta(event.delta, i) : undefined;
        if (content !== localContentRef.current) publish(content, mapIndex);
      };
      text.observe(onTextChange);
      doc.on('update', (update) => {
        persist();
        sendUpdate(update);
        saveContent();
      });

      // The writer did not wait for the load: keep what they typed, beside whatever the stored copies hold.
      const typed = localContentRef.current;
      const typedWhileOpening = typed !== openedContent;
      if (typedWhileOpening) applyScriptText(text, mergeScriptTexts(openedContent, typed, text.toString()), LOCAL_EDIT_ORIGIN);

      const initialContent = text.toString();
      if (initialContent !== localContentRef.current) publish(initialContent);
      readyRef.current = true;
      readyForRef.current = scriptId;
      releaseLive = holdScriptLive(scriptId);
      persist();
      // Those words went into the document before it was being watched, so ask for their save here.
      if (typedWhileOpening) saveContent();

      const username = profileResult.data?.username || user.email?.split('@')[0] || 'Anonymous';
      usernameRef.current = username;
      channel = supabase.channel(`script_${scriptId}`, {
        config: { private: true, broadcast: { self: false }, presence: { key: user.id } },
      });
      channel
        .on('broadcast', { event: YJS_UPDATE_EVENT }, receiveUpdate)
        .on('broadcast', { event: YJS_SYNC_EVENT }, receiveUpdate)
        .on('broadcast', { event: YJS_SYNC_REQUEST_EVENT }, sendState)
        .on('broadcast', { event: 'append' }, ({ payload }) => {
          const addition = payload?.text;
          if (typeof addition !== 'string' || !addition) return;
          text!.insert(text!.length, addition, REMOTE_EDIT_ORIGIN);
        })
        .on('presence', { event: 'sync' }, () => {
          const state = channel!.presenceState();
          setCollaborators(Object.keys(state)
            .filter((key) => key !== user.id)
            .map((key) => {
              const meta = (state[key][0] || {}) as { username?: string; line?: number };
              return { userId: key, username: meta.username || 'Anonymous', color: colorForUser(key), line: meta.line };
            }));
        })
        .subscribe((status: string) => {
          if (status !== 'SUBSCRIBED') { gate.setSubscribed(false); return; }
          if (cancelled) return;
          gate.setSubscribed(true);
          // The sends below are the resync any held edit was owed; spend the debt.
          gate.consumeResync();
          void channel!.track({ username, line: 1 });
          void (async () => {
            const { data, error } = await supabase.from('scripts')
              .select('yjs_state')
              .eq('id', scriptId)
              .maybeSingle();
            if (cancelled) return;
            if (error) console.warn('[Script Sync] Could not load the latest shared state:', error);
            else if (data?.yjs_state) {
              const latestState = decodeScriptTextUpdate(data.yjs_state);
              if (latestState) {
                // A document seeded in this session may rest on different words than the
                // stored state (a content-only write landed in between): rebase, not merge.
                const rebased = seededContent !== null && rebaseSeededDoc(doc!, seededContent, latestState);
                if (rebased) seededContent = null;
                else {
                  try { Y.applyUpdate(doc!, latestState, REMOTE_EDIT_ORIGIN); }
                  catch (updateError) { console.warn('[Script Sync] Ignored invalid shared Yjs state:', updateError); }
                }
              }
            }
            sendUpdate(Y.encodeStateAsUpdate(doc!));
            sendState();
            void channel!.send({ type: 'broadcast', event: YJS_SYNC_REQUEST_EVENT, payload: {} });
            saveContent();
          })();
        });
      channelRef.current = channel;
    };

    void setup().catch((error) => console.error('[Script Sync] Could not start co-writing:', error));

    return () => {
      cancelled = true;
      readyRef.current = false;
      releaseLive?.();
      gate.setSubscribed(false);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      if (saveTimer) clearTimeout(saveTimer);
      if (resyncTimer) clearTimeout(resyncTimer);
      if (settleTimer) clearTimeout(settleTimer);
      if (channel) void supabase.removeChannel(channel);
      if (channelRef.current === channel) channelRef.current = null;
      if (undoManager) undoManager.destroy();
      if (doc) doc.destroy();
      textRef.current = null;
      undoManagerRef.current = null;
      pendingContentRef.current = null;
      setCollaborators([]);
      setIsSyncing(false);
      setLastSyncedAt(null);
    };
  }, [scriptId]);

  useLayoutEffect(() => {
    if (!scriptId || !readyRef.current || readyForRef.current !== scriptId) return;
    const pending = pendingContentRef.current;
    if (pending !== null) {
      if (localContent === pending) pendingContentRef.current = null;
      else return;
    }
    const text = textRef.current;
    if (text && text.toString() !== localContent) {
      applyScriptText(text, localContent, LOCAL_EDIT_ORIGIN);
    }
  }, [localContent, scriptId]);

  const broadcastCursor = useCallback((caretIndex: number) => {
    const channel = channelRef.current;
    if (!channel) return;
    const now = Date.now();
    if (now - lastCursorSentRef.current < 320) return;
    lastCursorSentRef.current = now;
    const line = localContentRef.current.slice(0, caretIndex).split('\n').length;
    void channel.track({ username: usernameRef.current, line });
  }, []);

  const undo = useCallback(() => undoManagerRef.current?.undo(), []);
  const redo = useCallback(() => undoManagerRef.current?.redo(), []);
  const stopUndoCapturing = useCallback(() => undoManagerRef.current?.stopCapturing(), []);

  return { isSyncing, lastSyncedAt, collaborators, broadcastCursor, undo, redo, stopUndoCapturing };
}
