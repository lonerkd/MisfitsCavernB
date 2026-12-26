// How a script reads in a picker (4.12): a branch says which script it branches from, when that one is in the list.
import type { ProjectScript } from './index';

export function scriptPickerLabel(script: ProjectScript, all: ProjectScript[]): string {
  const source = script.branch_of ? all.find((x) => x.id === script.branch_of) : null;
  return source ? `${script.title} · branch of “${source.title}”` : script.title;
}
