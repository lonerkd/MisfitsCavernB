import { describe, it, expect } from 'vitest';
import { isComplete, isAnswered, firstUnanswered, answeredCount, buildSkeleton, skeletonFountain, templateSkeleton, writesPlaces, INTERVIEW_QUESTIONS } from './interview';
import { interviewQuestions } from './interview-forms';
import { FORM_WORDS, type CreativeForm } from './forms';
import { parseScript } from '@/lib/scriptos/parser';
import { getStructure } from './structures';

const full = { premise: 'p', protagonistWant: 'w', protagonistNeed: 'n', centralConflict: 'c', theme: 't', ending: 'e', turningPoints: ['a', 'b'] };

describe('story interview', () => {
  it('has 7 questions, each with a reason', () => {
    expect(INTERVIEW_QUESTIONS).toHaveLength(7);
    for (const q of INTERVIEW_QUESTIONS) expect(q.why.length).toBeGreaterThan(20);
  });
  it('isComplete false when empty or blank, true when full', () => {
    expect(isComplete({})).toBe(false);
    expect(isComplete({ ...full, premise: '   ' })).toBe(false);
    expect(isComplete(full)).toBe(true);
  });
  it('resumes at the first unanswered question', () => {
    expect(firstUnanswered({})).toBe(0);
    expect(firstUnanswered({ premise: 'x', protagonistWant: 'y' })).toBe(2);
    expect(firstUnanswered(full)).toBe(7);
    expect(answeredCount({ premise: 'x', turningPoints: ['', ' '] })).toBe(1);
    expect(isAnswered({ turningPoints: ['x'] }, 'turningPoints')).toBe(true);
  });
  it('buildSkeleton uses structure beats, ignoring blank turning points', () => {
    const sk = buildSkeleton({ ...full, turningPoints: ['a', '', 'b'] }, [{ name: 'Inciting', position: 0.12 }, { name: 'Climax', position: 0.9 }]);
    expect(sk).toEqual([{ title: 'a', beat: 'Inciting', position: 0.12 }, { title: 'b', beat: 'Climax', position: 0.9 }]);
  });
  it('buildSkeleton falls back to turning points when no structure', () => {
    expect(buildSkeleton(full, []).map((s) => s.title)).toEqual(['a', 'b']);
  });
});

describe('skeletonFountain', () => {
  const sk = buildSkeleton(full, [{ name: 'Inciting incident', position: 0.12 }, { name: 'Climax', position: 0.9 }]);
  it('writes a real heading, a synopsis and a beat note per scene, and the reader finds two scenes', () => {
    const { text, added } = skeletonFountain(sk, '');
    expect(added).toBe(2);
    const { lines, scenes } = parseScript(text);
    expect(scenes).toHaveLength(2);
    expect(lines.some((l) => l.type === 'synopsis')).toBe(true);
    expect(lines.some((l) => l.type === 'note')).toBe(true);
  });
  it('is idempotent: applying twice adds nothing the second time', () => {
    const once = skeletonFountain(sk, '').text;
    const again = skeletonFountain(sk, once);
    expect(again).toMatchObject({ text: '', added: 0, skipped: 2 });
  });
  it('only adds the beats the script lacks', () => {
    const once = skeletonFountain([sk[0]], '').text;
    const next = skeletonFountain(sk, once);
    expect(next.added).toBe(1);
    expect(next.text).toContain('Climax');
  });
});

describe('templateSkeleton', () => {
  it('applies every beat of a structure, once', () => {
    const beats = getStructure('story-circle')!.beats;
    const sk = templateSkeleton(beats);
    expect(sk.map((s) => s.beat)).toEqual(beats.map((b) => b.name));
    const { text, added } = skeletonFountain(sk, '');
    expect(added).toBe(beats.length);
    expect(parseScript(text).scenes).toHaveLength(beats.length);
    expect(skeletonFountain(sk, text).added).toBe(0);
  });
});

describe('each form asks its own interview (3.80)', () => {
  const forms = Object.keys(FORM_WORDS) as CreativeForm[];
  it('film, and a form with no questions of its own, ask the film questions word for word', () => {
    expect(interviewQuestions('film')).toBe(INTERVIEW_QUESTIONS);
    expect(interviewQuestions('other')).toBe(INTERVIEW_QUESTIONS);
    expect(interviewQuestions(null)).toBe(INTERVIEW_QUESTIONS);
  });
  it.each(forms)('%s: seven questions under the same keys, each with a reason and an example', (form) => {
    const qs = interviewQuestions(form);
    expect(qs.map((q) => q.id)).toEqual(INTERVIEW_QUESTIONS.map((q) => q.id));
    for (const q of qs) {
      expect(q.question.trim().endsWith('?') || q.question.includes('one per line')).toBe(true);
      expect(q.why.length).toBeGreaterThan(20);
      expect(q.placeholder.trim()).not.toBe('');
    }
  });
  it('a song is asked about its hook and a game about its core verb', () => {
    expect(interviewQuestions('music').find((q) => q.id === 'theme')!.question).toMatch(/hook/);
    expect(interviewQuestions('game').find((q) => q.id === 'protagonistWant')!.question).toMatch(/core verb/);
    expect(interviewQuestions('design').find((q) => q.id === 'premise')!.question).toMatch(/brief/);
  });
  it('every form other than film and other has words of its own', () => {
    for (const form of forms.filter((f) => f !== 'film' && f !== 'other')) {
      expect(interviewQuestions(form)).not.toBe(INTERVIEW_QUESTIONS);
      expect(interviewQuestions(form).map((q) => q.question)).not.toEqual(INTERVIEW_QUESTIONS.map((q) => q.question));
    }
  });
});

describe('a skeleton in a script that is not a screenplay (3.80)', () => {
  const sk = templateSkeleton(getStructure('verse-chorus')!.beats);
  it('a screenplay still gets places to fill in', () => {
    expect(writesPlaces('screenplay')).toBe(true);
    expect(writesPlaces(null)).toBe(true);
    expect(skeletonFountain(sk, '').fill).toMatch(/TBD/);
  });
  it.each(['prose', 'treatment'] as const)('%s gets a # heading per part, and the reader finds every part', (format) => {
    const { text, added, fill } = skeletonFountain(sk, '', format);
    expect(text).not.toContain('INT. TBD');
    expect(text).toMatch(/^# /m);
    expect(fill).not.toMatch(/TBD/);
    expect(parseScript(text, format).scenes).toHaveLength(added);
  });
  it.each(['podcast', 'video-script', 'game-script'] as const)('%s gets a forced heading per part, and the reader finds every part', (format) => {
    const { text, added } = skeletonFountain(sk, '', format);
    expect(text).not.toContain('INT. TBD');
    expect(parseScript(text, format).scenes).toHaveLength(added);
    expect(skeletonFountain(sk, text, format).added).toBe(0);
  });
});

describe('a song, book or game read as a screenplay (review of #1250)', () => {
  const sk = templateSkeleton(getStructure('verse-chorus')!.beats);
  it('gets section headings, not places, and the message names sections', () => {
    expect(writesPlaces('screenplay', 'music')).toBe(false);
    expect(writesPlaces('screenplay', 'film')).toBe(true);
    expect(writesPlaces('screenplay', 'other')).toBe(true);
    const { text, added, fill, unit } = skeletonFountain(sk, '', 'screenplay', 'music');
    expect(text).not.toContain('INT. TBD');
    expect(fill).not.toMatch(/TBD/);
    expect(unit).toBe('section');
    expect(parseScript(text, 'screenplay').scenes).toHaveLength(added);
  });
  it('a title that starts with dots, or is blank, still makes a heading', () => {
    const odd = [{ title: '...and then the storm', beat: 'Storm', position: 0.5 }, { title: '   ', beat: 'Calm', position: 0.9 }];
    const { text } = skeletonFountain(odd, '', 'podcast');
    expect(text).toContain('.AND THEN THE STORM');
    expect(text).toContain('.CALM');
    expect(parseScript(text, 'podcast').scenes).toHaveLength(2);
  });
});
