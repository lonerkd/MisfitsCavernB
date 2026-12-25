// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { nextIndex, stepField, swipeStep, typableFields } from './fieldStep';

describe('swipeStep', () => {
  it('left is forward, right is back, and short or mostly vertical moves are nothing', () => {
    expect(swipeStep(-60, 5)).toBe(1);
    expect(swipeStep(60, -5)).toBe(-1);
    expect(swipeStep(-20, 0)).toBe(0);
    expect(swipeStep(-60, 50)).toBe(0);
  });
});

describe('nextIndex', () => {
  it('wraps, and goes nowhere with one field or none focused', () => {
    expect(nextIndex(2, 1, 3)).toBe(0);
    expect(nextIndex(0, -1, 3)).toBe(2);
    expect(nextIndex(0, 1, 1)).toBe(-1);
    expect(nextIndex(-1, 1, 3)).toBe(-1);
  });
});

describe('stepField', () => {
  const page = () => {
    document.body.innerHTML = '<input id="a"><input id="b" disabled><input id="c" type="checkbox"><input id="d" readonly><textarea id="e"></textarea><input id="f">';
    // jsdom has no layout: say every element is visible.
    document.querySelectorAll('input,textarea').forEach((el) => Object.defineProperty(el, 'offsetWidth', { value: 10 }));
  };
  it('lists only fields a person can type in, in page order', () => {
    page();
    expect(typableFields(document).map((e) => e.id)).toEqual(['a', 'e', 'f']);
  });
  it('moves focus forward and back through them, wrapping', () => {
    page();
    (document.getElementById('a') as HTMLElement).focus();
    expect(stepField(document, 1)?.id).toBe('e');
    expect(stepField(document, 1)?.id).toBe('f');
    expect(stepField(document, 1)?.id).toBe('a');
    expect(stepField(document, -1)?.id).toBe('f');
  });
  it('does nothing when focus is not in a field', () => {
    page();
    (document.activeElement as HTMLElement).blur();
    expect(stepField(document, 1)).toBeNull();
  });
});
