import { describe, expect, it } from 'vitest';
import { checkMasterFile, isStandardFps } from './master-spec';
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
