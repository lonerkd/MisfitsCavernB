import { describe, it, expect } from 'vitest';
import { subtitleCues, toSrt, toVtt, CUE_LINE_CHARS } from './subtitles';
import { parseTranscript } from '@/lib/studio/transcript';
import { exportChoicesFor, exportChoiceLabel } from './export';

const SCRIPT = `INT. KITCHEN - NIGHT

Mara paces.

MARA (V.O.)
(quietly)
We go at *midnight*.

JONAH
Not before the van gets here, and not before I have counted every single bag twice over, because last time we left one behind.
`;

describe('subtitles from dialogue', () => {
  const cues = subtitleCues(SCRIPT);

  it('takes only what is spoken, with the speaker, without delivery notes or emphasis marks', () => {
    expect(cues[0]).toMatchObject({ speaker: 'MARA', lines: ['We go at midnight.'] });
    expect(cues.map((c) => c.lines.join(' ')).join(' ')).not.toMatch(/paces|quietly|\*/);
  });

  it('keeps cues short, in order and never overlapping, and counts the action before the first line', () => {
    expect(cues.length).toBeGreaterThan(2);
    expect(cues[0].startMs).toBeGreaterThan(0);
    cues.forEach((c, i) => {
      expect(c.lines.length).toBeLessThanOrEqual(2);
      c.lines.forEach((l) => expect(l.length).toBeLessThanOrEqual(CUE_LINE_CHARS));
      expect(c.endMs - c.startMs).toBeGreaterThanOrEqual(1000);
      if (i) expect(c.startMs).toBeGreaterThanOrEqual(cues[i - 1].endMs);
    });
  });

  it('writes SRT and VTT that the suite reads back', () => {
    for (const file of [toSrt(cues), toVtt(cues)]) {
      const back = parseTranscript(file);
      expect(back).toHaveLength(cues.length);
      expect(back[0]).toMatchObject({ speaker: 'MARA', text: 'We go at midnight.', start_ms: cues[0].startMs, end_ms: cues[0].endMs });
    }
  });

  it("numbers SRT cues, uses each format's decimal mark, and says in the VTT that times are estimates", () => {
    expect(toSrt(cues)).toMatch(/^1\n00:00:\d\d,\d{3} --> 00:00:\d\d,\d{3}\nMARA: /);
    expect(toVtt(cues)).toMatch(/^WEBVTT\n\nNOTE\nTimes are estimates/);
    expect(toVtt([{ startMs: 3723004, endMs: 3724004, speaker: 'A', lines: ['<b> & -->'] }])).toContain('01:02:03.004 --> 01:02:04.004\n<v A>&lt;b&gt; &amp; --&gt;');
  });

  it('has no cues for a script without dialogue', () => {
    expect(subtitleCues('INT. HALL - DAY\n\nNobody speaks.\n')).toEqual([]);
  });

  it('is offered for a screenplay, labelled as estimated', () => {
    expect(exportChoicesFor('screenplay')).toEqual(expect.arrayContaining(['srt', 'vtt']));
    expect(exportChoicesFor('prose')).not.toContain('srt');
    expect(exportChoiceLabel('srt')).toBe('Subtitles, estimated times (.srt)');
    expect(exportChoiceLabel('vtt')).toBe('Subtitles, estimated times (.vtt)');
  });
});
