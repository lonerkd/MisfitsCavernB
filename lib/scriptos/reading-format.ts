import type { ScriptFormat } from '@/lib/formats/script-formats';

/**
 * Which reading rules a script is read with. The one place that decides it, so the editor and the Studio, the two
 * surfaces that write the scene index, always agree. Copy, podcast, video-script, prose, game-script, lyrics, documentary-outline and treatment scripts have rules of
 * their own in the parser (a treatment's headings are its scenes, its quoted lines are dialogue, the rest is prose);
 * every other format (screenplay, teleplay, stage play, or a script with no format yet) is read as a screenplay.
 */
export function readingFormat(format: string | null | undefined): ScriptFormat {
  return format === 'copy' || format === 'podcast' || format === 'doc-outline' || format === 'video-script' || format === 'prose' || format === 'game-script' || format === 'treatment' || format === 'lyrics' ? format : 'screenplay';
}
