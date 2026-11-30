// Which of a project's scripts the cavern's journey follows. Remembered on this device only (a convenience, not project data).
const keyFor = (projectId: string) => `mc_cavern_script:${projectId}`;

export function readScriptChoice(projectId: string): string | null {
  try { return window.localStorage.getItem(keyFor(projectId)); } catch { return null; }
}

export function saveScriptChoice(projectId: string, scriptId: string): void {
  try { window.localStorage.setItem(keyFor(projectId), scriptId); } catch { /* storage off: the choice lasts while the cave is open */ }
}

/** The first wanted script the project still has, else its first (the most recently updated). */
export function pickScript(ids: string[], ...wanted: Array<string | null | undefined>): string | null {
  return wanted.find((w): w is string => !!w && ids.includes(w)) ?? ids[0] ?? null;
}
