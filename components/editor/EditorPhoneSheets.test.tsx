// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { EditorPhoneSheets } from './EditorPhoneSheets';

// A pure move of the page's wiring: it takes the page state as props.
describe('EditorPhoneSheets', () => {
  it('is a component taking the page state as props', () => {
    expect(typeof EditorPhoneSheets).toBe('function');
    expect(EditorPhoneSheets.length).toBe(1);
  });
});
