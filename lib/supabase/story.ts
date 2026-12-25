import { supabase } from '@/lib/supabase/client';
import type { InterviewAnswers } from '@/lib/story/interview';

export async function getInterview(projectId: string): Promise<{ structureId: string; answers: Partial<InterviewAnswers> } | null> {
  const { data, error } = await supabase.from('story_interviews').select('structure_id, answers').eq('project_id', projectId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return { structureId: data.structure_id ?? 'none', answers: (data.answers ?? {}) as Partial<InterviewAnswers> };
}

/** Save the answers. The structure is written only when given: it is the project's one choice, saved by saveStructure. */
export async function saveInterview(projectId: string, answers: Partial<InterviewAnswers>, structureId?: string) {
  const { error } = await supabase.from('story_interviews').upsert({ project_id: projectId, ...(structureId ? { structure_id: structureId } : {}), answers, updated_at: new Date().toISOString() }, { onConflict: 'project_id' });
  if (error) throw new Error(error.message);
}

/** Save the project's structure choice, leaving the answers as they are. */
export async function saveStructure(projectId: string, structureId: string) {
  const { error } = await supabase.from('story_interviews').upsert({ project_id: projectId, structure_id: structureId, updated_at: new Date().toISOString() }, { onConflict: 'project_id' });
  if (error) throw new Error(error.message);
}
