/**
 * What a failed read says to a person. A dropped connection reaches the page as the browser's own
 * "TypeError: Failed to fetch" (Safari: "Load failed"), which tells nobody what to do; say it plainly.
 * Anything else keeps its own message, or the fallback when it has none.
 */
const NETWORK = /failed to fetch|networkerror|load failed|network request failed|internet disconnected/i;

export function loadErrorText(err: unknown, fallback: string): string {
  const message = typeof err === 'string' ? err : (err as { message?: string } | null)?.message;
  if (message && NETWORK.test(message)) return 'The connection dropped. Check you are online, then try again.';
  return message || fallback;
}
