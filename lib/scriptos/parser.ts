

import { anchorOverrides } from './override-anchor';
import { alignPreviousDraft, type PreviousDraft, type PriorType } from './previous-draft';
import { THRESHOLDS } from './thresholds';
import { speakerLine } from './speaker-tag';
import type { ScriptLine, LineType, Scene, Character, ParseResult } from '@/lib/scriptos/types';
import { headingParts, readHeading } from './heading';
import { eighthsOf } from './timing';
import { decodeLabels, type Decoded, type Observation, type State } from './decode';
import { PERSON_SOURCE_LABEL, type LineSuiteNote, type SuitePriors } from './suite-priors';

/**
 * The "… TO BLACK / WHITE" family, which writers qualify in many ways (SMASH CUT TO BLACK, MATCH CUT TO WHITE,
 * HARD CUT TO BLACK, DISSOLVE TO WHITE, SLOW FADE TO BLACK) and no list will hold. A pattern says it once.
 */
export const TRANSITION_TO_COLOUR = /^(?:(?:SLOW|QUICK|SMASH|MATCH|JUMP|HARD|FLASH|CROSS|FINAL)[ -]){0,2}(?:CUT|DISSOLVE|FADE|WIPE|IRIS)(?: TO)? (?:BLACK|WHITE)$/;

export const KNOWLEDGE = {
  SCENE_PREFIXES: new Set([
    'INT.', 'EXT.', 'INT', 'EXT', 'INT./EXT.', 'EXT./INT.', 'INT/EXT', 'EXT/INT',
    'I/E', 'E/I', 'EST.', 'ESTABLISHING', 'INT-', 'EXT-', 'INT ', 'EXT ',
    'INTERIOR', 'EXTERIOR', 'SPACE', 'UNDERWATER', 'AERIAL', 'ON SCREEN'
  ]),

  TIME_OF_DAY: new Set([
    'DAY', 'NIGHT', 'MORNING', 'AFTERNOON', 'EVENING', 'DAWN', 'DUSK',
    'SUNRISE', 'SUNSET', 'LATER', 'CONTINUOUS', 'MOMENTS LATER', 'SAME',
    'SAME TIME', 'MAGIC HOUR', 'EARLY MORNING', 'LATE NIGHT', 'MIDNIGHT', 'NOON',
    'FLASHBACK', 'DREAM SEQUENCE', 'DAYDREAM', 'NIGHTMARE', 'FUTURE', 'PAST',
    'PRESENT', 'SIMULTANEOUS'
  ]),

  TRANSITIONS: new Set([
    'CUT TO:', 'CUT TO', 'FADE IN:', 'FADE IN', 'FADE OUT:', 'FADE OUT',
    'DISSOLVE TO:', 'SMASH CUT TO:', 'MATCH CUT TO:', 'JUMP CUT TO:',
    'WIPE TO:', 'IRIS IN:', 'IRIS OUT:', 'INTERCUT:', 'BACK TO:', 'TIME CUT:',
    'MORPH TO:', 'BLACKOUT', 'FADE TO BLACK.', 'SLAM TO BLACK', 'RESET TO:',
    'QUICK CUT:', 'HARD CUT TO:', 'CROSSFADE TO:'
  ]),

  // Transitions as they are often written: with or without the colon or full stop.
  TRANSITION_BARE: new Set([
    'CUT TO', 'CUT TO BLACK', 'FADE IN', 'FADE OUT', 'FADE TO', 'FADE TO BLACK', 'FINAL FADE OUT',
    'DISSOLVE', 'DISSOLVE TO', 'SMASH CUT', 'SMASH CUT TO', 'MATCH CUT', 'MATCH CUT TO',
    'JUMP CUT', 'JUMP CUT TO', 'FLASH CUT', 'FLASH CUT TO', 'WIPE TO', 'IRIS IN', 'IRIS OUT',
    'INTERCUT', 'BACK TO', 'TIME CUT', 'MORPH TO', 'BLACKOUT', 'SLAM TO BLACK', 'RESET TO',
    'QUICK CUT', 'HARD CUT TO', 'CROSSFADE TO'
  ]),

  // Words that describe the screen, not a person: a line that is only one of these ("DARKNESS", "BLACK") is the picture,
  // never a speaker, unless a person has said it is a character (a cast, a confirmed name) or it carries an extension.
  STAGE_WORDS: new Set([
    'BLACK', 'BLACKNESS', 'DARKNESS', 'PITCH BLACK', 'TOTAL DARKNESS', 'SILENCE', 'TOTAL SILENCE', 'STATIC', 'WHITE',
    'WHITENESS', 'NOTHING', 'NOTHINGNESS', 'VOID', 'EMPTINESS', 'FOG', 'MIST', 'SMOKE', 'RAIN', 'SNOW',
    'MONTAGE', 'END MONTAGE', 'END OF MONTAGE', 'SERIES OF SHOTS', 'END SERIES OF SHOTS', 'END FLASHBACK', 'BACK TO PRESENT',
    'BACK TO SCENE', 'TITLE CARD', 'TITLES', 'THE END', 'END CREDITS', 'BEGIN CREDITS', 'OPENING CREDITS',
  ]),

  CAMERA_ANGLES: new Set([
    'ANGLE ON', 'CLOSE UP', 'C.U.', 'ECU', 'XCU', 'MCU', 'POV', 'PAN TO',
    'TILT UP', 'TILT DOWN', 'ZOOM IN', 'ZOOM OUT', 'DOLLY IN', 'DOLLY OUT',
    'TRACKING SHOT', 'CRANE SHOT', 'AERIAL SHOT', 'INSERT', 'STOCK FOOTAGE',
    'SUPER:', 'TITLE CARD:', 'VFX:', 'SFX:', 'CHYRON:', 'CREDIT:',
    'THE CAMERA', 'WE SEE', 'REVEAL', 'PULL BACK', 'PUSH IN', 'WHIP PAN'
  ]),

  EXTENSIONS: new Set([
    "CONT'D", "V.O.", "O.S.", "O.C.", "OFF SCREEN", "VOICE OVER",
    "PRE-LAP", "INTO PHONE", "ON RADIO", "FILTERED", "ROBOTIC",
    "SUBTITLE", "ELECTRONIC", "THROUGH PHONE", "DISEMBODIED"
  ]),

  VERBS_MOVEMENT: new Set([
    'WALKS', 'RUNS', 'SPRINTS', 'DARTS', 'CLIMBS', 'CRAWLS', 'JUMPS', 'LEAPS',
    'FALLS', 'LANDS', 'STRIDES', 'PACES', 'MARCHES', 'RUSHES', 'BOLTS',
    'STUMBLES', 'TRIPS', 'SLIDES', 'DRIVES', 'RIDES', 'FLIES', 'SAILS'
  ]),

  VERBS_VIOLENT: new Set([
    'KILLS', 'SHOOTS', 'FIRES', 'STABS', 'PUNCHES', 'KICKS', 'SLAPS', 'HITS',
    'STRIKES', 'BASHES', 'SMASHES', 'CRUSHES', 'BREAKS', 'EXPLODES', 'BURNS',
    'SCREAMS', 'YELLS', 'SHOUTS', 'ATTACKS', 'LUNGES', 'GRABS', 'CHOKES'
  ]),

  VERBS_PASSIVE: new Set([
    'SITS', 'STANDS', 'WAITS', 'WATCHES', 'LOOKS', 'STARES', 'GLANCES',
    'PEERS', 'NOTICES', 'SPOTS', 'HEARS', 'LISTENS', 'SLEEPS', 'WAKES',
    'SIGHS', 'SMILES', 'FROWNS', 'NODS', 'SHAKES', 'SHRUGS'
  ]),

  VERBS_INTERACTION: new Set([
    'TOUCHES', 'HOLDS', 'CARRIES', 'PICKS', 'DROPS', 'THROWS', 'CATCHES',
    'GIVES', 'TAKES', 'HANDS', 'PULLS', 'PUSHES', 'OPENS', 'CLOSES',
    'LOCKS', 'UNLOCKS', 'KNOCKS', 'TYPES', 'WRITES', 'READS', 'EATS', 'DRINKS'
  ]),

  SOUNDS: new Set([
    'BOOM', 'CRASH', 'BANG', 'THUD', 'CLICK', 'RING', 'BEEP', 'BUZZ', 'WHIR',
    'ROAR', 'SCREECH', 'HOWL', 'BARK', 'MEOW', 'CHIRP', 'WHISTLE', 'HUM',
    'HISS', 'SIZZLE', 'POP', 'SNAP', 'CRACK', 'SPLAT', 'SQUISH', 'DRIP',
    'SPLASH', 'GURGLE', 'RUMBLE', 'THUNDER', 'SILENCE', 'QUIET', 'NOISE',
    'FOOTSTEPS', 'KNOCK', 'SLAM', 'SCREAM', 'EXPLOSION', 'GUNSHOT'
  ]),

  PROPS: new Set([
    'GUN', 'PISTOL', 'KNIFE', 'SWORD', 'PHONE', 'CELLPHONE', 'SMARTPHONE', 'LAPTOP',
    'COMPUTER', 'BRIEFCASE', 'SUITCASE', 'BAG', 'BACKPACK', 'WALLET', 'KEYS',
    'CUP', 'MUG', 'GLASS', 'BOTTLE', 'CIGARETTE', 'CIGAR', 'LIGHTER', 'WATCH',
    'RING', 'NECKLACE', 'PAPER', 'DOCUMENT', 'FILE', 'FOLDER', 'BOOK', 'MAGAZINE',
    'NEWSPAPER', 'PEN', 'PENCIL', 'FLASHLIGHT', 'TORCH', 'WEAPON', 'RIFLE'
  ]),

  WARDROBE: new Set([
    'SUIT', 'TUXEDO', 'DRESS', 'GOWN', 'SHIRT', 'T-SHIRT', 'JACKET', 'COAT',
    'TRENCHCOAT', 'SWEATER', 'HOODIE', 'JEANS', 'PANTS', 'TROUSERS', 'SHORTS',
    'SKIRT', 'HAT', 'CAP', 'HELMET', 'GLASSES', 'SUNGLASSES', 'SHOES', 'BOOTS',
    'SNEAKERS', 'HEELS', 'GLOVES', 'MASK', 'UNIFORM', 'ARMOR'
  ]),

  VEHICLES: new Set([
    'CAR', 'TRUCK', 'VAN', 'SUV', 'MOTORCYCLE', 'BIKE', 'BICYCLE', 'BUS',
    'TRAIN', 'SUBWAY', 'PLANE', 'AIRPLANE', 'HELICOPTER', 'JET', 'BOAT',
    'SHIP', 'YACHT', 'SPACESHIP', 'TAXI', 'CAB', 'AMBULANCE', 'POLICE CAR'
  ]),

  VFX: new Set([
    'EXPLOSION', 'FIRE', 'BLAST', 'SPARKS', 'SMOKE', 'HOLOGRAM', 'LASER',
    'BEAM', 'GLOW', 'MAGIC', 'BLOOD', 'WOUND', 'BULLET', 'SHATTER', 'CRASH'
  ])
};

/** What the rest of the suite knows about this script (lib/scriptos/context.ts). */
export interface ParseContext {
  /** Characters known to exist (cast by a person): a cue with one of these names is believed. */
  characters?: readonly string[];
  /** Names a person has said are NOT characters: a line with one of these names is never a cue. */
  rejectedNames?: readonly string[];
  /** Places known to exist (project_locations): a heading that names one is surer, and a line that is only one looks like a heading missing INT./EXT. (never changes where scenes begin). */
  places?: readonly string[];
  /** The previous saved draft of this script, read: a line that was in it is likely read the same way again (lib/scriptos/previous-draft.ts). */
  previousDraft?: PreviousDraft;
  /** Cues from the previous draft (line indices + names): a line that was a cue last time is likely still one. */
  previousDraftCues?: ReadonlyArray<{ line_index: number; name: string }>;
  /** Per-writer private memory (L6): confirmed names, rejected names, learned patterns. */
  writerMemory?: WriterMemory;
  /** Per-project line overrides (L6): a person's correction on specific lines. */
  lineOverrides?: ReadonlyArray<{ line_index: number; forced_type: string; line_text?: string | null }>;
  /**
   * What the rest of the suite knows (lib/scriptos/suite-priors.ts): the names a person put into it as characters (the cast,
   * the confirmed names, the character bible, the breakdown's Cast, the roles being cast), each with where it came from, and the
   * things the production named (props, wardrobe, vehicles ...): a line that is only a thing's name is evidence against a cue.
   * A rejected name is never believed from here, a believed name is never a thing, and a line override is fixed before any of it.
   */
  suite?: SuitePriors;
}

/** Per-writer private memory (L6 of the deep-brain plan). */
export interface WriterMemory {
  /** Names this writer has confirmed as characters (across projects). */
  confirmedNames: readonly string[];
  /** Names this writer has rejected as non-characters. */
  rejectedNames: readonly string[];
  /** Title-case cues this writer uses (e.g., "Maya" not "MAYA"). */
  titleCaseCues: readonly string[];
  /** Colon cues this writer uses (e.g., "MARCUS:"). */
  colonCues: readonly string[];
  /** Extensions this writer uses. */
  extensions: readonly string[];
  /** Transition patterns this writer uses. */
  transitionPatterns: readonly string[];
}

export interface ParseOptions {
  /** Use the whole-document decoder (default: DECODER_DEFAULT). */
  decoder?: boolean;
  context?: ParseContext;
}
export const DECODER_DEFAULT = true;

/** A place's comparable form: capitals, letters and digits, single spaces ("Maya's Apartment" and "MAYAS APARTMENT" are one place). */
export const placeKey = (name: string): string => name.toUpperCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export type { ScriptFormat } from '@/lib/formats/script-formats';
import type { ScriptFormat } from '@/lib/formats/script-formats';

/**
 * A line that reads as someone speaking rather than narration: a parenthetical, a question or an exclamation, a quote, or
 * a first or second person word. Narration under an insert ("It sits open on the bed, empty.") has none of these; plain
 * speech without them ("Beep.") is missed, which only means a talking prop written two ways is not merged on that line.
 */
function speechLike(line: string): boolean {
  const t = line.trim();
  if (!t) return false;
  if (t.startsWith('(') || /[?!"“”]/.test(t)) return true;
  return /\b(?:I|I'm|I've|I'll|I'd|me|my|mine|we|we're|us|our|you|you're|your|yours)\b/i.test(t.replace(/’/g, "'"));
}

/** The words that open a section of a video script. */
/** The words that open a part of a game script. */
const GAME_SECTION = /^(ACT|LEVEL|MISSION|QUEST|CHAPTER|SCENE|AREA|HUB|CUTSCENE|ENCOUNTER|NODE)\b/i;
// A song's parts, the lyrics reader's sections: "[Verse 1]", "Chorus:", "PRE-CHORUS", "[Bridge – half time]".
const LYRIC_PART = /^\[?\s*(?:intro|verse|pre-?chorus|chorus|post-?chorus|bridge|hook|refrain|outro|interlude|breakdown|drop|instrumental|solo|tag|coda|middle 8)\b[^\]\n]{0,30}\]?\s*:?$/i;
// A line of chords over the words ("C  G/B  Am7  Fmaj7"): every token is a chord, so it is the chart, not a sung line.
const CHORD = /^[A-G](?:#|b)?(?:m|maj|min|dim|aug|sus|add|M)?\d{0,2}(?:sus\d|add\d{1,2})?(?:\/[A-G](?:#|b)?)?$/;

const VIDEO_SECTION = /^(HOOK|COLD OPEN|TEASER|INTRO|INTRODUCTION|SPONSOR|AD READ|CHAPTER|SECTION|PART|RECAP|OUTRO|CTA|CALL TO ACTION|END SCREEN)\b/i;

export class ScriptParser {
  private rawLines: string[];
  private characterStats: Map<string, number>;
  private elements: Record<string, Set<string>>;
  private lines: ScriptLine[];
  private format: ScriptFormat;

  private learnedNames: Set<string>;
  /** The learned names a person vouches for (not the previous draft's own read): a stage word in here is a character. */
  private vouchedNames: Set<string> = new Set();
  /** Names this script writes as plain title-case head lines ("Maya") rather than in capitals, found by preScanTitleCaseCues. */
  private titleCaseCues: Set<string> = new Set();

  /*
   * Per-scene state reset
   *
   * These fields carry state from one line to the next while parse() walks the text.
   * When a line is classified as a slug (scene heading), parse() does:
   *
   *   sceneIndex++              -> -1 before the first slug, then 0, 1, 2…
   *   lastSpeaker = null        -> the first cue of the new scene is never "(CONT'D)",
   *                                even if the same character spoke last in the scene
   *                                before. isContinued needs a non-null lastSpeaker.
   *   insideDialogueBlock=false -> the slug ends any open speech, so the next cue is
   *                                not read as a continuation of one.
   *   requestDual = false       -> a dangling caret (`^` or `NAME ^`) cannot pair a
   *                                speech in the old scene with one in the new scene.
   *
   * The same two flags are also cleared, without touching lastSpeaker, by a blank line
   * (insideDialogueBlock + requestDual) and by action, transition or centered text
   * (same two). So within a scene, "same speaker again after a break" is still
   * detected as CONT'D; only a slug forgets the speaker.
   *
   * insideBoneyard is deliberately NOT reset by a slug: a boneyard block swallows every
   * line until its closing marker (the slug inside it is typed 'boneyard' and never reaches this
   * branch), and it is source-only commentary, not scene state.
   */
  private sceneIndex: number = -1;
  /** Cleaned name of the last cue in the current scene; null at the start of each scene. */
  private lastSpeaker: string | null = null;
  /** True from a cue until a blank line, action, transition or slug. */
  private insideDialogueBlock: boolean = false;
  private insideBoneyard: boolean = false;
  /** A caret asked for the next speech to be dual; cleared on blank line, action, transition or slug. */
  private requestDual: boolean = false;

  /** Label the whole script at once (lib/scriptos/decode.ts) instead of line by line. */
  private useDecoder: boolean;
  private rejectedNames: Set<string>;
  private writerMemory?: WriterMemory;
  private lineOverrides?: ReadonlyArray<{ line_index: number; forced_type: string }>;
  private previousDraftCues?: ReadonlyArray<{ line_index: number; name: string }>;
  /** For each raw line, what it was read as in the previous draft (undefined: not in it, or no previous draft). */
  private priorAt: Array<PriorType | undefined> = [];
  /** The project's known places, as comparable keys. */
  private placeKeys: Set<string> = new Set();
  /** True when no blank line separates anything in the text (worked out when first asked). */
  private blankFree?: boolean;
  /** For each name the suite vouches for (suite-priors.ts), the sources as an explanation says them. */
  private personSources: Map<string, string[]> = new Map();
  // Names only the suite introduced (a bible full name, a breakdown cast element, a casting role): believed when cued, but not listed as this script's characters when they never speak in it.
  private suiteOnlyNames: Set<string> = new Set();
  /** The things the production named (a breakdown element in an object category), by name: the category's label. */
  private thingOf: Map<string, string> = new Map();
  /**
   * Things only the reader's own other projects file as things (suite-priors.ts `remembered`), by name: the category's label. A weaker
   * prior kept apart from `thingOf`: it never changes a reading (the decoder never sees it), so the scene index is the same whoever
   * syncs it; it only makes a cue doubtful, so the review asks.
   */
  private rememberedThingOf: Map<string, string> = new Map();
  /** Things the script has speak so often that its own evidence outweighs the prior: the category and how many heads. */
  private outweighedThings: Map<string, { category: string; heads: number }> = new Map();

  constructor(text: string, format: ScriptFormat = 'screenplay', learnedNames: Set<string> = new Set(), options: ParseOptions = {}) {
    this.useDecoder = options.decoder ?? DECODER_DEFAULT;
    this.rawLines = text ? text.split(/\r?\n/) : [];
    this.format = format;
    this.writerMemory = options.context?.writerMemory;
    this.lineOverrides = anchorOverrides(this.rawLines, options.context?.lineOverrides);
    this.previousDraftCues = options.context?.previousDraftCues;
    this.priorAt = alignPreviousDraft(this.rawLines, options.context?.previousDraft);
    this.placeKeys = new Set((options.context?.places ?? []).map(placeKey).filter(Boolean));
    // Names from the project are matched however they were typed; a cue is read in capitals.
    const upper = (names: readonly string[] | undefined) => (names ?? []).map((n) => n.trim().toUpperCase());
    this.rejectedNames = new Set(upper(options.context?.rejectedNames).map((n) => this.clean(n)).filter(Boolean));
    // Add writer's rejected names to the rejected set
    if (this.writerMemory?.rejectedNames) {
      for (const n of this.writerMemory.rejectedNames) this.rejectedNames.add(this.clean(n).toUpperCase());
    }
    this.learnedNames = new Set([...learnedNames, ...upper(options.context?.characters)].filter((n) => !this.rejectedNames.has(this.clean(n))));
    // Add writer's confirmed names to learned names
    if (this.writerMemory?.confirmedNames) {
      for (const n of this.writerMemory.confirmedNames) this.learnedNames.add(this.clean(n).toUpperCase());
    }
    // Names a person vouches for (passed in, cast, or confirmed), before the previous draft's own read joins them.
    this.vouchedNames = new Set(this.learnedNames);
    // Add previous draft cues to learned names
    if (this.previousDraftCues) {
      for (const cue of this.previousDraftCues) this.learnedNames.add(this.clean(cue.name).toUpperCase());
    }
    // The suite's priors. A person's word stands above them: a rejected name is not believed from the suite, and a name
    // believed from anywhere is never a thing (suite-priors.ts withSuitePriors already applies both; this keeps it true
    // for a context built another way).
    const suite = options.context?.suite;
    for (const person of suite?.people ?? []) {
      const key = this.clean(person.name).toUpperCase();
      if (!key || this.rejectedNames.has(key)) continue;
      this.learnedNames.add(key);
      const said = person.aliasOf ? `${PERSON_SOURCE_LABEL[person.source]} (the full name of ${person.aliasOf})` : PERSON_SOURCE_LABEL[person.source];
      const was = this.personSources.get(key) ?? [];
      if (!was.includes(said)) this.personSources.set(key, [...was, said]);
    }
    // Which of those names only the suite introduced: every source is the bible, the breakdown or a casting shortlist (a real casting, a
    // confirmed name or the previous draft's cue makes a name the script's own, as before). They are believed when cued, never listed unspoken.
    const real = new Set<string>([...(this.previousDraftCues ?? []).map((c) => this.clean(c.name).toUpperCase())]);
    for (const person of suite?.people ?? []) if (person.source === 'cast' || person.source === 'confirmed') real.add(this.clean(person.name).toUpperCase());
    for (const key of this.personSources.keys()) if (!real.has(key)) this.suiteOnlyNames.add(key);
    for (const thing of suite?.things ?? []) {
      const key = this.clean(thing.name).toUpperCase();
      if (!key || this.learnedNames.has(key) || this.personSources.has(key)) continue;
      if (thing.remembered) this.rememberedThingOf.set(key, thing.category);
      else this.thingOf.set(key, thing.category);
    }
    // This project's own breakdown wins a name both name.
    for (const key of this.thingOf.keys()) this.rememberedThingOf.delete(key);
    this.characterStats = new Map();
    this.elements = {
      'PROPS': new Set(),
      'WARDROBE': new Set(),
      'VEHICLES': new Set(),
      'VFX': new Set(),
      'SFX': new Set()
    };
    this.lines = [];
  }

  private usesScreenplayGrammar(): boolean {
    return this.format === 'screenplay' || this.format === 'teleplay' || this.format === 'stage-play';
  }

  /** Has cased letters (in any alphabet) and none of them lower-case. Uncased scripts never are: see looksLikeUncasedName. */
  private isCaps(text: string): boolean {
    const hasCase = [...text].some((c) => c !== c.toLowerCase() || c !== c.toUpperCase());
    return hasCase && text === text.toUpperCase();
  }

  /**
   * What a cue looks like in a script with no capitals (CJK, Arabic, Hebrew…): a short,
   * unpunctuated line after a blank line, with a line directly under it.
   */
  private looksLikeUncasedName(text: string, prevBlank: boolean, next: string): boolean {
    if (!prevBlank || !next) return false;
    if (text.length < 1 || text.length > THRESHOLDS.uncasedCueMaxLength.value) return false;
    if (!/\p{L}/u.test(text) || /[A-Za-z]/.test(text)) return false;
    if ([...text].some((c) => c !== c.toLowerCase() || c !== c.toUpperCase())) return false;
    return !/[。.!?！？…,，、:;]$/u.test(text) && !/^[(\[]/.test(text);
  }

  /** Is this line a transition, with or without its colon or full stop? */
  /** Transitions this script writes in its own words ("LAP DISSOLVE"), found by preScanOwnTransitions: its document profile. */
  private ownTransitions = new Set<string>();

  private isTransitionText(upper: string): boolean {
    if (this.ownTransitions.size && this.ownTransitions.has(upper.trim())) return true;
    const bare = upper.replace(/[:.]+$/, '').trim();
    return KNOWLEDGE.TRANSITIONS.has(upper) || KNOWLEDGE.TRANSITIONS.has(upper.replace(/:$/, '')) || KNOWLEDGE.TRANSITION_BARE.has(bare) || TRANSITION_TO_COLOUR.test(bare);
  }

  private clean(text: string): string {
    return text
      .replace(/\s*\(.*?\)\s*/g, ' ')
      .replace(/^\^/, '')
      .replace(/[^\p{L}\p{N}\s'’\-.#]/gu, '')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^\.+|\.+$/g, '')
      .trim();
  }

  /** Headings this script writes without INT./EXT. ("KITCHEN - NIGHT"), found by preScanBareHeadings: its document profile. */
  private bareHeadings = new Set<string>();

  private isSceneHeading(text: string): boolean {
    if (this.bareHeadings.size && this.bareHeadings.has(text.trim())) return true;
    const m = /^\s*(?:\d+[A-Z]?\.?\s+)?(INTERIOR|EXTERIOR|INT\.?\/EXT\.?|EXT\.?\/INT\.?|INT|EXT|EST|I\/E|E\/I)\b/i.exec(text);
    if (!m) return false;
    // "INT." / "EXT." / "I/E" are headings on sight. A bare word ("Interior lights flicker on.")
    // is one only if the line also looks like a heading: a dash before the time, or all capitals.
    if (text.slice(m[0].length).startsWith('.') || m[1].includes('/') || m[1].includes('.')) return true;
    return /\s[-–—]\s/.test(text) || this.isCaps(text.trim());
  }

  public parse(): ParseResult {
    this.lines = [];
    if (this.usesScreenplayGrammar()) {
      this.preScanCharacters();
      this.preScanBareHeadings();
      this.preScanOwnTransitions();
      this.preScanTitleCaseCues();
    } else if (this.format === 'podcast' || this.format === 'video-script' || this.format === 'game-script') {
      this.preScanSpeakers();
    }

    const titleLines = this.titlePageLines();
    const decoded = this.useDecoder && this.usesScreenplayGrammar() ? this.decode(titleLines) : null;
    const forcedAt = new Map((this.lineOverrides ?? []).map((o) => [o.line_index, o.forced_type]));

    for (let i = 0; i < this.rawLines.length; i++) {
      const raw = this.rawLines[i];
      const trim = raw.trim();

      if (!trim) {
        this.lines.push(this.line(i, '', 'empty', 100));
        this.insideDialogueBlock = false;
        this.requestDual = false;
        continue;
      }

      // Fountain title page: `Key: value` lines (and their indented continuations)
      // at the very top, up to the first blank line.
      if (titleLines.has(i)) {
        this.lines.push(this.line(i, raw, 'title', 100, ['Fountain title page']));
        continue;
      }

      // Fountain boneyard `/* ... */` is source-only commentary. Keep the lines
      // (lossless round-trip) but type them 'boneyard' so the renderer/export
      // drops them and structure never reads them as screenplay.
      if (this.insideBoneyard || trim.startsWith('/*')) {
        const closes = trim.endsWith('*/');
        this.lines.push(this.line(i, raw, 'boneyard', 100, [this.insideBoneyard ? 'Boneyard contents' : 'Boneyard block']));
        this.insideBoneyard = this.insideBoneyard ? !closes : !trim.includes('*/');
        continue;
      }

      // Dual-dialogue caret. Mark the block above and the next one as dual, and
      // keep the marker itself (type 'dual') for lossless round-trip.
      if (trim === '^') {
        this.markPreviousDual();
        this.requestDual = true;
        this.lines.push(this.line(i, raw, 'dual', 100, ['Dual dialogue caret']));
        continue;
      }

      const context = {
        prev: this.lines[this.lines.length - 1],
        prev2: this.lines[this.lines.length - 2],
        next: this.rawLines[i + 1]?.trim() || '',
        lastSpeaker: this.lastSpeaker
      };

      const forced = this.preClassify(trim);
      let analysis: ReturnType<typeof this.analyzeLine>;
      if (forced) {
        analysis = forced;
      } else if (i < THRESHOLDS.titlePageScanLines.value && this.isTitlePageContent(trim)) {
        analysis = { type: 'title', confidence: THRESHOLDS.titlePageKeywordConfidence.value, scores: this.emptyScores(), reasoning: ['Title page keyword detected'], meta: {} };
      } else {
        analysis = this.usesScreenplayGrammar()
          ? this.analyzeLine(trim, context)
          : this.analyzeNonScreenplayLine(trim, context);
        const decided = decoded?.states[i];
        if (decided) {
          this.applyDecision(analysis, decided, decoded!.confidence[i], trim, decoded!.alternatives[i]);
          this.explainFromContext(analysis, this.priorAt[i], trim, i);
        }
      }

      // "Force type": the person's word is the line's type. The decoder already let it steer the lines around it; this is
      // what makes it true on the line itself (the speaker state below then follows the forced type, not the guess).
      const forcedType = forcedAt.get(i);
      if (forcedType !== undefined && forcedType !== analysis.type) {
        const was = analysis.type;
        analysis.type = forcedType as LineType;
        analysis.confidence = 100;
        analysis.reasoning = [...analysis.reasoning, `Forced to ${forcedType} by the writer (was ${was})`];
        analysis.meta = { ...analysis.meta, characterName: forcedType === 'character' ? (analysis.meta?.characterName || this.clean(trim)) : undefined };
      } else if (forcedType !== undefined) {
        analysis.confidence = 100;
      }

      if (analysis.type === 'slug') {
        // A slug starts a new scene, so every piece of per-speech state is cleared
        // (see "Per-scene state reset" above the field declarations). Nothing about
        // who spoke, or whether a dual-dialogue pair is open, may leak across the cut.
        this.sceneIndex++;
        this.lastSpeaker = null;
        this.insideDialogueBlock = false;
        this.requestDual = false;
      } else if (analysis.type === 'character') {
        const charName = analysis.meta?.characterName || trim;

        // Fountain writes dual dialogue as a caret AFTER the second speaker's name
        // ("STEEL ^"): the speech before it, and this one, are shown side by side.
        const trailingCaret = /\s\^\s*$/.test(trim);
        if (trailingCaret) { this.markPreviousSpeechDual(); this.requestDual = true; }
        const isDual = trim.startsWith('^') || trailingCaret || this.requestDual;

        const isContinued = this.lastSpeaker !== null &&
          this.clean(charName) === this.lastSpeaker &&
          !this.insideDialogueBlock;

        analysis.meta = {
          ...analysis.meta,
          isDualDialogue: isDual,
          characterName: charName.replace(/^\^/, '').trim(),
        };

        if (isContinued && !charName.includes("CONT'D") && !charName.includes("(CONT'D)")) {
          analysis.meta.isContinued = true;
        }

        this.lastSpeaker = this.clean(analysis.meta.characterName || charName);
        this.insideDialogueBlock = true;
      } else if (analysis.type === 'action' || analysis.type === 'transition' || analysis.type === 'centered') {
        this.insideDialogueBlock = false;
        this.requestDual = false;
      }

      if (this.requestDual && (analysis.type === 'dialogue' || analysis.type === 'parenthetical')) {
        analysis.meta = { ...analysis.meta, isDualDialogue: true };
      }

      this.lines.push({
        id: this.generateId(),
        index: i,
        text: raw,
        type: analysis.type,
        confidence: analysis.confidence,
        scores: analysis.scores,
        reasoning: analysis.reasoning.join('; '),
        meta: analysis.meta || {}
      });
    }

    const scenes = this.extractScenes(this.lines);
    const characters = this.getCharacters();

    const extractedElements: Record<string, string[]> = {};
    for (const [key, set] of Object.entries(this.elements)) {
      if (set.size > 0) {
        extractedElements[key] = Array.from(set);
      }
    }

    return { lines: this.lines, scenes, characters, elements: extractedElements };
  }

  private preScanCharacters() {
    // Heads of speech per thing (the bare element, so 'THE ROBOT' and 'ROBOT' count together), with each spelling's own count.
    const thingHeads = new Map<string, { heads: number; variants: Map<string, number> }>();
    // Per thing (the bare element), each spelling's heads whose next line reads as speech, not narration (see speechLike).
    const spokenSpellings = new Map<string, Map<string, number>>();

    this.learnedNames.forEach(name => {
      const cleanName = this.clean(name);
      if (this.isStageWord(cleanName)) return; // only the previous draft's read: not evidence of a person
      if (cleanName && !this.characterStats.has(cleanName)) this.characterStats.set(cleanName, 1);
    });
    this.rawLines.forEach((line, idx) => {
      const trim = line.trim();
      const prevBlank = idx === 0 || !this.rawLines[idx - 1].trim();
      const nextRaw = (this.rawLines[idx + 1] || '').trim();
      if (!(this.isCaps(trim) || this.looksLikeUncasedName(trim, prevBlank, nextRaw)) || trim.length < 1 || trim.length >= THRESHOLDS.prescanCueMaxLength.value) return;
      const cleanName = this.clean(trim);
      if (this.rejectedNames.has(cleanName)) return;
      const words = cleanName.split(' ').filter(Boolean);
      const thing = this.thingOf.size > 0 ? this.thingKey(cleanName) : null;

      if (words.length === 0 || words.length > THRESHOLDS.prescanCueMaxWords.value) return;
      if ((cleanName.match(/\p{L}/gu) ?? []).length < 1) return;
      if (this.isSceneHeading(trim)) return;
      if (KNOWLEDGE.SCENE_PREFIXES.has(cleanName) || this.isTransitionText(cleanName) || KNOWLEDGE.CAMERA_ANGLES.has(cleanName) || KNOWLEDGE.TIME_OF_DAY.has(cleanName)) return;
      if (this.isStageWord(cleanName)) return;
      const next = (this.rawLines[idx + 1] || '').trim();
      const followedBySpeech = next.length > 0 && (next.startsWith('(') || !this.isCaps(next));
      if (!followedBySpeech) return;
      // A thing the production named is not counted as a speaker on its own shape: it heads speech too seldom to be one
      // unless the script keeps making it speak (counted here, and decided below).
      if (thing) {
        // Counted per spelling here: merging every head of 'THE ROBOT' and 'ROBOT' (tried, 2026-11-28) let objects named several ways reach the
        // threshold together and read as speakers, and the corpus ratchet (corpus/suite.test.ts) fell below its floor on all three styles. The
        // spellings are merged below only over lines that read as speech.
        const entry = thingHeads.get(cleanName) ?? { heads: 0, variants: new Map<string, number>() };
        entry.heads += 1;
        entry.variants.set(cleanName, (entry.variants.get(cleanName) ?? 0) + 1);
        thingHeads.set(cleanName, entry);
        if (speechLike(next)) {
          const spellings = spokenSpellings.get(thing) ?? new Map<string, number>();
          spellings.set(cleanName, (spellings.get(cleanName) ?? 0) + 1);
          spokenSpellings.set(thing, spellings);
        }
        return;
      }
      this.characterStats.set(cleanName, (this.characterStats.get(cleanName) || 0) + 1);
    });
    // The script's own evidence outweighs the prior when it has the "thing" head speech again and again (a character named
    // after an object, a talking animal in the Vehicles & animals list): it is a cue, and the reading says the two disagree.
    for (const [thing, { heads, variants }] of thingHeads) {
      if (heads < THRESHOLDS.suiteThingOutweighedHeads.value) continue;
      for (const [name, count] of variants) {
        this.outweighedThings.set(name.toUpperCase(), { category: this.thingOf.get(thing) ?? '', heads });
        this.characterStats.set(name, count);
      }
    }
    // A talking prop written two ways ('THE ROBOT' and 'ROBOT') counts as one when every spelling heads lines that read as
    // speech: merging every head (tried 2026-11-28) let inserts on an object written two ways reach the threshold over plain
    // narration ("It sits open on the bed."), so only heads over a spoken line count together here (BACKLOG 3.21).
    for (const [thing, spellings] of spokenSpellings) {
      if (spellings.size < 2) continue;
      const spoken = Array.from(spellings.values()).reduce((n, c) => n + c, 0);
      if (spoken < THRESHOLDS.suiteThingOutweighedHeads.value) continue;
      for (const name of spellings.keys()) {
        if (this.outweighedThings.has(name.toUpperCase())) continue;
        const heads = thingHeads.get(name)?.heads ?? 0;
        this.outweighedThings.set(name.toUpperCase(), { category: this.thingOf.get(thing) ?? '', heads: spoken });
        this.characterStats.set(name, heads);
      }
    }
    for (const name of this.outweighedThings.keys()) { const thing = this.thingKey(name); if (thing) this.thingOf.delete(thing); }
  }

  /**
   * How THIS script writes its cues (the document profile, L3): some scripts, especially ones pasted from the web
   * or written in a hurry, write a speaker as plain title case ("Maya") on a line of its own above the speech
   * instead of in capitals. A person sees at once that they are cues because the same short name heads block
   * after block. This is that inference: a short, unpunctuated, title-case line that follows a blank line and has
   * a line of speech under it, and that RECURS. A one-off is not enough (a lone "Silence" is just a word); a name
   * that is also seen between two recurring ones (a two-person exchange) is.
   */
  /**
   * A script whose headings are "PLACE - TIME" with no INT./EXT. (a profile fact, like the title-case cues): when the
   * script has no prefixed heading at all, a shouted line of a place, a dash and a time of day, after a blank line, that recurs, is a scene heading. A script that uses INT./EXT. anywhere is read as before.
   */
  private preScanBareHeadings() {
    this.bareHeadings = new Set();
    if (this.rawLines.some(l => this.isSceneHeading(l.trim()))) return;
    const found: string[] = [];
    this.rawLines.forEach((line, idx) => {
      const trim = line.trim();
      if (!trim || trim.length > THRESHOLDS.bareHeadingMaxLength.value || !this.isCaps(trim) || /[.!?:]$/.test(trim)) return;
      const m = /^(.+?)\s[-–—]\s(.+)$/.exec(trim);
      if (!m || !KNOWLEDGE.TIME_OF_DAY.has(m[2].trim().toUpperCase())) return;
      if (idx > 0 && this.rawLines[idx - 1].trim()) return;
      if (idx === this.rawLines.length - 1) return;
      found.push(trim);
    });
    if (found.length >= THRESHOLDS.bareHeadingMinCount.value) this.bareHeadings = new Set(found);
  }

  /**
   * A script's own transition words: a speaker never stands directly before a scene heading, so a short shouted line,
   * alone between blank lines, with a scene heading next, that says the same words at least three times is a
   * transition this script writes its own way ("LAP DISSOLVE"). Words the reader already knows as something else
   * (a heading, a time of day, a camera angle) are left alone.
   */
  private preScanOwnTransitions() {
    this.ownTransitions = new Set();
    const count = new Map<string, number>();
    this.rawLines.forEach((line, idx) => {
      const trim = line.trim();
      if (!trim || trim.length > THRESHOLDS.ownTransitionMaxLength.value || !this.isCaps(trim) || /[^\p{L}\p{N} :.'’-]/u.test(trim) || trim.split(/\s+/).length > THRESHOLDS.ownTransitionMaxWords.value) return;
      if (idx > 0 && this.rawLines[idx - 1].trim()) return;
      if ((this.rawLines[idx + 1] || '').trim()) return;
      const next = (this.rawLines[idx + 2] || '').trim();
      if (!next || !this.isSceneHeading(next)) return;
      const upper = trim.toUpperCase();
      if (this.isSceneHeading(trim) || KNOWLEDGE.TIME_OF_DAY.has(upper.replace(/[:.]+$/, '')) || KNOWLEDGE.CAMERA_ANGLES.has(upper) || KNOWLEDGE.SCENE_PREFIXES.has(upper)) return;
      count.set(upper, (count.get(upper) ?? 0) + 1);
    });
    for (const [upper, n] of count) if (n >= THRESHOLDS.ownTransitionMinCount.value) this.ownTransitions.add(upper);
  }

  private preScanTitleCaseCues() {
    if (!this.usesScreenplayGrammar()) return;
    const shape = /^\p{Lu}[\p{L}'’\-.]*(?: \p{Lu}[\p{L}'’\-.]*){0,2}(?: \d+)?$/u;
    type Head = { idx: number; name: string };
    const heads: Head[] = [];
    this.rawLines.forEach((line, idx) => {
      const trim = line.trim();
      if (!trim || trim.length > THRESHOLDS.titleCaseCueMaxLength.value || !shape.test(trim) || this.isCaps(trim)) return;
      if (idx > 0 && this.rawLines[idx - 1].trim()) return; // a head line follows a blank line (or the start)
      const next = (this.rawLines[idx + 1] || '').trim();
      if (!next || this.isSceneHeading(next)) return;
      const name = this.clean(trim).toUpperCase();
      if (!name || /[.!?]$/.test(trim) || this.rejectedNames.has(name) || this.thingKey(name) !== null) return;
      if (KNOWLEDGE.SCENE_PREFIXES.has(name) || this.isTransitionText(name) || KNOWLEDGE.CAMERA_ANGLES.has(name) || KNOWLEDGE.TIME_OF_DAY.has(name)) return;
      // What is under it reads like speech (a sentence, or a parenthetical), not another bare label.
      if (!(next.startsWith('(') || /[\p{Ll}]/u.test(next) || /[.!?…,]$/.test(next))) return; // shouted speech ends like a sentence
      heads.push({ idx, name });
    });

    const count = new Map<string, number>();
    for (const h of heads) count.set(h.name, (count.get(h.name) ?? 0) + 1);
    const accepted = new Set([...count].filter(([, n]) => n >= THRESHOLDS.titleCaseCueMinHeads.value).map(([name]) => name));
    if (accepted.size === 0) return;

    // A name that appears once, directly between two heads that recur, is the other half of an exchange.
    for (let i = 1; i < heads.length - 1; i++) {
      const h = heads[i];
      if (!accepted.has(h.name) && accepted.has(heads[i - 1].name) && accepted.has(heads[i + 1].name)) accepted.add(h.name);
    }
    for (const name of accepted) {
      this.titleCaseCues.add(name);
      this.characterStats.set(name, (this.characterStats.get(name) ?? 0) + (count.get(name) ?? 1));
    }
  }

  private preScanSpeakers() {
    this.rawLines.forEach(line => {
      const trimmed = line.trim();
      // "CHAPTER 1: THE FRAME" in a video script is a section, not a speaker.
      if (this.format === 'video-script' && VIDEO_SECTION.test(trimmed)) return;
      if (this.format === 'game-script' && GAME_SECTION.test(trimmed)) return;
      if (this.format === 'game-script' && (/^(?:CHOICE|OPTION|PLAYER CHOICE)\s*\d*\s*[:.\-]\s*\S/i.test(trimmed) || /^[*+]\s+\S/.test(trimmed))) {
        this.characterStats.set('PLAYER', (this.characterStats.get('PLAYER') || 0) + 1);
        return;
      }
      const match = speakerLine(trimmed);
      if (match) {
        const name = match.name.toUpperCase();
        this.characterStats.set(name, (this.characterStats.get(name) || 0) + 1);
      }
    });
  }

  private analyzeNonScreenplayLine(text: string, context: any): {
    type: LineType, confidence: number, scores: any, reasoning: string[], meta?: any
  } {
    const reasoning: string[] = [];
    const scores = this.emptyScores();

    if (this.format === 'podcast') {

      if (/^[\[(].*[\])]$/.test(text)) {
        reasoning.push('Bracketed production cue');
        return { type: 'parenthetical', confidence: THRESHOLDS.podcastBracketCueConfidence.value, scores, reasoning, meta: {} };
      }

      const speakerMatch = speakerLine(text);
      if (speakerMatch) {
        reasoning.push('Speaker-tagged line');
        return {
          type: 'dialogue', confidence: THRESHOLDS.podcastSpeakerConfidence.value, scores, reasoning,
          meta: { characterName: speakerMatch.name.toUpperCase(), ...(speakerMatch.tag ? { speakerTag: speakerMatch.tag, speech: speakerMatch.speech } : {}) }
        };
      }

      if (/^(EPISODE|SEGMENT|INTRO|OUTRO|BREAK|COLD OPEN)\b/i.test(text) || (this.isCaps(text) && text.length < THRESHOLDS.capsSlugMaxLength.value)) {
        reasoning.push('Segment header');
        return { type: 'slug', confidence: THRESHOLDS.podcastSegmentConfidence.value, scores, reasoning, meta: { sceneNumber: this.extractSceneNumber(text) } };
      }
      reasoning.push('Show-note / aside');
      return { type: 'action', confidence: THRESHOLDS.podcastAsideConfidence.value, scores, reasoning, meta: {} };
    }

    if (this.format === 'video-script') {
      // A video script (YouTube and its kin): sections are the "scenes", [bracketed] lines are what the viewer sees, and the
      // spoken words are the dialogue, with or without a speaker.
      if (/^\[[^\]]+\]$/.test(text)) {
        reasoning.push('On-screen cue (B-roll, graphic, caption)');
        return { type: 'shot', confidence: THRESHOLDS.videoOnScreenCueConfidence.value, scores, reasoning, meta: {} };
      }
      if (/^\([^)]+\)$/.test(text)) {
        reasoning.push('Delivery note');
        return { type: 'parenthetical', confidence: THRESHOLDS.videoDeliveryNoteConfidence.value, scores, reasoning, meta: {} };
      }
      if (/^\d{1,2}:\d{2}(:\d{2})?\s*[-–—]/.test(text) || VIDEO_SECTION.test(text)) {
        reasoning.push('Section marker');
        return { type: 'slug', confidence: THRESHOLDS.videoSectionMarkerConfidence.value, scores, reasoning, meta: { sceneNumber: this.extractSceneNumber(text) } };
      }
      const speaker = speakerLine(text);
      if (speaker) {
        reasoning.push('Speaker-tagged line');
        return { type: 'dialogue', confidence: THRESHOLDS.videoSpeakerConfidence.value, scores, reasoning, meta: { characterName: speaker.name.toUpperCase(), ...(speaker.tag ? { speakerTag: speaker.tag, speech: speaker.speech } : {}) } };
      }
      if (this.isCaps(text) && text.length < THRESHOLDS.capsSlugMaxLength.value) {
        reasoning.push('Section header');
        return { type: 'slug', confidence: THRESHOLDS.videoSectionHeaderConfidence.value, scores, reasoning, meta: { sceneNumber: this.extractSceneNumber(text) } };
      }
      reasoning.push('Spoken line');
      return { type: 'dialogue', confidence: THRESHOLDS.videoSpokenLineConfidence.value, scores, reasoning, meta: {} };
    }

    if (this.format === 'game-script') {
      // An interactive / game script: parts (acts, levels, quests, nodes) are the "scenes"; a player's choice is a line the
      // player speaks; `-> label` sends the story somewhere; [IF flag] / [SET flag] are logic; other [bracketed] lines are cues.
      if (/^->\s*\S/.test(text)) {
        reasoning.push('Jump to another node');
        return { type: 'transition', confidence: THRESHOLDS.gameJumpConfidence.value, scores, reasoning, meta: { text } };
      }
      if (/^\[(IF|ELSE|SET|ADD|REMOVE|CHECK|REQUIRE|GIVE|TAKE)\b[^\]]*\]$/i.test(text)) {
        reasoning.push('Logic: a condition or a state change');
        return { type: 'parenthetical', confidence: THRESHOLDS.gameLogicConfidence.value, scores, reasoning, meta: {} };
      }
      if (/^\[[^\]]+\]$/.test(text)) {
        reasoning.push('Cue (camera, sound, animation)');
        return { type: 'shot', confidence: THRESHOLDS.gameCueConfidence.value, scores, reasoning, meta: {} };
      }
      const choice = text.match(/^(?:CHOICE|OPTION|PLAYER CHOICE)\s*\d*\s*[:.\-]\s*(.+)$/i) || text.match(/^[*+]\s+(.+)$/);
      if (choice) {
        reasoning.push('A choice the player can make');
        return { type: 'dialogue', confidence: THRESHOLDS.gameChoiceConfidence.value, scores, reasoning, meta: { characterName: 'PLAYER' } };
      }
      if (/^\d{1,3}[.)]\s+\S/.test(text) === false && GAME_SECTION.test(text)) {
        reasoning.push('Part of the game');
        return { type: 'slug', confidence: THRESHOLDS.gamePartConfidence.value, scores, reasoning, meta: { sceneNumber: this.extractSceneNumber(text) } };
      }
      const speaker = speakerLine(text);
      if (speaker) {
        reasoning.push('Speaker-tagged line');
        return { type: 'dialogue', confidence: THRESHOLDS.gameSpeakerConfidence.value, scores, reasoning, meta: { characterName: speaker.name.toUpperCase(), ...(speaker.tag ? { speakerTag: speaker.tag, speech: speaker.speech } : {}) } };
      }
      if (this.isCaps(text) && text.length < THRESHOLDS.capsSlugMaxLength.value) {
        reasoning.push('Part header');
        return { type: 'slug', confidence: THRESHOLDS.gamePartHeaderConfidence.value, scores, reasoning, meta: { sceneNumber: this.extractSceneNumber(text) } };
      }
      reasoning.push('Narration or description');
      return { type: 'action', confidence: THRESHOLDS.gameNarrationConfidence.value, scores, reasoning, meta: {} };
    }

    if (this.format === 'lyrics') {
      // Lyrics (a song, creative core 3.80): its parts ([Verse 1], [Chorus], Bridge:) are the sections, a line of chords and a
      // bracketed direction ("(x2)", "(ad lib)", "[guitar solo]" when it names no part) are notes for the performer, and every other
      // line is a sung line.
      if (LYRIC_PART.test(text)) {
        reasoning.push('Song part');
        return { type: 'slug', confidence: THRESHOLDS.lyricPartConfidence.value, scores, reasoning, meta: { heading: text.replace(/^\[\s*|\s*\]$|\s*:$/g, ''), sceneNumber: this.extractSceneNumber(text) } };
      }
      const tokens = text.split(/\s+/);
      if (text.length <= THRESHOLDS.chordLineMaxLength.value && tokens.every((t) => CHORD.test(t)) && (tokens.length > 1 || tokens[0].length > 1)) {
        reasoning.push('Chord line');
        return { type: 'parenthetical', confidence: THRESHOLDS.lyricChordConfidence.value, scores, reasoning, meta: {} };
      }
      if (/^[[(].*[\])]$/.test(text)) {
        reasoning.push('Performance direction');
        return { type: 'parenthetical', confidence: THRESHOLDS.lyricDirectionConfidence.value, scores, reasoning, meta: {} };
      }
      reasoning.push('Sung line');
      return { type: 'lyric', confidence: THRESHOLDS.lyricLineConfidence.value, scores, reasoning, meta: {} };
    }

    if (this.format === 'prose') {
      // Prose (a blog post, an essay, a newsletter): headings are the sections, everything else is the text.
      if (/^\d{1,2}[.)]\s+\S.{0,80}$/.test(text) && this.isCaps(text.replace(/^\d{1,2}[.)]\s+/, ''))) {
        reasoning.push('Numbered section heading');
        return { type: 'slug', confidence: THRESHOLDS.proseNumberedHeadingConfidence.value, scores, reasoning, meta: { sceneNumber: this.extractSceneNumber(text) } };
      }
      if (this.isCaps(text) && text.length < THRESHOLDS.capsSlugMaxLength.value) {
        reasoning.push('Section heading');
        return { type: 'slug', confidence: THRESHOLDS.proseHeadingConfidence.value, scores, reasoning, meta: { sceneNumber: this.extractSceneNumber(text) } };
      }
      if (/^["“].+["”]$/.test(text)) {
        reasoning.push('Pull quote');
        return { type: 'dialogue', confidence: THRESHOLDS.prosePullQuoteConfidence.value, scores, reasoning, meta: {} };
      }
      reasoning.push('Paragraph');
      return { type: 'action', confidence: THRESHOLDS.proseParagraphConfidence.value, scores, reasoning, meta: {} };
    }

    if (this.format === 'doc-outline') {

      if (/^\d{1,2}:\d{2}(:\d{2})?\s*[-–—]/.test(text)) {
        reasoning.push('Timecoded segment marker');
        return { type: 'slug', confidence: THRESHOLDS.outlineTimecodeConfidence.value, scores, reasoning, meta: { sceneNumber: this.extractSceneNumber(text) } };
      }

      if (/^(B-ROLL|INTERVIEW|ARCHIVAL|VO|VOICEOVER|TALKING HEAD|SEGMENT|SCENE)\s*[:.\-]/i.test(text)) {
        reasoning.push('Labeled segment marker');
        return { type: 'slug', confidence: THRESHOLDS.outlineLabelConfidence.value, scores, reasoning, meta: { sceneNumber: this.extractSceneNumber(text) } };
      }

      const quoteMatch = text.match(/^([A-Za-z][A-Za-z0-9 .'-]{1,30}):\s*["“](.+)["”]$/);
      if (quoteMatch) {
        reasoning.push('Attributed soundbite');
        return { type: 'dialogue', confidence: THRESHOLDS.outlineAttributedSoundbiteConfidence.value, scores, reasoning, meta: { characterName: quoteMatch[1].trim().toUpperCase() } };
      }
      if (/^["“].+["”]$/.test(text)) {
        reasoning.push('Soundbite');
        return { type: 'dialogue', confidence: THRESHOLDS.outlineSoundbiteConfidence.value, scores, reasoning, meta: {} };
      }
      reasoning.push('Beat description');
      return { type: 'action', confidence: THRESHOLDS.outlineBeatConfidence.value, scores, reasoning, meta: {} };
    }

    if ((this.isCaps(text) && text.length < THRESHOLDS.capsSlugMaxLength.value) || /^#{1,3}\s/.test(text) || /^(SCENE|SHOT|BEAT)\s*\d*/i.test(text)) {
      reasoning.push('Treatment section header');
      return { type: 'slug', confidence: THRESHOLDS.treatmentHeaderConfidence.value, scores, reasoning, meta: { sceneNumber: this.extractSceneNumber(text) } };
    }
    if (/^["“].+["”]$/.test(text)) {
      reasoning.push('Suggested line of dialogue');
      return { type: 'dialogue', confidence: THRESHOLDS.treatmentQuoteConfidence.value, scores, reasoning, meta: {} };
    }
    reasoning.push('Treatment prose');
    return { type: 'action', confidence: THRESHOLDS.treatmentProseConfidence.value, scores, reasoning, meta: {} };
  }

  private emptyScores(): Record<LineType, number> {
    return {
      slug: 0, action: 0, character: 0, dialogue: 0, parenthetical: 0,
      transition: 0, shot: 0, text: 0, title: 0, centered: 0, scene: 0,
      note: 0, lyric: 0, section: 0, synopsis: 0, dual: 0, pagebreak: 0, boneyard: 0, empty: 0,
    };
  }

  // Fountain spec layer: unambiguous syntax that never needs heuristics. This
  // runs BEFORE the scored classifier so a forced element can never be
  // overridden. Marker prefixes are classified, not deleted — the raw text is
  // preserved for lossless round-trip, and `meta` carries the clean value where
  // the suite needs it (scene heading, character name).
  private preClassify(trim: string): { type: LineType; confidence: number; scores: Record<LineType, number>; reasoning: string[]; meta?: any } | null {
    if (this.format === 'prose') {
      // An article is not Fountain: `#` is a heading, and `>`, `@`, `!`, `~` or a leading dot are ordinary text (a quote, a handle, a file name).
      if (/^#{1,6}\s/.test(trim)) return { type: 'slug', confidence: THRESHOLDS.proseHeadingMarkerConfidence.value, scores: this.emptyScores(), reasoning: ['Heading'], meta: { heading: trim.replace(/^#+\s*/, ''), sceneNumber: this.extractSceneNumber(trim) } };
      if (/^=+\s*$/.test(trim) && trim.length >= 3) return { type: 'pagebreak', confidence: THRESHOLDS.forcedPageBreakConfidence.value, scores: this.emptyScores(), reasoning: ['Page break'] };
      if (trim.startsWith('[[') && trim.endsWith(']]')) return { type: 'note', confidence: THRESHOLDS.forcedNoteConfidence.value, scores: this.emptyScores(), reasoning: ['Note'] };
      return null;
    }
    if (/^=+\s*$/.test(trim) && trim.length >= 3) return { type: 'pagebreak', confidence: THRESHOLDS.forcedPageBreakConfidence.value, scores: this.emptyScores(), reasoning: ['Page break'] };
    if (trim.startsWith('[[') && trim.endsWith(']]')) return { type: 'note', confidence: THRESHOLDS.forcedNoteConfidence.value, scores: this.emptyScores(), reasoning: ['Note'] };
    // A treatment is not Fountain: a `#` heading names a part of the story, so it is a scene, not an outline marker.
    if ((this.format === 'treatment' || this.format === 'lyrics') && /^#{1,6}\s/.test(trim)) return { type: 'slug', confidence: THRESHOLDS.treatmentHeaderConfidence.value, scores: this.emptyScores(), reasoning: ['Treatment section header'], meta: { heading: trim.replace(/^#+\s*/, ''), sceneNumber: this.extractSceneNumber(trim) } };
    if (/^#{1,6}\s/.test(trim)) return { type: 'section', confidence: THRESHOLDS.forcedSectionConfidence.value, scores: this.emptyScores(), reasoning: ['Section'], meta: { level: (trim.match(/^#+/) || ['#'])[0].length } };
    if (/^=\s*(?![\s=])/.test(trim)) return { type: 'synopsis', confidence: THRESHOLDS.forcedSynopsisConfidence.value, scores: this.emptyScores(), reasoning: ['Synopsis'] };
    if (trim.startsWith('~')) return { type: 'lyric', confidence: THRESHOLDS.forcedLyricConfidence.value, scores: this.emptyScores(), reasoning: ['Lyric'] };
    if (trim.startsWith('>') && trim.endsWith('<')) return { type: 'centered', confidence: THRESHOLDS.forcedCenteredConfidence.value, scores: this.emptyScores(), reasoning: ['Centered text'] };
    if (trim.startsWith('>')) return { type: 'transition', confidence: THRESHOLDS.forcedTransitionConfidence.value, scores: this.emptyScores(), reasoning: ['Forced transition'], meta: { text: trim.slice(1).trim() } };
    if (/^\.[^.\s]/.test(trim)) return { type: 'slug', confidence: THRESHOLDS.forcedHeadingConfidence.value, scores: this.emptyScores(), reasoning: ['Forced scene heading'], meta: { heading: trim.slice(1).trim(), sceneNumber: this.extractSceneNumber(trim) } };
    if (trim.startsWith('@')) return { type: 'character', confidence: THRESHOLDS.forcedCharacterConfidence.value, scores: this.emptyScores(), reasoning: ['Forced character'], meta: { characterName: this.clean(trim.slice(1)) } };
    if (trim.startsWith('!')) return { type: 'action', confidence: THRESHOLDS.forcedActionConfidence.value, scores: this.emptyScores(), reasoning: ['Forced action'], meta: { text: trim.slice(1).trim() } };
    return null;
  }

  /** What the decoder is asked to decide: every line, with the ones Fountain syntax already settled marked fixed. */
  private decode(titleLines: Set<number>): Decoded {
    const obs: Observation[] = [];
    let boneyard = false;
    // One lookup table per read (not a search of the overrides for every line).
    const overrideAt = new Map((this.lineOverrides ?? []).map((o) => [o.line_index, o.forced_type]));
    for (let i = 0; i < this.rawLines.length; i++) {
      const trim = this.rawLines[i].trim();
      const prevBlank = i === 0 || !this.rawLines[i - 1].trim();
      const next = (this.rawLines[i + 1] ?? '').trim();
      const base = {
        text: trim,
        prevBlank,
        next,
        _isCaps: this.isCaps(trim),
        _isCapsNamePart: this.isCaps(trim.replace(/\s*\([^)]*\)\s*$/, '').trim()),
        _isHeading: this.isSceneHeading(trim),
        _isTransition: this.isTransitionText(trim.toUpperCase()),
        _looksUncasedName: (() => { const np = trim.replace(/\s*\([^)]*\)\s*$/, '').trim(); return this.looksLikeUncasedName(np, prevBlank, next) || (prevBlank && !!next && this.titleCaseCues.has(this.clean(np).toUpperCase())); })(),
        _isKnownName: (() => { const np = trim.replace(/\s*\([^)]*\)\s*$/, '').trim(); return this.characterStats.has(this.clean(np)) || this.characterStats.has(this.clean(np).toUpperCase()) || (this.writerMemory?.confirmedNames?.includes(this.clean(np).toUpperCase()) ?? false); })(),
        _isRejectedName: (() => { const np = trim.replace(/\s*\([^)]*\)\s*$/, '').trim(); return this.rejectedNames.has(this.clean(np)) || (this.writerMemory?.rejectedNames?.includes(this.clean(np).toUpperCase()) ?? false); })(),
        _isKnownThing: this.isKnownThing(trim.replace(/\s*\([^)]*\)\s*$/, '').trim()),
        _hasExtension: [...KNOWLEDGE.EXTENSIONS].some((e) => trim.toUpperCase().includes(e)),
        _opensWithKnownName: this.opensWithKnownName(trim),
        _isHeadingNext: next ? this.isSceneHeading(next) : false,
        _isTransitionNext: next ? this.isTransitionText(next.toUpperCase()) : false,
      };
      if (!trim) { obs.push({ ...base, kind: 'empty' }); continue; }
      // A person's override wins over every fixed classification, but the boneyard state must still advance on that line:
      // forcing the type of a `/*` or `*/` line must not leave every later line inside the comment.
      const override = overrideAt.get(i);
      const isTitle = titleLines.has(i);
      const inBoneyard = !isTitle && (boneyard || trim.startsWith('/*'));
      if (inBoneyard) {
        const closes = trim.endsWith('*/');
        boneyard = boneyard ? !closes : !trim.includes('*/');
      }
      if (override !== undefined) { obs.push({ ...base, kind: 'fixed', fixed: override as any }); continue; }
      if (isTitle) { obs.push({ ...base, kind: 'fixed', fixed: 'title' }); continue; }
      if (inBoneyard) { obs.push({ ...base, kind: 'fixed', fixed: 'boneyard' }); continue; }
      if (trim === '^') { obs.push({ ...base, kind: 'fixed', fixed: 'dual' }); continue; }
      const forced = this.preClassify(trim);
      if (forced) { obs.push({ ...base, kind: 'fixed', fixed: forced.type }); continue; }
      if (i < THRESHOLDS.titlePageScanLines.value && this.isTitlePageContent(trim)) { obs.push({ ...base, kind: 'fixed', fixed: 'title' }); continue; }
      // The previous draft read a stage word ("DARKNESS") as a cue: that was this reader's mistake, so it carries no weight.
      const prior = this.priorAt[i] === 'character' && this.isStageWord(trim.replace(/\s*\([^)]*\)\s*$/, '').trim()) ? undefined : this.priorAt[i];
      obs.push({ ...base, kind: 'free', prior });
    }
    return decodeLabels(obs, {
      isCaps: (t) => this.isCaps(t),
      isHeading: (t) => this.isSceneHeading(t),
      isTransition: (u) => this.isTransitionText(u),
      looksUncasedName: (t, pb, n) => this.looksLikeUncasedName(t, pb, n) || (pb && !!n && this.titleCaseCues.has(this.clean(t).toUpperCase())),
      isKnownName: (n) => this.characterStats.has(this.clean(n)) || this.characterStats.has(this.clean(n).toUpperCase()) || (this.writerMemory?.confirmedNames?.includes(this.clean(n).toUpperCase()) ?? false),
      isRejectedName: (n) => this.rejectedNames.has(this.clean(n)) || (this.writerMemory?.rejectedNames?.includes(this.clean(n).toUpperCase()) ?? false),
      hasExtension: (u) => [...KNOWLEDGE.EXTENSIONS].some((e) => u.includes(e)),
      opensWithKnownName: (t) => this.opensWithKnownName(t),
      isKnownThing: (n) => this.isKnownThing(n),
    });
  }

  /** The line (its name part) is only the name of a thing the production named (suite-priors.ts). */
  private isKnownThing(namePart: string): boolean {
    return this.isStageWord(namePart) || (this.thingOf.size > 0 && this.thingKey(namePart) !== null);
  }

  /**
   * The line is only a word for what is on screen ("DARKNESS", "BLACK.", "SILENCE"), and nobody has said it is a person.
   * Read like a thing the production named: a bounded prior against a cue, so a script that gives it an extension or a
   * run of speech can still make it speak.
   */
  private isStageWord(namePart: string): boolean {
    const key = this.clean(namePart).toUpperCase().replace(/[.!…]+$/, '').trim();
    if (!key || !KNOWLEDGE.STAGE_WORDS.has(key)) return false;
    // The previous draft's cue is not enough: that is this reader's own earlier mistake, not a person's word.
    return !this.vouchedNames.has(key) && !this.personSources.has(key);
  }

  /** The thing a line names, as the breakdown keeps it ("THE BRIEFCASE" is the element "Briefcase"), or null. */
  private thingKey(namePart: string): string | null {
    const key = this.clean(namePart).toUpperCase();
    if (this.thingOf.has(key)) return key;
    const bare = key.replace(/^(?:THE|A|AN|HIS|HER|THEIR|MY|YOUR|OUR) /, '');
    return bare !== key && this.thingOf.has(bare) ? bare : null;
  }

  /** The thing only the reader's other projects name ("THE LANTERN" is the remembered "Lantern"), or null. */
  private rememberedThingKey(namePart: string): string | null {
    if (!this.rememberedThingOf.size) return null;
    const key = this.clean(namePart).toUpperCase();
    if (this.rememberedThingOf.has(key)) return key;
    const bare = key.replace(/^(?:THE|A|AN|HIS|HER|THEIR|MY|YOUR|OUR) /, '');
    return bare !== key && this.rememberedThingOf.has(bare) ? bare : null;
  }

  /** "Maya ducks.": the line opens with a name seen speaking and a lowercase word, not a comma ("Maya, wait."), so it narrates. */
  private opensWithKnownName(text: string): boolean {
    const words = text.split(/\s+/);
    for (let n = Math.min(THRESHOLDS.knownNameMaxWords.value, words.length - 1); n >= 1; n--) {
      const name = words.slice(0, n).join(' ').replace(/[^\p{L}\p{N}'#. -]+$/u, '');
      const next = words[n];
      if (this.characterStats.has(name.toUpperCase()) && /^\p{Ll}/u.test(next) && !/[,?]$/.test(words[n - 1])) return true;
    }
    return false;
  }

  /**
   * What the rest of the project adds to a reading, said in the reasoning (and so in "why was this read as ..."):
   * the previous draft's reading of the same line, and a known place. Places only move the confidence and offer
   * "scene heading" as the other reading; they never change a label, so they never change where scenes begin.
   */
  private explainFromContext(analysis: { type: LineType; confidence: number; reasoning: string[]; meta?: Record<string, unknown> }, prior: PriorType | undefined, trim: string, index: number): void {
    if (prior && prior !== 'slug') {
      if (prior === analysis.type) {
        // A line the earlier draft was sure of (or a person settled) and this reading agrees with is not a doubt, but a cue
        // read once only keeps its own cap: that is about the name, not the line.
        if (!analysis.reasoning.includes('Seen speaking only once')) analysis.confidence = Math.max(analysis.confidence, THRESHOLDS.previousDraftAgreeConfidence.value);
        analysis.reasoning = [...analysis.reasoning, `Same as in the previous draft (${prior})`];
        analysis.meta = { ...analysis.meta, fromPreviousDraft: prior };
      } else {
        analysis.reasoning = [...analysis.reasoning, `The previous draft read this line as ${prior}`];
        analysis.meta = { ...analysis.meta, previousDraftRead: prior };
      }
    }
    this.explainFromSuite(analysis, trim, index);
    if (!this.placeKeys.size) return;
    if (analysis.type === 'slug') {
      const place = this.knownPlaceOf(this.stripScenePrefix(trim));
      if (place) {
        analysis.confidence = Math.max(analysis.confidence, THRESHOLDS.knownPlaceHeadingConfidence.value);
        analysis.reasoning = [...analysis.reasoning, `Known place: ${place}`];
      }
    } else if (analysis.type === 'action' || analysis.type === 'dialogue') {
      // "KITCHEN - NIGHT" with no INT./EXT.: a place the project knows, written like a heading. Offered, not decided.
      const place = this.isCaps(trim) && trim.length <= THRESHOLDS.knownPlaceUnmarkedMaxLength.value ? this.knownPlaceOf(trim) : null;
      if (place && /\s[-–—]\s/.test(trim)) {
        analysis.confidence = Math.min(analysis.confidence, THRESHOLDS.knownPlaceUnmarkedConfidence.value);
        analysis.reasoning = [...analysis.reasoning, `Reads like a place the project knows (${place}) written without INT./EXT.`];
        analysis.meta = { ...analysis.meta, alternative: 'slug' };
      }
    }
  }

  /**
   * What the suite's priors did to this line, said in the reasoning and kept on `meta.suite` (suite-priors.ts suiteUse counts
   * them for the panel): a cue whose name the project knows says where from; a line that is only a thing's name and is not
   * read as a cue says the production named it; a thing the script makes speak anyway is capped, so the review asks.
   */
  private explainFromSuite(analysis: { type: LineType; confidence: number; reasoning: string[]; meta?: Record<string, unknown> }, trim: string, index: number): void {
    if (!this.personSources.size && !this.thingOf.size && !this.outweighedThings.size && !this.rememberedThingOf.size) return;
    const namePart = trim.replace(/\s*\([^)]*\)\s*$/, '').replace(/\s*\^\s*$/, '').trim();
    const note = (n: LineSuiteNote) => { analysis.meta = { ...analysis.meta, suite: n }; };
    if (analysis.type === 'character') {
      const name = this.clean(String(analysis.meta?.characterName ?? namePart)).toUpperCase();
      const said = this.personSources.get(name);
      const outweighed = this.outweighedThings.get(name);
      const thingName = this.thingKey(name);
      const thing = thingName === null ? undefined : this.thingOf.get(thingName);
      if (said) {
        analysis.reasoning = [...analysis.reasoning, `Known to the project: ${said.join(', ')}`];
        note({ name, effect: 'for', said });
      } else if (outweighed || thing !== undefined) {
        // The project and the script disagree: neither wins quietly, a person should settle it.
        const category = outweighed?.category ?? thing ?? '';
        analysis.confidence = Math.min(analysis.confidence, THRESHOLDS.suiteDisagreeConfidenceCap.value);
        analysis.reasoning = [...analysis.reasoning, outweighed
          ? `The breakdown lists ${name} as ${category}, but the script has it speak ${outweighed.heads} times`
          : `The breakdown lists ${name} as ${category}, but this line reads as its cue`];
        analysis.meta = { ...analysis.meta, alternative: analysis.meta?.alternative ?? 'action' };
        note({ name, effect: 'disagrees', said: [category] });
      } else {
        // Only the reader's own other projects file it as a thing: a weaker prior that never changes the reading. It asks only
        // while the script has the name speak fewer times than would outweigh a thing this project named.
        const remembered = this.rememberedThingKey(name);
        const heads = this.characterStats.get(name) ?? 0;
        if (remembered === null || heads >= THRESHOLDS.suiteThingOutweighedHeads.value) return;
        const category = this.rememberedThingOf.get(remembered) ?? '';
        analysis.confidence = Math.min(analysis.confidence, THRESHOLDS.rememberedThingCueConfidence.value);
        analysis.reasoning = [...analysis.reasoning, `Your breakdowns in other projects list ${remembered} as ${category}, but this line reads as its cue`];
        analysis.meta = { ...analysis.meta, alternative: analysis.meta?.alternative ?? 'action' };
        note({ name, effect: 'disagrees', said: [category], remembered: true });
      }
      return;
    }
    const key = this.thingKey(namePart);
    const category = key === null ? undefined : this.thingOf.get(key);
    if (key === null || category === undefined || !this.isCaps(namePart) || /[.!?…]$/.test(namePart) || !this.isCueShaped(index)) return;
    analysis.reasoning = [...analysis.reasoning, `The breakdown lists ${key} as ${category}: not read as a speaker`];
    note({ name: key, effect: 'against', said: [category] });
  }

  /**
   * Could this line have been a cue at all: a line of speech directly under it, and a blank line (or the start) above it. A script
   * with no blank lines has only the first to go by. A shouted line in a speech or on its own is not one, so nothing was held back.
   */
  private isCueShaped(index: number): boolean {
    const next = (this.rawLines[index + 1] || '').trim();
    if (!next || !(next.startsWith('(') || !this.isCaps(next))) return false;
    if (index === 0 || !this.rawLines[index - 1].trim()) return true;
    this.blankFree ??= !/\n[^\S\n]*\n/.test(this.rawLines.join('\n').trim());
    return this.blankFree;
  }

  /** The known place a heading body (or a bare "PLACE - TIME" line) is set in, or null. */
  private knownPlaceOf(body: string): string | null {
    if (!body.trim()) return null;
    const h = readHeading(body);
    const key = placeKey(h.place);
    return key && this.placeKeys.has(key) ? h.place.toUpperCase() : null;
  }

  /** The decoder's label replaces the line's own; the rest of what the line was found to be stays. */
  private applyDecision(analysis: { type: LineType; confidence: number; reasoning: string[]; meta?: any }, decided: State, confidence: number, trim: string, alternative: State | null): void {
    analysis.type = decided;
    analysis.confidence = confidence;
    analysis.reasoning = [...analysis.reasoning, `Decoded as ${decided}`];
    if (alternative) analysis.meta = { ...analysis.meta, alternative };
    if (decided === 'character') {
      const written = analysis.meta?.characterName || this.clean(trim);
      const name = this.titleCaseCues.has(written.toUpperCase()) ? written.toUpperCase() : written;
      analysis.meta = { ...analysis.meta, characterName: name };
      // The cast is who the reading says speaks. The pre-scan skips a cue whose only line is shouted in capitals
      // (it cannot tell that from caps action), but the decoder, which sees the whole script, may read it as a cue:
      // a name read as a cue is in the cast, so the lines and the cast never disagree.
      const key = this.clean(name);
      if (key && !this.characterStats.has(key) && !this.rejectedNames.has(key)) this.characterStats.set(key, 1);
      // A name seen speaking once is a cue by the rules but a guess by the evidence: a person should look.
      if ((this.characterStats.get(this.clean(name)) ?? 0) <= 1 && !this.learnedNames.has(this.clean(name))) {
        analysis.confidence = Math.min(analysis.confidence, THRESHOLDS.seenOnceCueConfidenceCap.value);
        analysis.reasoning = [...analysis.reasoning, 'Seen speaking only once'];
      }
    } else if (analysis.meta) analysis.meta = { ...analysis.meta, characterName: undefined };
  }

  /** The Fountain title page: the leading block of known `Key:` lines and the indented lines under them. */
  private titlePageLines(): Set<number> {
    const KEY = /^(title|credit|author|authors|source|notes|draft date|date|contact|copyright|revision|watermark|font|tl|tc|tr|bl|bc|br)\s*:/i;
    const out = new Set<number>();
    let i = 0;
    while (i < this.rawLines.length && !this.rawLines[i].trim()) i++;
    if (i >= this.rawLines.length || !KEY.test(this.rawLines[i].trim())) return out;
    for (; i < this.rawLines.length && this.rawLines[i].trim(); i++) {
      const line = this.rawLines[i];
      if (/^[ \t]/.test(line) || /^[A-Za-z][A-Za-z ]*:/.test(line.trim())) out.add(i);
      else break;
    }
    return out;
  }

  /** The speech just before the current cue (across the blank line between them) is the other half of a dual dialogue. */
  private markPreviousSpeechDual(): void {
    const lines = this.lines;
    let k = lines.length - 1;
    while (k >= 0 && lines[k].type === 'empty') k--;
    const end = k;
    while (k >= 0 && (lines[k].type === 'dialogue' || lines[k].type === 'parenthetical')) k--;
    if (k >= 0 && lines[k].type === 'character') {
      for (let j = k; j <= end; j++) lines[j].meta = { ...lines[j].meta, isDualDialogue: true };
    }
  }

  private markPreviousDual(): void {
    const lines = this.lines;
    let charIdx = -1;
    for (let k = lines.length - 1; k >= 0; k--) {
      if (lines[k].type === 'character') { charIdx = k; break; }
      if (lines[k].type === 'slug' || lines[k].type === 'transition' || lines[k].type === 'empty') break;
    }
    if (charIdx >= 0) {
      lines[charIdx].meta = { ...lines[charIdx].meta, isDualDialogue: true };
      for (let k = charIdx + 1; k < lines.length; k++) {
        if (lines[k].type === 'dialogue' || lines[k].type === 'parenthetical') {
          lines[k].meta = { ...lines[k].meta, isDualDialogue: true };
        } else break;
      }
    }
  }

  private analyzeLine(text: string, context: any): {
    type: LineType, confidence: number, scores: any, reasoning: string[], meta?: any
  } {
    const scores = this.emptyScores();
    const reasoning: string[] = [];
    const upper = text.toUpperCase();
    const cleanName = this.clean(text);

    if (this.isSceneHeading(text)) {
      scores.slug = THRESHOLDS.slugPrefixScore.value;
      reasoning.push('Starts with known scene prefix');
    } else if (upper.startsWith('.') && this.isCaps(text) && text.length > 1) {
      scores.slug = THRESHOLDS.slugDotScore.value;
      reasoning.push('Starts with dot (shorthand slug)');
    }

    if (this.isTransitionText(upper)) {
      scores.transition = THRESHOLDS.transitionExactScore.value;
      reasoning.push('Exact transition match');
    } else if (upper.endsWith(' TO:') && this.isCaps(text) && text.length < THRESHOLDS.transitionToMaxLength.value) {
      scores.transition = THRESHOLDS.transitionToScore.value;
      reasoning.push('Ends with " TO:" and is caps');
    }

    if (text.startsWith('(') && text.endsWith(')')) {
      scores.parenthetical = THRESHOLDS.parentheticalScore.value;
      reasoning.push('Wrapped in parentheses');
      if (context.prev?.type === 'character') {
        scores.parenthetical = THRESHOLDS.parentheticalAfterCueScore.value;
        reasoning.push('Follows character');
      } else if (context.prev?.type === 'dialogue') {
        scores.parenthetical = THRESHOLDS.parentheticalInDialogueScore.value;
        reasoning.push('Inside dialogue block');
      }
    }

    // A Character line may carry an inline parenthetical ('STEEL (beer raised)')
    // or a trailing extension. Evaluate the NAME portion for caps/length — not
    // the whole line — or these get misread as action and silently corrupt
    // dialogue attribution and scene cast lists.
    const namePart = text.replace(/\s*\([^)]*\)\s*$/, '').trim();
    if ((this.isCaps(namePart) || this.looksLikeUncasedName(namePart, context.prev?.type === 'empty', context.next)) && namePart.length >= 1 && namePart.length < THRESHOLDS.evidenceCueMaxLength.value) {
      let charScore: number = THRESHOLDS.cueBaseScore.value;

      if (this.characterStats.get(cleanName)! >= 1) {
        charScore += THRESHOLDS.cuePrescanBonus.value;
        reasoning.push('Found in cast pre-scan');
      }

      if ([...KNOWLEDGE.EXTENSIONS].some(e => upper.includes(e))) {
        charScore += THRESHOLDS.cueExtensionBonus.value;
        reasoning.push('Contains character extension');
      }

      if (context.next && !this.isCaps(context.next)) {
        charScore += THRESHOLDS.cueDialogueNextBonus.value;
        reasoning.push('Followed by likely dialogue');
      }

      if (context.prev?.type === 'empty' || context.prev?.type === 'slug' || context.prev?.type === 'action') {
        charScore += THRESHOLDS.cueAfterBlockBonus.value;
      }

      if (scores.transition > THRESHOLDS.transitionBlocksCueAbove.value) charScore = 0;

      if (this.matchesSetStart(upper, KNOWLEDGE.CAMERA_ANGLES)) {
        charScore = 0;
        scores.shot = THRESHOLDS.cameraCueScore.value;
        reasoning.push('Identified as Camera Cue');
      }

      scores.character = charScore;
    }

    let visualScore = 0;
    const words = upper.split(/[^A-Z]+/);

    const hasMovement = words.some(w => KNOWLEDGE.VERBS_MOVEMENT.has(w));
    if (hasMovement) { visualScore += THRESHOLDS.visualMovementScore.value; reasoning.push('Contains movement verb'); }

    const hasViolence = words.some(w => KNOWLEDGE.VERBS_VIOLENT.has(w));
    if (hasViolence) { visualScore += THRESHOLDS.visualViolentScore.value; reasoning.push('Contains violent verb'); }

    const hasInteraction = words.some(w => KNOWLEDGE.VERBS_INTERACTION.has(w));
    if (hasInteraction) { visualScore += THRESHOLDS.visualInteractionScore.value; reasoning.push('Contains interaction verb'); }

    if (!this.isCaps(text)) {
      const capsWords = text.match(/\b[A-Z]{3,}\b/g) || [];
      if (capsWords.some(w => KNOWLEDGE.SOUNDS.has(w))) {
        visualScore += THRESHOLDS.visualSoundScore.value;
        reasoning.push('Contains capitalized sound cue');
      }
    }

    const upperWords = upper.split(/[^A-Z]+/);
    upperWords.forEach(w => {
      if (KNOWLEDGE.PROPS.has(w)) this.elements.PROPS.add(w);
      if (KNOWLEDGE.WARDROBE.has(w)) this.elements.WARDROBE.add(w);
      if (KNOWLEDGE.VEHICLES.has(w)) this.elements.VEHICLES.add(w);
      if (KNOWLEDGE.VFX.has(w)) this.elements.VFX.add(w);
      if (KNOWLEDGE.SOUNDS.has(w)) this.elements.SFX.add(w);
    });

    scores.action = visualScore + THRESHOLDS.actionBaseScore.value;

    if (!this.isCaps(text)) {
      if (context.prev?.type === 'character' || context.prev?.type === 'parenthetical') {
        scores.dialogue = THRESHOLDS.dialogueAfterCueScore.value;
        reasoning.push('Follows character/parenthetical');
      } else if (this.insideDialogueBlock && context.prev?.type === 'dialogue') {
        scores.dialogue = THRESHOLDS.dialogueContinuationScore.value;
        reasoning.push('Continuation of dialogue block');
      }
    }

    let bestType: LineType;

    if (scores.slug >= THRESHOLDS.pickSlugAt.value) bestType = 'slug';
    else if (scores.transition >= THRESHOLDS.pickTransitionAt.value) bestType = 'transition';
    else if (scores.parenthetical >= THRESHOLDS.pickParentheticalAt.value) bestType = 'parenthetical';
    else if (scores.dialogue >= THRESHOLDS.pickDialogueAt.value) bestType = 'dialogue';
    else if (scores.character >= THRESHOLDS.pickCharacterAt.value) bestType = 'character';
    else if (scores.shot >= THRESHOLDS.pickShotAt.value) bestType = 'shot';
    else bestType = 'action';

    if (bestType === 'shot') {
      bestType = 'action';
      reasoning.push('Camera direction treated as Action');
    }

    return {
      type: bestType,
      confidence: Math.min(100, Math.max(scores[bestType] || 0, scores.action)),
      scores,
      reasoning,
      meta: {
        characterName: bestType === 'character' ? cleanName : undefined,
        visualDensity: visualScore,
        sceneNumber: this.extractSceneNumber(text)
      }
    };
  }

  private matchesSetStart(text: string, set: Set<string>): boolean {
    for (const item of set) if (text.startsWith(item)) return true;
    return false;
  }

  private isTitlePageContent(text: string): boolean {
    const lower = text.toLowerCase();
    const keywords = ['written by', 'story by', 'screenplay by', 'draft', 'date:', 'contact:', 'copyright', 'wga'];
    return keywords.some(k => lower.startsWith(k));
  }

  private extractSceneNumber(text: string): string | undefined {
    const hashNum = text.match(/#([\w.-]+)#/);
    if (hashNum) return hashNum[1];
    const match = text.match(/^(\d+[A-Z]?)\.?\s/);
    return match ? match[1] : undefined;
  }

  private line(index: number, text: string, type: LineType, confidence: number, reasoning: string[] = []): ScriptLine {
    return {
      id: this.generateId(),
      index,
      text,
      type,
      confidence,
      reasoning: reasoning.join('; '),
      scores: {} as any,
      meta: {}
    };
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /** `lines` is how many times they speak; `firstLineIndex` is the line of their first cue, or -1 if the reader never read one. */
  public getCharacters(): Character[] {
    const first = new Map<string, number>();
    for (const l of this.lines) {
      if (l.type !== 'character') continue;
      const name = (l.meta?.characterName as string | undefined) ?? this.clean(l.text);
      if (!first.has(name)) first.set(name, l.index);
    }
    // The pre-scan is evidence for the decoder, not the answer: it takes any caps line with a sentence under it,
    // which includes caps action ("THE DOOR EXPLODES.") in a script with no blank lines to tell them apart. When
    // the decoder is reading the script, the cast is the names it read as cues, plus the ones the project already
    // knows. (Other formats, the podcast's `NAME: speech`, have no decoder and keep what their own pre-scan found.)
    const decoded = this.usesScreenplayGrammar();
    const stats = new Map(this.characterStats);
    // A cue the pre-scan never saw (a forced Fountain `@mc`) is still a cue the reader read.
    if (decoded) for (const name of first.keys()) if (!stats.has(name) && !this.rejectedNames.has(name)) stats.set(name, this.lines.filter(l => l.type === 'character' && ((l.meta?.characterName as string | undefined) ?? this.clean(l.text)) === name).length);
    return Array.from(stats.entries())
      .filter(([name]) => !decoded || first.has(name) || (this.learnedNames.has(name) && !this.suiteOnlyNames.has(name) && !this.isStageWord(name)))
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, lines: count, firstLineIndex: first.get(name) ?? -1 }));
  }

  public extractScenes(lines: ScriptLine[]): Scene[] {
    const scenes: Scene[] = [];
    let currentScene: Scene | undefined = undefined;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.type === 'slug') {
        if (currentScene) {
          currentScene.endIndex = i - 1;
          scenes.push(currentScene);
        }
        const slugText = (line.meta?.heading as string) || line.text.trim().replace(/^\.\s*/, '').replace(/#[\w.-]+#\s*$/, '');
        currentScene = {
          id: line.id,
          startIndex: i,
          endIndex: -1,
          heading: slugText.trim(),
          sceneNumber: line.meta?.sceneNumber || '',
          location: this.parseLocation(slugText),
          timeOfDay: this.parseTime(slugText),
          ...this.headingFacts(slugText),
          characters: []
        };
      } else if (currentScene) {
        const characterName = line.meta?.characterName;
        if (line.type === 'character' && characterName) {
          if (!currentScene.characters.includes(characterName)) {
            currentScene.characters.push(characterName);
          }
        }
      }
    }

    const lastScene: Scene | undefined = currentScene;
    if (lastScene) {
      lastScene.endIndex = lines.length - 1;
      scenes.push(lastScene);
    }

    scenes.forEach(sc => {
      const body = lines.slice(sc.startIndex, sc.endIndex + 1).map(l => l.text).join(' ');
      const words = body.split(/\s+/).filter(Boolean).length;
      sc.wordCount = words;

      // Printed length (screenplay layout, 55 lines a page), not a word count.
      sc.eighths = eighthsOf(lines.slice(sc.startIndex, sc.endIndex + 1));
      // Production elements come from ACTION text only (never dialogue or
      // character cues), and exclude the scene's own character names.
      const actionText = lines
        .slice(sc.startIndex, sc.endIndex + 1)
        .filter(l => l.type === 'action' || l.type === 'shot')
        .map(l => l.text)
        .join(' ');
      sc.elements = extractElementsFromAction(actionText, sc.characters);
    });

    return scenes;
  }

  private stripScenePrefix(slug: string): string {
    return slug.trim().replace(/^\s*(\d+[A-Z]?\.?\s+)?(INTERIOR|EXTERIOR|INT\.?\/EXT\.?|EXT\.?\/INT\.?|INT|EXT|EST|I\/E|E\/I)\b\.?\s*/i, '');
  }

  /** The when of a heading, kept: the years it names, the era words, how it follows the scene before, its layer of the story. */
  private headingFacts(slug: string): Pick<Scene, 'years' | 'era' | 'marker' | 'frame'> {
    const h = readHeading(this.stripScenePrefix(slug));
    return {
      ...(h.years.length ? { years: h.years } : {}),
      ...(h.era ? { era: h.era } : {}),
      ...(h.marker ? { marker: h.marker } : {}),
      ...(h.frame ? { frame: h.frame } : {}),
    };
  }

  private parseLocation(slug: string): string {
    const body = this.stripScenePrefix(slug);
    if (!body.trim()) return body.trim();
    return readHeading(body).location;
  }

  private parseTime(slug: string): string {
    const body = this.stripScenePrefix(slug);
    const parts = headingParts(body); // the same separators the heading reader splits on (hyphens, en and em dashes)
    const last = (parts[parts.length - 1] || '').toUpperCase().replace(/[^A-Z\s]/g, ' ').replace(/\s+/g, ' ').trim();

    const hits = [...KNOWLEDGE.TIME_OF_DAY].filter(t => new RegExp(`(^|\\s)${t}(\\s|$)`).test(last));
    if (hits.length) return hits.sort((a, b) => b.length - a.length)[0];

    for (const t of KNOWLEDGE.TIME_OF_DAY) if (last.endsWith(t)) return t;
    return 'UNKNOWN';
  }

}

// Production-element extraction (the script -> props/wardrobe/vehicles/sfx/vfx
// breakdown). Deterministic, offline: reads the ALL-CAPS runs that are the
// industry convention for tagging elements in action lines, skips common
// stopwords and the scene's own character names, then categorises with the same
// dictionaries the editor already uses. Anything unmatched defaults to props —
// the catch-all bucket a real breakdown uses too.
export const BREAKDOWN_STOPWORDS = new Set([
  'A', 'AN', 'THE', 'AND', 'BUT', 'OR', 'HE', 'SHE', 'IT', 'WE', 'THEY', 'THEM',
  'YOU', 'I', 'IS', 'ARE', 'WAS', 'WERE', 'BE', 'TO', 'OF', 'IN', 'ON', 'AT',
  'FOR', 'WITH', 'NOT', 'NO', 'YES', 'AS', 'BY', 'FROM', 'INTO', 'OVER', 'UNDER',
  'DOES', 'DO', 'DID', 'HAS', 'HAVE', 'HAD', 'CAN', 'COULD', 'WOULD', 'WILL',
  'SHALL', 'MAY', 'MIGHT', 'MUST', 'ALL', 'SOME', 'ANY', 'EVERY', 'NOW', 'THEN',
  'HIS', 'HER', 'THEIR', 'OUR', 'MY', 'YOUR', 'JUST', 'ONLY', 'STILL', 'BACK',
  'DOWN', 'UP', 'OUT', 'OFF', 'THIS', 'THAT', 'THOSE', 'THESE', 'THERE', 'HERE',
  'WHEN', 'WHERE', 'WHO', 'WHAT', 'WHILE', 'AFTER', 'BEFORE', 'THROUGH', 'ACROSS',
  'AGAINST', 'ALONG', 'AROUND', 'BETWEEN', 'BEYOND', 'SUDDENLY', 'FINALLY', 'SOON',
  'LATER', 'SLOWLY', 'QUICKLY', 'ANGLE', 'POV', 'CLOSE', 'HOLD', 'DAY', 'NIGHT',
  'INT', 'EXT', 'CONTINUOUS', 'MORE', 'TITLE', 'CARD', 'SUPER', 'CHYRON', 'INSERT',
]);

export function extractElementsFromAction(text: string, characters: string[] = []): { props: string[]; wardrobe: string[]; vehicles: string[]; sfx: string[]; vfx: string[] } {
  const result = { props: [] as string[], wardrobe: [] as string[], vehicles: [] as string[], sfx: [] as string[], vfx: [] as string[] };
  const seen = new Set<string>();
  const knownNames = new Set(
    characters.map(c => c.toUpperCase().replace(/[^A-Z0-9]/g, '').trim()).filter(Boolean),
  );
  const add = (cat: keyof typeof result, w: string) => {
    const k = w.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!k || seen.has(k)) return;
    seen.add(k);
    result[cat].push(w);
  };
  const tokens = text.match(/\b[A-Z][A-Z0-9'’.&/-]{1,}\b/g) || [];
  for (const raw of tokens) {
    const w = raw.replace(/[’']s$/i, '').trim();
    if (w.length < 2) continue;
    const upper = w.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!upper || BREAKDOWN_STOPWORDS.has(upper) || knownNames.has(upper)) continue;
    if (KNOWLEDGE.SOUNDS.has(upper)) add('sfx', w);
    else if (KNOWLEDGE.VFX.has(upper)) add('vfx', w);
    else if (KNOWLEDGE.VEHICLES.has(upper)) add('vehicles', w);
    else if (KNOWLEDGE.WARDROBE.has(upper)) add('wardrobe', w);
    else add('props', w);
  }
  return result;
}

export function parseScript(text: string, format: ScriptFormat = 'screenplay', learnedNames?: Set<string>, options?: ParseOptions): ParseResult {
  const parser = new ScriptParser(text, format, learnedNames, options);
  return parser.parse();
}
