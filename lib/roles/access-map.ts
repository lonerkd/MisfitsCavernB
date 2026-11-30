// Who may do what to every table, in one place: the plan's §5 as data (.cavern-intelligence/plans/2026-11-30-permissions-redesign.md).
// The database is the authority; this map says what its policies are meant to be, so
//   * `access-coverage.test.ts` fails when a table, a policy or a capability drifts from it (it reads supabase/schema.fingerprint);
//   * the interface can name the permission a refused write needed (`deniedCapability`).
// Pure: no Supabase import.

/** Every capability (public.capabilities). A migration is the only way to change the list. */
export const CAPABILITY_KEYS = [
  'project.setup', 'project.contribute', 'project.comment',
  'script.write', 'breakdown.write', 'shots.write', 'schedule.write', 'callsheet.issue', 'locations.write',
  'media.write', 'media.curate', 'share.publish',
  'budget.read', 'budget.write', 'casting.read', 'casting.decide', 'paperwork.read', 'paperwork.write',
  'crew.hire', 'post.write', 'review.request', 'review.approve', 'release.write',
] as const;
export type CapabilityKey = (typeof CAPABILITY_KEYS)[number];

/** What each access level gives, whatever the craft (public.tier_capabilities). */
export const TIER_CAPABILITIES: Readonly<Record<'lead' | 'contributor' | 'viewer', ReadonlyArray<CapabilityKey>>> = {
  viewer: ['project.comment'],
  contributor: ['project.comment', 'project.contribute'],
  // The lead's crew.hire is one row the owner may delete (2026-11-30).
  lead: ['project.comment', 'project.contribute', 'crew.hire'],
};

/**
 * A rule, as the policies spell it:
 *   `cap:<key>`  internal.has_capability(project, key)
 *   member       internal.can_access_project(project)
 *   own          the row is the caller's
 *   owner        the project's creator (owner-only by decision)
 *   script       through the script (internal.can_access_script / can_write_script)
 *   board        through the board (internal.can_see_board / can_edit_board)
 *   kind         through the record's kind (internal.record_capability)
 *   channel      the Lounge's channel rules
 *   admin        a platform admin
 *   anyone       readable by everyone
 *   token        only through a token function, never directly
 *   rpc          no direct write: a definer function writes and checks its own rule
 *   service      no policy: the service role or a trigger writes
 *   none         nobody may (the table refuses the operation)
 */
export type Rule = `cap:${CapabilityKey}` | 'member' | 'own' | 'owner' | 'script' | 'board' | 'kind' | 'channel' | 'admin' | 'anyone' | 'token' | 'rpc' | 'service' | 'none';

export interface TableAccess {
  read: Rule[];
  insert: Rule[];
  update: Rule[];
  delete: Rule[];
  /** Readable by signed-out visitors (reference data, public portfolios). */
  anon?: true;
}

const cap = (k: CapabilityKey): Rule => `cap:${k}`;
/** Members read; one capability writes. */
const area = (k: CapabilityKey): TableAccess => ({ read: ['member'], insert: [cap(k)], update: [cap(k)], delete: [cap(k)] });
/** Reference data: everyone reads, admins write. */
const reference: TableAccess = { read: ['anyone'], insert: ['admin'], update: ['admin'], delete: ['admin'], anon: true };
/** A person's own rows. */
const personal: TableAccess = { read: ['own'], insert: ['own'], update: ['own'], delete: ['own'] };
const serviceOnly: TableAccess = { read: ['service'], insert: ['service'], update: ['service'], delete: ['service'] };
const sensitive = (read: CapabilityKey, write: CapabilityKey): TableAccess => ({ read: [cap(read)], insert: [cap(write)], update: [cap(write)], delete: [cap(write)] });

export const TABLE_ACCESS: Readonly<Record<string, TableAccess>> = {
  // ── The project and its people ──
  projects: { read: ['owner', 'member'], insert: ['own'], update: [cap('project.setup'), cap('release.write'), cap('budget.write')], delete: ['owner'] },
  project_crew: { read: ['own', 'member'], insert: ['owner'], update: ['owner'], delete: ['owner', 'own'] },
  project_crew_crafts: { read: ['own', 'member'], insert: ['owner'], update: ['none'], delete: ['owner'] },
  crew_capability_overrides: { read: ['own', 'owner'], insert: ['owner'], update: ['owner'], delete: ['owner'] },
  project_brief: area('project.setup'),
  brand_rules: area('project.setup'),
  ad_references: area('project.setup'),
  phase_gates: { read: ['member'], insert: ['rpc'], update: ['none'], delete: ['none'] },
  // ── Script and story ──
  scripts: { read: ['own', 'member'], insert: ['own', cap('script.write')], update: ['own', cap('script.write')], delete: ['own', cap('script.write'), cap('project.setup')] },
  script_characters: { read: ['script'], insert: ['script'], update: ['script'], delete: ['script'] },
  script_metadata: { read: ['script'], insert: ['script'], update: ['script'], delete: ['script'] },
  script_revisions: { read: ['script'], insert: ['script'], update: ['script'], delete: ['script'] },
  script_stash: { read: ['script'], insert: ['own', 'script'], update: ['none'], delete: ['script'] },
  script_annotations: { read: ['member'], insert: ['own', cap('project.comment')], update: ['none'], delete: ['own', cap('project.setup')] },
  notes: { read: ['own', 'member', 'script'], insert: ['own', cap('project.comment'), 'script'], update: ['own', cap('project.comment'), 'script'], delete: ['own', cap('project.setup')] },
  characters: area('script.write'),
  character_cards: area('script.write'),
  character_arcs: area('script.write'),
  character_relationships: area('script.write'),
  character_media: { read: ['member'], insert: ['own', cap('media.write')], update: ['none'], delete: ['own', cap('media.write'), cap('media.curate')] },
  character_castings: area('casting.decide'),
  story_interviews: { read: ['member'], insert: [cap('script.write')], update: [cap('script.write')], delete: ['none'] },
  project_beats: area('script.write'),
  worlds: area('script.write'),
  reading_corrections: area('script.write'),
  reading_line_overrides: area('script.write'),
  change_reviews: area('script.write'),
  // ── Scenes, breakdown, shots, locations ──
  scenes: { read: ['member'], insert: [cap('script.write')], update: [cap('script.write'), cap('breakdown.write'), cap('schedule.write')], delete: [cap('script.write')] },
  scene_characters: { read: ['member'], insert: [cap('script.write'), cap('breakdown.write')], update: [cap('script.write'), cap('breakdown.write')], delete: [cap('script.write'), cap('breakdown.write')] },
  scene_states: area('breakdown.write'),
  scene_state_elements: area('breakdown.write'),
  scene_elements: area('breakdown.write'),
  breakdown_elements: area('breakdown.write'),
  breakdown_categories: area('breakdown.write'),
  breakdown_dismissals: area('breakdown.write'),
  shots: area('shots.write'),
  project_locations: area('locations.write'),
  // ── Schedule ──
  shoot_days: area('schedule.write'),
  schedule_versions: { read: [cap('schedule.write')], insert: ['own', cap('schedule.write')], update: ['none'], delete: [cap('schedule.write')] },
  call_sheets: area('schedule.write'),
  call_sheet_calls: area('schedule.write'),
  call_sheet_acks: { read: ['member'], insert: ['rpc'], update: ['none'], delete: ['none'] },
  change_acknowledgements: { read: ['own', cap('schedule.write')], insert: ['own', 'member'], update: ['none'], delete: ['own'] },
  timeline_items: area('schedule.write'),
  project_tasks: area('project.contribute'),
  set_log: { read: ['member'], insert: ['own', cap('project.contribute')], update: ['own', cap('project.contribute'), cap('schedule.write')], delete: ['own', cap('project.contribute'), cap('schedule.write')] },
  // ── The graph ──
  links: { read: ['member'], insert: ['own', cap('project.contribute')], update: ['none'], delete: ['own', cap('project.setup')] },
  entities: { read: ['member'], insert: ['service'], update: ['service'], delete: ['service'] },
  activity_feed: { read: ['own', 'member'], insert: ['own', 'member'], update: ['none'], delete: ['none'] },
  production_records: { read: ['member', 'kind'], insert: ['own', 'kind'], update: ['kind'], delete: ['kind'] },
  production_record_kinds: reference,
  // ── Media ──
  media: { read: ['member'], insert: ['own', cap('media.write')], update: ['own', cap('media.write'), cap('media.curate')], delete: ['own', cap('media.write'), cap('media.curate')] },
  scene_media: { read: ['member'], insert: ['own', cap('media.write')], update: [cap('media.write')], delete: ['own', cap('media.write'), cap('media.curate')] },
  mood_boards: { read: ['member', 'own', cap('media.curate')], insert: ['own', cap('media.write')], update: ['board'], delete: ['board'] },
  mood_board_items: { read: ['board'], insert: ['own', 'board'], update: ['board'], delete: ['board'] },
  mood_board_pins: { read: ['board'], insert: ['own', 'board'], update: ['board'], delete: ['board'] },
  mood_board_shares: { read: [cap('share.publish')], insert: ['own', cap('share.publish')], update: [cap('share.publish')], delete: [cap('share.publish')] },
  project_audio_references: { read: ['own', 'member'], insert: ['own', cap('media.write')], update: ['own', cap('media.write')], delete: ['own', cap('media.write'), cap('media.curate')] },
  sfx_assets: { read: ['own', 'member'], insert: ['own', cap('media.write')], update: ['own'], delete: ['own'] },
  // ── Post, review, release ──
  post_cuts: { read: ['member'], insert: ['own', cap('post.write')], update: [cap('post.write'), cap('review.approve')], delete: ['own', cap('post.write'), cap('review.approve')] },
  post_items: { read: ['member'], insert: [cap('post.write')], update: [cap('post.write')], delete: [cap('post.write'), 'owner'] },
  post_notes: { read: ['member'], insert: ['own', cap('project.comment')], update: ['own', cap('project.comment'), cap('post.write')], delete: ['own', cap('project.comment'), cap('post.write')] },
  post_paths: { read: ['member'], insert: ['service'], update: ['none'], delete: ['none'] },
  transcript_lines: { read: ['member'], insert: ['own', cap('post.write')], update: [cap('post.write')], delete: [cap('post.write')] },
  item_versions: { read: ['member'], insert: ['own', cap('review.request')], update: [cap('review.request')], delete: [cap('review.request')] },
  review_links: { read: [cap('review.request')], insert: ['own', cap('review.request')], update: [cap('review.request')], delete: [cap('review.request')] },
  review_comments: { read: ['member'], insert: ['own', cap('project.comment')], update: ['none'], delete: ['none'] },
  deliverables: { read: ['member'], insert: [cap('review.request')], update: [cap('review.request')], delete: ['none'] },
  campaigns: area('release.write'),
  // ── Money ──
  budget_items: sensitive('budget.read', 'budget.write'),
  budget_fringes: sensitive('budget.read', 'budget.write'),
  budget_item_fringes: { read: [cap('budget.read')], insert: [cap('budget.write')], update: ['none'], delete: [cap('budget.write')] },
  vendors: sensitive('budget.read', 'budget.write'),
  expenses: sensitive('budget.read', 'budget.write'),
  timesheets: { read: ['own', cap('budget.write')], insert: ['own', 'member'], update: ['own', cap('budget.write')], delete: ['own', cap('budget.write')] },
  budget_alerts: serviceOnly,
  // ── Casting ──
  casting_candidates: sensitive('casting.read', 'casting.decide'),
  casting_candidate_photos: sensitive('casting.read', 'casting.decide'),
  casting_auditions: sensitive('casting.read', 'casting.decide'),
  casting_audition_days: sensitive('casting.read', 'casting.decide'),
  casting_audition_slots: sensitive('casting.read', 'casting.decide'),
  casting_notes: sensitive('casting.read', 'casting.decide'),
  casting_history: { read: [cap('casting.read')], insert: [cap('casting.decide')], update: ['none'], delete: ['none'] },
  // ── Paperwork ──
  project_documents: { read: [cap('paperwork.read'), 'own'], insert: [cap('paperwork.write')], update: [cap('paperwork.write')], delete: [cap('paperwork.write')] },
  signing_requests: { read: [cap('paperwork.read')], insert: ['own', cap('paperwork.write')], update: ['rpc'], delete: ['none'] },
  // ── Personal ──
  guide_progress: { read: ['own'], insert: ['own', 'member'], update: ['own', 'member'], delete: ['own'] },
  credit_requests: { read: ['own', 'owner'], insert: ['own', 'member'], update: ['owner'], delete: ['own', 'owner'] },
  calendar_feeds: personal,
  push_subscriptions: { read: ['own'], insert: ['own'], update: ['none'], delete: ['own'] },
  spotify_connections: personal,
  reading_memory: personal,
  unavailability: personal,
  hub_reads: { read: ['own'], insert: ['own'], update: ['none'], delete: ['own'] },
  lounge_reads: { read: ['own'], insert: ['rpc'], update: ['rpc'], delete: ['none'] },
  writing_days: { read: ['own'], insert: ['rpc'], update: ['rpc'], delete: ['none'] },
  notifications: { read: ['own'], insert: ['own'], update: ['own'], delete: ['own'] },
  profiles: { read: ['anyone'], insert: ['own'], update: ['own'], delete: ['none'], anon: true },
  portfolio_projects: { read: ['anyone', 'own'], insert: ['own'], update: ['own'], delete: ['own'], anon: true },
  portfolio_blocks: { read: ['anyone'], insert: ['own'], update: ['own'], delete: ['own'], anon: true },
  portfolio_media: { read: ['anyone'], insert: ['own'], update: ['own'], delete: ['own'], anon: true },
  portfolio_laurels: personal,
  // ── Community ──
  jobs: { read: ['anyone', 'own', 'admin'], insert: ['own', cap('crew.hire')], update: ['own'], delete: ['none'], anon: true },
  job_applications: { read: ['own'], insert: ['own'], update: ['own'], delete: ['none'] },
  channels: { read: ['channel'], insert: [cap('project.comment'), 'admin'], update: ['channel'], delete: ['channel'] },
  channel_members: { read: ['channel'], insert: ['channel'], update: ['channel'], delete: ['channel'] },
  messages: { read: ['own', 'channel'], insert: ['own', 'channel'], update: ['rpc'], delete: ['own', 'channel'] },
  discord_integrations: { read: ['none'], insert: ['channel'], update: ['channel'], delete: ['channel'] },
  // ── Platform ──
  audit_logs: { read: ['admin'], insert: ['own'], update: ['none'], delete: ['none'] },
  client_errors: { read: ['admin'], insert: ['rpc'], update: ['none'], delete: ['admin'] },
  hidden_messages: { read: ['admin'], insert: ['rpc'], update: ['none'], delete: ['none'] },
  reports: { read: ['own', 'admin'], insert: ['own'], update: ['admin'], delete: ['none'] },
  support_cases: { read: ['own', 'admin'], insert: ['own'], update: ['admin'], delete: ['none'] },
  support_case_messages: { read: ['own', 'admin'], insert: ['own'], update: ['none'], delete: ['none'] },
  hub_posts: { read: ['anyone', 'admin'], insert: ['admin'], update: ['admin'], delete: ['admin'] },
  hub_incident_updates: { read: ['anyone'], insert: ['admin'], update: ['none'], delete: ['admin'] },
  context_notices: serviceOnly,
  // ── Reference data ──
  capabilities: reference,
  crafts: reference,
  craft_capabilities: reference,
  tier_capabilities: { ...reference, update: ['none'] },
  brief_questions: reference,
  budget_templates: { ...reference, anon: undefined },
  channel_presets: { ...reference, anon: undefined },
  project_formats: reference,
};

export type Op = 'read' | 'insert' | 'update' | 'delete';

/** The capability a refused write on `table` most likely lacked (the first one its rule names), for the why-denied message. */
export function deniedCapability(table: string, op: Op): CapabilityKey | null {
  const rule = TABLE_ACCESS[table]?.[op]?.find((r) => r.startsWith('cap:'));
  return rule ? (rule.slice(4) as CapabilityKey) : null;
}

/** A refusal from the database names its permission in the hint (`internal.require_capability`): `capability:<key>`. */
export function capabilityFromHint(hint: string | null | undefined): CapabilityKey | null {
  const m = /^capability:([a-z]+\.[a-z]+)$/.exec(hint ?? '');
  return m && (CAPABILITY_KEYS as ReadonlyArray<string>).includes(m[1]) ? (m[1] as CapabilityKey) : null;
}

/**
 * The capability each Production view needs to change anything (null: the view only reads, or decides inside itself, like
 * Money and Paperwork, which already follow budget and paperwork). Without it the view opens read-only, with a line that
 * says which permission it needs.
 */
export const PRODUCTION_VIEW_WRITE: Readonly<Record<string, CapabilityKey | null>> = {
  story: 'script.write', world: 'script.write', director: 'script.write', revisions: null,
  breakdown: 'breakdown.write', continuity: 'breakdown.write', props: 'breakdown.write', transport: 'breakdown.write',
  shots: 'shots.write',
  locations: 'locations.write', scout: 'locations.write', permit: 'locations.write',
  schedule: 'schedule.write', weather: 'schedule.write', catering: 'schedule.write', safety: 'schedule.write', risk: 'schedule.write', comms: 'schedule.write', rehearsal: 'schedule.write',
  onset: 'project.contribute', gear: 'project.contribute', wrap: 'project.contribute', camera: 'project.contribute', sound: 'project.contribute',
  mediaoffload: 'project.contribute', stills: 'project.contribute', costume: 'project.contribute', makeup: 'project.contribute', scriptsup: 'project.contribute',
  extras: 'casting.decide', cast: null,
  vfx: 'post.write', editorial: 'post.write', cues: 'post.write', spotting: 'post.write',
  money: null, po: null, claims: null, paperwork: null, crew: null,
  readiness: null, reports: null, dood: null,
};

/** Each department-record kind's write capability: the same rows as public.production_record_kinds (a test holds them together). */
export const RECORD_KIND_WRITE: Readonly<Record<string, CapabilityKey>> = {
  purchaseOrders: 'budget.write', claims: 'budget.write',
  safety: 'schedule.write', risks: 'schedule.write', comms: 'schedule.write', rehearsals: 'schedule.write',
  scouts: 'locations.write', permits: 'locations.write',
  directorNotes: 'script.write', extras: 'casting.decide',
  vfxShots: 'post.write', editorial: 'post.write', cues: 'post.write', spotting: 'post.write',
  gear: 'project.contribute', wraps: 'project.contribute', cameraReports: 'project.contribute', soundReports: 'project.contribute',
  mediaOffloads: 'project.contribute', stills: 'project.contribute', costumes: 'project.contribute', makeup: 'project.contribute', scriptNotes: 'project.contribute',
};
