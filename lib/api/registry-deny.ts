// Columns and tables a sandbox may never write (BACKLOG 3.88 slice 14; build pack 14-17, 1.2). The registry
// (internal.api_columns, internal.api_tables) is checked against these lists by tests/integration/sandbox-registry.test.ts,
// so a later migration that registers one of them fails CI. A column here publishes, assigns a person, moves money,
// holds a file's own facts, hides or moderates, belongs to the script engine's numbering, or is a key or a stamp.
export const DENIED_COLUMNS: readonly string[] = [
  'id', 'project_id', 'created_by', 'created_at', 'updated_at',
  'storage_path', 'size_bytes', 'mime_type', 'width', 'height', 'duration_seconds',
  'hidden_at', 'hidden_by', 'hidden_reason',
  'shared', 'share_token', 'lifecycle', 'access', 'person_id', 'assigned_to', 'cost',
  'content', 'yjs_state', 'branch_of', 'branch_base', 'token_hash', 'settings',
  // What sync_script_scenes writes, and the script's own story and reading facts.
  'scene_number', 'ordinal', 'heading', 'location', 'time_of_day', 'est_duration', 'scene_label',
  'omitted', 'removed_at', 'script_id', 'story_day', 'story_time', 'story_confirmed', 'read_at', 'read_seconds',
  'shoot_day_id', 'location_id',
];

/** `title` is the scene's heading text (the script engine's) but a Library item's or a board's own name: denied on scenes only. */
export const DENIED_ON: Readonly<Record<string, readonly string[]>> = {
  scenes: ['title', 'status', 'shoot_day'],
  shoot_days: [],
};

export const NEVER_REGISTERED_TABLES: readonly string[] = [
  'profiles', 'deliverables', 'mood_board_shares', 'review_links', 'casting_tape_requests', 'casting_tape_submissions',
  'signing_requests', 'projects', 'project_crew', 'agents', 'agent_grants', 'sandboxes', 'sandbox_changes',
  'intake_items', 'project_events', 'budget_items', 'scene_elements', 'media_versions',
];
/** Any table whose name starts with one of these is never registered either. */
export const NEVER_REGISTERED_PREFIXES: readonly string[] = ['portfolio'];

/** Whether a column may be registered on a table. */
export function mayRegister(table: string, column: string): boolean {
  if (DENIED_COLUMNS.includes(column)) return false;
  return !(DENIED_ON[table] ?? []).includes(column);
}
export function mayRegisterTable(table: string): boolean {
  return !NEVER_REGISTERED_TABLES.includes(table) && !NEVER_REGISTERED_PREFIXES.some((p) => table.startsWith(p));
}
