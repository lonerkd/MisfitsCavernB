// Versions of a media item and which one is approved (public.media_versions, BACKLOG 3.91). Everyone who sees the item
// sees them; people who shape the project add and remove, and the owner and leads approve and withdraw (the table's policies decide, not this file).

import { supabase } from './client';

export interface MediaVersion {
  id: string;
  media_id: string;
  version_no: number;
  label: string;
  external_url: string | null;
  created_at: string;
  approved_at: string | null;
  approved_by: string | null;
}

const COLUMNS = 'id, media_id, version_no, label, external_url, created_at, approved_at, approved_by';

/** The item's versions, newest first. Throws what the read failed with. */
export async function listMediaVersions(mediaId: string): Promise<MediaVersion[]> {
  const { data, error } = await supabase.from('media_versions').select(COLUMNS).eq('media_id', mediaId).order('version_no', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function addMediaVersion(mediaId: string, label: string, url: string): Promise<{ error: string | null }> {
  const link = url.trim();
  if (link && !/^https?:\/\//i.test(link)) return { error: 'A version link must start with http:// or https://.' };
  const { error } = await supabase.from('media_versions').insert({ media_id: mediaId, label: label.trim(), external_url: link || null });
  return { error: error?.message ?? null };
}

/** Approves a version, withdrawing the item's current approved one first (only one at a time). */
export async function approveMediaVersion(v: Pick<MediaVersion, 'id' | 'media_id'>, currentApprovedId: string | null): Promise<{ error: string | null }> {
  if (currentApprovedId && currentApprovedId !== v.id) {
    const w = await supabase.from('media_versions').update({ approved_at: null }).eq('id', currentApprovedId);
    if (w.error) return { error: w.error.message };
  }
  const { error } = await supabase.from('media_versions').update({ approved_at: new Date().toISOString() }).eq('id', v.id);
  return { error: error?.message ?? null };
}

export async function withdrawMediaVersion(id: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from('media_versions').update({ approved_at: null }).eq('id', id);
  return { error: error?.message ?? null };
}

export async function removeMediaVersion(id: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from('media_versions').delete().eq('id', id);
  return { error: error?.message ?? null };
}
