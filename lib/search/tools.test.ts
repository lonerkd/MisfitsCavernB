import { describe, expect, it } from 'vitest';
import { findTools } from './tools';

const ids = (q: string) => findTools(q).map((p) => p.id);

describe('finding a tool by name', () => {
  it('finds the tool for the words people say', () => {
    expect(ids('budget')).toContain('money');
    expect(ids('call sheet')).toContain('schedule');
    expect(ids('schedule')[0]).toBe('schedule');
    expect(ids('casting')).toContain('cast');
    expect(ids('mood')).toContain('boards');
  });

  it('puts a tool whose own name matches first', () => {
    expect(ids('sound')[0]).toBe('soundtrack');
  });

  it('offers nothing for one letter or for words no tool has', () => {
    expect(ids('b')).toEqual([]);
    expect(ids('zebra')).toEqual([]);
  });

  it('never offers the project page, which needs a project of its own', () => {
    expect(ids('hub')).toEqual([]);
  });
});
