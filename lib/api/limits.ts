// What each endpoint takes from the API meter (build pack slice 2, 2.5): calls and writes per request. Bytes out are
// recorded after the response. The ceilings themselves live in the database (internal.api_limits).
export const METER = {
  'intake.add': { calls: 1, writes: 1 },
  'intake.list': { calls: 1, writes: 0 },
  'intake.remove': { calls: 1, writes: 1 },
  // An unfurl makes the server fetch an outside page (up to 8 s), so it costs 4 calls: 30 a minute from the person's 120, as /api/links allows.
  'intake.unfurl': { calls: 4, writes: 1 },
  'intake.state': { calls: 1, writes: 1 },
  'intake.promote': { calls: 1, writes: 2 },
  'provenance.get': { calls: 1, writes: 0 },
  'events.list': { calls: 1, writes: 0 },
  'agents.list': { calls: 1, writes: 0 },
  'agents.create': { calls: 1, writes: 1 },
  'agents.revoke': { calls: 1, writes: 1 },
  'agents.grant': { calls: 1, writes: 1 },
  'agents.ungrant': { calls: 1, writes: 1 },
  'project.agents': { calls: 1, writes: 0 },
  'project.agents.policy': { calls: 1, writes: 1 },
  // Sandboxes: applying takes one more write for each row after the first (takeWrites in lib/api/meter.ts).
  'sandboxes.list': { calls: 1, writes: 0 },
  'registry.get': { calls: 1, writes: 0 },
  'sandboxes.open': { calls: 1, writes: 1 },
  'sandbox.get': { calls: 1, writes: 0 },
  'sandbox.versions': { calls: 1, writes: 0 },
  'sandbox.stage': { calls: 1, writes: 1 },
  'sandbox.unstage': { calls: 1, writes: 1 },
  'sandbox.share': { calls: 1, writes: 1 },
  'sandbox.submit': { calls: 1, writes: 1 },
  'sandbox.decide': { calls: 1, writes: 1 },
  'sandbox.abandon': { calls: 1, writes: 1 },
  'sandbox.rebase': { calls: 1, writes: 0 },   // moves a sandbox's own versions and marks; writes no project row
  'changes.quick': { calls: 1, writes: 1 },
} as const;

/** The largest request body any endpoint reads (a list's page limit is PAGE_BYTES in list.ts). */
export const MAX_BODY_BYTES = 256 * 1024;
