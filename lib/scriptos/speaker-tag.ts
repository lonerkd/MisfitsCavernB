// A speaker-tagged line in a podcast, a video script or a game script reads `NAME: speech`. A script in more than one language
// tags the speaker with it, the way a screenplay's cue does: `MARIA (Spanish): Hola.` (BACKLOG 3.21). The tag is accepted only
// when the reader's language data knows a language in it, so `NOTE (aside): ...` stays what it was. Pure.
import { languagesIn } from './languages';

export interface SpeakerLine {
  /** The speaker as written, no tag (`MARIA`). */
  name: string;
  /** The bracket written after the name (`(Spanish)`), when it names a language; null otherwise. */
  tag: string | null;
  /** The speech after the colon. */
  speech: string;
}

const PLAIN = /^([A-Za-z][A-Za-z0-9 .'-]{1,30}):\s*(.+)$/;
const TAGGED = /^([A-Za-z][A-Za-z0-9 .'-]{1,30}?)\s*(\([^()]{1,40}\)):\s*(.+)$/;

/** The speaker, the language tag if it has one, and the speech; null when the line is not a speaker line. */
export function speakerLine(text: string): SpeakerLine | null {
  const plain = text.match(PLAIN);
  if (plain) return { name: plain[1].trim(), tag: null, speech: plain[2] };
  const tagged = text.match(TAGGED);
  if (tagged && languagesIn(tagged[2]).length > 0) return { name: tagged[1].trim(), tag: tagged[2], speech: tagged[3] };
  return null;
}
