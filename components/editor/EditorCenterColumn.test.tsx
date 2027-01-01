// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { EditorCenterColumn } from './EditorCenterColumn';

// A pure move of the page's wiring: it takes the page state as props.
describe('EditorCenterColumn', () => {
  it('is a component taking the page state as props', () => {
    expect(typeof EditorCenterColumn).toBe('function');
    expect(EditorCenterColumn.length).toBe(1);
  });
});
