// Character voice samples (4.8): a few short recordings of how a character sounds, kept beside the card.
// Table public.character_voice_samples and the private `character-voices` bucket (migration 20270102003000). Read: anyone who can open
// the project; add and remove: whoever shapes it; audio only, 10 MB a file, five a character (the database enforces all of it, this
// only says so in plain words first).
import { supabase } from '@/lib/supabase/client';
import type { Tables } from '@/lib/supabase/database.types';
import { safeFileName, titleFromFileName } from '@/lib/studio/media-kind';

export type VoiceSample = Tables<'character_voice_samples'>;

export const VOICE_BUCKET = 'character-voices';
export const MAX_VOICE_SAMPLES = 5;
export const MAX_VOICE_BYTES = 10 * 1024 * 1024;

/** Why a file cannot be a voice sample, in words that say what to do; null when it can. */
export function voiceFileProblem(file: { name: string; size: number; type: string }, held: number): string | null {
  if (held >= MAX_VOICE_SAMPLES) return `A character holds up to ${MAX_VOICE_SAMPLES} voice samples: remove one to add another.`;
  if (!file.type.startsWith('audio/')) return `${file.name} is not an audio file: choose a recording (MP3, M4A, WAV or WebM).`;
  if (file.size === 0) return `${file.name} is empty: choose another recording.`;
  if (file.size > MAX_VOICE_BYTES) return `${file.name} is over 10 MB: choose a shorter recording.`;
  return null;
}

/** A label to start from: the file's name, read as words. */
export function voiceLabelFromFile(name: string): string {
  return titleFromFileName(name).slice(0, 80);
}

export function samplesOf(all: VoiceSample[], characterId: string): VoiceSample[] {
  return all.filter((v) => v.character_id === characterId).sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export async function listVoiceSamples(projectId: string): Promise<VoiceSample[]> {
  const { data, error } = await supabase.from('character_voice_samples').select('*').eq('project_id', projectId).order('created_at');
  if (error) throw new Error(error.message || 'Could not load the voice samples');
  return data ?? [];
}

/** Best effort: how long a recording runs, read from the file itself; null when the browser cannot say within a moment. */
export function readDuration(file: Blob): Promise<number | null> {
  if (typeof Audio === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return Promise.resolve(null);
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const el = new Audio();
    const done = (v: number | null) => { URL.revokeObjectURL(url); resolve(v); };
    const timer = setTimeout(() => done(null), 3000);
    el.preload = 'metadata';
    el.onloadedmetadata = () => { clearTimeout(timer); done(Number.isFinite(el.duration) && el.duration >= 0 && el.duration <= 3600 ? Math.round(el.duration * 10) / 10 : null); };
    el.onerror = () => { clearTimeout(timer); done(null); };
    el.src = url;
  });
}

export async function addVoiceSample(p: {
  projectId: string; characterId: string; userId: string; file: Blob & { name: string }; label: string; held: number;
}): Promise<VoiceSample> {
  const problem = voiceFileProblem(p.file, p.held);
  if (problem) throw new Error(problem);
  const label = p.label.trim().slice(0, 80);
  if (!label) throw new Error('Name the sample, for example “Angry, in the kitchen”');
  const path = `${p.projectId}/${p.characterId}/${crypto.randomUUID().slice(0, 8)}-${safeFileName(p.file.name)}`;
  const up = await supabase.storage.from(VOICE_BUCKET).upload(path, p.file, { contentType: p.file.type, upsert: false });
  if (up.error) throw new Error(`Upload failed: ${up.error.message}`);
  const duration = await readDuration(p.file);
  const { data, error } = await supabase.from('character_voice_samples')
    .insert({ project_id: p.projectId, character_id: p.characterId, created_by: p.userId, storage_path: path, label, mime_type: p.file.type, size_bytes: p.file.size, duration_seconds: duration })
    .select('*').single();
  if (error) {
    await supabase.storage.from(VOICE_BUCKET).remove([path]);
    throw new Error(error.message || 'Could not save the voice sample');
  }
  return data;
}

export async function removeVoiceSample(sample: Pick<VoiceSample, 'id' | 'storage_path'>): Promise<void> {
  const { data, error } = await supabase.from('character_voice_samples').delete().eq('id', sample.id).select('id');
  if (error) throw new Error(error.message || 'Could not remove the voice sample');
  if (!data?.length) throw new Error('You cannot change the characters of this project');
  await supabase.storage.from(VOICE_BUCKET).remove([sample.storage_path]);
}

/** A short-lived link to hear a sample. */
export async function voiceSampleUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(VOICE_BUCKET).createSignedUrl(path, 300);
  if (error || !data) throw new Error('Could not open the recording: try again');
  return data.signedUrl;
}
