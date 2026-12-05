// Where every project fact comes from (Project OS slice 1, BACKLOG 3.63).
//
// For every fact the two project reads return (public.project_progress and
// public.project_context, read through ./facts), which read it comes from,
// who makes it (the script reader, a person, or the suite counting what people
// made) and what it means, so two facts with the same name can never be
// mistaken for each other again (`locations` is the places list in one read
// and the places the scene headings name in the other). Typed over both
// shapes: a new fact cannot be added to either read without saying what it is.
// The rule engine (slice 2) reads this to explain each step; until then it is
// the reference, kept apart from ./facts so no page ships it.

import type { ProjectSignals } from './progress';
import type { ProjectContext } from '@/lib/brief/core';

/** Who makes a fact: the script reader, a person deciding or typing it, or the suite counting what people made. */
export type FactOrigin = 'script' | 'person' | 'count';

export interface FactSource {
  read: 'project_progress' | 'project_context';
  origin: FactOrigin;
  means: string;
}

const progress = (origin: FactOrigin, means: string): FactSource => ({ read: 'project_progress', origin, means });
const context = (origin: FactOrigin, means: string): FactSource => ({ read: 'project_context', origin, means });

/**
 * Every fact the two reads return, with where it comes from and what it
 * means. Typed over both shapes, so a new fact cannot be added to either
 * read without saying what it is.
 */
export const FACT_SOURCES: {
  signals: Record<keyof ProjectSignals, FactSource>;
  context: Record<keyof ProjectContext, FactSource>;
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
    campaigns: progress('person', 'Promotion campaigns'),
    festivals_submitted: progress('person', 'Festival entries submitted or accepted'),
    portfolio: progress('person', 'Portfolio entries made from the project'),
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
  },
};
