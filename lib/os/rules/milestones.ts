// The milestones as rules (Project OS slice 2, BACKLOG 3.63): what proves each
// step of a project, as data, with no code in it. Each rule says the stage it
// belongs to, what it says, where the work is done, when it is done (a
// condition over the project's facts, ./condition), how far along it is, and
// who usually does it (crafts from the role model, lib/roles/toolkit).
// `MILESTONES` in ../progress is compiled from this list, so every reader of
// the milestones sees the same rules, and admins will edit these same shapes
// (the Path's rules table, a later step). The test proves this list gives the
// same answers as the code it replaced.

import type { Phase } from '../phases';
import type { Place } from '../progress';
import type { Condition, Progress } from './condition';

export interface MilestoneRule {
  id: string;
  stage: Phase;
  label: string;
  hint: string;
  place: Place;
  done: Condition;
  /**
   * When the milestone belongs to this project at all, by what the brief says ("applies when"). Left out: it always does. A
   * milestone that does not apply reads as done, so the project is not asked for something its own answers rule out.
   */
  applies?: Condition;
  progress?: Progress;
  /** Who usually does it: crafts from the role model. The project's owner can always do any of them. */
  crafts: string[];
}

const PIPELINE: Place = { kind: 'studio', tab: 'post', section: 'pipeline' };
const production = (view: Extract<Place, { kind: 'studio' }>['view']): Place => ({ kind: 'studio', tab: 'production', view });

export const MILESTONE_RULES: MilestoneRule[] = [
  // Development: find the story.
  { id: 'logline', stage: 'development', label: 'Write the logline', hint: 'A sentence or two. It leads the pitch deck and the share page.',
    place: { kind: 'hub', anchor: 'logline' }, done: { op: 'is', fact: 'logline', value: true },
    crafts: ['Writer', 'Director', 'Producer'] },
  { id: 'script', stage: 'development', label: 'Start the script', hint: 'Scene headings (INT./EXT.) become scenes in Studio as you write.',
    place: { kind: 'path', path: '/editor' }, done: { op: 'gt', fact: 'scripts', value: 0 },
    crafts: ['Writer', 'Showrunner', 'Story editor'] },
  { id: 'characters', stage: 'development', label: 'Build a character', hint: 'Characters panel in the editor: who they are, what they want.',
    place: { kind: 'path', path: '/editor?panel=script' }, done: { op: 'gt', fact: 'characters', value: 0 },
    crafts: ['Writer', 'Story editor'] },
  { id: 'beats', stage: 'development', label: 'Outline three beats', hint: 'The spine of the story, on the beat board.',
    place: production('story'), done: { op: 'gte', fact: 'beats', value: 3 },
    progress: { value: 'beats', of: 3, cap: true },
    crafts: ['Writer', 'Story editor', 'Director'] },
  { id: 'references', stage: 'development', label: 'Gather five references', hint: 'Images, clips and links for the look and feel.',
    place: { kind: 'studio', tab: 'library' }, done: { op: 'gte', fact: 'media', value: 5 },
    progress: { value: 'media', of: 5, cap: true },
    crafts: ['Director', 'Production designer', 'Director of photography'] },

  // Pre-production: plan the shoot.
  { id: 'crew', stage: 'pre-production', label: 'Bring in your crew', hint: 'Invite collaborators, or post roles to the Jobs board; they count once they have accepted.',
    place: { kind: 'hub', anchor: 'production' }, done: { op: 'gt', fact: 'crew_confirmed', value: 0 },
    crafts: ['Producer', 'Line producer', 'Production manager'] },
  { id: 'breakdown', stage: 'pre-production', label: 'Break the script down', hint: 'Tag what each scene needs: props, wardrobe, vehicles, cast.',
    place: production('breakdown'), done: { op: 'gt', fact: 'breakdown_elements', value: 0 },
    crafts: ['First assistant director', 'Production manager', 'Producer'] },
  { id: 'lock-script', stage: 'pre-production', label: 'Lock the shooting script', hint: 'Lock a draft: changes after it become coloured revision pages.',
    place: production('revisions'), done: { op: 'gt', fact: 'revisions', value: 0 },
    crafts: ['Writer', 'Director', 'Script supervisor'] },
  { id: 'locations', stage: 'pre-production', label: 'Confirm your locations', hint: 'Every location marked confirmed, with an address and a contact.',
    place: production('locations'),
    done: { op: 'all', of: [{ op: 'gt', fact: 'locations', value: 0 }, { op: 'gte', fact: 'locations_confirmed', value: 'locations' }] },
    progress: { value: 'locations_confirmed', of: 'locations' },
    crafts: ['Location manager', 'Producer', 'Production manager'] },
  { id: 'permits', stage: 'pre-production', label: 'Clear the permits', hint: 'No location left needing or waiting on a permit.',
    place: production('paperwork'),
    done: { op: 'all', of: [{ op: 'gt', fact: 'locations', value: 0 }, { op: 'eq', fact: 'permits_open', value: 0 }] },
    crafts: ['Location manager', 'Production coordinator', 'Production manager'] },
  { id: 'casting', stage: 'pre-production', label: 'Cast a role', hint: 'Match characters to people on the crew.',
    place: production('cast'), done: { op: 'gt', fact: 'castings', value: 0 },
    crafts: ['Casting director', 'Director', 'Producer'] },
  { id: 'casting-complete', stage: 'pre-production', label: 'Cast every role in the film', hint: 'Every character who is in a scene has someone cast; the count is read from the scenes, not typed.',
    place: production('cast'),
    done: { op: 'all', of: [{ op: 'gt', fact: 'cast_roles', value: 0 }, { op: 'gte', fact: 'cast_roles_cast', value: 'cast_roles' }] },
    progress: { value: 'cast_roles_cast', of: 'cast_roles' },
    crafts: ['Casting director', 'Director', 'Producer'] },
  { id: 'shots', stage: 'pre-production', label: 'Plan your shots', hint: 'A shot list for each scene.',
    place: { kind: 'studio', tab: 'story', section: 'scenes' }, done: { op: 'gt', fact: 'shots', value: 0 },
    crafts: ['Director', 'Director of photography', 'First assistant director'] },
  { id: 'budget', stage: 'pre-production', label: 'Set a budget', hint: 'Estimate one from the script, then adjust.',
    place: production('money'), done: { op: 'gt', fact: 'budget_lines', value: 0 },
    crafts: ['Producer', 'Line producer', 'Production accountant'] },
  { id: 'budget-approved', stage: 'pre-production', label: 'Approve the budget', hint: 'The owner presses Approve on Money once the lines are right; a later change shows as changed since approved.',
    place: production('money'), done: { op: 'is', fact: 'budget_approved', value: true },
    crafts: ['Producer', 'Line producer', 'Production accountant'] },
  { id: 'schedule', stage: 'pre-production', label: 'Date your first shoot day', hint: 'Schedule → call sheet with a date.',
    place: production('schedule'), done: { op: 'gt', fact: 'call_sheets', value: 0 },
    crafts: ['First assistant director', 'Production manager', 'Production coordinator'] },
  { id: 'call-sheet', stage: 'pre-production', label: 'Issue the first call sheet', hint: 'Issuing sends it to the crew and records who has seen it.',
    place: production('schedule'), done: { op: 'gt', fact: 'call_sheets_issued', value: 0 },
    crafts: ['First assistant director', 'Second assistant director', 'Production coordinator'] },

  // Production: shoot it.
  { id: 'wrap-first', stage: 'production', label: 'Wrap your first scene', hint: 'Mark scenes wrapped as you shoot them.',
    place: production('schedule'), done: { op: 'gt', fact: 'scenes_wrapped', value: 0 },
    crafts: ['First assistant director', 'Script supervisor'] },
  { id: 'wrap-all', stage: 'production', label: 'Wrap every scene', hint: 'The shoot is done when every scene is.',
    place: production('schedule'),
    done: { op: 'all', of: [{ op: 'gt', fact: 'scenes', value: 0 }, { op: 'gte', fact: 'scenes_wrapped', value: 'scenes' }] },
    progress: { value: 'scenes_wrapped', of: 'scenes' },
    crafts: ['First assistant director', 'Script supervisor'] },
  { id: 'tasks', stage: 'production', label: 'Clear the task list', hint: 'Every task on the project page done.',
    place: { kind: 'hub', anchor: 'production' },
    done: { op: 'all', of: [{ op: 'gt', fact: 'tasks', value: 0 }, { op: 'gte', fact: 'tasks_done', value: 'tasks' }] },
    progress: { value: 'tasks_done', of: 'tasks' },
    crafts: ['Producer', 'Production manager', 'Production coordinator'] },

  // Post-production: find the film in the edit.
  { id: 'cut', stage: 'post-production', label: 'Add your first cut', hint: 'A link or a video from the library.',
    place: { kind: 'studio', tab: 'post' }, done: { op: 'gt', fact: 'cuts', value: 0 },
    crafts: ['Editor', 'Assistant editor', 'Post supervisor'] },
  { id: 'notes', stage: 'post-production', label: 'Review it with notes', hint: 'Timecoded notes, by department.',
    place: { kind: 'studio', tab: 'post' }, done: { op: 'gt', fact: 'post_notes', value: 0 },
    crafts: ['Director', 'Editor', 'Post supervisor'] },
  { id: 'notes-resolved', stage: 'post-production', label: 'Resolve every note', hint: 'Nothing left open on any cut.',
    place: { kind: 'studio', tab: 'post' },
    done: { op: 'all', of: [{ op: 'gt', fact: 'post_notes', value: 0 }, { op: 'eq', fact: 'post_notes_open', value: 0 }] },
    progress: { value: { minus: ['post_notes', 'post_notes_open'] }, of: 'post_notes' },
    crafts: ['Editor', 'Post supervisor'] },
  { id: 'cut-locked', stage: 'post-production', label: 'Lock the cut', hint: 'The owner locks the cut the film is finished on: it freezes, and notes go on the next cut.',
    place: { kind: 'studio', tab: 'post' }, done: { op: 'gt', fact: 'cuts_locked', value: 0 },
    crafts: ['Director', 'Editor', 'Post supervisor'] },
  { id: 'pipeline', stage: 'post-production', label: 'Finish the post pipeline', hint: 'Picture lock, then sound, music, colour and titles, then the master: each step ticks only when the work behind it is real.',
    place: PIPELINE,
    done: { op: 'all', of: [{ op: 'gt', fact: 'stages', value: 0 }, { op: 'gte', fact: 'stages_done', value: 'stages' }] },
    progress: { value: 'stages_done', of: 'stages' },
    crafts: ['Post supervisor', 'Editor', 'Colorist', 'Sound designer', 'Composer'] },

  // Delivery: get it seen.
  { id: 'deliverables', stage: 'delivery', label: 'Deliver everything', hint: 'Every deliverable with its file attached: the master, stems, subtitles, the cue sheet, the press kit.',
    place: PIPELINE,
    done: { op: 'all', of: [{ op: 'gt', fact: 'deliverables', value: 0 }, { op: 'gte', fact: 'deliverables_done', value: 'deliverables' }] },
    progress: { value: 'deliverables_done', of: 'deliverables' },
    crafts: ['Post supervisor', 'Producer'] },
  { id: 'share', stage: 'delivery', label: 'Share it', hint: 'Open the project by link or to everyone.',
    place: { kind: 'studio', tab: 'share' },
    // Out in the world: open by link or to everyone once the project has reached delivery. A link opened earlier, for crew, is not a release.
    done: { op: 'all', of: [{ op: 'in', fact: 'visibility', values: ['link', 'public'] }, { op: 'in', fact: 'status', values: ['delivery', 'released', 'completed'] }] },
    crafts: ['Producer'] },
  { id: 'festival', stage: 'delivery', label: 'Submit to a festival', hint: 'Track submissions and results on the project page.',
    place: { kind: 'hub', anchor: 'production' }, done: { op: 'gt', fact: 'festivals_submitted', value: 0 },
    // Only a project whose brief aims at festivals or sales is asked to submit; one with no answer yet is asked, as before.
    applies: { op: 'any', of: [{ op: 'not', of: { op: 'answered', key: 'goal' } }, { op: 'chose', key: 'goal', values: ['festivals', 'distribution'] }] },
    crafts: ['Producer', 'Director'] },
  { id: 'portfolio', stage: 'delivery', label: 'Add it to your portfolio', hint: 'Show the work on your profile.',
    place: { kind: 'path', path: '/portfolio' }, done: { op: 'gt', fact: 'portfolio', value: 0 },
    crafts: ['Director', 'Editor', 'Writer'] },
];
