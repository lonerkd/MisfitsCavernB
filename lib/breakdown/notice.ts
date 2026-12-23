// Elements named in plain words (wishlist 4.10). The capitalised-word reader (`extractElementsFromAction`) only sees
// what the writer flagged in CAPITALS; most scripts flag little or nothing, so "She draws a revolver" and "The horse
// bolts" offered nothing. This reads ordinary lower-case action for the words a breakdown always cares about: weapons
// and hand props that need a prop master, animals and vehicles, practical effects, stunts, and make-up effects.
// Deterministic and offline, a word list and not a model: every offer is a suggestion to accept, never a tag.
//
// Each entry is the form to file it under (`name`), its category key (the keys a new project starts with:
// `internal.seed_breakdown_categories`), and the word as written, so the editor can underline it.

export type NoticeKey = 'props' | 'vehicles' | 'sfx' | 'vfx' | 'stunts' | 'makeup';

export interface Noticed {
  /** The element, as it would be filed: "Revolver", "Horse", "Fall". */
  name: string;
  key: NoticeKey;
  /** The word as it appears in the text ("revolvers", "falls"): what the editor underlines. */
  word: string;
}

// Nouns: the element is the noun itself, singular.
const NOUNS: Record<Exclude<NoticeKey, 'stunts'>, string[]> = {
  props: [
    'gun', 'handgun', 'pistol', 'revolver', 'rifle', 'shotgun', 'machine gun', 'knife', 'switchblade', 'dagger', 'sword', 'machete',
    'axe', 'crossbow', 'bow and arrow', 'grenade', 'baseball bat', 'crowbar', 'handcuffs', 'syringe', 'briefcase', 'suitcase',
    'flashlight', 'lantern', 'lighter', 'cigarette', 'cigar', 'joint', 'bottle of whiskey', 'champagne', 'wine glass', 'laptop',
    'cellphone', 'smartphone', 'walkie-talkie', 'radio', 'polaroid', 'photograph', 'letter', 'envelope', 'map',
    'notebook', 'diary', 'newspaper', 'wallet', 'badge', 'passport', 'money', 'cash', 'wedding ring', 'necklace', 'umbrella',
    'birthday cake', 'flowers', 'bouquet', 'candle', 'rope', 'shovel', 'hammer', 'wrench', 'chainsaw', 'fishing rod', 'guitar',
    'piano', 'violin', 'skateboard', 'football', 'basketball',
  ],
  vehicles: [
    'car', 'sedan', 'pickup truck', 'truck', 'van', 'minivan', 'jeep', 'suv', 'limousine', 'taxi', 'cab', 'police car', 'cruiser',
    'ambulance', 'fire truck', 'motorcycle', 'motorbike', 'scooter', 'bicycle', 'bike', 'bus', 'school bus', 'tractor', 'train',
    'boat', 'rowboat', 'canoe', 'kayak', 'speedboat', 'sailboat', 'yacht', 'ferry', 'helicopter', 'airplane', 'plane', 'jet',
    'horse', 'pony', 'mule', 'donkey', 'cow', 'pig', 'goat', 'sheep', 'chicken', 'rooster', 'dog', 'puppy', 'cat', 'kitten',
    'bird', 'parrot', 'crow', 'pigeon', 'owl', 'hawk', 'snake', 'rat', 'mouse', 'rabbit', 'deer', 'wolf', 'bear', 'fish',
    'goldfish', 'spider', 'bees', 'swarm',
  ],
  sfx: [
    'explosion', 'fireball', 'fire', 'flames', 'smoke', 'fog', 'mist', 'rain', 'downpour', 'thunderstorm', 'snow', 'snowfall',
    'gunfire', 'gunshot', 'muzzle flash', 'sparks', 'squib', 'breaking glass', 'shattered glass', 'steam', 'dust', 'debris',
    'fireworks', 'bonfire', 'campfire',
  ],
  vfx: ['hologram', 'laser', 'portal', 'force field', 'spaceship', 'alien', 'ghost', 'robot', 'drone', 'monster', 'dragon'],
  makeup: ['blood', 'bruise', 'bruises', 'scar', 'wound', 'gash', 'cut lip', 'black eye', 'tattoo', 'tattoos', 'burns', 'bullet wound', 'prosthetic', 'wig', 'beard', 'sweat'],
};

// Stunts are verbs: the forms that are written, and the element they mean.
const STUNTS: [RegExp, string][] = [
  [/\b(?:fights?|fighting|brawls?|brawling|scuffles?|scuffling)\b/i, 'Fight'],
  [/\b(?:punch(?:es|ed|ing)?|kick(?:s|ed|ing)?|headbutts?|elbows? him|elbows? her)\b/i, 'Fight'],
  [/\b(?:tackles|tackled|tackling)\b/i, 'Tackle'],
  [/\b(?:falls?|fell|falling|tumbles?|tumbling) (?:down|off|from|through|over|backwards?|to the (?:floor|ground))\b/i, 'Fall'],
  [/\b(?:leaps?|leapt|jumps?|jumped|dives?|dove) (?:off|from|out of|through|across|over|into)\b/i, 'Jump'],
  [/\b(?:thrown|hurled|flung|slammed) (?:against|into|across|through|to)\b/i, 'Thrown'],
  [/\b(?:crash(?:es|ed|ing)? into|collides? with|flips over|rolls over|t-bones)\b/i, 'Crash'],
  [/\b(?:hit by a|run over|runs him over|runs her over)\b/i, 'Crash'],
  [/\b(?:stabs?|stabbed|stabbing|slashes|slashed)\b/i, 'Stabbing'],
  [/\b(?:shot in the|is shot|gets shot|takes a bullet)\b/i, 'Hit by gunfire'],
  [/\b(?:chases?|chased|chasing)\b/i, 'Chase'],
  [/\b(?:on fire|engulfed in flames|catches fire)\b/i, 'Fire burn'],
  [/\b(?:dangles from|climbs (?:the|a|up the) (?:wall|building|roof|cliff|fence))\b/i, 'Climb'],
  [/\b(?:drowns?|drowning|underwater)\b/i, 'Water work'],
];

// Plurals the s/es ending does not make: listed beside their singular, filed under it.
const IRREGULAR: Record<string, string> = { knives: 'knife', wolves: 'wolf', mice: 'mouse', geese: 'goose', calves: 'calf', machetes: 'machete' };
NOUNS.props.push('knives', 'machetes');
NOUNS.vehicles.push('wolves', 'mice', 'geese', 'goose', 'calves', 'calf');

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const title = (s: string) => s.replace(/(^|[\s-])(\p{L})/gu, (_, p: string, c: string) => p + c.toUpperCase());

// One pattern per category, longest phrases first, so "police car" wins over "car" and "machine gun" over "gun".
const NOUN_PATTERNS = (Object.entries(NOUNS) as [Exclude<NoticeKey, 'stunts'>, string[]][]).map(([key, words]) => {
  const sorted = [...words].sort((a, b) => b.length - a.length);
  const alt = sorted.map((w) => escape(w).replace(/\s+/g, '\\s+')).join('|');
  return { key, re: new RegExp(`(?<![\\p{L}\\p{N}'’-])(${alt})(s|es)?(?![\\p{L}\\p{N}])`, 'giu'), words: new Set(words) };
});

// "Fire" as a verb: "opens fire", "fires at".
const NOT_AN_ELEMENT: RegExp[] = [
  /\b(?:open|opens|opened|cease|ceases|you're|you are|i'll|we'll|he'll|she'll) fire\b/i,
  /\bfire(?:s|d)? (?:at|on|off|back|the|a|his|her|their|again|wildly|blindly|twice)\b/i,
];

// Nouns that are also verbs: offered only as written without an ending.
const VERBISH = new Set(['fire', 'smoke', 'rain', 'snow', 'dust', 'steam', 'mist', 'sweat', 'fish', 'bear', 'duck', 'map', 'cash', 'sparks', 'scar', 'wound', 'cut lip', 'rope', 'hammer', 'flowers', 'bruise', 'photograph', 'letter']);

/** The element words in ordinary action text. `characters`: the scene's people, never offered as an element. */
export function noticeElements(text: string, characters: string[] = []): Noticed[] {
  if (!text.trim()) return [];
  const people = new Set(characters.map((c) => c.toLowerCase()));
  const out: Noticed[] = [];
  const seen = new Set<string>();
  const taken: [number, number][] = [];
  const push = (n: Noticed, start: number, end: number) => {
    const k = n.name.toLowerCase();
    if (seen.has(k) || people.has(k)) return;
    if (taken.some(([a, b]) => start < b && end > a)) return;
    seen.add(k);
    taken.push([start, end]);
    out.push(n);
  };

  for (const [re, name] of STUNTS) {
    const m = re.exec(text);
    if (m) push({ name, key: 'stunts', word: m[0] }, m.index, m.index + m[0].length);
  }

  for (const { key, re, words } of NOUN_PATTERNS) {
    re.lastIndex = 0;
    for (const m of text.matchAll(re)) {
      const start = m.index ?? 0;
      const word = m[0];
      const base = m[1].toLowerCase().replace(/\s+/g, ' ');
      if (!words.has(base)) continue;
      // The text around the word, to rule out a verb use ("opens fire", "fires at").
      const around = text.slice(Math.max(0, start - 20), start + word.length + 20);
      if (base === 'fire' && NOT_AN_ELEMENT.some((r) => r.test(around))) continue;
      // "smokes", "rains", "dusts", "fishes": with an s these are verbs.
      if (m[2] && VERBISH.has(base)) continue;
      push({ name: title(IRREGULAR[base] ?? base), key, word }, start, start + word.length);
    }
  }
  return out;
}
