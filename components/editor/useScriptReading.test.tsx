// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useScriptReading } from './useScriptReading';
import { READ_OFF_THREAD_CHARS, readScript } from '@/lib/scriptos/read-script';

const short = 'INT. KITCHEN - NIGHT\n\nMAYA\nWe should go.\n';
const long = (tag: string) => (`INT. ROOM ${tag} - NIGHT\n\nRain on the window, a long line of action.\n\nMAYA\nWe should go.\n\n`).repeat(Math.ceil(READ_OFF_THREAD_CHARS / 60) + 10);

class FakeWorker {
  static all: FakeWorker[] = [];
  onmessage: ((e: MessageEvent) => void) | null = null;
  onerror: (() => void) | null = null;
  sent: Array<{ id: number; source: string; key?: string | null }> = [];
  terminated = false;
  constructor() { FakeWorker.all.push(this); }
  postMessage(m: { id: number; source: string; key?: string | null }) { this.sent.push(m); }
  terminate() { this.terminated = true; }
  answer(i = this.sent.length - 1) { const m = this.sent[i]; this.onmessage?.({ data: { id: m.id, key: m.key, reading: readScript(m.source, 'screenplay') } } as MessageEvent); }
  fail() { const m = this.sent[this.sent.length - 1]; this.onmessage?.({ data: { id: m.id, error: 'boom' } } as MessageEvent); }
}

afterEach(() => { vi.unstubAllGlobals(); FakeWorker.all = []; });

describe('useScriptReading', () => {
  it('reads a short script in place, with no worker', () => {
    vi.stubGlobal('Worker', FakeWorker);
    const { result } = renderHook(() => useScriptReading(short, 'screenplay', undefined, 's1'));
    expect(result.current.lines.some((l) => l.type === 'character')).toBe(true);
    expect(FakeWorker.all).toHaveLength(0);
  });

  it('reads a long script in place first, then from the worker, one job at a time', () => {
    vi.stubGlobal('Worker', FakeWorker);
    const a = long('A');
    const { result, rerender } = renderHook(({ s }) => useScriptReading(s, 'screenplay', undefined, 's1'), { initialProps: { s: a } });
    expect(result.current.lines.length).toBeGreaterThan(0); // opened styled, read in place once
    const w = FakeWorker.all[0];
    expect(w.sent).toHaveLength(1);
    act(() => w.answer());
    // Typing three times while the worker is busy sends only the newest text next.
    const b = long('B'), c = long('C'), d = long('D');
    rerender({ s: b });
    expect(w.sent).toHaveLength(2);
    rerender({ s: c });
    rerender({ s: d });
    expect(w.sent).toHaveLength(2);
    act(() => w.answer());
    expect(w.sent).toHaveLength(3);
    expect(w.sent[2].source).toBe(d);
    act(() => w.answer());
    expect(result.current.lines[0].text).toContain('ROOM D');
  });

  it('goes back to reading in place when the worker fails', () => {
    vi.stubGlobal('Worker', FakeWorker);
    const a = long('A');
    const { result, rerender } = renderHook(({ s }) => useScriptReading(s, 'screenplay', undefined, 's1'), { initialProps: { s: a } });
    const w = FakeWorker.all[0];
    act(() => w.answer());
    rerender({ s: long('B') });
    act(() => w.fail());
    expect(w.terminated).toBe(true);
    rerender({ s: long('C') });
    expect(result.current.lines[0].text).toContain('ROOM C');
  });
});
