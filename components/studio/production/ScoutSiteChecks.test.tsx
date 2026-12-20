// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const save = vi.fn(async () => true);
const items = [{ id: 'sc-1', locationName: 'PIER 9', date: '2026-12-19', scout: 'Sam', photos: '', notes: '', status: 'scouted', parking: 'Two trucks on the north lot', power: '' }];
vi.mock('./useSettingsList', () => ({ useSettingsList: () => ({ items, shown: items, save, remove: vi.fn(), canWrite: true, readOnlyReason: null }) }));
vi.mock('./ScoutsFromLocations', async (orig) => ({ ...(await orig<typeof import('./ScoutsFromLocations')>()), ScoutsFromLocations: () => null }));
// The link pickers read the studio's project; with nothing to pick, each one is a plain typed field.
vi.mock('./RecordLinks', async (orig) => {
  const none = new Map();
  return { ...(await orig<typeof import('./RecordLinks')>()), useLinkTargets: () => ({ places: [], placeById: none, people: [], personById: none, shootDays: [], shootDayById: none, vendors: [], vendorById: none, budgetLines: [], budgetLineById: none }) };
});
vi.mock('../ToolHeader', () => ({ ToolHeader: ({ title }: { title: string }) => <h2>{title}</h2> }));
import { ScoutView } from './ScoutView';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('the scout site checklist', () => {
  it('shows only the checks a scout filled in', () => {
    render(<ScoutView />);
    expect(screen.getByText('Parking')).toBeTruthy();
    expect(screen.getByText('Two trucks on the north lot')).toBeTruthy();
    expect(screen.queryByText('Power')).toBeNull();
  });
  it('logs a scout with its checks', async () => {
    render(<ScoutView />);
    fireEvent.change(screen.getByPlaceholderText('Warehouse, park…'), { target: { value: 'ROOFTOP' } });
    fireEvent.change(screen.getByLabelText('Noise'), { target: { value: 'Flight path at dusk' } });
    fireEvent.click(screen.getByRole('button', { name: /Log/ }));
    await vi.waitFor(() => expect(save).toHaveBeenCalled());
    const next = (save.mock.calls[0] as unknown as [Array<Record<string, string>>])[0];
    expect(next.at(-1)).toMatchObject({ locationName: 'ROOFTOP', noise: 'Flight path at dusk' });
  });
});
