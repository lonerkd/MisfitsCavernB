// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { activityStore } from '@/lib/island/activityStore';
import { CAPTURE_OPEN_EVENT, RECORDING_ACTIVITY, createRecorder } from './recorder';

class FakeRecorder {
  static isTypeSupported = () => true;
  state: 'inactive' | 'recording' = 'inactive';
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor(public stream: unknown, public opts: unknown) {}
  start() { this.state = 'recording'; }
  stop() { this.state = 'inactive'; this.ondataavailable?.({ data: new Blob(['abc']) }); this.onstop?.(); }
}

const track = { stop: vi.fn() };
let clock = 1_000_000;

beforeEach(() => {
  vi.useFakeTimers();
  clock = 1_000_000;
  vi.stubGlobal('MediaRecorder', FakeRecorder);
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn(async () => ({ getTracks: () => [track] })) } });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); activityStore.clear(RECORDING_ACTIVITY); });

const held = () => activityStore.getSnapshot().find((a) => a.id === RECORDING_ACTIVITY);

describe('the suite recorder', () => {
  it('holds the island while it records, with a clock and a Stop', async () => {
    const r = createRecorder({ now: () => clock });
    await r.start({ dictate: false });
    expect(r.getSnapshot().state).toBe('recording');
    expect(held()?.title).toBe('Recording');
    expect(held()?.detail).toBe('0:00');
    clock += 42_000;
    vi.advanceTimersByTime(1000);
    expect(held()?.detail).toBe('0:42');
    expect(held()?.controls?.[0].label).toBe('Stop');
  });

  it('Stop from the island keeps the memo, lets go of the island and opens Capture', async () => {
    const r = createRecorder({ now: () => clock });
    const opened = vi.fn();
    window.addEventListener(CAPTURE_OPEN_EVENT, opened);
    await r.start({ dictate: false });
    clock += 5_000;
    held()!.controls![0].run();
    expect(held()).toBeUndefined();
    expect(track.stop).toHaveBeenCalled();
    expect(opened).toHaveBeenCalledTimes(1);
    const f = r.take();
    expect(f?.duration).toBe(5);
    expect(f?.blob.size).toBe(3);
    expect(r.take()).toBeNull();
    window.removeEventListener(CAPTURE_OPEN_EVENT, opened);
  });

  it('a stop from Capture itself does not reopen Capture', async () => {
    const r = createRecorder({ now: () => clock });
    const opened = vi.fn();
    window.addEventListener(CAPTURE_OPEN_EVENT, opened);
    await r.start({ dictate: false });
    r.stop();
    expect(opened).not.toHaveBeenCalled();
    expect(r.getSnapshot().finished).not.toBeNull();
    window.removeEventListener(CAPTURE_OPEN_EVENT, opened);
  });

  it('says so when the microphone is blocked', async () => {
    (navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('denied'));
    const r = createRecorder();
    await r.start({ dictate: false });
    expect(r.getSnapshot().state).toBe('denied');
    expect(held()).toBeUndefined();
  });
});
