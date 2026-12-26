// The columns the API reads from each table (build pack slice 8, Λ13). Never `select('*')`: a column a person can read
// in the suite is not automatically one the API passes on. The forbidden list is checked by a test on every list.
export const FORBIDDEN_COLUMNS = [
  'share_token', 'yjs_state', 'storage_path', 'hidden_at', 'hidden_by', 'hidden_reason', 'token_hash', 'settings',
  'budget_approved_lines', 'contact', 'cost', 'day_rate', 'hospital_phone', 'police_phone', 'medic', 'party', 'vendor_id',
  'person_id',
] as const;

export const READ_COLUMNS = {
  scenes: 'id, scene_number, heading, title, time_of_day, location, location_id, story_day, story_time, est_duration, omitted, status, note, script_id, shoot_day_id, ordinal, updated_at',
  characters: 'id, name',
  project_locations: 'id, name, address, status, permit, latitude, longitude, timezone, notes, updated_at',
  shoot_days: 'id, day_number, shoot_date, updated_at',
  project_tasks: 'id, title, completed, due_date, assigned_to',
  project_documents: 'id, kind, title, status, expires_on, file_name, mime_type, size_bytes, updated_at',
  media: 'id, kind, title, external_url, notes, board, mime_type, size_bytes, duration_seconds, width, height, shared, lifecycle, created_by, created_at, updated_at',
  project_items: 'id, kind, label, fields, sort_order, created_by, created_at, updated_at',
  script_annotations: 'id, script_id, line_index, type, text, created_by, created_at',
  brand_rules: 'id, kind, severity, text, updated_at',
  ad_references: 'id, kind, title, status, content, updated_at',
} as const;

/** The tool reads' lists (slice 8b). Money columns appear only in `budget_items`, which only `budget.read` reaches. */
export const TOOL_COLUMNS = {
  scripts: 'id, title, format, status, version, last_edited_by, updated_at',
  script: 'id, title, format, status, version, last_edited_by, updated_at, content',
  breakdown_categories: 'id, key, label, position',
  breakdown_elements: 'id, name, category_id, status, notes, assigned_to, updated_at',
  call_sheets: 'id, shoot_day_id, general_call, shooting_call, estimated_wrap, location_address, issued, issued_at, version',
  budget_items: 'id, category, description, kind, above_the_line, amount, fringe_amount, actual_cost, currency',
} as const;

/** The money columns: allowed in `budget_items` alone. */
export const MONEY_COLUMNS = ['amount', 'fringe_amount', 'actual_cost', 'unit_cost', 'fx_rate'] as const;

export type ReadTable = keyof typeof READ_COLUMNS;

export function columnsOf(table: ReadTable): string[] {
  return READ_COLUMNS[table].split(',').map((c) => c.trim());
}
