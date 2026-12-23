// The suite's tools found by name from search (Ctrl/Cmd K). Search found
// projects, scripts, scenes and people, but not the tools themselves: typing
// "budget", "call sheet" or "schedule" offered a script's text and never the
// place to do the job (found on the live walk, 2026-12-19). The tools are the
// island Map's places (lib/island/places.ts), each matched by its label, its
// Map aliases and the everyday words below.

import { MAP_PLACES, type MapPlace } from '@/lib/island/places';

/** Words people use for a tool that its label does not say. */
const WORDS: Readonly<Record<string, string>> = {
  money: 'budget spend costs expenses vendors actuals',
  schedule: 'stripboard call sheets shoot days calendar',
  onset: 'shoot day clock wrap scenes',
  cast: 'casting actors talent auditions roles',
  crew: 'team hire staff',
  paperwork: 'contracts releases permits documents',
  po: 'orders spend',
  dood: 'dood',
  shots: 'shots coverage',
  breakdown: 'elements tagging',
  locations: 'places addresses',
  scout: 'recce',
  review: 'review',
  comms: 'messages emails',
  risk: 'risks',
  makeup: 'hair',
  reports: 'production report daily report',
  script: 'screenplay',
};

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

/** Every word typed starts a word of the tool's name or its other names. */
export function toolMatches(place: MapPlace, query: string): boolean {
  const typed = words(query);
  if (!typed.length) return false;
  const known = words(`${place.label} ${place.aliases ?? ''} ${WORDS[place.id] ?? ''}`);
  return typed.every((t) => known.some((k) => k.startsWith(t)));
}

/** The tools a query names, label matches first; none for a query under two letters. */
export function findTools(query: string, limit = 5): MapPlace[] {
  if (query.trim().length < 2) return [];
  const hits = MAP_PLACES.filter((p) => p.place.kind !== 'hub' && toolMatches(p, query));
  const byLabel = (p: MapPlace) => (words(p.label).some((k) => k.startsWith(words(query)[0])) ? 0 : 1);
  return [...hits].sort((a, b) => byLabel(a) - byLabel(b)).slice(0, limit);
}
