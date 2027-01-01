import { describe, expect, it } from 'vitest';
import type { ProjectFormat } from '@/lib/formats/core';
import { FILM_STAGES, MAKER_STAGES, MAKING, formatForMaking, makingForFormat, phaseForStage, stagesFor } from './making';

const fmt = (name: string, extra: Partial<ProjectFormat['rules']> = {}): ProjectFormat => ({
  name, blurb: '', icon: 'film', script_format: 'screenplay', position: 0, kinds: [], required_roles: [],
  rules: { phase_labels: {}, skip_phases: [], skip_milestones: [], approval_gates: [], ...extra },
});
const TODAY = ['Feature', 'Short Film', 'Podcast', 'Video Game', 'YouTube', 'Blog / Newsletter', 'Advertising', 'Notes', 'Other'].map((n) => fmt(n));
const kind = (id: string) => MAKING.find((k) => k.id === id)!;

describe('what are you making', () => {
  it('picks the format that fits each kind of work', () => {
    expect(formatForMaking(kind('film'), TODAY)).toBe('Feature');
    expect(formatForMaking(kind('podcast'), TODAY)).toBe('Podcast');
    expect(formatForMaking(kind('game'), TODAY)).toBe('Video Game');
    expect(formatForMaking(kind('notes'), TODAY)).toBe('Notes');
  });

  it('starts music, books and design in their own formats once they exist, and in Other until then', () => {
    expect(formatForMaking(kind('music'), TODAY)).toBe('Other');
    expect(formatForMaking(kind('music'), [...TODAY, fmt('Music')])).toBe('Music');
    expect(formatForMaking(kind('book'), [...TODAY, fmt('Book')])).toBe('Book');
    expect(formatForMaking(kind('design'), [...TODAY, fmt('Design')])).toBe('Design');
  });

  it('never starts a non-film kind as a film when the formats list failed to load', () => {
    expect(formatForMaking(kind('music'), [])).toBe('Other');
    expect(formatForMaking(kind('film'), [])).toBe('Feature');
  });

  it('follows a format picked by hand', () => {
    expect(makingForFormat('Short Film')?.id).toBe('film');
    expect(makingForFormat('Commercial')?.id).toBe('film');
    expect(makingForFormat('Advertising')?.id).toBe('ads');
    expect(makingForFormat('Podcast')?.id).toBe('podcast');
    expect(makingForFormat('Something new')).toBeNull();
  });

  it('keeps the film words for a film and uses the maker words elsewhere', () => {
    expect(stagesFor('Feature', null)).toBe(FILM_STAGES);
    expect(stagesFor('Podcast', null).map((s) => s.label)).toEqual(['Just an idea', 'Making it', 'Finishing it', 'Sharing it']);
    expect(stagesFor('Notes', { ...fmt('Notes').rules, phased: false })).toEqual([]);
  });

  it('starts a stage in the phase before it when the format skips that phase', () => {
    const skipsPost = fmt('X', { skip_phases: ['post-production'] }).rules;
    expect(phaseForStage(MAKER_STAGES, 'finishing', skipsPost)).toBe('production');
    expect(phaseForStage(MAKER_STAGES, 'making', null)).toBe('production');
    expect(phaseForStage(MAKER_STAGES, 'sharing', null)).toBe('delivery');
    expect(phaseForStage(FILM_STAGES, 'planning', null)).toBe('pre-production');
  });
});
