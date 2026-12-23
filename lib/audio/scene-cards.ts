// The Sound page's scenes view, led by the work: a card per scene with its music or a plain "no music yet", and the count of scenes
// still to score as the view's headline and filter. Pure: the timeline in, the cards out.
import type { Timeline, TimelineBar } from './timeline';

export interface SceneCard {
  id: string;
  number: number;
  heading: string;
  mood: string;
  color: string;
  minutes: number;
  /** The titles of the tracks tagged to the scene, in lane order. */
  music: string[];
}

export type CardFilter = 'all' | 'silent';

export function sceneCards(timeline: Timeline, tracksIn: (sceneId: string) => TimelineBar[]): SceneCard[] {
  return timeline.scenes.map((s) => ({ id: s.id, number: s.number, heading: s.heading, mood: s.mood, color: s.color, minutes: s.minutes, music: tracksIn(s.id).map((b) => b.title) }));
}

/** The cards a filter keeps: all of them, or only the scenes with no music. */
export function filterCards(cards: SceneCard[], filter: CardFilter): SceneCard[] {
  return filter === 'silent' ? cards.filter((c) => c.music.length === 0) : cards;
}

/** The view's headline: how many scenes still have no music, or that none lack it. */
export function scoreHeadline(cards: SceneCard[]): string {
  if (cards.length === 0) return '';
  const silent = cards.filter((c) => c.music.length === 0).length;
  if (silent === 0) return 'Every scene has music';
  return `${silent} of ${cards.length} scene${cards.length === 1 ? '' : 's'} ${silent === 1 ? 'has' : 'have'} no music yet`;
}
