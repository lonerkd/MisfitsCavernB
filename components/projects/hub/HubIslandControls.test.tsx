// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { PillProvider, usePill, type PillDescriptor } from '@/lib/os/PillContext';
import type { ProjectNeed } from '@/lib/brain/needs';
import type { Recommendations } from '@/lib/brain/rank';

const t = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: t.push }) }));

import { HubIslandControls } from './HubIslandControls';

let seen: PillDescriptor | null = null;
function Probe() {
  const descriptor = usePill().activeDescriptor;
  React.useEffect(() => { seen = descriptor; });
  return null;
}

const need = (patch: Partial<ProjectNeed> & { id: string }): ProjectNeed => ({
  domain: 'scenes',
  label: 'Cast',
  detail: patch.id,
  capability: null,
  unblocks: 0,
  count: 1,
  place: { kind: 'studio', tab: 'production', view: 'crew' },
  ...patch,
});

const rec = (items: ProjectNeed[]): Recommendations => ({ items, quiet: items.length === 0 });

const BRIEF = need({
  id: 'brief:development', domain: 'brief', label: 'Brief',
  detail: "Development: 0 of 1 answered — next: When it's set",
  place: { kind: 'hub', anchor: 'brief' },
});
const BUDGET = need({
  id: 'budget:unestimated', domain: 'budget', label: 'Budget',
  detail: 'Camera package has no estimate yet',
  place: { kind: 'studio', tab: 'production', view: 'money' },
});
const CAST = need({
  id: 'scenes:cast', detail: 'Cast MARA — 1 scene blocked', capability: 'casting.decide', unblocks: 1,
});

const BOARD_OFFER = {
  id: 'stripboard:proposal', kind: 'stripboard' as const, label: 'A first board: 49 days', weight: 184,
  place: { kind: 'studio', tab: 'production', view: 'schedule' } as const,
};

function mount(next: Recommendations, suggestions: typeof BOARD_OFFER[] = []) {
  seen = null;
  return render(
    <PillProvider>
      <HubIslandControls projectId="p1" title="Femme Fatale" accent="#a33" next={next} suggestions={suggestions} />
      <Probe />
    </PillProvider>,
  );
}

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('the hub’s island controls — the brain’s next-ups where they can be opened', () => {
  it('publishes the next-ups as the island’s actions, the lead on the jump key', () => {
    mount(rec([BRIEF, BUDGET]));
    expect(seen?.title).toBe('Femme Fatale');
    const actions = seen?.actions ?? [];
    expect(actions.map((a) => a.id)).toEqual(['need:brief:development', 'need:budget:unestimated']);
    expect(actions.map((a) => a.label)).toEqual([BRIEF.detail, BUDGET.detail]);
    expect(actions[0].slot).toBe('jump');
    expect(actions[1].slot).toBeUndefined();
  });

  it('a brief need fires from the hub: its action routes to the brief on this page', () => {
    mount(rec([BRIEF, BUDGET]));
    seen?.actions?.[0].onClick();
    expect(t.push).toHaveBeenCalledWith('/projects/p1#brief');
    seen?.actions?.[1].onClick();
    expect(t.push).toHaveBeenCalledWith('/studio?tab=production&view=money');
  });

  it('carries at most the island’s limit, however long the list', () => {
    mount(rec([BRIEF, BUDGET, CAST]));
    expect(seen?.actions).toHaveLength(2);
  });

  it('publishes nothing while the brain is quiet — the island keeps its route face', () => {
    mount(rec([]));
    expect(seen).toBeNull();
  });

  it('an offer rides under the needs, in the slot they leave free — and leads when nothing is blocked', () => {
    mount(rec([BRIEF]), [BOARD_OFFER]);
    const actions = seen?.actions ?? [];
    expect(actions.map((a) => a.id)).toEqual(['need:brief:development', 'suggestion:stripboard:proposal']);
    expect(actions[1].slot).toBeUndefined();
    actions[1].onClick();
    expect(t.push).toHaveBeenCalledWith('/studio?tab=production&view=schedule');

    cleanup();
    mount(rec([]), [BOARD_OFFER]);
    const lead = seen?.actions ?? [];
    expect(lead.map((a) => a.id)).toEqual(['suggestion:stripboard:proposal']);
    expect(lead[0].slot).toBe('jump');
  });

  it('a full deck of needs leaves no room for offers', () => {
    mount(rec([BRIEF, BUDGET]), [BOARD_OFFER]);
    expect(seen?.actions?.map((a) => a.id)).toEqual(['need:brief:development', 'need:budget:unestimated']);
  });

  it('the actions leave the island when the read goes quiet', () => {
    const view = mount(rec([BRIEF]));
    expect(seen?.actions).toHaveLength(1);
    view.rerender(
      <PillProvider>
        <HubIslandControls projectId="p1" title="Femme Fatale" accent="#a33" next={rec([])} />
        <Probe />
      </PillProvider>,
    );
    expect(seen).toBeNull();
  });
});
