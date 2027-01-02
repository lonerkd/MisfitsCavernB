// A unit test must never open a real network socket. Realtime channels that are not mocked connect through the global
// WebSocket to whatever NEXT_PUBLIC_SUPABASE_URL names (in CI, the real project), and when the connection completes after the
// test file has moved on, Node's undici throws "The \"event\" argument must be an instance of Event" outside any test:
// Vitest reports an unhandled error, `checks` fails, and every test is green. This guard turns that into a failure of the
// test that opened the socket, with its name and the address, so the missing mock is fixed where it is.
import { afterEach, expect } from 'vitest';

const attempts: string[] = [];
const G = globalThis as unknown as { WebSocket?: unknown; __noRealSocket?: boolean };

if (!G.__noRealSocket) {
  G.__noRealSocket = true;
  class NoRealSocket {
    static readonly CONNECTING = 0;
    static readonly OPEN = 1;
    static readonly CLOSING = 2;
    static readonly CLOSED = 3;
    readonly readyState = 3;
    onopen: unknown = null;
    onclose: unknown = null;
    onerror: unknown = null;
    onmessage: unknown = null;
    constructor(url: unknown) { attempts.push(String(url).replace(/apikey=[^&]*/, 'apikey=…')); }
    send() {}
    close() {}
    addEventListener() {}
    removeEventListener() {}
  }
  G.WebSocket = NoRealSocket;
}

afterEach(() => {
  if (!attempts.length) return;
  const opened = attempts.splice(0).join(', ');
  throw new Error(`"${expect.getState().currentTestName ?? 'a test'}" opened a real WebSocket (${opened}). Mock the Supabase client or the hook that subscribes (for example useLiveRows).`);
});

// A component test that renders and never unmounts leaves its tree mounted when the file ends. Vitest runs without globals, so
// Testing Library's own automatic cleanup never registers; the tree then outlives the test, and anything it scheduled (next/link's
// idle-callback prefetch, a debounce, a poll) fires after jsdom is torn down: "ReferenceError: window is not defined" as an
// unhandled error after every test has passed, which fails `checks` now and then (LoungeRail, BudgetLines, ...). Unmount after each
// test, as Testing Library does where it has globals. Only where there is a DOM, and the library is loaded only then.
afterEach(async () => {
  if (typeof document === 'undefined') return;
  const { cleanup } = await import('@testing-library/react');
  cleanup();
});
