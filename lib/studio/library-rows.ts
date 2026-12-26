// The rows a Library link and a Library note are written as (build pack slice 5, Σ11): one place for the title rules and
// the 200, 80 and 5,000 caps, so the Library's own add buttons and a promoted spark make the same row.
import { classifyUrl } from './media-kind';

export const LINK_TITLE_MAX = 200;
export const NOTE_TITLE_MAX = 80;
export const NOTES_MAX = 5000;

export interface LinkInput { url: string; title?: string; notes?: string | null; board?: string | null }
export interface NoteInput { title?: string; text: string; board?: string | null }

/** The media row for a web link, with the address as classifyUrl cleans it; null when it is not a web address. */
export function linkRow(projectId: string, userId: string, input: LinkInput) {
  const link = classifyUrl(input.url);
  if (!link) return null;
  return {
    project_id: projectId,
    kind: link.kind,
    title: (input.title?.trim() || link.title).slice(0, LINK_TITLE_MAX),
    external_url: link.url,
    notes: input.notes?.trim().slice(0, NOTES_MAX) || null,
    board: input.board?.trim() || null,
    created_by: userId,
  };
}

/** The media row for a written note, and whether its text was cut to fit; null when there is nothing to keep. */
export function noteRow(projectId: string, userId: string, input: NoteInput) {
  const whole = input.text.trim();
  const text = whole.slice(0, NOTES_MAX);
  if (!text) return null;
  const title = (input.title?.trim() || text.split('\n')[0]).replace(/\s+/g, ' ').slice(0, NOTE_TITLE_MAX);
  return {
    row: { project_id: projectId, kind: 'note' as const, title, notes: text, board: input.board?.trim() || null, created_by: userId },
    truncated: whole.length > NOTES_MAX,
  };
}
