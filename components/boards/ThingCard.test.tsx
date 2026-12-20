// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { ThingCard } from './ThingCard';
import { UnstuckPanel } from '@/components/craft/UnstuckPanel';

afterEach(cleanup);
describe('ThingCard actions slot', () => {
  it('shows Stuck? for a thing on the canvas (3.80 G)', () => {
    render(<ThingCard kind="Track" label="Verse one" actions={<UnstuckPanel projectId="p" format="Music" entity={{ id: 'e', kind: 'track', label: 'Verse one' }} entities={[]} links={[]} />} />);
    expect(screen.getByText('Verse one')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Stuck?' })).toBeTruthy();
  });
});
