// Story-structure templates: selectable structures for every creative form (BACKLOG 3.26, and 3.80 stream G).
// Film's structures (three-act, five-act, hero's journey, story circle, seven-point, beat sheet, free "none") are the
// richest set; songs get song forms, books chapter arcs, games level flow, series and podcasts episode formats, and so on.
// Each template is DATA: named beats with a suggested position (0 to 1 through the work) and a one-line purpose; the question
// the form asks at each beat is `./asks.ts` ("Stuck?" asks it; kept apart so the editor does not ship it). Applied from the story interview or the
// outline; a script can also be CHECKED against one (which beats have a part near them: a report, never an automatic change).
//
// The stored choice is a structure id (story_interviews.structure_id): ids never change. Which structures a form is
// offered, and in what order, is `structuresFor`. Film's list and every word of its beats are pinned by a test.

import type { CreativeForm } from './forms';

export type Beat = { name: string; position: number; purpose: string };

export type StoryStructure = {
  id: string;
  name: string;
  description: string;
  beats: Beat[];
};

const b = (name: string, position: number, purpose: string): Beat => ({ name, position, purpose });

export const STRUCTURES: StoryStructure[] = [
  // ── Film's structures (also offered to the other story forms) ──
  {
    id: 'three-act',
    name: 'Three-act',
    description: 'Setup, confrontation, resolution.',
    beats: [
      b('Inciting incident', 0.12, 'The event that starts the story.'),
      b('First plot point', 0.25, 'The protagonist commits to the goal.'),
      b('Midpoint', 0.5, 'A reversal that raises the stakes.'),
      b('Second plot point', 0.75, 'The last piece before the climax.'),
      b('Climax', 0.9, 'The final confrontation.'),
      b('Resolution', 1.0, 'The new normal.'),
    ],
  },
  {
    id: 'five-act',
    name: 'Five-act (Freytag)',
    description: 'Exposition, rising action, climax, falling action, denouement.',
    beats: [
      b('Exposition', 0.1, 'World and characters introduced.'),
      b('Inciting incident', 0.2, 'The disruption.'),
      b('Rising action', 0.4, 'Complications build.'),
      b('Climax', 0.6, 'The turning point.'),
      b('Falling action', 0.8, 'Consequences unfold.'),
      b('Denouement', 1.0, 'Resolution and new equilibrium.'),
    ],
  },
  {
    id: 'heros-journey',
    name: "Hero's journey",
    description: "Campbell's twelve stages.",
    beats: [
      b('Ordinary world', 0.05, 'The hero before the call.'),
      b('Call to adventure', 0.12, 'The challenge appears.'),
      b('Refusal of the call', 0.18, 'Hesitation.'),
      b('Meeting the mentor', 0.25, 'Guidance and a gift.'),
      b('Crossing the threshold', 0.3, 'Entering the special world.'),
      b('Tests, allies, enemies', 0.45, 'Learning the rules.'),
      b('Approach to the inmost cave', 0.55, 'Preparing for the ordeal.'),
      b('Ordeal', 0.65, 'The central crisis.'),
      b('Reward', 0.72, 'Seizing the prize.'),
      b('The road back', 0.8, 'Consequences chase.'),
      b('Resurrection', 0.9, 'Final test, transformed.'),
      b('Return with the elixir', 1.0, 'Bringing the boon home.'),
    ],
  },
  {
    id: 'story-circle',
    name: 'Story circle',
    description: "Dan Harmon's eight-step circle.",
    beats: [
      b('You', 0.0, 'A character in a zone of comfort.'),
      b('Need', 0.125, 'They want something.'),
      b('Go', 0.25, 'They enter an unfamiliar situation.'),
      b('Search', 0.375, 'They adapt.'),
      b('Find', 0.5, 'They get what they wanted.'),
      b('Take', 0.625, 'They pay a heavy price.'),
      b('Return', 0.75, 'They return to the familiar.'),
      b('Change', 1.0, 'They have changed.'),
    ],
  },
  {
    id: 'seven-point',
    name: 'Seven-point structure',
    description: 'Hook, plot turn 1, pinch 1, midpoint, pinch 2, plot turn 2, resolution.',
    beats: [
      b('Hook', 0.0, 'The starting state.'),
      b('Plot turn 1', 0.25, 'The inciting change.'),
      b('Pinch 1', 0.375, 'Pressure from the antagonist.'),
      b('Midpoint', 0.5, 'The protagonist shifts from reactive to proactive.'),
      b('Pinch 2', 0.625, 'Greater pressure, all is lost.'),
      b('Plot turn 2', 0.75, 'The solution appears.'),
      b('Resolution', 1.0, 'The climax and aftermath.'),
    ],
  },
  {
    id: 'beat-sheet',
    name: 'Beat sheet',
    description: 'Save the Cat style beats.',
    beats: [
      b('Opening image', 0.0, 'The before picture.'),
      b('Theme stated', 0.05, 'Someone says the theme.'),
      b('Set-up', 0.1, 'The ordinary world.'),
      b('Catalyst', 0.12, 'The inciting incident.'),
      b('Debate', 0.2, 'Should I go?'),
      b('Break into two', 0.25, 'Decision to act.'),
      b('B story', 0.3, 'The love/friendship thread.'),
      b('Fun and games', 0.4, 'The promise of the premise.'),
      b('Midpoint', 0.5, 'False victory or defeat.'),
      b('Bad guys close in', 0.6, 'Pressure mounts.'),
      b('All is lost', 0.7, 'The whiff of death.'),
      b('Dark night of the soul', 0.75, 'The lowest point.'),
      b('Break into three', 0.8, 'The solution.'),
      b('Finale', 0.9, 'Executing the plan.'),
      b('Final image', 1.0, 'The after picture.'),
    ],
  },

  // ── Song forms (music) ──
  {
    id: 'verse-chorus',
    name: 'Verse–chorus',
    description: 'Verses tell it, the chorus says it: verse, chorus, verse, chorus, bridge, chorus.',
    beats: [
      b('Intro', 0.0, 'Sets the sound before a word is sung.'),
      b('Verse 1', 0.08, 'The situation, in detail.'),
      b('Chorus', 0.28, 'The point of the song, the title line.'),
      b('Verse 2', 0.42, 'Moves the story on; new detail, same melody.'),
      b('Chorus 2', 0.58, 'The hook again, heavier for what came before.'),
      b('Bridge', 0.72, 'A change of view, chords or feel.'),
      b('Final chorus', 0.86, 'The last, biggest hook.'),
      b('Outro', 1.0, 'How it lets go.'),
    ],
  },
  {
    id: 'pre-chorus',
    name: 'Verse, pre-chorus, chorus',
    description: 'Modern pop: a pre-chorus builds the lift into each chorus, with a post-chorus hook.',
    beats: [
      b('Intro', 0.0, 'The sound and the hook in miniature.'),
      b('Verse 1', 0.07, 'Low and close.'),
      b('Pre-chorus', 0.18, 'The build: rising melody and tension.'),
      b('Chorus', 0.25, 'The release.'),
      b('Post-chorus', 0.33, 'A second, simpler hook.'),
      b('Verse 2', 0.42, 'The story moves.'),
      b('Pre-chorus 2', 0.52, 'The build again, shorter.'),
      b('Chorus 2', 0.58, 'The release, again.'),
      b('Bridge', 0.72, 'The break from the pattern.'),
      b('Final chorus', 0.86, 'Everything at once.'),
      b('Outro', 1.0, 'The way out.'),
    ],
  },
  {
    id: 'aaba',
    name: 'AABA (32-bar)',
    description: 'The standard\'s form: a strong A section heard three times around one contrasting B.',
    beats: [
      b('A1', 0.0, 'The main melody and the title.'),
      b('A2', 0.25, 'The melody again, new words.'),
      b('B (bridge)', 0.5, 'The contrast: new chords and a new view.'),
      b('A3', 0.75, 'The return, changed by the bridge.'),
      b('Tag', 1.0, 'An optional last line repeated.'),
    ],
  },
  {
    id: 'twelve-bar',
    name: '12-bar blues (AAB)',
    description: 'A line sung, sung again, then answered, over the twelve-bar change.',
    beats: [
      b('First line (A)', 0.0, 'The statement, over the I chord.'),
      b('First line again (A)', 0.33, 'The same line, over the IV: it lands harder.'),
      b('Answer (B)', 0.67, 'The answer or the twist, over the V and the turnaround.'),
      b('Turnaround', 1.0, 'The last two bars lead back to the top.'),
    ],
  },
  {
    id: 'album-arc',
    name: 'Record sequence',
    description: 'An EP or album as one arc: opener, the single early, a turn, a closer.',
    beats: [
      b('Opener', 0.0, 'Sets the world of the record.'),
      b('The single', 0.15, 'The strongest hook, early.'),
      b('Deepening', 0.35, 'Tracks that widen the sound.'),
      b('The turn', 0.55, 'A change of mood or tempo.'),
      b('Late highlight', 0.75, 'A reward for listening this far.'),
      b('Closer', 1.0, 'The last word.'),
    ],
  },

  // ── Chapter arcs and book forms ──
  {
    id: 'scene-sequel',
    name: 'Scene and sequel (chapter arc)',
    description: 'Each chapter: a goal, a conflict, a setback, then the reaction, the dilemma and a new decision.',
    beats: [
      b('Goal', 0.0, 'What the viewpoint character wants in this chapter.'),
      b('Conflict', 0.2, 'What stands in the way, on the page.'),
      b('Setback', 0.45, 'It goes wrong, or worse than wrong.'),
      b('Reaction', 0.6, 'How the setback lands on them.'),
      b('Dilemma', 0.8, 'The options, all of them bad.'),
      b('Decision', 1.0, 'The choice that sets the next chapter\'s goal.'),
    ],
  },
  {
    id: 'kishotenketsu',
    name: 'Kishōtenketsu',
    description: 'Four parts without a fight: introduce, develop, twist, reconcile. Stories, comics and game levels use it.',
    beats: [
      b('Ki (introduction)', 0.0, 'The characters, place or idea.'),
      b('Shō (development)', 0.33, 'It grows, with no turn yet.'),
      b('Ten (twist)', 0.66, 'Something unexpected, seemingly unrelated.'),
      b('Ketsu (reconciliation)', 1.0, 'The parts come together.'),
    ],
  },
  {
    id: 'nonfiction-arc',
    name: 'Nonfiction argument',
    description: 'A book or long piece that makes a case: hook, problem, promise, evidence, objections, payoff.',
    beats: [
      b('Hook', 0.0, 'A story or fact that makes the reader care.'),
      b('The problem', 0.12, 'What is wrong, or not understood.'),
      b('The promise', 0.2, 'What the book will give them.'),
      b('The evidence', 0.5, 'The chapters that build the case.'),
      b('Objections', 0.75, 'The best case against it, answered.'),
      b('Payoff', 1.0, 'What to do now.'),
    ],
  },
  {
    id: 'comic-issue',
    name: 'Comic issue',
    description: 'A single issue: a cold open, page-turn reveals and a cliffhanger.',
    beats: [
      b('Cold open', 0.0, 'Page one pulls the reader in.'),
      b('Setup', 0.2, 'Who, where, what they want.'),
      b('First page-turn reveal', 0.35, 'A surprise on a left-hand page.'),
      b('Complication', 0.55, 'The plan breaks.'),
      b('Splash', 0.75, 'The big image of the issue.'),
      b('Cliffhanger', 1.0, 'The reason to buy the next one.'),
    ],
  },

  // ── Level flow (games) ──
  {
    id: 'level-flow',
    name: 'Level flow (teach, test, twist)',
    description: 'Introduce a mechanic safely, practise it, twist it, then test mastery.',
    beats: [
      b('Safe introduction', 0.0, 'The new mechanic where failing costs nothing.'),
      b('Practice', 0.25, 'The same idea, with a little risk.'),
      b('Combine', 0.45, 'The new idea meets one they know.'),
      b('Twist', 0.65, 'The idea used in a way they did not expect.'),
      b('Mastery test', 0.85, 'Everything, under pressure.'),
      b('Reward and breather', 1.0, 'A payoff and a rest.'),
    ],
  },
  {
    id: 'tension-curve',
    name: 'Pacing curve (tension and release)',
    description: 'A level or chapter of play as waves of tension with rests between them.',
    beats: [
      b('Calm opening', 0.0, 'Space to look around.'),
      b('First encounter', 0.15, 'A small test.'),
      b('Rising pressure', 0.35, 'More, faster, together.'),
      b('Breather', 0.5, 'A safe room, a save, a view.'),
      b('Peak', 0.75, 'The hardest stretch.'),
      b('Boss or set piece', 0.9, 'The climax of the level.'),
      b('Release', 1.0, 'The exit and the reward.'),
    ],
  },
  {
    id: 'quest-arc',
    name: 'Quest',
    description: 'One quest: hook, objective, obstacles, complication, climax, reward.',
    beats: [
      b('Hook', 0.0, 'Why the player takes it on.'),
      b('Objective', 0.15, 'What to do, clearly.'),
      b('Obstacles', 0.4, 'What makes it hard.'),
      b('Complication', 0.6, 'The twist: the giver lied, the item is gone.'),
      b('Climax', 0.85, 'The decisive moment.'),
      b('Reward', 1.0, 'What they get, and what changed in the world.'),
    ],
  },

  // ── Episode formats (series, podcasts, video) ──
  {
    id: 'teaser-four-acts',
    name: 'Teaser and four acts',
    description: 'A TV hour: a teaser, four acts that each end on a turn, and a tag.',
    beats: [
      b('Teaser', 0.0, 'The hook before the titles.'),
      b('Act one out', 0.25, 'The problem of the week, locked in.'),
      b('Act two out', 0.5, 'It gets worse.'),
      b('Act three out', 0.75, 'The lowest point.'),
      b('Act four', 0.92, 'The resolution of the episode.'),
      b('Tag', 1.0, 'A last beat, often a hook into the season.'),
    ],
  },
  {
    id: 'cold-open-abc',
    name: 'Cold open with A, B and C stories',
    description: 'A half hour: a cold open, three threads woven together, a button.',
    beats: [
      b('Cold open', 0.0, 'A self-contained hook.'),
      b('A story starts', 0.15, 'The main problem of the episode.'),
      b('B story starts', 0.3, 'A second thread, usually the ensemble.'),
      b('C story runner', 0.45, 'A small running gag or thread.'),
      b('Collision', 0.75, 'The threads meet and make it worse.'),
      b('Resolution', 0.92, 'Each thread lands.'),
      b('Button', 1.0, 'The last laugh or image.'),
    ],
  },
  {
    id: 'interview-episode',
    name: 'Interview episode',
    description: 'A conversation shaped like a story: a cold open clip, setup, the talk, the turn, the close.',
    beats: [
      b('Cold open clip', 0.0, 'The best moment, first.'),
      b('Intro', 0.05, 'Who, and why now.'),
      b('Setup', 0.15, 'Where the guest comes from.'),
      b('The conversation', 0.5, 'The heart of the episode.'),
      b('The turn', 0.75, 'The hard question, or the surprise.'),
      b('Close', 0.92, 'What to take away.'),
      b('Outro', 1.0, 'Where to go next.'),
    ],
  },
  {
    id: 'hook-retain-payoff',
    name: 'Hook, retain, pay off',
    description: 'An online video: a hook in the first seconds, a promise, value, a re-hook, the payoff.',
    beats: [
      b('Hook', 0.0, 'The first seconds decide.'),
      b('Promise', 0.05, 'What the viewer gets by watching.'),
      b('Context', 0.15, 'Only what is needed.'),
      b('Value', 0.4, 'The meat: steps, story, proof.'),
      b('Re-hook', 0.6, 'A reason to keep watching, midway.'),
      b('Payoff', 0.9, 'The promise delivered.'),
      b('Call to action', 1.0, 'What to do next.'),
    ],
  },
  {
    id: 'tutorial',
    name: 'Tutorial',
    description: 'Show the result first, then the steps, then a recap.',
    beats: [
      b('Result first', 0.0, 'What they will make or learn.'),
      b('What you need', 0.1, 'Tools, time, skill level.'),
      b('Steps', 0.55, 'Each step, one at a time.'),
      b('Common mistakes', 0.8, 'What goes wrong, and the fix.'),
      b('Recap', 0.92, 'The steps in a line each.'),
      b('Next', 1.0, 'Where to go from here.'),
    ],
  },

  // ── Writing that informs (blogs, newsletters) ──
  {
    id: 'inverted-pyramid',
    name: 'Inverted pyramid',
    description: 'The news form: the most important thing first, detail after.',
    beats: [
      b('Lead', 0.0, 'Who, what, when, where, why, in a sentence or two.'),
      b('Key detail', 0.25, 'What makes the lead true.'),
      b('Quotes and evidence', 0.5, 'The voices and the numbers.'),
      b('Background', 0.8, 'How we got here.'),
      b('Extra', 1.0, 'Nice to have.'),
    ],
  },
  {
    id: 'problem-solution',
    name: 'Problem and solution',
    description: 'An essay or post: hook, the problem, why it matters, the answer, the proof, the takeaway.',
    beats: [
      b('Hook', 0.0, 'Why read this.'),
      b('Problem', 0.15, 'What is wrong.'),
      b('Why it matters', 0.3, 'The cost of leaving it.'),
      b('The answer', 0.55, 'Your idea or method.'),
      b('Proof', 0.8, 'An example, a number, a story.'),
      b('Takeaway', 1.0, 'What to do next.'),
    ],
  },

  // ── Design ──
  {
    id: 'double-diamond',
    name: 'Double diamond',
    description: 'Discover, define, develop, deliver: widen, narrow, widen, narrow.',
    beats: [
      b('Discover', 0.0, 'Look wide: the audience, the context, what exists.'),
      b('Define', 0.3, 'Narrow to one problem worth solving.'),
      b('Develop', 0.6, 'Many ideas, sketched fast.'),
      b('Deliver', 1.0, 'One direction, refined and tested.'),
    ],
  },
  {
    id: 'brand-system',
    name: 'Brand system',
    description: 'An identity in parts: the idea, the mark, colour, type, voice, how it is used.',
    beats: [
      b('The idea', 0.0, 'What the brand stands for, in a line.'),
      b('Mark', 0.2, 'The logo or symbol.'),
      b('Colour', 0.4, 'The palette and its rules.'),
      b('Type', 0.6, 'The typefaces and the hierarchy.'),
      b('Voice', 0.8, 'How it sounds in words.'),
      b('Applications', 1.0, 'Where it lives: cards, screens, signs, packaging.'),
    ],
  },

  // ── Advertising ──
  {
    id: 'aida',
    name: 'AIDA',
    description: 'Attention, interest, desire, action: the classic shape of an ad.',
    beats: [
      b('Attention', 0.0, 'Stop them.'),
      b('Interest', 0.3, 'Make it about them.'),
      b('Desire', 0.65, 'Show the life with it.'),
      b('Action', 1.0, 'One thing to do.'),
    ],
  },
  {
    id: 'problem-agitate-solve',
    name: 'Problem, agitate, solve',
    description: 'Name the pain, make it felt, offer the answer.',
    beats: [
      b('Problem', 0.0, 'Name the pain plainly.'),
      b('Agitate', 0.45, 'Make it felt.'),
      b('Solve', 0.85, 'The product as the answer.'),
      b('Proof and action', 1.0, 'Why believe it, and what to do.'),
    ],
  },

  // ── Documentary ──
  {
    id: 'doc-question',
    name: 'Question-led documentary',
    description: 'A film driven by a question: what we think we know, the complication, the evidence, the answer.',
    beats: [
      b('The question', 0.0, 'What the film sets out to find.'),
      b('What we think we know', 0.15, 'The common view.'),
      b('First complication', 0.3, 'Something does not fit.'),
      b('Following it', 0.55, 'The search, on camera.'),
      b('The turn', 0.75, 'The discovery that changes the question.'),
      b('An answer', 1.0, 'What we know now, and what we still do not.'),
    ],
  },

  { id: 'none', name: 'None', description: 'No imposed structure.', beats: [] },
];

/** Which structures each form is offered, in its order: its own forms first, the shared ones after, None last. */
const FORM_STRUCTURES: Readonly<Record<Exclude<CreativeForm, 'other'>, readonly string[]>> = {
  film: ['three-act', 'five-act', 'heros-journey', 'story-circle', 'seven-point', 'beat-sheet', 'none'],
  series: ['teaser-four-acts', 'cold-open-abc', 'three-act', 'five-act', 'story-circle', 'heros-journey', 'seven-point', 'beat-sheet', 'none'],
  documentary: ['doc-question', 'three-act', 'five-act', 'story-circle', 'none'],
  music: ['verse-chorus', 'pre-chorus', 'aaba', 'twelve-bar', 'album-arc', 'story-circle', 'none'],
  book: ['scene-sequel', 'three-act', 'heros-journey', 'seven-point', 'beat-sheet', 'five-act', 'story-circle', 'kishotenketsu', 'nonfiction-arc', 'comic-issue', 'none'],
  game: ['level-flow', 'tension-curve', 'quest-arc', 'kishotenketsu', 'heros-journey', 'three-act', 'none'],
  podcast: ['interview-episode', 'story-circle', 'three-act', 'teaser-four-acts', 'none'],
  youtube: ['hook-retain-payoff', 'tutorial', 'story-circle', 'three-act', 'none'],
  blog: ['problem-solution', 'inverted-pyramid', 'nonfiction-arc', 'story-circle', 'none'],
  design: ['double-diamond', 'brand-system', 'kishotenketsu', 'none'],
  advertising: ['aida', 'problem-agitate-solve', 'three-act', 'story-circle', 'none'],
};

export function getStructure(id: string): StoryStructure | undefined {
  return STRUCTURES.find((s) => s.id === id);
}

/**
 * The structures a form is offered, in order. A form the suite does not know (`other`) is offered all of them.
 * `keep` is a structure already chosen: it stays in the list even when the form would not offer it, so a choice made before
 * the project changed form is never hidden or silently swapped.
 */
export function structuresFor(form: CreativeForm | null | undefined, keep?: string | null): StoryStructure[] {
  const ids = form && form !== 'other' ? FORM_STRUCTURES[form] : STRUCTURES.map((s) => s.id).filter((id) => id !== 'none').concat('none');
  const list = ids.map(getStructure).filter((s): s is StoryStructure => !!s);
  const kept = keep ? getStructure(keep) : undefined;
  if (kept && !list.includes(kept)) list.splice(Math.max(0, list.length - 1), 0, kept);
  return list;
}

/** What a form's interview lays the story over when nothing has been chosen: film's is three-act, as it always was. */
export function defaultStructure(form: CreativeForm | null | undefined): string {
  return structuresFor(form)[0]?.id ?? 'none';
}

export type BeatCoverage = { beat: Beat; covered: boolean; nearestSceneIndex: number | null };

/**
 * Check a script against a structure: for each beat, whether a scene exists
 * near its suggested position. `sceneCount` is the total number of scenes;
 * `scenePositions` are 0..1 positions of existing scenes (e.g. index/(n-1)).
 * A beat is "covered" if some scene sits within `tolerance` of its position.
 */
export function checkCoverage(
  structure: StoryStructure,
  scenePositions: number[],
  tolerance = 0.08,
): BeatCoverage[] {
  return structure.beats.map((beat) => {
    let nearest: number | null = null;
    let best = Infinity;
    for (const p of scenePositions) {
      const d = Math.abs(p - beat.position);
      if (d < best) { best = d; nearest = p; }
    }
    const covered = scenePositions.length > 0 && best <= tolerance;
    return { beat, covered, nearestSceneIndex: covered ? scenePositions.indexOf(nearest as number) : null };
  });
}

/** The beat nearest a 0..1 position in the work (ties go to the earlier beat); null for a structure with no beats. */
export function beatAt(structure: StoryStructure, position: number): Beat | null {
  let best: Beat | null = null;
  let gap = Infinity;
  for (const beat of structure.beats) {
    const d = Math.abs(beat.position - position);
    if (d < gap) { gap = d; best = beat; }
  }
  return best;
}
