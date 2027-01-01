// A script's own history (BACKLOG 4.12, `script_versions`, migration 20270101133000): an autosave of the text as a writer works, kept
// per script (the newest 50, the database prunes), listed in the editor's History panel. Separate from the two histories that already
// exist and stay the place for their own job: locked revisions (`script_revisions`, a named mark of a draft) and review versions
// (`item_versions`, what is sent to a client). Only people who can write the script read or save here; everyone else gets nothing.

import { supabase } from '@/lib/supabase/client';

export const AUTOSAVE_EVERY_MS = 15 * 60 * 1000;

export interface ScriptVersion { id: string; kind: 'autosave' | 'named'; label: string; created_at: string; content: string }

/** Whether the text is worth an autosave now: it changed since the last save, and either a writer is leaving or 15 minutes have passed. */
export function dueForAutosave(o: { text: string; savedText: string | null; lastAt: number; now: number; leaving: boolean }): boolean {
  if (!o.text.trim() || o.text === o.savedText) return false;
  return o.leaving || o.now - o.lastAt >= AUTOSAVE_EVERY_MS;
}

/** Saves an autosave. Resolves 'denied' for someone who may not write the script (the database refuses), so the caller stops trying. */
export async function saveAutosave(scriptId: string, text: string): Promise<'saved' | 'unchanged' | 'denied' | 'failed'> {
  const { data, error } = await supabase.rpc('save_script_version', { p_script: scriptId, p_content: text });
  if (error) return error.code === '42501' || /row-level security|permission/i.test(error.message) ? 'denied' : 'failed';
  return data ? 'saved' : 'unchanged';
}

export async function listScriptVersions(scriptId: string): Promise<ScriptVersion[]> {
  const { data, error } = await supabase.from('script_versions').select('id, kind, label, created_at, content')
    .eq('script_id', scriptId).order('created_at', { ascending: false }).limit(60);
  if (error) throw error;
  return (data ?? []) as ScriptVersion[];
}

/** A short line for a version's row: its label, or the first non-empty line of the text. */
export function versionSummary(v: Pick<ScriptVersion, 'label' | 'content'>): string {
  if (v.label.trim()) return v.label.trim();
  const first = v.content.split('\n').find((l) => l.trim());
  return first ? first.trim().slice(0, 80) : 'Empty script';
}
