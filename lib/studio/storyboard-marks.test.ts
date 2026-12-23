import { describe, it, expect } from 'vitest';
import { addTag, arrowFromDrag, arrowHead, cleanTag, parseArrows, MAX_ARROWS, MAX_TAGS, MAX_TAG_LENGTH } from './storyboard-marks';

describe('parseArrows', () => {
  it('keeps well-formed arrows and drops the rest', () => {
    expect(parseArrows([{ x1: 10, y1: 20, x2: 300, y2: 400 }, { x1: 'a' }, null, 5, { x1: 1, y1: 2, x2: 3 }])).toEqual([{ x1: 10, y1: 20, x2: 300, y2: 400 }]);
    expect(parseArrows(null)).toEqual([]);
    expect(parseArrows({})).toEqual([]);
  });
  it('keeps every point inside the frame, and no more than twelve arrows', () => {
    expect(parseArrows([{ x1: -5, y1: 9999, x2: 2000.4, y2: 10.6 }])).toEqual([{ x1: 0, y1: 900, x2: 1600, y2: 11 }]);
    expect(parseArrows(Array.from({ length: 30 }, () => ({ x1: 0, y1: 0, x2: 100, y2: 100 })))).toHaveLength(MAX_ARROWS);
  });
});

describe('arrowFromDrag', () => {
  it('scales a drag on the card into frame units', () => {
    expect(arrowFromDrag({ x: 0, y: 0 }, { x: 160, y: 90 }, { width: 320, height: 180 })).toEqual({ x1: 0, y1: 0, x2: 800, y2: 450 });
  });
  it('ignores a click or a tiny drag, and a frame with no size', () => {
    expect(arrowFromDrag({ x: 10, y: 10 }, { x: 12, y: 11 }, { width: 320, height: 180 })).toBeNull();
    expect(arrowFromDrag({ x: 0, y: 0 }, { x: 50, y: 50 }, { width: 0, height: 0 })).toBeNull();
  });
});

describe('arrowHead', () => {
  it('draws the barbs behind the tip', () => {
    expect(arrowHead({ x1: 0, y1: 0, x2: 100, y2: 0 }, 40)).toBe('65,-20 100,0 65,20');
  });
});

describe('tags', () => {
  it('cleans a tag to one short line', () => {
    expect(cleanTag('  push   in \n')).toBe('push in');
    expect(cleanTag('x'.repeat(60))).toHaveLength(MAX_TAG_LENGTH);
  });
  it('adds a tag once, up to eight', () => {
    expect(addTag([], ' OTS ')).toEqual(['OTS']);
    expect(addTag(['OTS'], 'ots')).toEqual(['OTS']);
    expect(addTag(['OTS'], '   ')).toEqual(['OTS']);
    const full = Array.from({ length: MAX_TAGS }, (_, i) => `t${i}`);
    expect(addTag(full, 'more')).toEqual(full);
  });
});
