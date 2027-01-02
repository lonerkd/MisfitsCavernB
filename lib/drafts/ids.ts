/** A new row's id for a staged insert: the sandbox keeps it as the change's key; the database gives the row its own. */
export function randomId(): string {
  return globalThis.crypto.randomUUID();
}
