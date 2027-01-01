// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { listScriptCharacters } from '@/lib/supabase/scripts';
import { fetchScriptContent } from '@/lib/studio';
import { loadReadingContext } from '@/lib/studio/reading-context';
import { ProjectPitchDeck } from './PitchDeck';
import { UnderTabHeaderContext } from './ToolHeader';
import type { Project } from '@/lib/os';

vi.mock('@/lib/supabase/scripts', () => ({ listScriptCharacters: vi.fn(async () => []) }));
vi.mock('@/lib/studio', () => ({ fetchScriptContent: vi.fn(async () => '') }));
vi.mock('@/lib/studio/reading-context', () => ({ loadReadingContext: vi.fn(async () => ({})) }));
const plan = vi.hoisted(() => ({ money: null as Record<string, number | boolean> | null, canBudget: true, days: [] as Array<{ shoot_date: string | null }> }));
vi.mock('@/lib/os/facts', () => ({ readState: vi.fn(async () => ({ money: plan.money })) }));
vi.mock('@/lib/supabase/crew-management', () => ({ getProjectTeam: vi.fn(async () => [{ id: 'u1', name: 'Sam', role: 'Owner', avatar: null }]) }));
vi.mock('@/lib/supabase/shoot-dates', () => ({ listShootDates: vi.fn(async () => plan.days.map((d) => d.shoot_date)) }));
vi.mock('@/lib/roles/capabilities', () => ({ useMyCapabilities: () => ({ can: (k: string) => k !== 'budget.read' || plan.canBudget, caps: new Set(), loading: false, error: false }) }));
vi.mock('@/lib/os/PresenceContext', () => ({ usePresence: () => ({ onlineUsers: [] }) }));
vi.mock('@/lib/os', () => ({ useCurrentUser: () => ({ user: null }) }));

afterEach(cleanup);

const project = { id: 'p1', title: 'Night Shift', description: 'A nurse finds a door.' } as Project;
const draw = () => render(
  <UnderTabHeaderContext.Provider value>
    <ProjectPitchDeck project={project} concepts={[]} beats={[]} scriptId={null} />
  </UnderTabHeaderContext.Provider>,
);

describe('ProjectPitchDeck', () => {
  it('is a second-level tool under the section header, with four slides', () => {
    draw();
    expect(screen.getByRole('heading', { level: 3, name: 'Pitch deck' })).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
    expect(screen.getAllByRole('heading', { level: 4 })).toHaveLength(4);
  });

  it('presents with arrows and Escape, and gives focus back', () => {
    draw();
    const present = screen.getByRole('button', { name: 'Present' });
    present.focus();
    fireEvent.click(present);
    const dialog = screen.getByRole('dialog', { name: 'Pitch deck presentation' });
    expect(document.activeElement).toBe(dialog);
    expect(screen.getByRole('status').textContent).toBe('1 / 4');
    expect(screen.getByRole('button', { name: 'Previous slide' }).getAttribute('aria-disabled')).toBe('true');
    fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(screen.getByRole('status').textContent).toBe('2 / 4');
    fireEvent.keyDown(document, { key: 'ArrowLeft' });
    fireEvent.keyDown(document, { key: 'ArrowLeft' });
    expect(screen.getByRole('status').textContent).toBe('1 / 4');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(present);
  });
});

describe('ProjectPitchDeck when the characters cannot be read', () => {
  it('says so, offers Retry and does not tell the writer to fill in the Bible', async () => {
    vi.mocked(listScriptCharacters).mockRejectedValueOnce(new Error('offline')).mockResolvedValue([]);
    render(<ProjectPitchDeck project={project} concepts={[]} beats={[]} scriptId="s1" />);
    expect((await screen.findByRole('alert')).textContent).toContain('Could not read the characters');
    expect(screen.queryByText(/Develop the Character Bible/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText(/Develop the Character Bible/);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('ProjectPitchDeck reads the script with the project\'s verdicts', () => {
  const SCRIPT = 'INT. KITCHEN - DAY\n\nMARA stirs.\n\nMARA\nIt is late.\n\nNURSE\nGo home.\n';
  it('lists the names the script gives it', async () => {
    vi.mocked(fetchScriptContent).mockResolvedValueOnce(SCRIPT);
    render(<ProjectPitchDeck project={project} concepts={[]} beats={[]} scriptId="s1" />);
    await screen.findByText(/MARA/);
    expect(loadReadingContext).toHaveBeenCalledWith('s1');
  });
  it('drops a name a person said is not a character', async () => {
    vi.mocked(fetchScriptContent).mockResolvedValueOnce(SCRIPT);
    vi.mocked(loadReadingContext).mockResolvedValueOnce({ rejectedNames: ['NURSE'] });
    render(<ProjectPitchDeck project={project} concepts={[]} beats={[]} scriptId="s1" />);
    await screen.findByText(/MARA/);
    expect(screen.queryByText(/NURSE/)).toBeNull();
  });
});

describe('ProjectPitchDeck with a picture that will not load', () => {
  it('drops the picture instead of showing a broken-image mark', () => {
    const concept = { id: 'm1', image_url: 'https://example.invalid/gone.jpg', title: null } as never;
    const { container } = render(<ProjectPitchDeck project={project} concepts={[concept]} beats={[]} scriptId={null} />);
    const img = container.querySelector('img') as HTMLImageElement;
    fireEvent.error(img);
    expect(img.style.display).toBe('none');
  });
});

describe('ProjectPitchDeck plan slide', () => {
  const money = { budget_lines: 4, budget_planned: 50000, budget_approved: true };
  it('adds a plan slide with the budget, the schedule and the team', async () => {
    plan.money = money; plan.canBudget = true; plan.days = [{ shoot_date: '2027-03-02' }, { shoot_date: '2027-03-04' }];
    draw();
    expect(await screen.findByRole('heading', { level: 4, name: 'The plan' })).toBeTruthy();
    expect(screen.getByText(/Budget: \$50,000 across 4 lines, approved/)).toBeTruthy();
    expect(screen.getByText(/Schedule: 2 shoot days, 2 Mar 2027 to 4 Mar 2027/)).toBeTruthy();
    expect(screen.getByText(/Team: Sam · Owner/)).toBeTruthy();
  });
  it('leaves the budget out for someone who may not read it', async () => {
    plan.money = money; plan.canBudget = false; plan.days = [];
    draw();
    await screen.findByText(/Team: Sam · Owner/);
    expect(screen.queryByText(/Budget:/)).toBeNull();
    plan.canBudget = true; plan.money = null;
  });
});
