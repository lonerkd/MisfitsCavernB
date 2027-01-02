// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('@/lib/island/useBackPlan', () => ({ useBackPlan: () => ({ kind: 'route' }), followBack: () => {} }));
vi.mock('@/lib/island/routes', () => ({ islandRoute: () => ({ title: 'Projects' }) }));

import { PhoneEditorBar } from './PhoneEditorBar';

// Pack 52 S6: at 360 px the small "PROJECT › SCRIPT" label sat under the view button. It clips with an ellipsis inside its own box.
describe('PhoneEditorBar', () => {
  const ctx = { currentScript: { title: 'Kitchen', project_id: 'p1' }, activeView: 'preview', saving: false, projects: [{ id: 'p1', title: 'Phone project with a long title' }] } as never;
  const bar = (slim: boolean) => render(<PhoneEditorBar ctx={ctx} slim={slim} onScripts={() => {}} onViews={() => {}} onTools={() => {}} onMore={() => {}} />);

  it('clips the identity label to its own box instead of running under the view button', () => {
    bar(false);
    const label = screen.getByText(/PROJECT › ▤ SCRIPT/);
    expect(label.style.overflow).toBe('hidden');
    expect(label.style.textOverflow).toBe('ellipsis');
    expect(label.style.whiteSpace).toBe('nowrap');
  });

  it('drops the label when held sideways, and still names the view', () => {
    bar(true);
    expect(screen.queryByText(/PROJECT › ▤ SCRIPT/)).toBeNull();
    expect(screen.getByRole('button', { name: /View: Preview/ })).toBeTruthy();
  });
});
