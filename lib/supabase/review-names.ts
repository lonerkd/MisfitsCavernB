// Names for the Changes page's review list (BACKLOG 3.88 slice 12): the usernames of the people who own sandboxes, and
// the names of the project's connected agents. A failed read returns what it has; the list then uses its plain words
// ("Someone", "An agent") for the rest.
import { supabase } from './client';

export interface ReviewNames { people: Map<string, string>; agents: Map<string, string> }

export async function reviewNames(projectId: string, ownerIds: readonly string[], withAgents: boolean): Promise<ReviewNames> {
  const people = new Map<string, string>();
  const agents = new Map<string, string>();
  const ids = [...new Set(ownerIds)];
  if (ids.length) {
    const p = await supabase.from('profiles').select('id, username').in('id', ids);
    for (const r of p.data ?? []) if (r.username) people.set(r.id, r.username);
  }
  if (withAgents) {
    const a = await supabase.rpc('project_agents', { p_project: projectId });
    for (const r of a.data ?? []) agents.set(r.agent_id, r.agent_name);
  }
  return { people, agents };
}
