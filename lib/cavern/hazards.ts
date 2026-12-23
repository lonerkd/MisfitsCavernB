// The cave's hazards seen from the camera: the tips of the teeth ahead, so the scene can flash them on a beat as a warning. Pure.
import type { Cave } from './cave';

/** Same threshold the runner uses to call a bump a tooth rather than rock. */
export const TOOTH_TIP_MIN = 0.03;

export interface ToothTip { x: number; y: number; edge: 'ceiling' | 'floor' }

/** Tooth tips between two cave x positions, sampled every `step` (cave units = screen heights). A tip is where a tooth reaches furthest into the passage. */
export function toothTips(cave: Cave, from: number, to: number, step = 0.04): ToothTip[] {
  const out: ToothTip[] = [];
  for (let x = from; x <= to; x += step) {
    const f = cave.floorToothAt(x);
    if (f > TOOTH_TIP_MIN && f >= cave.floorToothAt(x - step) && f >= cave.floorToothAt(x + step)) out.push({ x, y: cave.floorAt(x), edge: 'floor' });
    const c = cave.ceilingToothAt(x);
    if (c > TOOTH_TIP_MIN && c >= cave.ceilingToothAt(x - step) && c >= cave.ceilingToothAt(x + step)) out.push({ x, y: cave.ceilingAt(x), edge: 'ceiling' });
  }
  return out;
}
