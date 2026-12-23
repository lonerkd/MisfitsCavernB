// @vitest-environment jsdom
import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ShotListView } from './ShotListView';

let doubtful = new Set<number>();
const scene = { id: 'sc1', scene_number: 4, ordinal: 0, heading: 'INT. LAB - NIGHT', title: 'Lab' };
const shot = { id: 'sh1', scene_id: 'sc1', shot_number: '4A', status: 'planned', order_index: 0 };

vi.mock('../StudioContext', () => ({ useStudio: () => ({ project: { id: 'p1', title: 'P' }, scenes: { rows: [scene] }, shots: { rows: [shot], upsertLocal: vi.fn() }, doubtfulSceneOrdinals: doubtful }) }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('../ToolHeader', () => ({ ToolHeader: () => null }));

afterEach(cleanup);

describe('ShotListView and a doubtful script read', () => {
  it('marks the shots of a doubtful scene and says where to settle it', () => {
    doubtful = new Set([0]);
    render(<ShotListView />);
    expect(screen.getByText('⚠ review read')).toBeTruthy();
    expect(screen.getByRole('note').textContent).toContain('Doubtful reads');
  });
  it('says nothing when the read is sure', () => {
    doubtful = new Set();
    render(<ShotListView />);
    expect(screen.queryByText('⚠ review read')).toBeNull();
    expect(screen.queryByRole('note')).toBeNull();
  });
});
