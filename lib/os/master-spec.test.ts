import { describe, expect, it } from 'vitest';
import { checkMasterFile, deliveryTargets, isStandardFps } from './master-spec';
import type { Probe } from '@/lib/media/probe';

const probe = (over: Partial<Probe> = {}): Probe => ({
  container: 'mov', seconds: 100,
  video: { codec: 'ProRes 422 HQ', fourcc: 'apch', width: 1920, height: 1080, fps: 24, seconds: 100 },
  audio: { codec: 'PCM', fourcc: 'sowt', channels: 2, sampleRate: 48000 }, ...over,
});

describe('checkMasterFile', () => {
  it('passes a clean master', () => {
    expect(checkMasterFile(probe(), { lufs: -24, peakDb: -3 }, { mastering: true, projectFps: 24 }).problems).toEqual([]);
  });
  it('flags a odd frame rate, a viewing codec in a master, wrong rate, loudness and peaks', () => {
    const p = probe({ video: { codec: 'H.264', fourcc: 'avc1', width: 1920, height: 1080, fps: 23.5, seconds: 1 }, audio: { codec: 'AAC', fourcc: 'mp4a', channels: 2, sampleRate: 44100 } });
    const r = checkMasterFile(p, { lufs: -14, peakDb: 0 }, { mastering: true });
    expect(r.problems.length).toBe(5);
  });
  it('compares to the project frame rate and holds a screener only to a viewing codec', () => {
    const r = checkMasterFile(probe({ video: { codec: 'H.264', fourcc: 'avc1', width: 1, height: 1, fps: 25, seconds: 1 } }), null, { mastering: false, projectFps: 24 });
    expect(r.problems).toEqual(['25 fps, but the project shoots 24.']);
  });
  it('says when there is no sound', () => {
    expect(checkMasterFile(probe({ audio: null }), null, { mastering: true }).problems).toEqual(['The file has no sound track.']);
  });
  it('knows the standard rates', () => { expect(isStandardFps(29.97)).toBe(true); expect(isStandardFps(26)).toBe(false); });
});

describe('deliveryTargets (About this project)', () => {
  it('reads the frame rate, frame, mix and release off the answers', () => {
    const t = deliveryTargets({ frame_rate: '23_976', aspect: 'scope', sound_mix: 'surround', platforms: ['broadcast', 'youtube'] });
    expect(t.projectFps).toBe(23.976);
    expect(t.aspect?.name).toBe('2.39:1');
    expect(t.channels).toBe(6);
    expect(t.loudness.target).toBe(-24);
    expect(t.peakCeiling).toBe(-2);
  });
  it('holds a film only released online to the online level, and leaves unanswered questions at the usual numbers', () => {
    expect(deliveryTargets({ platforms: ['youtube', 'social'] }).loudness.target).toBe(-14);
    const none = deliveryTargets({});
    expect(none).toMatchObject({ projectFps: null, channels: null, aspect: null, peakCeiling: -1 });
    expect(none.loudness.target).toBe(-24);
    expect(deliveryTargets(null).projectFps).toBeNull();
  });
});

describe('checkMasterFile against the project', () => {
  it('flags a master at another rate, with stereo for a 5.1 mix, louder than broadcast takes', () => {
    const t = deliveryTargets({ frame_rate: '25', sound_mix: 'surround', platforms: ['broadcast'] });
    const r = checkMasterFile(probe(), { lufs: -20, peakDb: -3, truePeakDb: -1.5 }, { mastering: true, targets: t });
    expect(r.problems).toEqual([
      '24 fps, but the project shoots 25.',
      'The sound has 2 channels, but the project\'s mix is 5.1 (6).',
      'Loudness is -20 LUFS; TV broadcast asks -24 ± 2.',
      'Sound peaks at -1.5 dBTP between samples; keep the true peak under -2.',
    ]);
  });
  it('passes an online film at the online level, and holds the true peak over the sample peak', () => {
    const t = deliveryTargets({ platforms: ['youtube'] });
    expect(checkMasterFile(probe(), { lufs: -14.5, peakDb: -1.2, truePeakDb: -0.4 }, { mastering: true, targets: t }).problems)
      .toEqual(['Sound peaks at -0.4 dBTP between samples; keep the true peak under -1.']);
    expect(checkMasterFile(probe(), { lufs: -14.5, peakDb: -1.2, truePeakDb: -1.1 }, { mastering: true, targets: t }).problems).toEqual([]);
  });
  it('says a wider film in a 16:9 frame is letterboxed, and flags a vertical file for a horizontal film', () => {
    const scope = deliveryTargets({ aspect: 'scope' });
    const r = checkMasterFile(probe(), null, { mastering: true, targets: scope });
    expect(r.problems).toEqual([]);
    expect(r.notes.some((n) => n.includes('letterboxed'))).toBe(true);
    const tall = probe({ video: { codec: 'ProRes 422 HQ', fourcc: 'apch', width: 1080, height: 1920, fps: 24, seconds: 100 } });
    expect(checkMasterFile(tall, null, { mastering: true, targets: scope }).problems).toEqual(['The frame is 1080 × 1920, but the project is 2.39:1.']);
    expect(checkMasterFile(tall, null, { mastering: true, targets: deliveryTargets({ aspect: 'vertical' }) }).problems).toEqual([]);
  });
});
