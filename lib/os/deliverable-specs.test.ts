import { describe, it, expect } from 'vitest';
import { checkDeliverable, hasSpec } from './deliverable-specs';

describe('checkDeliverable', () => {
  it('passes an HD landscape master', () => {
    expect(checkDeliverable('picture-master', { kind: 'video', width: 1920, height: 1080, duration_seconds: 5400 })).toEqual({ checked: true, problems: [] });
  });
  it('says what is wrong with a small or portrait master', () => {
    const r = checkDeliverable('picture-master', { kind: 'video', width: 1280, height: 720, duration_seconds: 60 });
    expect(r.problems[0]).toMatch(/Smaller than expected: 1280 × 720/);
    expect(checkDeliverable('picture-master', { kind: 'video', width: 1080, height: 1920, duration_seconds: 60 }).problems.join(' ')).toMatch(/Not landscape/);
  });
  it('wants a social cut vertical and short', () => {
    expect(checkDeliverable('social-cut', { kind: 'video', width: 1080, height: 1920, duration_seconds: 45 }).problems).toEqual([]);
    const r = checkDeliverable('social-cut', { kind: 'video', width: 1920, height: 1080, duration_seconds: 120 });
    expect(r.problems).toHaveLength(2);
    expect(r.problems.join(' ')).toMatch(/Not vertical/);
    expect(r.problems.join(' ')).toMatch(/Runs 2:00, longer than the 1:30/);
  });
  it('catches the wrong kind of file', () => {
    expect(checkDeliverable('audio-stems', { kind: 'video', duration_seconds: 10 }).problems[0]).toMatch(/should be an audio file, but the file is a video/);
    expect(checkDeliverable('trailer', { kind: 'link' }).problems[0]).toMatch(/but the file is a link/);
  });
  it('cannot judge a picture with no size, and says so rather than failing it', () => {
    const r = checkDeliverable('trailer', { kind: 'video', duration_seconds: 90 });
    expect(r.checked).toBe(false);
    expect(r.problems[0]).toMatch(/size of this file is not known/);
  });
  it('checks a subtitle file by its name or type', () => {
    expect(checkDeliverable('subtitles', { kind: 'document', title: 'film.SRT' }).problems).toEqual([]);
    expect(checkDeliverable('captions', { kind: 'document', title: 'film', mime_type: 'application/x-subrip' }).problems).toEqual([]);
    expect(checkDeliverable('subtitles', { kind: 'document', title: 'film.docx' }).problems[0]).toMatch(/Not an \.srt/);
  });
  it('has no check for a deliverable without a spec', () => {
    expect(hasSpec('press-kit')).toBe(false);
    expect(checkDeliverable('press-kit', { kind: 'document' })).toEqual({ checked: false, problems: [] });
    expect(hasSpec('trailer')).toBe(true);
  });
});
