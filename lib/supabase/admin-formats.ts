// Admin writes to the project formats (public.project_formats). RLS: everyone
// reads, only an admin writes. Projects keep the format name they were made
// with, so removing a format only stops it being offered.

import { supabase } from './client';
import type { FormatInput } from '@/lib/formats/check';
import type { Json } from './database.types';

/** A format input as the table's columns (the kinds, the words and the stages are stored as json). */
const toRow = <T extends Pick<FormatInput, 'kinds' | 'words' | 'stages'>>({ kinds, words, stages, ...rest }: T) => ({
  ...rest,
  ...(kinds ? { kinds: kinds as unknown as NonNullable<Json> } : {}),
  ...(words ? { words: words as unknown as NonNullable<Json> } : {}),
  ...(stages ? { stages: stages as unknown as NonNullable<Json> } : {}),
});

/** Add a format at the end of the list. Returns an error message, or null. */
export async function addFormat(format: FormatInput, position: number): Promise<string | null> {
  const { error } = await supabase.from('project_formats').insert({ ...toRow(format), position });
  return error ? error.message : null;
}

/** Remove a format by name. Returns an error message, or null. */
export async function removeFormat(name: string): Promise<string | null> {
  const { error } = await supabase.from('project_formats').delete().eq('name', name);
  return error ? error.message : null;
}

/** Change a format's own fields (not its name, which projects point at). Returns an error message, or null. */
export async function updateFormat(name: string, format: FormatInput): Promise<string | null> {
  const { name: _name, ...fields } = format;
  void _name;
  const { data, error } = await supabase.from('project_formats').update(toRow(fields)).eq('name', name).select('name');
  if (error) return error.message;
  return data?.length ? null : 'Nothing was changed (are you an admin?).';
}
