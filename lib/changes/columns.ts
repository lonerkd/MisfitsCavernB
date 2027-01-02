// Plain words for the event log's tables and columns (build pack slice 3, 3.3 rules 5 and 6). The log stores table and
// column names; a person reads "changed the heading of Scene 12", never "updated scenes.heading".

/** What one row of each tracked table is called. Every table the log tracks has a word (a test pins the list). */
export const KIND_WORD: Record<string, string> = {
  projects: 'project',
  project_crew: 'crew member',
  scenes: 'scene',
  characters: 'character',
  project_locations: 'location',
  shoot_days: 'shoot day',
  project_tasks: 'task',
  project_documents: 'document',
  media: 'file',
  project_items: 'item',
  links: 'link',
  mood_boards: 'mood board',
  mood_board_items: 'board item',
  breakdown_elements: 'breakdown element',
  budget_items: 'budget line',
  production_records: 'record',
  shots: 'shot',
  scripts: 'script',
};

/** The tables migration 20261226120000_project_events puts triggers on. */
export const TRACKED_TABLES = Object.keys(KIND_WORD);

const COLUMN_WORD: Record<string, Record<string, string>> = {
  '*': { scene_number: 'number', project_id: 'project', created_by: 'author', sort_order: 'order', is_sample: 'sample flag' },
  project_items: { fields: 'details' },
  scripts: { content: 'text' },
  budget_items: { amount: 'amount' },
  // The columns a sandbox may write (slice 14), in the registry's own words (internal.api_columns.label).
  scenes: { color: 'colour' },
  shoot_days: { shoot_date: 'date', day_number: 'day number' },
  breakdown_elements: { category_id: 'category' },
  media: { external_url: 'link', board: 'group' },
  mood_boards: { template: 'kind of board', parent_board_id: 'branched from board', origin_entity_id: 'branched from', folded_at: 'folded' },
  mood_board_items: { board_id: 'board', media_id: 'Library item', entity_id: 'thing', group_id: 'frame', x: 'position', y: 'position', w: 'size', z: 'order' },
};

export function kindWord(table: string): string {
  return KIND_WORD[table] ?? table.replace(/_/g, ' ').replace(/s$/, '');
}

/** A column's plain word: a known name, or the column with its underscores as spaces (never the raw name). */
export function columnWord(table: string, column: string): string {
  const known = COLUMN_WORD[table]?.[column] ?? COLUMN_WORD['*'][column];
  if (known) return known;
  return column.replace(/_id$/, '').replace(/_/g, ' ').trim();
}
