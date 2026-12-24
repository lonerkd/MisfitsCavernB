// A character or a place is one per project, but its name is written in every script's words. Renaming rewrites the open script in
// the editor (lib/scriptos/rename.ts); this does the project's other scripts, branches included. Left alone, the next scene sync of
// one of them would read the old name: the old character comes back, and for a place the sync makes the old location again or fails.
import * as Y from 'yjs';
import { supabase } from '@/lib/supabase/client';
import { parseScript } from '@/lib/scriptos/parser';
import type { ScriptLine } from '@/lib/scriptos/types';
import { readingFormat } from '@/lib/scriptos/reading-format';
import { renameCharacterInText, renamePlaceInText, type RenameResult } from '@/lib/scriptos/rename';
import { broadcastMergedUpdate, type BroadcastClient } from '@/lib/scriptos/broadcast';
import { applyScriptText, applyScriptUpdate, decodeScriptTextUpdate, encodeScriptTextUpdate, SCRIPT_TEXT_FIELD, seedScriptText } from '@/lib/scriptos/cowriting';

export interface OtherScriptsRename {
  /** How many other scripts were rewritten. */
  renamed: number;
  /** Titles of scripts that could not be, or null when the list itself could not be read. */
  failed: string[] | null;
}

type Rewrite = (text: string, lines: ScriptLine[]) => RenameResult;

export const renameCharacterInOtherScripts = (projectId: string, openScriptId: string, from: string, to: string) =>
  rewriteScripts(projectId, openScriptId, (text, lines) => renameCharacterInText(text, lines, from, to));

/** The same for a place: every scene heading naming it. */
export const renamePlaceInOtherScripts = (projectId: string, openScriptId: string, from: string, to: string) =>
  rewriteScripts(projectId, openScriptId, (text, lines) => renamePlaceInText(text, lines, from, to));

async function rewriteScripts(projectId: string, openScriptId: string, rewrite: Rewrite): Promise<OtherScriptsRename> {
  const list = await supabase.from('scripts').select('id, title').eq('project_id', projectId);
  if (list.error) return { renamed: 0, failed: null };
  const userId = (await supabase.auth.getUser()).data.user?.id;
  const out: OtherScriptsRename & { failed: string[] } = { renamed: 0, failed: [] };
  for (const script of list.data) {
    // The open script's words are the editor's to rewrite; only what it keeps for a branch merge is done here.
    const result = await renameInScript(script.id, rewrite, userId, script.id === openScriptId).catch(() => 'failed' as const);
    if (result === 'renamed') out.renamed += 1;
    else if (result === 'failed') out.failed.push(script.title);
  }
  return out;
}

async function renameInScript(id: string, rewrite: Rewrite, userId: string | undefined, open: boolean): Promise<'renamed' | 'absent' | 'failed'> {
  // Three tries: if somebody writes between the read and the write, read again and rename in theirs.
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: row, error } = await supabase.from('scripts').select('format, content, yjs_state, branch_base, updated_at').eq('id', id).maybeSingle();
    if (error) return 'failed';
    if (!row) return 'absent';
    const rename = (text: string) => rewrite(text, parseScript(text, readingFormat(row.format)).lines);
    // A branch merges against the words it started from: left in the old name, every renamed line would read as changed on both sides.
    const base = row.branch_base === null ? null : rename(row.branch_base);

    let words: { content: string; yjsState: string } | null = null;
    if (!open) {
      // The script is edited as a shared document (co-writing), so the rename merges with whatever else is in it.
      const doc = new Y.Doc();
      const shared = doc.getText(SCRIPT_TEXT_FIELD);
      if (row.yjs_state) {
        const state = decodeScriptTextUpdate(row.yjs_state);
        if (!state) return 'failed';
        applyScriptUpdate(doc, state);
        // The column can be ahead of the document (words appended with no editor open): take them in, never write over them.
        if (row.content !== null) applyScriptText(shared, row.content);
      } else {
        // The same seed every window makes from these words, so theirs and this merge instead of doubling.
        seedScriptText(doc, row.content ?? '');
      }
      const next = rename(shared.toString());
      if (next.changed > 0) {
        applyScriptText(shared, next.text);
        words = { content: next.text, yjsState: encodeScriptTextUpdate(doc) };
      }
    }
    if (!words && !base?.changed) return 'absent';

    const write = supabase.from('scripts').update({
      ...(words ? { content: words.content, yjs_state: words.yjsState, ...(userId ? { last_edited_by: userId } : {}) } : {}),
      ...(base?.changed ? { branch_base: base.text } : {}),
      updated_at: new Date().toISOString(),
    }).eq('id', id);
    const { data: written, error: writeError } = await (row.updated_at ? write.eq('updated_at', row.updated_at) : write.is('updated_at', null)).select('id');
    if (writeError) return 'failed';
    if (!written?.length) continue;
    if (!words) return 'absent';
    void broadcastMergedUpdate(supabase as unknown as BroadcastClient, id, words.yjsState);
    return 'renamed';
  }
  return 'failed';
}
