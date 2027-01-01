import { describe, it, expect } from 'vitest';
import { MAX_VOICE_BYTES, MAX_VOICE_SAMPLES, samplesOf, voiceFileProblem, voiceLabelFromFile, type VoiceSample } from './voice';

const file = (over: Partial<{ name: string; size: number; type: string }> = {}) => ({ name: 'take.webm', size: 1000, type: 'audio/webm', ...over });

describe('voice samples', () => {
  it('takes an audio file of a sensible size while the card has room', () => {
    expect(voiceFileProblem(file(), 0)).toBeNull();
    expect(voiceFileProblem(file(), MAX_VOICE_SAMPLES - 1)).toBeNull();
  });
  it('says what to do when it cannot', () => {
    expect(voiceFileProblem(file(), MAX_VOICE_SAMPLES)).toMatch(/remove one/);
    expect(voiceFileProblem(file({ type: 'image/png', name: 'pic.png' }), 0)).toMatch(/not an audio file/);
    expect(voiceFileProblem(file({ size: 0 }), 0)).toMatch(/empty/);
    expect(voiceFileProblem(file({ size: MAX_VOICE_BYTES + 1 }), 0)).toMatch(/over 10 MB/);
  });
  it('names a sample from its file and lists a character\'s own, oldest first', () => {
    expect(voiceLabelFromFile('angry_kitchen-02.m4a')).toBe('angry kitchen 02');
    const v = (id: string, character_id: string, created_at: string) => ({ id, character_id, created_at }) as VoiceSample;
    expect(samplesOf([v('b', 'M', '2027-01-02'), v('x', 'L', '2027-01-01'), v('a', 'M', '2027-01-01')], 'M').map((x) => x.id)).toEqual(['a', 'b']);
  });
});
