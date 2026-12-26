import { describe, expect, it } from 'vitest';
import { attendanceLine, isMeetCode, meetCode, meetLinkIn, readParticipants, readRecords } from './meet';

describe('meet links', () => {
  it('finds a Meet link in text and reads its code', () => {
    expect(meetLinkIn('Call here: https://meet.google.com/abc-defg-hij thanks')).toBe('https://meet.google.com/abc-defg-hij');
    expect(meetCode('https://meet.google.com/abc-defg-hij')).toBe('abc-defg-hij');
    expect(meetLinkIn('https://meet.google.com/abc-defg-hijk')).toBeNull();
    expect(meetLinkIn('http://meet.google.com/abc-defg-hij')).toBeNull();
    expect(meetLinkIn('https://evil.example/meet.google.com/abc-defg-hij')).toBeNull();
    expect(meetLinkIn(null)).toBeNull();
    expect(isMeetCode('abc-defg-hij')).toBe(true);
    expect(isMeetCode('abc-defg-hij"; drop')).toBe(false);
  });
});

describe('attendance', () => {
  it('reads participants of every kind, earliest first', () => {
    const body = { participants: [
      { signedinUser: { displayName: 'Bo' }, earliestStartTime: '2026-12-26T10:05:00Z' },
      { anonymousUser: { displayName: 'Ana' }, earliestStartTime: '2026-12-26T10:00:00Z', latestEndTime: '2026-12-26T10:30:00Z' },
      { phoneUser: { displayName: '+1 *** 0100' }, earliestStartTime: '2026-12-26T10:10:00Z' },
      { anonymousUser: {} },
    ] };
    expect(readParticipants(body).map((p) => [p.name, p.kind])).toEqual([['Someone', 'guest'], ['Ana', 'guest'], ['Bo', 'account'], ['+1 *** 0100', 'phone']]);
    expect(readParticipants(null)).toEqual([]);
  });
  it('keeps only well-formed records, newest first', () => {
    const body = { conferenceRecords: [
      { name: 'conferenceRecords/a1', startTime: '2026-12-20T10:00:00Z' },
      { name: 'conferenceRecords/b2', startTime: '2026-12-26T10:00:00Z' },
      { name: '../x' },
    ] };
    expect(readRecords(body).map((r) => r.name)).toEqual(['conferenceRecords/b2', 'conferenceRecords/a1']);
  });
  it('says who joined the latest call in a line', () => {
    const people = readParticipants({ participants: [
      { signedinUser: { displayName: 'Ana' } }, { signedinUser: { displayName: 'Bo' } }, { anonymousUser: {} }, { anonymousUser: {} },
    ] });
    expect(attendanceLine([{ start: '2026-12-26T10:00:00Z', end: null, people }], () => 'Dec 26')).toBe('Who joined the Meet on Dec 26: Ana, Bo and 2 guests.');
    expect(attendanceLine([], () => '')).toBe('Nobody has joined this Meet yet.');
  });
});
