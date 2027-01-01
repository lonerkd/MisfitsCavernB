// Which agent scope reaches each table (BACKLOG 3.88 slice 9; owner decision O5, 2026-12-26: a rule on every table).
// An agent works as its owner, under its owner's RLS; on top of that, every public table with RLS gets restrictive
// policies that let an agent's request through only with the scope named here, on the row's own project. A table not
// named here is closed to agents altogether. scripts/gen-agent-scope.mjs turns this map into literal SQL inside a
// migration (the drift check compares the catalog), so a change here is a regenerated block in a new migration.
//
// The rule for adding a line: name only what an API handler reads or what a project summary count needs, with the
// narrowest scope that covers it. Content an agent cannot reach through any endpoint stays closed.

/** The scopes an agent can hold: exactly the rows of internal.api_scopes (the agents migration). */
export const AGENT_SCOPES = [
  'project.read', 'events.read',
  'items.read', 'items.write',
  'library.read', 'library.write',
  'script.read', 'script.write',
  'breakdown.read', 'breakdown.write',
  'schedule.read', 'schedule.write',
  'budget.read', 'budget.write',
  'intake.read', 'intake.write',
] as const;
export type AgentScope = (typeof AGENT_SCOPES)[number];

/**
 * How a row names its project. `project_id`: its own column. `id`: the row is the project. `script`: through its
 * `script_id` (a script with no project gives an agent nothing). `any`: no project at all; an agent holding the scope
 * on any project it may still use passes. `self`: the table's own read policy already narrows an agent to its own rows
 * (a sandbox and its changes), so the read rule adds nothing; writes go only through definer functions.
 */
export type ProjectKey = 'project_id' | 'id' | 'script' | 'any' | 'self';

export interface TableScope {
  read: AgentScope;
  /** Omitted: agents may read the table but never add, change or remove its rows. */
  write?: AgentScope;
  key: ProjectKey;
  /** Who reads it, in a few words: the endpoint or the count that needs it. */
  why: string;
}

export const TABLE_SCOPES = {
  projects: { read: 'project.read', key: 'id', why: 'projects.list, project.summary' },
  project_formats: { read: 'project.read', key: 'any', why: 'project.summary (the format row)' },
  profiles: { read: 'project.read', key: 'any', why: 'me; names in results' },
  project_crew: { read: 'project.read', key: 'project_id', why: 'projects.list (role); the crew count' },
  entities: { read: 'project.read', key: 'project_id', why: 'entities.list, entities.get, links' },
  project_items: { read: 'items.read', write: 'items.write', key: 'project_id', why: 'items.list, entities.get' },
  links: { read: 'items.read', write: 'items.write', key: 'project_id', why: 'links.list, entities.get' },
  sandboxes: { read: 'items.read', key: 'self', why: 'an agent reads only the sandboxes it opened (their read policy); every write is a sandbox_* function' },
  sandbox_changes: { read: 'items.read', key: 'self', why: 'the changes of a sandbox the agent may read; every write is a sandbox_* function' },
  scenes: { read: 'script.read', write: 'script.write', key: 'project_id', why: 'script.scenes, entities.get, counts' },
  characters: { read: 'script.read', write: 'script.write', key: 'project_id', why: 'script.scenes, entities.get' },
  scene_characters: { read: 'script.read', write: 'script.write', key: 'project_id', why: 'script.scenes' },
  scripts: { read: 'script.read', key: 'project_id', why: 'scripts.list, script.get (edits are proposals, D4)' },
  script_characters: { read: 'script.read', write: 'script.write', key: 'script', why: 'the characters count' },
  script_annotations: { read: 'script.read', key: 'project_id', why: 'entities.get (margin notes)' },
  media: { read: 'library.read', write: 'library.write', key: 'project_id', why: 'library.list, library.get, entities.get' },
  mood_boards: { read: 'library.read', write: 'library.write', key: 'project_id', why: 'library boards' },
  mood_board_items: { read: 'library.read', write: 'library.write', key: 'project_id', why: 'library boards' },
  breakdown_elements: { read: 'breakdown.read', write: 'breakdown.write', key: 'project_id', why: 'breakdown.list, counts' },
  breakdown_categories: { read: 'breakdown.read', write: 'breakdown.write', key: 'project_id', why: 'breakdown.list' },
  scene_elements: { read: 'breakdown.read', write: 'breakdown.write', key: 'project_id', why: 'breakdown.list by scene' },
  shoot_days: { read: 'schedule.read', write: 'schedule.write', key: 'project_id', why: 'schedule.day, entities.get' },
  project_locations: { read: 'schedule.read', write: 'schedule.write', key: 'project_id', why: 'schedule.day, entities.get, counts' },
  call_sheets: { read: 'schedule.read', write: 'schedule.write', key: 'project_id', why: 'schedule.day, counts' },
  budget_items: { read: 'budget.read', write: 'budget.write', key: 'project_id', why: 'budget.summary' },
  contract_lines: { read: 'budget.read', write: 'budget.write', key: 'project_id', why: 'the same scopes as budget_items: a contract line is an amount on a budget line' },
  intake_items: { read: 'intake.read', write: 'intake.write', key: 'project_id', why: 'intake.add, intake.list, intake.remove, intake.state, intake.unfurl' },
  intake_gate: { read: 'intake.read', key: 'any', why: 'intake.list view=sparks (when the source default became capture)' },
  project_events: { read: 'events.read', key: 'project_id', why: 'events.list' },
  project_tasks: { read: 'project.read', key: 'project_id', why: 'entities.get (tasks)' },
  project_documents: { read: 'project.read', key: 'project_id', why: 'entities.get (paperwork RLS still applies), counts' },
  brand_rules: { read: 'project.read', key: 'project_id', why: 'entities.get' },
  ad_references: { read: 'project.read', key: 'project_id', why: 'entities.get' },
  shots: { read: 'project.read', key: 'project_id', why: 'the shots count' },
} as const satisfies Record<string, TableScope>;

export type ScopedTable = keyof typeof TABLE_SCOPES;

export function tableScope(table: string): TableScope | null {
  return Object.prototype.hasOwnProperty.call(TABLE_SCOPES, table) ? TABLE_SCOPES[table as ScopedTable] : null;
}
