// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

// The shared From your script panel: the same words on References and in
// Find, searches on derived words only — dialogue and names never leave.
const SCRIPT = `INT. MAYA'S KITCHEN - NIGHT\n\nBlood on the floor. Maya screams in the shadow.\n\nMAYA\nWho is there?\n`;
vi.mock('@/lib/supabase/audio', () => ({ getLatestScript: vi.fn(async () => ({ title: 'Night Shift', content: SCRIPT })) }));
vi.mock('@/lib/hooks/useSearchParam', () => ({ useSearchParam: () => null }));
vi.mock('@/lib/os/facts', () => ({ readAnswers: vi.fn(async () => ({})) }));

import { FromYourScript } from './FromYourScript';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('FromYourScript', () => {
  it('shows the scene and hands its derived search to the surface it sits on', async () => {
    const onSearch = vi.fn();
    render(<FromYourScript projectId="p1" onSearch={onSearch} />);
    expect(await screen.findByText('From your script')).toBeTruthy();
    expect(screen.getByText(/Dialogue and names never leave the page/)).toBeTruthy();
    expect(screen.getByText(/What you keep lands in References/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Stills/ }));
    expect(onSearch).toHaveBeenCalledWith(expect.objectContaining({ kind: 'stills', scene: 1 }));
    const query = onSearch.mock.calls[0][0].query as string;
    expect(query).toContain('kitchen');
    expect(query.toLowerCase()).not.toContain('maya');
    expect(query.toLowerCase()).not.toContain('who is there');
  });
});
