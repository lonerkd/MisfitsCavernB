import { describe, expect, it } from 'vitest';
import { loadErrorText } from './load-error';

describe('loadErrorText', () => {
  it('says a dropped connection plainly, in every browser’s words', () => {
    for (const m of ['TypeError: Failed to fetch', 'Load failed', 'NetworkError when attempting to fetch resource.', 'Network request failed']) {
      expect(loadErrorText(new TypeError(m), 'x')).toMatch(/connection dropped/);
    }
  });
  it('keeps any other message, and falls back when there is none', () => {
    expect(loadErrorText({ message: 'permission denied for table projects' }, 'x')).toBe('permission denied for table projects');
    expect(loadErrorText(null, 'The projects could not be loaded.')).toBe('The projects could not be loaded.');
    expect(loadErrorText({ message: '' }, 'fallback')).toBe('fallback');
    expect(loadErrorText('boom', 'x')).toBe('boom');
  });
});
