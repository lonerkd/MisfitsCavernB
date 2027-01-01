// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { CompareVersions } from './CompareVersions';
import type { Revision } from '@/lib/scriptos/revisions';

afterEach(cleanup);

beforeAll(() => {
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false, onchange: null })) as unknown as typeof window.matchMedia;
  Element.prototype.scrollIntoView = () => {};
});

const V1 = 'Title: Brick & Steel\n\nINT. KITCHEN - DAY\n\nMAYA\nHi there.\n\nEXT. STREET - NIGHT\n\nLEO\nHey.\n';
const V2 = 'Title: Brick & Steel\n\nINT. KITCHEN - DAY\n\nMAYA\nHi there, again.\n\nEXT. STREET - NIGHT\n\nLEO\nHey.\n\nINT. HALL - DAY\n\nMaya waits.\n';

const rev = (id: string, label: string, date: string, snapshot: string): Revision => ({ id, label, date, snapshot, colorIndex: 0 });

function open(revisions: Revision[], draft: string, extra: Partial<React.ComponentProps<typeof CompareVersions>> = {}) {
  render(<CompareVersions isOpen onClose={() => {}} revisions={revisions} draft={draft} {...extra} />);
}

describe('Compare versions', () => {
  it('reviews a revision into the draft: a change is taken only once it is ticked', () => {
    const onTake = vi.fn();
    open([rev('r1', 'First draft', '2026-10-01T10:00:00Z', V1)], V2, { onTake });
    fireEvent.click(screen.getByRole('button', { name: 'Review into draft…' }));
    const review = screen.getByRole('dialog', { name: 'Review “First draft” into the draft' });
    fireEvent.click(within(review).getByRole('switch', { name: 'Take change 1, in INT. KITCHEN - DAY' }));
    fireEvent.click(within(review).getByRole('button', { name: 'Take 1 change' }));
    expect(onTake).toHaveBeenCalledWith(V2.replace('Hi there, again.', 'Hi there.'));
  });

  it('offers no review without a way to edit, or with the draft on neither side', () => {
    open([rev('r1', 'First draft', '2026-10-01T10:00:00Z', V1)], V2);
    expect(screen.queryByRole('button', { name: 'Review into draft…' })).toBeNull();
    cleanup();
    open([rev('r1', 'First', '2026-10-01T10:00:00Z', V1), rev('r2', 'Second', '2026-10-02T10:00:00Z', V2)], V2, { onTake: () => {} });
    fireEvent.change(screen.getByLabelText('Version B'), { target: { value: 'r1' } });
    expect(screen.queryByRole('button', { name: 'Review into draft…' })).toBeNull();
  });

  it('opens on the newest revision against the draft, with the numbers and only the scenes that changed', () => {
    open([rev('r1', 'First draft', '2026-10-01T10:00:00Z', V1)], V2);
    expect(screen.getByRole('dialog', { name: 'Compare script versions' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /INT\. KITCHEN - DAY/ })).toBeTruthy(); // changed
    expect(screen.getByRole('button', { name: /INT\. HALL - DAY/ })).toBeTruthy(); // added
    expect(screen.queryByText('EXT. STREET - NIGHT')).toBeNull(); // unchanged, folded
    expect(screen.getByText(/1 unchanged scene/)).toBeTruthy();
    expect(screen.getByText('Scenes added').nextElementSibling?.textContent).toContain('1');
    expect(screen.getByText('Dialogue changed').nextElementSibling?.textContent).toContain('1');
  });

  it('marks a changed line with + and − as well as colour, and shows both versions', () => {
    open([rev('r1', 'First draft', '2026-10-01T10:00:00Z', V1)], V2);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getAllByText('−').length).toBeGreaterThan(0);
    expect(within(dialog).getAllByText('+').length).toBeGreaterThan(0);
    expect(dialog.textContent).toContain('again');
  });

  it('folds long runs of unchanged lines and opens them on request', () => {
    const long = Array.from({ length: 14 }, (_, i) => `Line ${i} of a long action block.`).join('\n');
    open([rev('r1', 'A', '2026-10-01T10:00:00Z', `INT. A - DAY\n\n${long}\n`)], `INT. A - DAY\n\n${long.replace('Line 7', 'Line seven')}\n`);
    const folds = () => screen.queryAllByRole('button', { name: /unchanged lines? — show/ });
    const before = folds().length;
    expect(before).toBe(2);
    fireEvent.click(folds()[0]);
    expect(folds().length).toBe(before - 1);
  });

  it('filters by kind of line', () => {
    const a = 'INT. A - DAY\n\nRain falls.\n\nMAYA\nGo.\n';
    const b = 'INT. A - DAY\n\nSnow falls.\n\nMAYA\nStay.\n';
    open([rev('r1', 'A', '2026-10-01T10:00:00Z', a)], b);
    expect(screen.getByText('2 changes')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Dialogue' }));
    expect(screen.getByText('1 change')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Scene headings' }));
    expect(screen.getByText('No changes')).toBeTruthy();
    expect(screen.getByText('Nothing differs under this filter.')).toBeTruthy();
  });

  it('next and previous move through the changes, say where they are, and focus the change; N and P do the same', () => {
    open([rev('r1', 'First draft', '2026-10-01T10:00:00Z', V1)], V2);
    const status = () => screen.getAllByRole('status').map((n) => n.textContent).join('|');
    fireEvent.click(screen.getByRole('button', { name: 'Next change' }));
    expect(status()).toContain('Change 1 of 2');
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'n' });
    expect(status()).toContain('Change 2 of 2');
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'p' });
    expect(status()).toContain('Change 1 of 2');
    fireEvent.click(screen.getByRole('button', { name: 'Previous change' }));
    expect(status()).toContain('Change 2 of 2');
  });

  it('says so when the two versions are the same', () => {
    open([rev('r1', 'First draft', '2026-10-01T10:00:00Z', V1)], V1);
    expect(screen.getByText(/No changes between/)).toBeTruthy();
  });

  it('compares two revisions, and swaps them', () => {
    open([
      rev('r1', 'First draft', '2026-10-01T10:00:00Z', V1),
      rev('r2', 'Second draft', '2026-10-02T10:00:00Z', V2),
    ], V2);
    fireEvent.change(screen.getByRole('combobox', { name: 'Version A' }), { target: { value: 'r1' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Version B' }), { target: { value: 'r2' } });
    expect(screen.getByRole('button', { name: /INT\. HALL - DAY/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Swap A and B' }));
    expect((screen.getByRole('combobox', { name: 'Version A' }) as HTMLSelectElement).value).toBe('r2');
    expect(screen.getByText('Scenes cut').nextElementSibling?.textContent).toContain('1');
  });

  it('has a loading state and an empty state', () => {
    open([], V1, { loading: true });
    expect(screen.getByText('Reading the versions…')).toBeTruthy();
    cleanup();
    open([], V1);
    expect(screen.getByText('Only one version so far. Lock a revision, or compare the draft with a file.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Compare a file…' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Next change' })).toBeNull();
  });

  it('offers the change report through the print kit', () => {
    open([rev('r1', 'First draft', '2026-10-01T10:00:00Z', V1)], V2);
    expect(screen.getByRole('button', { name: /Print \/ PDF: the change report/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /CSV: the change report/ })).toBeTruthy();
  });
});

describe('Compare with another script', () => {
  const other = { id: 'o1', title: 'Pilot, alternate', content: V1 };
  const pick = () => fireEvent.change(screen.getByLabelText('Version A'), { target: { value: 'script:o1' } });

  it('asks for a script when there is no locked revision, then compares the draft with it', async () => {
    open([], V2, { readOthers: async () => [other] });
    expect(await screen.findByText('Pick a script as Version A or Version B to compare.')).toBeTruthy();
    expect(screen.queryByText(/No changes/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Print \/ PDF/ })).toBeNull();
    pick();
    expect(await screen.findByRole('button', { name: /INT. HALL - DAY/ })).toBeTruthy();
    expect(screen.getByText('A · Pilot, alternate')).toBeTruthy();
  });

  it('reads the script again when it is picked, so what was saved since is compared', async () => {
    let calls = 0;
    open([], V2, { readOthers: async () => [{ ...other, content: ++calls === 1 ? V1 : V2 }] });
    await screen.findByText('Pick a script as Version A or Version B to compare.');
    pick();
    expect(await screen.findByText('No changes between Pilot, alternate and Current draft.')).toBeTruthy();
    expect(calls).toBe(2);
  });

  it('says so when the other scripts cannot be read', async () => {
    open([], V2, { readOthers: async () => { throw new Error('offline'); } });
    expect(await screen.findByText(/The other scripts could not be read/)).toBeTruthy();
  });

  it('says who speaks: the top few, and the rest behind a button in a short list', () => {
    const many = (n: number) => 'INT. ROOM - DAY\n\n' + Array.from({ length: n }, (_, k) => `CHAR ${String.fromCharCode(65 + k)}\nLine ${k}.\n`).join('\n');
    open([rev('r1', 'First draft', '2026-10-01T10:00:00Z', many(7))], many(8));
    const who = screen.getByRole('region', { name: 'Who speaks' });
    expect(within(who).getAllByRole('listitem')).toHaveLength(5);
    fireEvent.click(within(who).getByRole('button', { name: 'Show the other 3' }));
    expect(within(screen.getByRole('list', { name: 'The other characters' })).getAllByRole('listitem')).toHaveLength(3);
    expect(who.textContent).toContain('7 → 8 dialogue lines');
  });

  it('reviews one revision into another as a branch when neither side is the draft', async () => {
    const onBranch = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    const r1 = rev('r1', 'First', '2026-10-01T10:00:00Z', V1);
    const r2 = rev('r2', 'Second', '2026-10-02T10:00:00Z', V2);
    open([r1, r2], 'the draft as it is now', { onBranch, onClose, scriptTitle: 'Kitchen' });
    // The draft is on neither side: A is the older revision, B the newer.
    fireEvent.change(screen.getByLabelText('Version A'), { target: { value: 'r1' } });
    fireEvent.change(screen.getByLabelText('Version B'), { target: { value: 'r2' } });
    expect(screen.queryByRole('button', { name: 'Review into draft…' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Review into a branch…' }));
    const review = screen.getByRole('dialog', { name: 'Review “Second” into “First”, as a new branch' });
    fireEvent.click(within(review).getByRole('button', { name: 'Take every change' }));
    fireEvent.click(within(review).getByRole('button', { name: /^Branch with \d+ changes?$/ }));
    await vi.waitFor(() => expect(onBranch).toHaveBeenCalledTimes(1));
    expect(onBranch.mock.calls[0][0]).toBe(V2);
    expect(onBranch.mock.calls[0][1]).toBe('Kitchen (First + Second)');
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('offers no branch review without a way to branch, or with the draft on a side', () => {
    const r1 = rev('r1', 'First', '2026-10-01T10:00:00Z', V1);
    open([r1], V2, { onBranch: async () => {} });
    expect(screen.queryByRole('button', { name: 'Review into a branch…' })).toBeNull(); // the draft is on one side
    cleanup();
    open([r1, rev('r2', 'Second', '2026-10-02T10:00:00Z', V2)], V2);
    fireEvent.change(screen.getByLabelText('Version A'), { target: { value: 'r1' } });
    fireEvent.change(screen.getByLabelText('Version B'), { target: { value: 'r2' } });
    expect(screen.queryByRole('button', { name: 'Review into a branch…' })).toBeNull(); // no onBranch
  });
});
