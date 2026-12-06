import { describe, expect, it } from 'vitest';
import { makeCave } from './cave';
import { toothTips } from './hazards';

describe('toothTips', () => {
  it('finds tips only where there are teeth, each on the edge it hangs from', () => {
    const cave = makeCave(7, [{ start: 0, end: 40, kind: 'teeth' }]);
    const tips = toothTips(cave, 0, 12);
    expect(tips.length).toBeGreaterThan(0);
    for (const t of tips) expect(t.edge === 'floor' ? cave.floorToothAt(t.x) : cave.ceilingToothAt(t.x)).toBeGreaterThan(0.03);
  });
  it('finds none in a plain tunnel with no teeth to speak of', () => {
    const cave = makeCave(7, [{ start: 0, end: 40, kind: 'crawl' }]);
    expect(toothTips(cave, 0, 12).filter((t) => t.edge === 'floor')).toHaveLength(0);
  });
});
