// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { MAX_RECORD_SECONDS, recordingKind, useVoiceRecorder } from './useVoiceRecorder';

class FakeRecorder {
  static last: FakeRecorder | null = null;
  state: 'inactive' | 'recording' = 'inactive';
  mimeType = 'audio/webm;codecs=opus';
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor(public stream: unknown) { FakeRecorder.last = this; }
  start() { this.state = 'recording'; }
  stop() { this.state = 'inactive'; this.ondataavailable?.({ data: new Blob(['voice'], { type: 'audio/webm;codecs=opus' }) }); this.onstop?.(); }
}

function Probe({ onFile }: { onFile: (f: File) => void }) {
  const r = useVoiceRecorder(onFile);
  return <div><span data-testid="state">{r.state}</span><span data-testid="secs">{r.seconds}</span>
    <button onClick={() => void r.start()}>start</button><button onClick={r.stop}>stop</button></div>;
}

const track = { stop: vi.fn() };
beforeEach(() => {
  vi.useFakeTimers();
  track.stop.mockClear();
  vi.stubGlobal('MediaRecorder', FakeRecorder);
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [track] }) } });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('recordingKind', () => {
  it('drops the codec list and names the file by its format', () => {
    expect(recordingKind('audio/webm;codecs=opus')).toEqual({ type: 'audio/webm', ext: 'webm' });
    expect(recordingKind('audio/mp4')).toEqual({ type: 'audio/mp4', ext: 'm4a' });
    expect(recordingKind('')).toEqual({ type: 'audio/webm', ext: 'webm' });
  });
});

describe('useVoiceRecorder', () => {
  it('records, counts seconds and hands back an audio file when stopped, freeing the microphone', async () => {
    const onFile = vi.fn();
    render(<Probe onFile={onFile} />);
    expect(screen.getByTestId('state').textContent).toBe('idle');
    await act(async () => { screen.getByText('start').click(); });
    expect(screen.getByTestId('state').textContent).toBe('recording');
    await act(async () => { vi.advanceTimersByTime(3000); });
    expect(screen.getByTestId('secs').textContent).toBe('3');
    await act(async () => { screen.getByText('stop').click(); });
    expect(screen.getByTestId('state').textContent).toBe('idle');
    expect(track.stop).toHaveBeenCalled();
    const file = onFile.mock.calls[0][0] as File;
    expect(file.name).toBe('recording.webm');
    expect(file.type).toBe('audio/webm');
    expect(file.size).toBeGreaterThan(0);
  });

  it('says denied, and saves nothing, when the microphone is refused', async () => {
    (navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('NotAllowedError'));
    const onFile = vi.fn();
    render(<Probe onFile={onFile} />);
    await act(async () => { screen.getByText('start').click(); });
    expect(screen.getByTestId('state').textContent).toBe('denied');
    expect(onFile).not.toHaveBeenCalled();
  });

  it('stops by itself at the limit', async () => {
    const onFile = vi.fn();
    render(<Probe onFile={onFile} />);
    await act(async () => { screen.getByText('start').click(); });
    await act(async () => { vi.advanceTimersByTime(MAX_RECORD_SECONDS * 1000 + 1000); });
    expect(screen.getByTestId('state').textContent).toBe('idle');
    expect(onFile).toHaveBeenCalledTimes(1);
  });

  it('is unsupported without a recorder', () => {
    vi.stubGlobal('MediaRecorder', undefined);
    render(<Probe onFile={vi.fn()} />);
    expect(screen.getByTestId('state').textContent).toBe('unsupported');
  });
});
