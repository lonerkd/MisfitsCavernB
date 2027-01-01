// Where every project fact comes from (Project OS slice 1, BACKLOG 3.63).
//
// For every fact the project reads return (public.project_progress,
// public.project_context and the graph counts, read through ./facts as one project_state), which read it comes from,
// who makes it (the script reader, a person, or the suite counting what people
// made) and what it means, so two facts with the same name can never be
// mistaken for each other again (`locations` is the places list in one read
// and the places the scene headings name in the other). Typed over both
// shapes: a new fact cannot be added to either read without saying what it is.
// The Guide reads it to say what a self-ticking step read ("Read from: ...");
// it stays apart from ./facts so pages that only read facts do not ship it.

import type { ProjectSignals } from './progress';
import type { ProjectContext } from '@/lib/brief/core';
import type { GraphCounts } from './facts';

/** Who makes a fact: the script reader, a person deciding or typing it, or the suite counting what people made. */
export type FactOrigin = 'script' | 'person' | 'count';

export interface FactSource {
  read: 'project_progress' | 'project_context' | 'project_state';
  origin: FactOrigin;
  means: string;
}

const progress = (origin: FactOrigin, means: string): FactSource => ({ read: 'project_progress', origin, means });
const context = (origin: FactOrigin, means: string): FactSource => ({ read: 'project_context', origin, means });
const graph = (origin: FactOrigin, means: string): FactSource => ({ read: 'project_state', origin, means });

/**
 * Every fact the two reads return, with where it comes from and what it
 * means. Typed over both shapes, so a new fact cannot be added to either
 * read without saying what it is.
 */
export const FACT_SOURCES: {
  signals: Record<keyof ProjectSignals, FactSource>;
  context: Record<keyof ProjectContext, FactSource>;
  graph: Record<keyof GraphCounts, FactSource>;
} = {
  signals: {
    status: progress('person', 'The phase the project is in (moved by its owner)'),
    project_type: progress('person', 'The project’s format, chosen at creation'),
    format: progress('count', 'The format’s phase names and the phases and milestones it skips'),
    visibility: progress('person', 'Who can see the project'),
    unlock_all: progress('person', 'The owner opened every tool'),
    logline: progress('person', 'A logline of at least ten characters is written'),
    scripts: progress('count', 'Scripts with any text'),
    characters: progress('script', 'Character rows the reader found, summed over the project’s scripts'),
    scenes: progress('script', 'Scenes in the scene list (not removed)'),
    scenes_wrapped: progress('person', 'Scenes marked wrapped'),
    scenes_read: progress('person', 'Scenes the team has table-read'),
    documents: progress('count', 'Paperwork rows the viewer can see'),
    documents_done: progress('person', 'Paperwork rows marked done'),
    documents_open: progress('person', 'Paperwork rows still needed or pending'),
    beats: progress('person', 'Story beats'),
    media: progress('count', 'Files in the project’s library'),
    media_shared: progress('person', 'Library files shared with the crew'),
    crew: progress('count', 'Crew rows, invited or confirmed'),
    crew_confirmed: progress('person', 'Crew who confirmed'),
    crew_roles_required: progress('count', 'Crew roles the format asks for'),
    crew_roles_filled: progress('person', 'Asked-for roles a confirmed crew member holds'),
    crew_roles_missing: progress('person', 'Asked-for roles nobody confirmed holds (names)'),
    castings: progress('person', 'Casting rows (a person cast in a role)'),
    cast_roles: progress('script', 'Characters who appear in at least one scene'),
    cast_roles_cast: progress('person', 'Characters in a scene who have a casting'),
    shots: progress('person', 'Shots on the shot list'),
    call_sheets: progress('person', 'Call sheets with a shoot date'),
    call_sheets_issued: progress('person', 'Call sheets sent'),
    locations: progress('person', 'Places on the Locations list'),
    locations_confirmed: progress('person', 'Places on the list marked confirmed'),
    permits_open: progress('person', 'Places whose permit is needed or applied for'),
    shoot_start: progress('person', 'The first dated call sheet'),
    shoot_end: progress('person', 'The last dated call sheet'),
    breakdown_elements: progress('person', 'Breakdown elements'),
    revisions: progress('person', 'Locked script revisions'),
    tasks: progress('person', 'Checklist tasks'),
    tasks_done: progress('person', 'Checklist tasks done'),
    budget_lines: progress('person', 'Budget lines'),
    budget_approved: progress('person', 'The owner approved the budget'),
    milestones: progress('person', 'Timeline items'),
    cuts: progress('person', 'Cuts uploaded'),
    cuts_locked: progress('person', 'Cuts the owner locked'),
    post_notes: progress('person', 'Notes on cuts'),
    post_notes_open: progress('person', 'Notes on cuts not yet resolved'),
    stages: progress('person', 'Finishing stages'),
    stages_done: progress('person', 'Finishing stages done with nothing blocking them'),
    deliverables: progress('person', 'Deliverables'),
    deliverables_done: progress('person', 'Deliverables done with nothing blocking them'),
    finish: progress('count', 'Each finishing step with what still blocks it'),
    answers: progress('person', 'What the brief’s questions were answered (read from the brief, not the progress count)'),
    packs: progress('person', 'The companion formats the project carries (read from the project’s settings, not the progress count)'),
    campaigns: progress('person', 'Promotion campaigns'),
    boards: progress('person', 'Mood boards (read from the boards list, not the progress count)'),
    world_entries: progress('person', 'World entries: locations, lore, rules and timeline (read from the world, not the progress count)'),
    pitch_boards: progress('person', 'Pitch boards made from the project: portfolio rows linked to it that carry pages (portfolio_blocks); a plain portfolio entry earns no pitch rung'),
    job_posts_open: progress('person', 'Open Jobs posts for the project (read from Jobs, not the progress count)'),
    casting_candidates: progress('person', 'Casting candidates (read from the casting board, not the progress count)'),
    campaigns_live: progress('person', 'Campaigns live now (read from Promos, not the progress count)'),
    campaigns_dated: progress('person', 'Campaigns with a start date (read from Promos, not the progress count)'),
    deals_signed: progress('person', 'Signed distribution deals, counted only (read from the owner’s deal list)'),
    deals_open: progress('person', 'Distribution deals pitched or offered, counted only'),
    festivals_planned: progress('person', 'Festivals planned (read from the tracker)'),
    festivals_accepted: progress('person', 'Festivals accepted (read from the tracker)'),
    selling_deadline: progress('person', 'The nearest selling deadline in words (deal, delivery or festival)'),
    festivals_submitted: progress('person', 'Festival entries submitted or accepted'),
    portfolio: progress('person', 'Portfolio entries made from the project'),
    items: progress('person', 'Items of the project’s own kinds (episodes, guests, levels…; read from the state read, not the progress count)'),
    item_tally: progress('person', 'The project’s own items counted by kind and Status (tracks mixed, chapters drafted…; read from the items themselves)'),
    skip_needs: progress('person', 'The needs this project switched off (Production › Settings › What this project tracks)'),
    offloads: progress('person', 'Card offloads dated the last shoot day on or before today, or every offload before the first dated day (read from the project’s records, not the progress count)'),
    offloads_pending: progress('person', 'Of those offloads, the ones still waiting for a checksum'),
    my_sheets_seen: progress('person', '1 when the viewer acknowledged the current version of the call sheet for their next day (the last one once the shoot is over), else 0'),
    my_hours: progress('person', 'Timesheet rows the viewer logged for the last shoot day on or before today, or all of them before the first dated day'),
  },
  context: {
    scenes: context('script', 'Scenes in the scene list (not removed)'),
    exteriors: context('script', 'Scenes whose heading is exterior or interior/exterior'),
    night_exteriors: context('script', 'Exterior scenes set at night'),
    locations: context('script', 'Different places the scene headings name (not the Locations list)'),
    scenes_with_refs: context('person', 'Scenes with at least one reference attached'),
    shoot_days: context('person', 'Call sheets, dated or not'),
    characters: context('script', 'Different character names the reader found across the scripts'),
    cast: context('person', 'Different characters with a casting'),
    crafts: context('person', 'The crafts of the confirmed crew'),
    crew: context('person', 'Confirmed crew'),
    viewers: context('person', 'Confirmed crew who only view'),
    breakdown: context('person', 'Breakdown elements per category'),
    channels: context('person', 'The project’s Lounge channels'),
    budget: context('person', 'The budget lines’ total'),
    units: context('person', 'Everything the project keeps as items (read from the items, in the format’s own unit)'),
    episodes: context('person', 'Items of kind episode (read from the items)'),
    cuts: context('person', 'Items of kind cut (read from the items)'),
    words: context('person', 'The words fields of the items, summed (read from the items)'),
    minutes: context('person', 'The minutes fields of the items, summed (minutes, runtime_minutes, par_minutes; read from the items)'),
  },
  // The film graph's own rows, counted by project_state (`shoot_days` here are the rows of the shoot-day table, not the call sheets
  // that `signals.shoot_days` and `context.shoot_days` count: the two can differ by design).
  graph: {
    scenes: graph('script', 'Scenes of the project that are not removed (made from the scripts by scene sync)'),
    characters: graph('script', 'Characters of the project (made from the scripts and by people)'),
    locations: graph('person', 'Places of the project’s Locations list'),
    shoot_days: graph('person', 'Rows of the shoot-day table (planned days)'),
    shots: graph('person', 'Planned shots'),
    elements: graph('person', 'Breakdown elements'),
    items: graph('person', 'Items of the project’s own kinds (episodes, guests, levels…)'),
  },
};
