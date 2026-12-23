// Subtitles (SubRip .srt and WebVTT .vtt) from a script's dialogue (BACKLOG 4.3).
// A script has no timecode, so every time here is an ESTIMATE, and the export
// says so (the menu, the file's name, the toast, and a NOTE inside a .vtt; .srt
// has no comments). Speech runs at 150 words a minute; everything else between
// speeches advances the clock at a page a minute, as timing.ts measures it.
// A draft to translate from or re-time against the cut, not a delivery file. Pure.
import { parseScript } from './parser';
import { stripPrivate } from './private-text';
import { emphasisSegments } from './emphasis';
import { LINES_PER_PAGE, DEFAULT_SECONDS_PER_PAGE, printedLines, type TimedLine } from './timing';

export const SPOKEN_WORDS_PER_MINUTE = 150;
/** Two lines of 42 characters: a common limit for one subtitle. */
export const CUE_LINE_CHARS = 42;
const CUE_LINES = 2;
const MIN_CUE_MS = 1000;

export interface SubtitleCue {
  startMs: number;
  endMs: number;
  speaker: string;
  /** At most two lines. */
  lines: string[];
}

const plain = (s: string) =>
  emphasisSegments(s.replace(/\[\[.*?\]\]/g, ''))
    .filter((seg) => !seg.marker)
    .map((seg) => seg.text)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();

const speakerOf = (cue: string) => cue.replace(/\(.*?\)/g, '').replace(/[\^@]/g, '').trim();

function wrap(text: string): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line && line.length + 1 + word.length > CUE_LINE_CHARS) { lines.push(line); line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}

export function cuesFromLines(script: TimedLine[]): SubtitleCue[] {
  const cues: SubtitleCue[] = [];
  let clock = 0;
  let speaker = '';
  let speech: string[] = [];
  let between: TimedLine[] = [];

  const flush = () => {
    const text = speech.join(' ').trim();
    speech = [];
    if (!text) return;
    clock += Math.round((printedLines(between) / LINES_PER_PAGE) * DEFAULT_SECONDS_PER_PAGE * 1000);
    between = [];
    const lines = wrap(text);
    for (let i = 0; i < lines.length; i += CUE_LINES) {
      const chunk = lines.slice(i, i + CUE_LINES);
      const words = chunk.join(' ').split(' ').length;
      const ms = Math.max(MIN_CUE_MS, Math.round((words / SPOKEN_WORDS_PER_MINUTE) * 60000));
      cues.push({ startMs: clock, endMs: clock + ms, speaker, lines: chunk });
      clock += ms;
    }
  };

  for (const l of script) {
    if (l.type === 'character') { flush(); speaker = speakerOf(l.text); }
    else if (speaker && (l.type === 'dialogue' || l.type === 'lyric')) {
      const text = plain(l.type === 'lyric' ? l.text.trim().replace(/^~/, '') : l.text);
      if (text) speech.push(text);
    } else if (speaker && l.type === 'parenthetical') {
      continue; // a delivery note is not spoken
    } else {
      flush();
      speaker = '';
      between.push(l);
    }
  }
  flush();
  return cues;
}

export const subtitleCues = (content: string): SubtitleCue[] => cuesFromLines(parseScript(stripPrivate(content)).lines);

function stamp(ms: number, decimal: ',' | '.'): string {
  const p = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}${decimal}${p(ms % 1000, 3)}`;
}

/** A line of dialogue must not read as a cue's time line. */
const noArrow = (s: string) => s.replace(/--!?>/g, '->');

export function toSrt(cues: SubtitleCue[]): string {
  return cues
    .map((c, i) => `${i + 1}\n${stamp(c.startMs, ',')} --> ${stamp(c.endMs, ',')}\n${noArrow(`${c.speaker ? `${c.speaker}: ` : ''}${c.lines.join('\n')}`)}\n`)
    .join('\n');
}

const vttText = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function toVtt(cues: SubtitleCue[]): string {
  const body = cues
    .map((c) => `${stamp(c.startMs, '.')} --> ${stamp(c.endMs, '.')}\n${c.speaker ? `<v ${vttText(c.speaker)}>` : ''}${vttText(c.lines.join('\n'))}\n`)
    .join('\n');
  return `WEBVTT\n\nNOTE\nTimes are estimates made from the script (about ${SPOKEN_WORDS_PER_MINUTE} spoken words a minute, a page a minute between speeches).\nRe-time them against the cut before using them.\n\n${body}`;
}
