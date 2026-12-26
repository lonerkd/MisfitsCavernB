// The record of each phase gate a project has passed (public.phase_gates: who, when, from/to, what was carried or archived).
// Read-only here; the rows are written by the gate function in the database.

import { supabase } from './client';

export interface PhaseGateRow {
  id: string;
  from_status: string;
  to_status: string;
  carried: number;
  archived: number;
  decided_at: string;
}

/** The project's gates, newest first. Throws what the read failed with, so the caller can say so. */
export async function listPhaseGates(projectId: string): Promise<PhaseGateRow[]> {
  const { data, error } = await supabase
    .from('phase_gates')
    .select('id, from_status, to_status, carried, archived, decided_at')
    .eq('project_id', projectId)
    .order('decided_at', { ascending: false })
    .limit(20);
  if (error) throw error;
  return data ?? [];
}

/** One line for a gate: "Development → Pre-production: 12 carried, 3 archived". */
export function gateSummary(g: Pick<PhaseGateRow, 'from_status' | 'to_status' | 'carried' | 'archived'>): string {
  const word = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/[-_]/g, ' ');
  const bits = [`${g.carried} carried`, g.archived ? `${g.archived} archived` : null].filter(Boolean).join(', ');
  return `${word(g.from_status)} → ${word(g.to_status)}: ${bits}`;
}
