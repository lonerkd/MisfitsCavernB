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
import { PACK_FORMATS } from '../kinds';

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
  /**
   * A pack's own milestone (creative core, BACKLOG 3.80): only a project of one of these formats, or one carrying it as a companion
   * pack, has it at all. Left out: every format has it, unless the format skips it (`skip_milestones`).
   */
  formats?: string[];
}

const PIPELINE: Place = { kind: 'studio', tab: 'post', section: 'pipeline' };
/** Where a project's own kinds of thing are kept and added (the Things panel). */
const THINGS: Place = { kind: 'studio', tab: 'overview' };
const EDITOR: Place = { kind: 'path', path: '/editor' };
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
  { id: 'crew', stage: 'pre-production', label: 'Bring in your crew', hint: 'Invite collaborators, or post roles to the Jobs board; they count once they have accepted. A format can ask for named roles (Admin › Formats); each must be held by someone who confirmed.',
    place: { kind: 'hub', anchor: 'production' },
    done: { op: 'all', of: [{ op: 'gt', fact: 'crew_confirmed', value: 0 }, { op: 'gte', fact: 'crew_roles_filled', value: 'crew_roles_required' }] },
    progress: { value: 'crew_roles_filled', of: 'crew_roles_required' },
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
    place: { kind: 'studio', tab: 'production', view: 'schedule', anchor: 'call-sheets' }, done: { op: 'gt', fact: 'call_sheets_issued', value: 0 },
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

  // ── The packs' own milestones (creative core, BACKLOG 3.80). Each is read from the project's own items (lib/os/kinds) or its
  // files, never ticked by hand, and belongs only to its pack's format. The stage ids are the five phases; the pack names them.

  // Animation and anime: boarded, laid out, keyed, in-betweened, coloured, composited, delivered. A project keeps its episodes and
  // cuts in Things (the formats' own kinds); each milestone reads how far every cut has come. The format's stages (project_formats.stages)
  // group them: storyboard, layout, animation, finishing, compositing.
  ...pack(['Animation', 'Anime'], [
    { id: 'anim-board', stage: 'pre-production', label: 'Approve the storyboard', hint: 'Mark an episode Storyboard approved once its board is signed off: nothing is laid out before that.',
      place: THINGS, done: { op: 'items_all', kind: 'episode', statuses: ['Storyboard approved', 'Animating', 'Finishing', 'Delivered'] },
      progress: { value: { items: 'episode', statuses: ['Storyboard approved', 'Animating', 'Finishing', 'Delivered'] }, of: { items: 'episode' } },
      crafts: ['Director', 'Producer'] },
    { id: 'anim-layout', stage: 'pre-production', label: 'Lay out every cut', hint: 'A cut is Laid out once its framing, camera and background are fixed.',
      place: THINGS, done: { op: 'items_all', kind: 'cut', statuses: ['Laid out', 'Keyed', 'In-betweened', 'Coloured', 'Composited'] },
      progress: { value: { items: 'cut', statuses: ['Laid out', 'Keyed', 'In-betweened', 'Coloured', 'Composited'] }, of: { items: 'cut' } },
      crafts: ['Director', 'Producer'] },
    { id: 'anim-keys', stage: 'production', label: 'Key-animate every cut', hint: 'A cut is Keyed once its key poses are drawn and checked.',
      place: THINGS, done: { op: 'items_all', kind: 'cut', statuses: ['Keyed', 'In-betweened', 'Coloured', 'Composited'] },
      progress: { value: { items: 'cut', statuses: ['Keyed', 'In-betweened', 'Coloured', 'Composited'] }, of: { items: 'cut' } },
      crafts: ['Director', 'Producer'] },
    { id: 'anim-inbetween', stage: 'production', label: 'In-between every cut', hint: 'A cut is In-betweened once every drawing between the keys is done and cleaned up.',
      place: THINGS, done: { op: 'items_all', kind: 'cut', statuses: ['In-betweened', 'Coloured', 'Composited'] },
      progress: { value: { items: 'cut', statuses: ['In-betweened', 'Coloured', 'Composited'] }, of: { items: 'cut' } },
      crafts: ['Director', 'Producer'] },
    { id: 'anim-colour', stage: 'post-production', label: 'Colour every cut', hint: 'A cut is Coloured once it follows the colour script.',
      place: THINGS, done: { op: 'items_all', kind: 'cut', statuses: ['Coloured', 'Composited'] },
      progress: { value: { items: 'cut', statuses: ['Coloured', 'Composited'] }, of: { items: 'cut' } },
      crafts: ['Colorist', 'Director'] },
    { id: 'anim-composited', stage: 'post-production', label: 'All cuts up', hint: 'Every cut composited and in the cut: the episode can be watched through.',
      place: THINGS, done: { op: 'items_all', kind: 'cut', statuses: ['Composited'] },
      progress: { value: { items: 'cut', statuses: ['Composited'] }, of: { items: 'cut' } },
      crafts: ['VFX artist', 'Editor'] },
    { id: 'anim-delivered', stage: 'delivery', label: 'Deliver the first episode', hint: 'An episode marked Delivered: finished, checked and handed over.',
      place: THINGS, done: { op: 'items', kind: 'episode', statuses: ['Delivered'], min: 1 }, crafts: ['Producer', 'Editor'] },
  ]),

  // Music: Writing · Demo · Recording · Mix & master · Release.
  ...pack(PACK_FORMATS.music, [
    { id: 'music-lyrics', stage: 'development', label: 'Write the lyrics', hint: 'In the lyrics editor: mark each part [Verse 1], [Chorus], [Bridge] and it becomes a section of the song.',
      place: EDITOR, done: { op: 'gt', fact: 'scripts', value: 0 }, crafts: ['Songwriter', 'Vocalist'] },
    { id: 'music-tracks', stage: 'development', label: 'List the tracks', hint: 'One track for each song on the single, EP or album, in Things.',
      place: THINGS, done: { op: 'items', kind: 'track', min: 1 }, crafts: ['Songwriter', 'Record producer'] },
    { id: 'music-demos', stage: 'pre-production', label: 'Demo every track', hint: 'A rough recording of each song: set its Status to Demoed once it exists.',
      place: THINGS, done: { op: 'items_all', kind: 'track', statuses: ['Demoed', 'Recorded', 'Mixed', 'Mastered'] },
      progress: { value: { items: 'track', statuses: ['Demoed', 'Recorded', 'Mixed', 'Mastered'] }, of: { items: 'track' } },
      crafts: ['Songwriter', 'Record producer'] },
    { id: 'music-splits', stage: 'pre-production', label: 'Settle the split sheet', hint: 'Every writer and producer on the songs, with their share, marked Signed once the split sheet is signed.',
      place: THINGS, done: { op: 'items_all', kind: 'collaborator', statuses: ['Signed'] },
      progress: { value: { items: 'collaborator', statuses: ['Signed'] }, of: { items: 'collaborator' } },
      crafts: ['Songwriter', 'Record producer'] },
    { id: 'music-session', stage: 'production', label: 'Book a recording session', hint: 'When, which studio, who engineers and what is tracked.',
      place: THINGS, done: { op: 'items', kind: 'session', min: 1 }, crafts: ['Record producer', 'Recording engineer'] },
    { id: 'music-recorded', stage: 'production', label: 'Record every track', hint: 'A track is recorded once its final takes are down.',
      place: THINGS, done: { op: 'items_all', kind: 'track', statuses: ['Recorded', 'Mixed', 'Mastered'] },
      progress: { value: { items: 'track', statuses: ['Recorded', 'Mixed', 'Mastered'] }, of: { items: 'track' } },
      crafts: ['Record producer', 'Recording engineer', 'Session musician', 'Vocalist'] },
    { id: 'music-mixed', stage: 'post-production', label: 'Mix every track', hint: 'Mark a track Mixed when its mix is approved.',
      place: THINGS, done: { op: 'items_all', kind: 'track', statuses: ['Mixed', 'Mastered'] },
      progress: { value: { items: 'track', statuses: ['Mixed', 'Mastered'] }, of: { items: 'track' } },
      crafts: ['Mixing engineer', 'Record producer'] },
    { id: 'music-mastered', stage: 'post-production', label: 'Master every track', hint: 'Mastered for streaming: one loudness and one sound across the release.',
      place: THINGS, done: { op: 'items_all', kind: 'track', statuses: ['Mastered'] },
      progress: { value: { items: 'track', statuses: ['Mastered'] }, of: { items: 'track' } },
      crafts: ['Mastering engineer'] },
    { id: 'music-files', stage: 'delivery', label: 'Attach the release files', hint: 'The streaming master, the cover art and the rest, each checked against what a distributor asks for.',
      place: PIPELINE, done: { op: 'all', of: [{ op: 'gt', fact: 'deliverables', value: 0 }, { op: 'gte', fact: 'deliverables_done', value: 'deliverables' }] },
      progress: { value: 'deliverables_done', of: 'deliverables' }, crafts: ['Mastering engineer', 'Record producer'] },
    { id: 'music-out', stage: 'delivery', label: 'Put the release out', hint: 'A release marked Out, with its date and distributor.',
      place: THINGS, done: { op: 'items', kind: 'release', statuses: ['Out'], min: 1 }, crafts: ['Record producer', 'Songwriter'] },
  ]),

  // Book: Idea · Outline · Draft · Edit · Publish.
  ...pack(PACK_FORMATS.book, [
    { id: 'book-manuscript', stage: 'development', label: 'Start the manuscript', hint: 'In the editor: a heading for each chapter or part.',
      place: EDITOR, done: { op: 'gt', fact: 'scripts', value: 0 }, crafts: ['Author'] },
    { id: 'book-outline', stage: 'pre-production', label: 'Outline the chapters', hint: 'At least three chapters in Things, each with what it does in the book.',
      place: THINGS, done: { op: 'items', kind: 'chapter', min: 3 }, progress: { value: { items: 'chapter' }, of: 3, cap: true }, crafts: ['Author', 'Developmental editor'] },
    { id: 'book-drafted', stage: 'production', label: 'Draft every chapter', hint: 'A whole first draft: every chapter marked Drafted or further.',
      place: THINGS, done: { op: 'items_all', kind: 'chapter', statuses: ['Drafted', 'Revised', 'Edited', 'Final'] },
      progress: { value: { items: 'chapter', statuses: ['Drafted', 'Revised', 'Edited', 'Final'] }, of: { items: 'chapter' } },
      crafts: ['Author'] },
    { id: 'book-readers', stage: 'post-production', label: 'Get notes from a beta reader', hint: 'Someone who reads the draft as a reader would, with their notes in.',
      place: THINGS, done: { op: 'items', kind: 'reader', statuses: ['Notes in', 'Thanked'], min: 1 }, crafts: ['Author', 'Developmental editor'] },
    { id: 'book-edited', stage: 'post-production', label: 'Edit every chapter', hint: 'Every chapter through the edit, then copyedited and proofread: marked Edited or Final.',
      place: THINGS, done: { op: 'items_all', kind: 'chapter', statuses: ['Edited', 'Final'] },
      progress: { value: { items: 'chapter', statuses: ['Edited', 'Final'] }, of: { items: 'chapter' } },
      crafts: ['Developmental editor', 'Copy editor', 'Proofreader'] },
    { id: 'book-files', stage: 'delivery', label: 'Attach the book files', hint: 'The print interior, the e-book and the cover, each checked against what a printer or a store asks for.',
      place: PIPELINE, done: { op: 'all', of: [{ op: 'gt', fact: 'deliverables', value: 0 }, { op: 'gte', fact: 'deliverables_done', value: 'deliverables' }] },
      progress: { value: 'deliverables_done', of: 'deliverables' }, crafts: ['Book designer', 'Author'] },
    { id: 'book-query', stage: 'delivery', label: 'Query an agent or publisher', hint: 'Track each submission and what came back.',
      place: THINGS, done: { op: 'items', kind: 'submission', min: 1 },
      // Only a book headed to an agent or a publisher is asked to query one; a book with no answer yet is asked.
      applies: { op: 'any', of: [{ op: 'not', of: { op: 'answered', key: 'book_path' } }, { op: 'chose', key: 'book_path', values: ['traditional', 'both'] }] },
      crafts: ['Author'] },
  ]),

  // Design: Brief · Concepts · Design · Refine · Handoff.
  ...pack(PACK_FORMATS.design, [
    { id: 'design-brief', stage: 'development', label: 'Write the brief', hint: 'Who it is for, what it must say, where it will be seen, and the must-haves.',
      place: EDITOR, done: { op: 'gt', fact: 'scripts', value: 0 }, crafts: ['Graphic designer', 'Brand designer', 'Art director'] },
    { id: 'design-board', stage: 'development', label: 'Make a mood board', hint: 'References for the look: colour, type, texture, mood.',
      place: { kind: 'studio', tab: 'library', section: 'boards' }, done: { op: 'gt', fact: 'boards', value: 0 }, crafts: ['Art director', 'Illustrator', 'Graphic designer'] },
    { id: 'design-concepts', stage: 'pre-production', label: 'Sketch three concepts', hint: 'Three different answers to the brief before choosing one.',
      place: THINGS, done: { op: 'items', kind: 'concept', min: 3 }, progress: { value: { items: 'concept' }, of: 3, cap: true },
      crafts: ['Graphic designer', 'Illustrator', 'Brand designer'] },
    { id: 'design-direction', stage: 'pre-production', label: 'Choose a direction', hint: 'One concept marked Chosen.',
      place: THINGS, done: { op: 'items', kind: 'concept', statuses: ['Chosen'], min: 1 }, crafts: ['Art director', 'Brand designer'] },
    { id: 'design-assets', stage: 'production', label: 'List every asset', hint: 'Each file the work must hand over, at its size and in its format.',
      place: THINGS, done: { op: 'items', kind: 'asset', min: 1 }, crafts: ['Graphic designer', 'Brand designer'] },
    { id: 'design-rounds', stage: 'post-production', label: 'Close every revision round', hint: 'Each round of feedback answered and marked Done.',
      place: THINGS, done: { op: 'items_all', kind: 'round', statuses: ['Done'] },
      progress: { value: { items: 'round', statuses: ['Done'] }, of: { items: 'round' } }, crafts: ['Graphic designer', 'Art director'] },
    { id: 'design-approved', stage: 'post-production', label: 'Get every asset approved', hint: 'Marked Approved or Delivered.',
      place: THINGS, done: { op: 'items_all', kind: 'asset', statuses: ['Approved', 'Delivered'] },
      progress: { value: { items: 'asset', statuses: ['Approved', 'Delivered'] }, of: { items: 'asset' } }, crafts: ['Art director', 'Brand designer'] },
    { id: 'design-files', stage: 'delivery', label: 'Attach the final files', hint: 'The artwork, the print-ready file and the guidelines, each checked against what print or screen asks for.',
      place: PIPELINE, done: { op: 'all', of: [{ op: 'gt', fact: 'deliverables', value: 0 }, { op: 'gte', fact: 'deliverables_done', value: 'deliverables' }] },
      progress: { value: 'deliverables_done', of: 'deliverables' }, crafts: ['Graphic designer', 'Book designer'] },
    { id: 'design-delivered', stage: 'delivery', label: 'Hand over every asset', hint: 'Every asset marked Delivered.',
      place: THINGS, done: { op: 'items_all', kind: 'asset', statuses: ['Delivered'] },
      progress: { value: { items: 'asset', statuses: ['Delivered'] }, of: { items: 'asset' } }, crafts: ['Graphic designer', 'Brand designer'] },
  ]),

  // YouTube: the film milestones it keeps, and a channel's own.
  ...pack(PACK_FORMATS.youtube, [
    { id: 'youtube-thumbnail', stage: 'post-production', label: 'Choose the thumbnail', hint: 'Mock up a few, then mark the one you upload Chosen.',
      place: THINGS, done: { op: 'items', kind: 'thumbnail', statuses: ['Chosen'], min: 1 }, crafts: ['Graphic designer', 'Host', 'Editor'] },
    { id: 'youtube-sponsors', stage: 'delivery', label: 'Deliver every sponsor read', hint: 'Each sponsor marked Live once their read is up.',
      place: THINGS, done: { op: 'items_all', kind: 'sponsor', statuses: ['Live', 'Paid'] },
      // Only a video with a sponsor owes a read.
      applies: { op: 'items', kind: 'sponsor', min: 1 },
      progress: { value: { items: 'sponsor', statuses: ['Live', 'Paid'] }, of: { items: 'sponsor' } }, crafts: ['Host', 'Content strategist'] },
  ]),

  // Blog / Newsletter.
  ...pack(PACK_FORMATS.blog, [
    { id: 'blog-pieces', stage: 'pre-production', label: 'Plan three pieces', hint: 'What comes next, so you never face an empty week.',
      place: THINGS, done: { op: 'items', kind: 'piece', min: 3 }, progress: { value: { items: 'piece' }, of: 3, cap: true }, crafts: ['Writer', 'Content strategist'] },
    { id: 'blog-published', stage: 'delivery', label: 'Publish a piece', hint: 'A piece marked Published, with where it is.',
      place: THINGS, done: { op: 'items', kind: 'piece', statuses: ['Published'], min: 1 }, crafts: ['Writer'] },
  ]),
];

/** A pack's milestones, each tied to its format. */
function pack(format: string | string[], rules: Omit<MilestoneRule, 'formats'>[]): MilestoneRule[] {
  return rules.map((r) => ({ ...r, formats: Array.isArray(format) ? format : [format] }));
}
