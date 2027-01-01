// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { BoardVersionMap } from './BoardVersionMap';
import type { BoardData } from '@/lib/review/compare';

afterEach(cleanup);
const board = (ids: Array<[string, number]>): BoardData => ({ type: 'board', label: 'B', groups: [], items: ids.map(([id, x]) => ({ id, x, y: 0, w: 100, z: 1 })) });

describe('BoardVersionMap', () => {
  it('draws both versions and says what came, went and changed', () => {
    const { container } = render(<BoardVersionMap before={board([['a', 0], ['b', 200]])} after={board([['a', 0], ['c', 300]])} fromNumber={1} toNumber={2} />);
    expect(screen.getByRole('img', { name: 'Version 1: 2 cards' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Version 2: 2 cards' })).toBeTruthy();
    expect(container.querySelectorAll('[data-status="removed"]').length).toBe(1);
    expect(container.querySelectorAll('[data-status="added"]').length).toBe(1);
    expect(screen.getByText(/1 added \(green\), 1 taken off \(red, dashed\), 0 changed/)).toBeTruthy();
  });
});
