import { describe, expect, it, vi } from 'vitest';
import { leaveAfterAuth } from './navigate';

function fakeWindow(path: string) {
  const timers: Array<() => void> = [];
  const location = { pathname: path, replace: vi.fn((to: string) => { location.pathname = to; }) };
  return { win: { location, setTimeout: (fn: () => void) => { timers.push(fn); return 1; } } as unknown as Window, location, fire: () => timers.forEach((t) => t()) };
}

describe('leaveAfterAuth', () => {
  it('navigates in the app and leaves it at that when the page moves', () => {
    const { win, location, fire } = fakeWindow('/auth');
    const router = { replace: vi.fn(() => { location.pathname = '/studio'; }), refresh: vi.fn() };
    leaveAfterAuth(router, '/studio', { win });
    fire();
    expect(router.refresh).toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith('/studio');
    expect(location.replace).not.toHaveBeenCalled();
  });

  it('loads the page in full when the router left the sign-in page standing', () => {
    const { win, location, fire } = fakeWindow('/auth');
    leaveAfterAuth({ replace: vi.fn() }, '/studio?tab=cast', { win });
    fire();
    expect(location.replace).toHaveBeenCalledWith('/studio?tab=cast');
  });
});
