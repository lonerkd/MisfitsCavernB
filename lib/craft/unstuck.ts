// "Stuck?" (BACKLOG 3.80, stream G): help with the hard creative part of any one thing in a project, a scene, a character, a
// track, a chapter, a level, a brief. Deterministic, from what the suite already knows; no language model and no outside call
// (owner decision 6, 2026-12-19: deterministic first, a model is a cost decision for later).
//
// Four parts, always the same shape:
//   1. a constraint to work under (a limit frees a blocked writer more than a blank page does);
//   2. up to three references from the project and its Library (what is linked to it, a Library piece, a sibling of its kind);
//   3. the question the form asks at that point (a scene's nearest story beat; otherwise the kind and how far along it is);
//   4. a part of the project the Path says is ready, to work on instead.
// "Another" moves the constraint, the references and the step to try instead on by one, so the same item gives the same help
// until it is asked for more. Pure: safe in tests.

import type { CreativeForm } from '@/lib/story/forms';
import { beatAt, type StoryStructure } from '@/lib/story/structures';
import { askOf } from '@/lib/story/asks';

export interface UnstuckEntity { id: string; kind: string; label: string }
export interface UnstuckLink { from_entity: string; to_entity: string }
export interface UnstuckStep { id: string; label: string; hint: string; href: string }

export interface UnstuckInput {
  form: CreativeForm;
  /** The thing someone is stuck on. */
  entity: UnstuckEntity;
  /** Its status field, when its kind has one (Idea, Demoed, Blockout, Published…). */
  status?: string | null;
  /** Every thing in the project, and the links between them (the film graph). */
  entities: readonly UnstuckEntity[];
  links: readonly UnstuckLink[];
  /** For a scene: where it sits in the work (0 to 1) and the structure the project chose. */
  position?: number | null;
  structure?: StoryStructure | null;
  /** The Path's next steps (undone milestones of the current phase first), already with their links. */
  nextSteps?: readonly UnstuckStep[];
  /** How many times "Another" was pressed. */
  attempt?: number;
}

export interface UnstuckReference { id: string; label: string; kind: string; why: string }

export interface Unstuck {
  constraint: string;
  references: UnstuckReference[];
  question: { text: string; from: string };
  instead: UnstuckStep | null;
}

/** A small stable hash, so the same item starts on the same help. */
export function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const pickFrom = <T,>(list: readonly T[], n: number): T => list[((n % list.length) + list.length) % list.length];

// ── Constraints ──────────────────────────────────────────────────

const ANY_CONSTRAINTS = [
  'Give yourself ten minutes and make the worst version on purpose. Fix it after.',
  'Cut it in half. Keep only what you would miss.',
  'Start from the end of it and work backwards.',
  'Make it about one small physical thing: an object, a sound, a texture.',
  'Do it without the idea you are most attached to.',
  'Change one thing you have taken for granted: the time, the place, the point of view.',
];

const FORM_CONSTRAINTS: Partial<Record<CreativeForm, string[]>> = {
  film: [
    'Write it with no dialogue: only what the camera can see.',
    'Enter the scene as late as you can and leave as early as you can.',
    'Give every character in it a different want, and let none of them say it.',
    'Move it somewhere less comfortable for the people in it.',
    'Write it in eight lines of action or fewer.',
  ],
  series: [
    'Let it end on a question the next scene has to answer.',
    'Give the B story the scene and keep the A story in the background.',
    'Cut the first line of dialogue and the last.',
  ],
  documentary: [
    'Say it with one image and one line from a subject, nothing else.',
    'Find the moment where what someone says and what we see disagree.',
    'Make the question smaller: one person, one day.',
  ],
  music: [
    'Write the chorus using only words of one syllable.',
    'Keep it to four chords, then take one away.',
    'Sing the melody on nonsense syllables first; write the words to it after.',
    'Put the title in the first line of the chorus and the last.',
    'Write the verse in the present tense, as if it is happening now.',
    'Make the bridge half as long as the verse.',
  ],
  book: [
    'Write the chapter\'s last line first, then write toward it.',
    'Open the chapter in the middle of an action, with no explanation.',
    'Keep it in one room and one hour.',
    'Tell it from the point of view of the person who matters least in it.',
    'Write five hundred words with no adjectives.',
  ],
  game: [
    'Make it work with one button.',
    'Grey-box it in ten minutes with plain shapes, then play it.',
    'Teach the idea without a single word on screen.',
    'Take away the player\'s strongest ability for this part.',
    'Make failing here funny instead of punishing.',
  ],
  podcast: [
    'Open on the best ten seconds of tape you have.',
    'Write the episode\'s last line before any other.',
    'Cut the intro to one sentence.',
  ],
  youtube: [
    'Show the payoff in the first five seconds, then explain how you got there.',
    'Make it one minute shorter.',
    'Write the title and the thumbnail before the script.',
  ],
  blog: [
    'Write the headline as a promise, then cut everything that does not keep it.',
    'Say the main point in the first sentence.',
    'Replace every abstract word with an example.',
  ],
  design: [
    'Use two colours and one typeface.',
    'Make twenty thumbnails in twenty minutes; pick none until the end.',
    'Design it in black and white first.',
    'Make it readable at the size of a stamp.',
    'Take one element away until it breaks, then put it back.',
  ],
  advertising: [
    'Say it in six words.',
    'Leave the product out until the last second.',
    'Write it for one real person you know.',
  ],
};

const KIND_CONSTRAINTS: Record<string, string[]> = {
  character: [
    'Write a page of what they would never say out loud.',
    'Give them a habit that contradicts how they see themselves.',
    'Decide what they want in this story in five words.',
  ],
  location: [
    'Describe it by its sound and smell, not how it looks.',
    'Decide what happened here before the story starts.',
  ],
  shoot_day: [
    'Cut the day\'s list to what must be shot today; move the rest.',
    'Plan the hardest set-up first, while everyone is fresh.',
  ],
  media: ['Use it as the only reference for the next ten minutes of work.'],
  idea: ['Write it as a one-line pitch to a friend, then as a headline.'],
  track: ['Record a rough voice memo of it now, however bad.', 'Strip it to voice and one instrument.'],
  level: ['Draw it on paper as a single line from start to exit.', 'Remove half the enemies and add one surprise.'],
  chapter: ['Write the chapter as five bullet points, one sentence each.'],
  episode: ['Write the episode\'s logline in one sentence before anything else.'],
  guest: ['Write the one question only this guest can answer.'],
};

function constraintFor(input: UnstuckInput, n: number): string {
  const pool = [...(KIND_CONSTRAINTS[input.entity.kind] ?? []), ...(FORM_CONSTRAINTS[input.form] ?? []), ...ANY_CONSTRAINTS];
  return pickFrom(pool, n);
}

// ── References ───────────────────────────────────────────────────

const LIBRARY_KINDS = new Set(['media', 'document']);

/**
 * Up to three references: one thing linked to it, one Library piece (linked through a neighbour first, else any), and one
 * other thing of its own kind. When one source has nothing, the others fill in. Never the item itself.
 */
export function referencesFor(input: UnstuckInput, n = input.attempt ?? 0): UnstuckReference[] {
  const { entity, entities, links } = input;
  const byId = new Map(entities.map((e) => [e.id, e]));
  const neighbours = (id: string) => links.flatMap((l) => (l.from_entity === id ? [l.to_entity] : l.to_entity === id ? [l.from_entity] : []));
  const direct = [...new Set(neighbours(entity.id))].filter((id) => id !== entity.id).map((id) => byId.get(id)).filter((e): e is UnstuckEntity => !!e);
  const directIds = new Set(direct.map((e) => e.id));
  const twoHop = [...new Set(direct.flatMap((d) => neighbours(d.id)))].map((id) => byId.get(id))
    .filter((e): e is UnstuckEntity => !!e && e.id !== entity.id && !directIds.has(e.id) && LIBRARY_KINDS.has(e.kind));
  const library = entities.filter((e) => LIBRARY_KINDS.has(e.kind) && e.id !== entity.id && !directIds.has(e.id));
  const siblings = entities.filter((e) => e.kind === entity.kind && e.id !== entity.id);

  const sources: Array<{ list: UnstuckEntity[]; why: string }> = [
    { list: direct, why: 'Linked to it' },
    { list: twoHop.length ? twoHop : library, why: twoHop.length ? 'In the Library, linked to something it touches' : 'In the Library' },
    { list: siblings, why: 'Another of its kind in this project' },
  ];
  const out: UnstuckReference[] = [];
  const taken = new Set<string>();
  const take = (list: UnstuckEntity[], why: string, offset: number) => {
    for (let i = 0; i < list.length; i++) {
      const e = pickFrom(list, offset + i);
      if (!taken.has(e.id)) { taken.add(e.id); out.push({ id: e.id, label: e.label, kind: e.kind, why }); return true; }
    }
    return false;
  };
  // One from each source in turn, then a second round to fill what an empty source left.
  for (let round = 0; round < 3 && out.length < 3; round++) {
    for (const s of sources) {
      if (out.length >= 3) break;
      if (s.list.length) take(s.list, s.why, n + round);
    }
  }
  return out.slice(0, 3);
}

// ── The question the form asks at this point ─────────────────────

type Point = 'start' | 'middle' | 'finish';

const START = /^(idea|loose|wanted|pitched|planned|draft|todo|to do|not started|new|concept|worth a try)$/i;
const FINISH = /^(polished|locked|published|mastered|mixed|recorded|edited|tested|implemented|transcribed|filmed|final|done|released|delivered|approved|in use|cleared)$/i;

/** How far along a thing is, from its status word: no status reads as the start. */
export function pointOf(status: string | null | undefined): Point {
  const s = (status ?? '').trim();
  if (!s || START.test(s)) return 'start';
  if (FINISH.test(s)) return 'finish';
  return 'middle';
}

const KIND_QUESTIONS: Record<string, Record<Point, string>> = {
  character: {
    start: 'What do they want, and what are they afraid will happen if they do not get it?',
    middle: 'Where in the story do they make a choice that only they would make?',
    finish: 'How are they different at the end, and is the moment they change on the page?',
  },
  location: {
    start: 'What does this place do to the people in it?',
    middle: 'Which moment could only happen here?',
    finish: 'Is the place still doing work in every part it appears in?',
  },
  shoot_day: {
    start: 'What must be in the can by the end of this day for the film to work?',
    middle: 'Which set-up is the riskiest, and when in the day is it?',
    finish: 'What will you need to pick up later, and is it written down?',
  },
  media: {
    start: 'What exactly does this reference show that you want: a colour, a movement, a mood?',
    middle: 'Where in the work is this reference doing its job?',
    finish: 'Has it been credited, and is the right to use it clear?',
  },
  document: {
    start: 'Who reads this, and what should they do after?',
    middle: 'What is the one section that has to be right?',
    finish: 'Has the person it is for seen it?',
  },
  task: {
    start: 'What is the smallest first step, one you could do in ten minutes?',
    middle: 'What is it waiting on, and who can unblock it?',
    finish: 'Is anything left before it can be called done?',
  },
  idea: {
    start: 'What would make this idea impossible to ignore?',
    middle: 'Which part of the project would this idea change?',
    finish: 'Is it in use, or is it time to let it go?',
  },
  track: {
    start: 'What is the one line or riff this song is built around?',
    middle: 'Is the hook in by the first minute, and does the chorus lift?',
    finish: 'Does it hold up on small speakers and in the car, at the same loudness as the others?',
  },
  song: {
    start: 'What is the one line or riff this song is built around?',
    middle: 'Is the hook in by the first minute, and does the chorus lift?',
    finish: 'Does it hold up on small speakers and in the car?',
  },
  session: {
    start: 'What must be recorded in this session, and what is a bonus?',
    middle: 'Which take is the keeper, and is it marked?',
    finish: 'Are the files named, backed up and sent to whoever mixes?',
  },
  release: {
    start: 'What is the date, and what has to be ready four weeks before it?',
    middle: 'Are the credits, splits and artwork final?',
    finish: 'Where will people hear it first, and have you told them?',
  },
  chapter: {
    start: 'Whose chapter is it, and what do they want by its end?',
    middle: 'What goes wrong in it that the reader did not see coming?',
    finish: 'Does the last line pull the reader into the next chapter?',
  },
  level: {
    start: 'What does this level teach that the last one did not?',
    middle: 'Where does the twist on that idea come, and is it fair?',
    finish: 'Have three people who did not make it played it without help?',
  },
  quest: {
    start: 'Why would a player take this quest over the others?',
    middle: 'What changes the player\'s idea of the quest halfway?',
    finish: 'What is different in the world when it is done?',
  },
  mechanic: {
    start: 'Is the verb fun on its own, in an empty room?',
    middle: 'What does it combine with to make something new?',
    finish: 'Is it taught, tested and twisted somewhere in the game?',
  },
  episode: {
    start: 'What is this episode\'s one question, and why now?',
    middle: 'Where is the turn that keeps people past the middle?',
    finish: 'What does the last minute ask the audience to do or wait for?',
  },
  guest: {
    start: 'What can only this guest tell the listener?',
    middle: 'What is the hard question you have not asked yet?',
    finish: 'Which ten seconds of the talk become the cold open?',
  },
  interview: {
    start: 'What do you need this person to say on camera that nobody else can?',
    middle: 'What did they say off camera that you need to get on it?',
    finish: 'Is it transcribed, and are the best lines marked?',
  },
  source: {
    start: 'What claim does this source prove?',
    middle: 'Is there a second source that agrees?',
    finish: 'Are the rights to show it cleared?',
  },
};

const FORM_QUESTIONS: Record<CreativeForm, Record<Point, string>> = {
  film: {
    start: 'What does the audience need to feel when this ends?',
    middle: 'What does it change, so the story could not go on without it?',
    finish: 'What can be cut and still say the same thing?',
  },
  series: {
    start: 'Which story of the episode does this serve, A, B or C?',
    middle: 'What turn does it end on?',
    finish: 'Does it still fit the season, not only the episode?',
  },
  documentary: {
    start: 'What question does this part of the film answer, or open?',
    middle: 'What do we see happen here, not only hear about?',
    finish: 'Is everyone in it cleared to appear?',
  },
  music: {
    start: 'What is the one line this is built around?',
    middle: 'What does this part do that the part before it did not?',
    finish: 'Does it land at the same loudness and feel as the rest of the record?',
  },
  book: {
    start: 'Whose part of the book is it, and what do they want here?',
    middle: 'What turns in it?',
    finish: 'Would the reader miss it if it were cut?',
  },
  game: {
    start: 'What does the player do here, and is it fun on its own?',
    middle: 'What new arrangement of the core idea does this part bring?',
    finish: 'Has someone who did not make it played it?',
  },
  podcast: {
    start: 'What does the listener learn or feel from this part?',
    middle: 'Is there an open question pulling them to the next part?',
    finish: 'Can the first ten seconds of it work on their own?',
  },
  youtube: {
    start: 'What does the viewer get from this part?',
    middle: 'Would a viewer skip this? If so, what makes them stay?',
    finish: 'Does it deliver what the title and thumbnail promise?',
  },
  blog: {
    start: 'What is the one point this part makes?',
    middle: 'What example proves it?',
    finish: 'Could the reader say it back in a sentence?',
  },
  design: {
    start: 'Who is it for, and what should they do after seeing it?',
    middle: 'What is the first thing the eye lands on, and is it the right thing?',
    finish: 'Does it work at its real size, in its real place?',
  },
  advertising: {
    start: 'What is the one thing it must say?',
    middle: 'Where does the viewer\'s attention drop?',
    finish: 'Is there one clear thing to do next?',
  },
  other: {
    start: 'What is this for, in one line?',
    middle: 'What is the hardest part of it, and could you do that part first?',
    finish: 'What is left before it is done?',
  },
};

const POINT_WORD: Record<Point, string> = { start: 'at the start', middle: 'in the middle of it', finish: 'near the end of it' };

function questionFor(input: UnstuckInput): Unstuck['question'] {
  const { entity, structure, position } = input;
  // A scene with a structure chosen: the beat nearest to where it sits.
  if (entity.kind === 'scene' && structure && structure.beats.length && position != null && Number.isFinite(position)) {
    const beat = beatAt(structure, Math.min(1, Math.max(0, position)));
    if (beat) return { text: askOf(structure.id, beat), from: `It sits near “${beat.name}” in ${structure.name}: ${beat.purpose}` };
  }
  const point = pointOf(input.status);
  const kind = KIND_QUESTIONS[entity.kind];
  if (kind) return { text: kind[point], from: input.status ? `Its status is ${input.status}, so it is ${POINT_WORD[point]}.` : 'What this kind of thing asks first.' };
  return { text: FORM_QUESTIONS[input.form][point], from: input.status ? `Its status is ${input.status}, so it is ${POINT_WORD[point]}.` : 'What this form asks first.' };
}

// ── The whole help ───────────────────────────────────────────────

export function unstuck(input: UnstuckInput): Unstuck {
  const n = (input.attempt ?? 0) + seedOf(input.entity.id);
  const steps = input.nextSteps ?? [];
  return {
    constraint: constraintFor(input, n),
    references: referencesFor(input, n),
    question: questionFor(input),
    instead: steps.length ? pickFrom(steps, input.attempt ?? 0) : null,
  };
}
