// Media rows as pages outside the Studio read them (the Studio's own library
// goes through lib/studio). RLS limits each read to what the person can see.
import { supabase } from './client';

/** Media someone added, newest first, for search and pickers. */
export async function listMediaBy(userId: string, limit = 20): Promise<{ id: string; title: string | null; project_id: string | null }[]> {
  const { data, error } = await supabase.from('media').select('id, title, project_id').eq('created_by', userId)
    .order('created_at', { ascending: false }).limit(limit);
  if (error) throw error;
  return data ?? [];
}

/** One of a person's own Library images, with the project it lives in: what the cover picker offers. */
export interface CoverImage {
  id: string;
  title: string;
  storage_path: string | null;
  external_url: string | null;
  shared: boolean;
  lifecycle: string;
  hidden_at: string | null;
  created_at: string;
  project_title: string | null;
  project_visibility: string | null;
}

/**
 * The images this person added to any project's Library, newest first, for
 * choosing a portfolio cover. Archived and unpublished images are included on
 * purpose: the picker shows them with the reason they cannot be a cover yet
 * (lib/portfolio/cover.ts), rather than pretending they are not there.
 */
export async function listOwnCoverImages(userId: string, limit = 60): Promise<CoverImage[]> {
  const { data, error } = await supabase.from('media')
    .select('id, title, storage_path, external_url, shared, lifecycle, hidden_at, created_at, projects(title, visibility)')
    .eq('created_by', userId).eq('kind', 'image')
    .order('created_at', { ascending: false }).limit(limit);
  if (error) throw error;
  return (data ?? []).map((row) => {
    const project = Array.isArray(row.projects) ? row.projects[0] : row.projects;
    return {
      id: row.id,
      title: row.title,
      storage_path: row.storage_path,
      external_url: row.external_url,
      shared: row.shared,
      lifecycle: row.lifecycle,
      hidden_at: row.hidden_at,
      created_at: row.created_at,
      project_title: project?.title ?? null,
      project_visibility: project?.visibility ?? null,
    };
  });
}

/** Short-lived thumbnail addresses for uploaded Library files, keyed by storage path. */
export async function signedThumbUrls(paths: string[]): Promise<Record<string, string>> {
  const unique = Array.from(new Set(paths.filter(Boolean)));
  if (!unique.length) return {};
  const { data, error } = await supabase.storage.from('project-media').createSignedUrls(unique, 3600);
  if (error) throw error;
  const out: Record<string, string> = {};
  for (const row of data) if (row.path && row.signedUrl && !row.error) out[row.path] = row.signedUrl;
  return out;
}

/** The newest media this person can see (titles only), for "lately" lists. */
export async function listRecentMediaTitles(limit = 6): Promise<{ title: string | null }[]> {
  const { data, error } = await supabase.from('media').select('title').order('created_at', { ascending: false }).limit(limit);
  if (error) throw error;
  return data ?? [];
}
