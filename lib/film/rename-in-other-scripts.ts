// A character is one per project, but their name is written in every script's words. Renaming rewrites the open script in the
// editor (lib/scriptos/rename.ts); this does the project's other scripts, branches included. Left alone, the next scene sync of
// one of them would read the old name and make the old character again.
import * as Y from 'yjs';
import { supabase } from '@/lib/supabase/client';
import { parseScript } from '@/lib/scriptos/parser';
import { readingFormat } from '@/lib/scriptos/reading-format';
import { renameCharacterInText } from '@/lib/scriptos/rename';
import { broadcastMergedUpdate, type BroadcastClient } from '@/lib/scriptos/broadcast';
import { applyScriptText, applyScriptUpdate, decodeScriptTextUpdate, encodeScriptTextUpdate, SCRIPT_TEXT_FIELD } from '@/lib/scriptos/cowriting';

export interface OtherScriptsRename {
  /** How many other scripts were rewritten. */
  renamed: number;
  /** Titles of scripts that could not be, or null when the list itself could not be read. */
  failed: string[] | null;
}

export async function renameCharacterInOtherScripts(projectId: string, openScriptId: string, from: string, to: string): Promise<OtherScriptsRename> {
  const list = await supabase.from('scripts').select('id, title').eq('project_id', projectId).neq('id', openScriptId);
  if (list.error) return { renamed: 0, failed: null };
  const userId = (await supabase.auth.getUser()).data.user?.id;
  const out: OtherScriptsRename & { failed: string[] } = { renamed: 0, failed: [] };
  for (const script of list.data) {
    const result = await renameInScript(script.id, from, to, userId);
    if (result === 'renamed') out.renamed += 1;
    else if (result === 'failed') out.failed.push(script.title);
  }
  return out;
}

async function renameInScript(id: string, from: string, to: string, userId: string | undefined): Promise<'renamed' | 'absent' | 'failed'> {
  // Three tries: if somebody writes between the read and the write, read again and rename in theirs.
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: row, error } = await supabase.from('scripts').select('format, content, yjs_state, updated_at').eq('id', id).maybeSingle();
    if (error) return 'failed';
    if (!row) return 'absent';
    // A script written as a shared document (co-writing) is edited there, so the rename merges with whatever else is in it.
    let doc: Y.Doc | null = null;
    if (row.yjs_state) {
      const state = decodeScriptTextUpdate(row.yjs_state);
      if (!state) return 'failed';
      doc = new Y.Doc();
      applyScriptUpdate(doc, state);
    }
    const text = doc ? doc.getText(SCRIPT_TEXT_FIELD).toString() : row.content ?? '';
    const next = renameCharacterInText(text, parseScript(text, readingFormat(row.format)).lines, from, to);
    if (next.changed === 0) return 'absent';
    if (doc) applyScriptText(doc.getText(SCRIPT_TEXT_FIELD), next.text);
    const yjsState = doc ? encodeScriptTextUpdate(doc) : null;

    const write = supabase.from('scripts').update({
      content: next.text,
      ...(yjsState ? { yjs_state: yjsState } : {}),
      ...(userId ? { last_edited_by: userId } : {}),
      updated_at: new Date().toISOString(),
    }).eq('id', id);
    const { data: written, error: writeError } = await (row.updated_at ? write.eq('updated_at', row.updated_at) : write.is('updated_at', null)).select('id');
    if (writeError) return 'failed';
    if (!written?.length) continue;
    if (yjsState) void broadcastMergedUpdate(supabase as unknown as BroadcastClient, id, yjsState);
    return 'renamed';
  }
  return 'failed';
}
