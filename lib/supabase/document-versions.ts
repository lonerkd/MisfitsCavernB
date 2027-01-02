// Versions of a document and which one is approved (public.document_versions, BACKLOG 3.91; a document's own versions). Everyone who sees the document
// sees them; people who shape the project add and remove, and the project creator approves and withdraws (the table's policies decide, not this file).

import { supabase } from './client';

export interface DocumentVersion {
  id: string;
  document_id: string;
  version_no: number;
  label: string;
  external_url: string | null;
  created_at: string;
  approved_at: string | null;
  approved_by: string | null;
}

const COLUMNS = 'id, document_id, version_no, label, external_url, created_at, approved_at, approved_by';

/** The document's versions, newest first. Throws what the read failed with. */
export async function listDocumentVersions(documentId: string): Promise<DocumentVersion[]> {
  const { data, error } = await supabase.from('document_versions').select(COLUMNS).eq('document_id', documentId).order('version_no', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function addDocumentVersion(documentId: string, label: string, url: string): Promise<{ error: string | null }> {
  const link = url.trim();
  if (link && !/^https?:\/\//i.test(link)) return { error: 'A version link must start with http:// or https://.' };
  const { error } = await supabase.from('document_versions').insert({ document_id: documentId, label: label.trim(), external_url: link || null });
  return { error: error?.message ?? null };
}

/** Approves a version, withdrawing the document's current approved one first (only one at a time). */
export async function approveDocumentVersion(v: Pick<DocumentVersion, 'id' | 'document_id'>, currentApprovedId: string | null): Promise<{ error: string | null }> {
  if (currentApprovedId && currentApprovedId !== v.id) {
    const w = await supabase.from('document_versions').update({ approved_at: null }).eq('id', currentApprovedId);
    if (w.error) return { error: w.error.message };
  }
  const { error } = await supabase.from('document_versions').update({ approved_at: new Date().toISOString() }).eq('id', v.id);
  return { error: error?.message ?? null };
}

export async function withdrawDocumentVersion(id: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from('document_versions').update({ approved_at: null }).eq('id', id);
  return { error: error?.message ?? null };
}

export async function removeDocumentVersion(id: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from('document_versions').delete().eq('id', id);
  return { error: error?.message ?? null };
}
