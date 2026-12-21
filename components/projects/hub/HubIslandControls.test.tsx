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
      <HubIslandControls projectId="p1" title="The Pier" accent="#a33" next={next} suggestions={suggestions} />
      <Probe />
    </PillProvider>,
  );
}

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('the hub’s island controls — the brain’s next-ups where they can be opened', () => {
  it('publishes the next-ups as the island’s jumps, with no deck letter key', () => {
    mount(rec([BRIEF, BUDGET]));
    expect(seen?.title).toBe('The Pier');
    const actions = seen?.jumps ?? [];
    // Each need is followed by its "Why this?" button.
    expect(actions.map((a) => a.id)).toEqual(['need:brief:development', 'need:brief:development:why', 'need:budget:unestimated', 'need:budget:unestimated:why']);
    expect(actions.map((a) => a.label)).toEqual([BRIEF.detail, 'Why this?', BUDGET.detail, 'Why this?']);
    expect(seen?.actions).toBeUndefined();
    expect(seen?.toggles).toBeUndefined();
  });

  it('a brief need fires from the hub: its action routes to the brief on this page', () => {
    mount(rec([BRIEF, BUDGET]));
    seen?.jumps?.[0].onClick();
    expect(t.push).toHaveBeenCalledWith('/projects/p1#brief');
    seen?.jumps?.[2].onClick();
    expect(t.push).toHaveBeenCalledWith('/studio?tab=production&view=money&project=p1');
  });

  it('carries at most the island’s limit, however long the list', () => {
    mount(rec([BRIEF, BUDGET, CAST]));
    expect(seen?.jumps?.filter((a) => !a.id.endsWith(':why'))).toHaveLength(2);
  });

  it('publishes nothing while the brain is quiet — the island keeps its route face', () => {
    mount(rec([]));
    expect(seen).toBeNull();
  });

  it('an offer rides under the needs, in the room they leave free — and leads when nothing is blocked', () => {
    mount(rec([BRIEF]), [BOARD_OFFER]);
    const actions = seen?.jumps ?? [];
    expect(actions.map((a) => a.id)).toEqual(['need:brief:development', 'need:brief:development:why', 'suggestion:stripboard:proposal']);
    actions[2].onClick();
    expect(t.push).toHaveBeenCalledWith('/studio?tab=production&view=schedule&project=p1');

    cleanup();
    mount(rec([]), [BOARD_OFFER]);
    const lead = seen?.jumps ?? [];
    expect(lead.map((a) => a.id)).toEqual(['suggestion:stripboard:proposal']);
    expect(lead[0].id).toBe('suggestion:stripboard:proposal');
  });

  it('a full deck of needs leaves no room for offers', () => {
    mount(rec([BRIEF, BUDGET]), [BOARD_OFFER]);
    expect(seen?.jumps?.map((a) => a.id).filter((id) => !id.endsWith(':why'))).toEqual(['need:brief:development', 'need:budget:unestimated']);
  });

  it('the Why this? button after a need does not navigate', () => {
    mount(rec([BRIEF]));
    const why = seen?.jumps?.find((a) => a.id === 'need:brief:development:why');
    expect(why?.label).toBe('Why this?');
    why?.onClick();
    expect(t.push).not.toHaveBeenCalled();
  });

  it('the jumps leave the island when the read goes quiet', () => {
    const view = mount(rec([BRIEF]));
    expect(seen?.jumps).toHaveLength(2);
    view.rerender(
      <PillProvider>
        <HubIslandControls projectId="p1" title="The Pier" accent="#a33" next={rec([])} />
        <Probe />
      </PillProvider>,
    );
    expect(seen).toBeNull();
  });
});
