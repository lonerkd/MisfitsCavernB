// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { pickScript, readScriptChoice, saveScriptChoice } from './scriptChoice';

beforeEach(() => window.localStorage.clear());

describe('the cavern’s script choice', () => {
  it('is remembered per project on this device', () => {
    saveScriptChoice('p1', 's2');
    expect(readScriptChoice('p1')).toBe('s2');
    expect(readScriptChoice('p2')).toBeNull();
  });
  it('falls back to the first script when the remembered one is gone', () => {
    expect(pickScript(['a', 'b'], null, 'b')).toBe('b');
    expect(pickScript(['a', 'b'], null, 'deleted')).toBe('a');
    expect(pickScript([], 'a')).toBeNull();
  });
});
