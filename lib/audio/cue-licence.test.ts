import { describe, expect, it } from 'vitest';
import { licenceTone, titleKey, trackLicences } from './cue-licence';

describe('trackLicences', () => {
  const cues = [
    { title: 'Harbour Theme', status: 'cleared' as const },
    { title: 'harbour  theme', status: 'denied' as const },
    { title: 'Night Drive', status: 'original' as const },
    { title: '', status: 'needed' as const },
  ];
  const tracks = [{ id: 't1', title: 'Harbour Theme' }, { id: 't2', title: 'NIGHT DRIVE' }, { id: 't3', title: 'Unlisted' }, { id: 't4', title: '' }];

  it('gives a track the state of the cue with its title, ignoring case and spacing', () => {
    const m = trackLicences(tracks, cues);
    expect(m.get('t2')?.status).toBe('original');
    expect(m.get('t2')?.label).toBe('Original (commissioned)');
  });
  it('shows the worst state when two cues share a title', () => {
    expect(trackLicences(tracks, cues).get('t1')?.status).toBe('denied');
  });
  it('leaves a track no cue names, and an untitled one, without a state', () => {
    const m = trackLicences(tracks, cues);
    expect(m.has('t3')).toBe(false);
    expect(m.has('t4')).toBe(false);
  });
  it('reads a denied cue as danger, an open one as warning and a usable one as ok', () => {
    expect(licenceTone('denied')).toBe('var(--danger)');
    expect(licenceTone('requested')).toBe('var(--warn)');
    expect(licenceTone('cleared')).toBe('var(--ok)');
    expect(titleKey('  A   B ')).toBe('a b');
  });
});
