// GET /api/v1/projects/{pid}/provenance/{eid}?depth=1..6 (build pack slice 5, 2.4): where a thing came from and what grew
// from it, through the four reserved link kinds, read as the person (RLS) and kept to what they may see now. `kept_from`
// is the reader's own kept item that became this thing, so nobody else learns a thing began as someone's private spark.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { PROVENANCE_KINDS, walkDepth, walkProvenance, type ProvenanceEdge, type ProvenanceEntity, type ProvenanceNode } from '@/lib/core/provenance';
import { formatKindsOf } from '@/lib/formats/core';
import { kindDefOf, kindsFor } from '@/lib/os/kinds';
import { toPacks } from '@/lib/os/packs';
import { openProject } from '../access';
import { ApiError, fromPostgres } from '../errors';
import { take } from '../meter';
import type { Principal } from '../principal';
import { parseId, parseQuery, ProvenanceQuery } from '../schemas';
import { requireScope } from '../scopes';
import { readableEntities } from './entities';
import { loadFormats } from './projects';

type Client = SupabaseClient<Database>;

export interface ProvenanceResult {
  root: string;
  nodes: ProvenanceNode[];
  edges: ProvenanceEdge[];
  truncated: boolean;
  kept_from: { kept_at: string } | null;
}

export async function getProvenance(client: Client, principal: Principal, rawPid: string, rawEid: string, params: URLSearchParams): Promise<ProvenanceResult> {
  requireScope(principal, 'provenance.get');
  const pid = parseId(rawPid);
  const eid = parseId(rawEid);
  const q = parseQuery(ProvenanceQuery, params, { depth: 'bad_depth' });
  await take(client, pid, 'provenance.get');
  const { project } = await openProject(client, principal.userId, pid, ['project_type', 'settings'] as const);
  const s = (project.settings && typeof project.settings === 'object' ? project.settings : {}) as { kinds?: unknown; packs?: unknown };
  const kinds = kindsFor(project.project_type, s.kinds, toPacks(s.packs, project.project_type), formatKindsOf(await loadFormats(client)));

  // A Library row's own kind decides its tier; readableEntities reads it while checking the row is visible.
  const walk = await walkProvenance(eid, walkDepth(q.depth), {
    links: async (frontier, limit) => {
      const ids = frontier.join(',');
      const r = await client.from('links').select('id, from_entity, to_entity, kind').eq('project_id', pid)
        .in('kind', [...PROVENANCE_KINDS]).or(`from_entity.in.(${ids}),to_entity.in.(${ids})`).limit(limit);
      if (r.error) throw fromPostgres(r.error);
      return r.data ?? [];
    },
    entities: async (ids) => {
      const out: ProvenanceEntity[] = [];
      for (let i = 0; i < ids.length; i += 200) {
        const r = await client.from('entities').select('id, kind, label').eq('project_id', pid).in('id', ids.slice(i, i + 200));
        if (r.error) throw fromPostgres(r.error);
        out.push(...(r.data ?? []));
      }
      return out;
    },
    visible: async (ents) => {
      const ok = await readableEntities(client, ents);
      // walkProvenance reads mediaKind from the entity it holds, so fill it in before it makes the node.
      for (const e of ents) if (ok.has(e.id)) e.mediaKind = ok.get(e.id)!.mediaKind;
      return new Set(ok.keys());
    },
    kindDef: (kind) => kindDefOf(kinds, kind),
  });
  if (!walk) throw new ApiError('not_found');

  const kept = await client.from('intake_items').select('created_at').eq('project_id', pid).eq('user_id', principal.userId)
    .eq('promoted_item', eid).order('created_at').limit(1).maybeSingle();
  if (kept.error) throw fromPostgres(kept.error);
  return { ...walk, kept_from: kept.data ? { kept_at: kept.data.created_at } : null };
}
