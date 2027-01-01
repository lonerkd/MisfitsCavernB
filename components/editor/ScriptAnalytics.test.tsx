// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';
import { ScriptAnalytics } from './ScriptAnalytics';
import { EditorRightPanels, type EditorRightPanelsProps } from './EditorSidePanels';
import { BoardView } from './EditorCenterViews';
import { PillProvider } from '@/lib/os/PillContext';
import { parseScript } from '@/lib/scriptos/parser';
import { analyzeCharacters } from '@/lib/scriptos/characters';
import { formatRuntime, timeScript, timeCharacters } from '@/lib/scriptos/timing';
import { sceneWordCounts, sceneCharacters, actStructure } from '@/lib/scriptos/sceneviews';
import { getSceneType, sceneTypeColor } from '@/lib/scriptos/sceneVisuals';

afterEach(cleanup);

const SCRIPT = `INT. KITCHEN - DAY

MAYA stirs a pot.

MAYA
Is it ready?

JO
Not yet.

EXT. RIDGE - DAWN

JO climbs.

JO
Almost there.

MAYA
Wait for me.
`;

function build(text = SCRIPT) {
  const result = parseScript(text);
  const lines = result.lines;
  const scenesList = lines.filter((l) => l.type === 'slug');
  const charStats = analyzeCharacters(lines, result.scenes);
  const counts = sceneWordCounts(lines, scenesList);
  const timing = timeScript(lines, []);
  return {
    scenesList, charStats, chars: charStats.map((c) => c.name),
    sceneWordCounts: counts, sceneCharMap: sceneCharacters(lines, scenesList), actStructure: actStructure(counts),
    timing, characterTiming: timeCharacters(lines),
    wordCount: counts.reduce((a, b) => a + b, 0), pageEst: Math.max(1, Math.round(timing.pages)),
    dialogueRatio: 50,
  };
}

const analytics = (over: Partial<React.ComponentProps<typeof ScriptAnalytics>> = {}) => {
  const b = build();
  return (
    <ScriptAnalytics
      currentScriptTitle="Pilot" uniqueLocations={[['KITCHEN', 1], ['RIDGE', 1]]} currentSceneIdx={0} lintIssues={[]}
      onJumpToScene={() => {}} onReadFromScene={() => {}}
      {...b} {...over}
    />
  );
};

describe('ScriptAnalytics (the old centre Stats view, in the Script section)', () => {
  it('keeps the numbers in one summary line, not stat tiles repeating the status bar', () => {
    render(analytics());
    const root = screen.getByTestId('script-analytics');
    expect(root.textContent).toContain('2 scenes');
    expect(root.textContent).toContain('2 locations');
    expect(root.textContent).toContain('50% dialogue / 50% action');
    // The title lives in the header identity block now; not repeated here.
    expect(within(root).queryByText('Pilot')).toBeNull();
  });

  it('names a scene by its locked number, not its position, when the script has one', () => {
    render(analytics({ sceneLabels: ['12', '12A'] }));
    expect(screen.getByTitle('MAYA in Scene 12')).toBeTruthy();
    expect(screen.queryByTitle('MAYA in Scene 1')).toBeNull();
    expect(screen.getAllByTitle(/ in Scene 12A$/).length).toBeGreaterThan(0);
  });

  it('keeps runtime, timeline, presence and ONE scene table; Script Health (Validation duplicate) is cut', () => {
    render(analytics({ lintIssues: [{ type: 'error', message: 'x', line: 1 }, { type: 'warning', message: 'y', line: 2 }] as never }));
    expect(screen.getByRole('region', { name: 'Runtime' })).toBeTruthy();
    expect(screen.getByText('Scene Timeline')).toBeTruthy();
    expect(screen.getByText('Character Presence')).toBeTruthy();
    expect(screen.queryByText('Dialogue vs Action')).toBeNull();
    expect(screen.queryByText('Scene Breakdown')).toBeNull();
    expect(screen.queryByText('Script Health')).toBeNull();
    expect(screen.getByTitle('MAYA in Scene 1')).toBeTruthy();
    // The merged table carries type/speakers/words beside length/runtime.
    const table = screen.getByRole('table', { name: /Scenes:/ });
    expect(within(table).getByText(/INT · DAY/)).toBeTruthy();
    expect(within(table).getAllByText(/2 speakers/).length).toBeGreaterThan(0);
  });

  it('jumps to a scene from the timeline and the breakdown row (S5: visuals are verbs)', () => {
    const onJumpToScene = vi.fn();
    render(analytics({ onJumpToScene }));
    const jumps = screen.getAllByRole('button', { name: /Jump to scene 2/ });
    expect(jumps.length).toBeGreaterThanOrEqual(2);
    fireEvent.click(jumps[0]);
    expect(onJumpToScene).toHaveBeenCalledWith(1);
  });

  it('jumps to a scene from a lit Character Presence cell', () => {
    const onJumpToScene = vi.fn();
    render(analytics({ onJumpToScene }));
    fireEvent.click(screen.getByRole('button', { name: 'Jump to scene 2: MAYA appears' }));
    expect(onJumpToScene).toHaveBeenCalledWith(1);
  });

  it('folds the Character Report into Who speaks: share, words a line, shares-scenes, rename', async () => {
    const onRenameCharacter = vi.fn(async () => null);
    render(analytics({ onRenameCharacter }));
    fireEvent.click(screen.getByRole('button', { name: 'MAYA details' }));
    expect(screen.getByText(/% of dialogue/)).toBeTruthy();
    expect(screen.getByText(/Shares scenes with: JO/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Rename MAYA' }));
    fireEvent.change(screen.getByLabelText('New name for MAYA'), { target: { value: 'MARA' } });
    fireEvent.click(screen.getByRole('button', { name: 'Rename' }));
    expect(onRenameCharacter).toHaveBeenCalledWith('MAYA', 'MARA');
  });

  it('jumps to a scene from the runtime table', () => {
    const onJumpToScene = vi.fn();
    render(analytics({ onJumpToScene }));
    const table = screen.getByRole('table', { name: /Scenes:/ });
    fireEvent.click(within(table).getByRole('button', { name: /Jump to scene 2/ }));
    expect(onJumpToScene).toHaveBeenCalledWith(1);
  });

  it('renders for an empty script without breaking', () => {
    const b = build('');
    render(<ScriptAnalytics {...b} currentScriptTitle="Empty" uniqueLocations={[]} currentSceneIdx={-1} lintIssues={[]} onJumpToScene={() => {}} onReadFromScene={() => {}} />);
    expect(screen.getByText(/0 scenes/)).toBeTruthy();
    expect(screen.queryByText('Scene Timeline')).toBeNull();
  });
});

describe('the rail’s Script section', () => {
  const props = (over: Partial<EditorRightPanelsProps> = {}): EditorRightPanelsProps => {
    const b = build();
    return {
      rightPanel: 'script', setRightPanel: () => {}, activeView: 'write', currentSceneIdx: 0, scenesList: b.scenesList,
      getSceneType, sceneTypeColor, sceneWordCounts: b.sceneWordCounts, sceneRuntimes: b.timing.scenes.map((x) => x.runtime), sceneCharMap: b.sceneCharMap as never, insertElement: () => {},
      writingPanel: null, typewriterMode: false, setTypewriterMode: () => {},
      nightModePreview: false, setNightModePreview: () => {}, handleLockRevision: () => {},
      revisions: [], onViewRevision: () => {}, setContent: () => {}, toast: () => {}, showSceneNumbers: false, setShowSceneNumbers: () => {},
      showWatermark: false, setShowWatermark: () => {}, lintIssues: [], stash: { rows: [], status: 'ready' } as never,
      textareaRef: { current: null }, currentScript: { title: 'Pilot', id: 's' },
      ...over,
    };
  };

  it('shows the analytics as a collapsible section of Script, closed by default (de-stack)', () => {
    render(<EditorRightPanels {...props({ analyticsPanel: <div data-testid="a">numbers</div> })} />);
    expect(screen.getByRole('tab', { name: /Script/, selected: true })).toBeTruthy();
    expect(screen.queryByTestId('a')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Analytics' }));
    expect(screen.getByTestId('a')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Analytics' }));
    expect(screen.queryByTestId('a')).toBeNull();
  });

  it('opens Analytics on arrival when a deep link points at the character numbers', () => {
    render(<EditorRightPanels {...props({ analyticsPanel: <div data-testid="a">numbers</div>, analyticsInitiallyOpen: true })} />);
    expect(screen.getByTestId('a')).toBeTruthy();
  });

  it('has no separate Character Report section (folded into Who speaks)', () => {
    render(<EditorRightPanels {...props({ analyticsPanel: analytics(), analyticsInitiallyOpen: true })} />);
    expect(screen.queryByRole('button', { name: 'Character Report' })).toBeNull();
    expect(screen.getByText('Who speaks')).toBeTruthy();
  });

  it('toggles a section from anywhere on its header card, not only the label', () => {
    render(<EditorRightPanels {...props({ analyticsPanel: <div data-testid="a">numbers</div> })} />);
    const header = screen.getByRole('button', { name: 'Analytics' }).parentElement as HTMLElement;
    fireEvent.click(header);
    expect(screen.getByTestId('a')).toBeTruthy();
  });

  it('does not render the analytics on the other sections', () => {
    render(<EditorRightPanels {...props({ rightPanel: 'scene', analyticsPanel: <div data-testid="a" /> })} />);
    expect(screen.queryByTestId('a')).toBeNull();
  });
});

describe('the Script section does not repeat its numbers', () => {
  // Peter, Dec 3 2026: the script breakdown/analysis "is repeating the
  // action/dialogue and the character count and the time estimations". The
  // rail stacked three copies of the same numbers: the Analytics cards, the
  // "Script stats" list (with its own runtime math), and a words÷185 time
  // column in the scene table. Each number now has one home.
  const railProps = (over: Partial<EditorRightPanelsProps> = {}): EditorRightPanelsProps => {
    const b = build();
    return {
      rightPanel: 'script', setRightPanel: () => {}, activeView: 'write', currentSceneIdx: 0, scenesList: b.scenesList,
      getSceneType, sceneTypeColor, sceneWordCounts: b.sceneWordCounts, sceneRuntimes: b.timing.scenes.map((x) => x.runtime), sceneCharMap: b.sceneCharMap as never, insertElement: () => {},
      writingPanel: null, typewriterMode: false, setTypewriterMode: () => {},
      nightModePreview: false, setNightModePreview: () => {}, handleLockRevision: () => {},
      revisions: [], onViewRevision: () => {}, setContent: () => {}, toast: () => {}, showSceneNumbers: false, setShowSceneNumbers: () => {},
      showWatermark: false, setShowWatermark: () => {}, lintIssues: [], stash: { rows: [], status: 'ready' } as never,
      textareaRef: { current: null }, currentScript: { title: 'Pilot', id: 's' },
      analyticsPanel: analytics(),
      ...over,
    };
  };

  it('has no second stats list repeating the character count, runtime and dialogue split', () => {
    render(<EditorRightPanels {...railProps()} />);
    expect(screen.queryByText('Script stats')).toBeNull();
    expect(screen.queryByText('Characters')).toBeNull();
    expect(screen.queryByText('Est. Runtime')).toBeNull();
    expect(screen.queryByText('Dialogue/Action')).toBeNull();
  });

  it('shows the dialogue/action split once, in the summary line', () => {
    render(analytics());
    const root = screen.getByTestId('script-analytics');
    expect(within(root).queryByText('Balance')).toBeNull();
    expect(root.textContent?.match(/50% dialogue/g)).toHaveLength(1);
  });

  it('times each scene in the breakdown table with the one timing estimate, not words ÷ 185', () => {
    const b = build();
    // The fixture must actually separate the two formulas, or this pin is vacuous.
    const wc = b.sceneWordCounts[0];
    const oldSecs = Math.round((wc / 185) * 60);
    const oldStr = oldSecs >= 60 ? `${Math.floor(oldSecs / 60)}m${oldSecs % 60}s` : `${oldSecs}s`;
    expect(oldStr).not.toBe(formatRuntime(b.timing.scenes[0].runtime));

    render(analytics());
    const table = screen.getByRole('table', { name: /Scenes:/ });
    const row = within(table).getByText(/KITCHEN/).closest('tr') as HTMLElement;
    expect(row.textContent).toContain(formatRuntime(b.timing.scenes[0].runtime));
    expect(row.textContent).not.toContain(oldStr);
  });
});

describe('the one time estimate reaches the writing surfaces too', () => {
  it('the Now Writing card times the scene with the timing module, not words ÷ 185', () => {
    const b = build();
    const props = (over: Partial<EditorRightPanelsProps> = {}): EditorRightPanelsProps => ({
      rightPanel: 'scene', setRightPanel: () => {}, activeView: 'write', currentSceneIdx: 0, scenesList: b.scenesList,
      getSceneType, sceneTypeColor, sceneWordCounts: b.sceneWordCounts, sceneRuntimes: b.timing.scenes.map((x) => x.runtime), sceneCharMap: b.sceneCharMap as never, insertElement: () => {},
      writingPanel: null, typewriterMode: false, setTypewriterMode: () => {},
      nightModePreview: false, setNightModePreview: () => {}, handleLockRevision: () => {},
      revisions: [], onViewRevision: () => {}, setContent: () => {}, toast: () => {}, showSceneNumbers: false, setShowSceneNumbers: () => {},
      showWatermark: false, setShowWatermark: () => {}, lintIssues: [], stash: { rows: [], status: 'ready' } as never,
      textareaRef: { current: null }, currentScript: { title: 'Pilot', id: 's' },
      ...over,
    });
    render(<EditorRightPanels {...props()} />);
    expect(screen.getByText(`${b.sceneWordCounts[0]}w · ${formatRuntime(b.timing.scenes[0].runtime)}`)).toBeTruthy();
  });

  it('a board card times its scene with the timing module, not words ÷ 185', () => {
    const b = build();
    const { lines } = parseScript(SCRIPT);
    render(
      <PillProvider>
        <BoardView
          scenesList={b.scenesList} lines={lines} sceneColors={[null, null]} sceneNotes={['', '']}
          sceneWordCounts={b.sceneWordCounts} sceneRuntimes={b.timing.scenes.map((x) => x.runtime)}
          dragSceneIdx={null} setDragSceneIdx={() => {}} dropSceneIdx={null} setDropSceneIdx={() => {}}
          jumpToScene={() => {}} setSceneNote={() => {}} reorderScenes={() => {}}
        />
      </PillProvider>,
    );
    expect(screen.getByText(`${b.sceneWordCounts[0]}w · ${formatRuntime(b.timing.scenes[0].runtime)}`)).toBeTruthy();
    const wc = b.sceneWordCounts[0];
    expect(screen.queryByText(`${wc}w · ~${Math.max(1, Math.round((wc / 185) * 0.8))}m`)).toBeNull();
  });
});

describe('184 scenes fit the rail (Dec 12 viz honesty)', () => {
  const big = Array.from({ length: 184 }, (_, i) =>
    `${i % 2 ? 'EXT' : 'INT'}. PLACE ${i + 1} - ${i % 3 ? 'NIGHT' : 'CONTINUOUS'}\n\nAction ${i + 1}.\n\nMAYA\nLine ${i + 1}.\n`).join('\n');

  it('timeline and presence show all 184 scenes, binned/striped, with counts visible', () => {
    const b = build(big);
    render(<ScriptAnalytics {...b} uniqueLocations={[]} currentSceneIdx={0} onJumpToScene={() => {}} onReadFromScene={() => {}} />);
    expect(screen.getByRole('group', { name: 'Scene timeline: all 184 scenes' })).toBeTruthy();
    expect(screen.getByText(/Every scene is in the bar/)).toBeTruthy();
    expect(screen.getByText(/All 184 scenes across the strip/)).toBeTruthy();
    // MAYA speaks in every scene: her count is on screen, not 4,048px away.
    expect(screen.getByText('184sc')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Jump to scene 184: MAYA appears' })).toBeTruthy();
    // The waveform is binned and labelled, not 920px of bars.
    expect(screen.getByText(/green = timed at a read/)).toBeTruthy();
  });

  it('validation groups by rule, filters by severity, and jumps to the line', () => {
    const b = build();
    const onJumpToLine = vi.fn();
    const lintIssues = [
      { type: 'warning', message: 'Long action block', rule: 'long-action', line: 3 },
      { type: 'warning', message: 'Long action block', rule: 'long-action', line: 9 },
      { type: 'error', message: 'Missing slug', rule: 'slug', line: 1 },
    ];
    render(<EditorRightPanels
      rightPanel="script" setRightPanel={() => {}} activeView="write" currentSceneIdx={0} scenesList={b.scenesList}
      getSceneType={getSceneType} sceneTypeColor={sceneTypeColor} sceneWordCounts={b.sceneWordCounts}
      sceneRuntimes={b.timing.scenes.map((x) => x.runtime)} sceneCharMap={b.sceneCharMap as never} insertElement={() => {}}
      writingPanel={null} typewriterMode={false} setTypewriterMode={() => {}}
      nightModePreview={false} setNightModePreview={() => {}} handleLockRevision={() => {}}
      revisions={[]} onViewRevision={() => {}} setContent={() => {}} toast={() => {}}
      showSceneNumbers={false} setShowSceneNumbers={() => {}} showWatermark={false} setShowWatermark={() => {}}
      lintIssues={lintIssues} onJumpToLine={onJumpToLine}
      stash={{ rows: [], status: 'ready' } as never} textareaRef={{ current: null }}
      currentScript={{ title: 'Pilot', id: 's' }}
    />);
    // Notes tab is in the strip (fit variant keeps all four visible).
    expect(screen.getByRole('tab', { name: /Notes/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Validation' }));
    expect(screen.getByRole('button', { name: /long-action/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Jump to line 9/ }));
    expect(onJumpToLine).toHaveBeenCalledWith(8);
    fireEvent.click(screen.getByRole('button', { name: /errors 1/i }));
    expect(screen.queryByRole('button', { name: /Jump to line 9/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Jump to line 1/ })).toBeTruthy();
  });

  it('an empty revision cannot be restored over the script; a real one asks first', () => {
    const b = build();
    const setContent = vi.fn();
    const revisions = [
      { id: 'r1', label: 'White Revision', colorIndex: 0, date: new Date().toISOString(), snapshot: '' },
      { id: 'r2', label: 'Blue Revision', colorIndex: 1, date: new Date().toISOString(), snapshot: 'INT. KITCHEN - DAY' },
    ] as never;
    render(<EditorRightPanels
      rightPanel="script" setRightPanel={() => {}} activeView="write" currentSceneIdx={0} scenesList={b.scenesList}
      getSceneType={getSceneType} sceneTypeColor={sceneTypeColor} sceneWordCounts={b.sceneWordCounts}
      sceneRuntimes={b.timing.scenes.map((x) => x.runtime)} sceneCharMap={b.sceneCharMap as never} insertElement={() => {}}
      writingPanel={null} typewriterMode={false} setTypewriterMode={() => {}}
      nightModePreview={false} setNightModePreview={() => {}} handleLockRevision={() => {}}
      revisions={revisions} onViewRevision={() => {}} setContent={setContent} toast={() => {}}
      showSceneNumbers={false} setShowSceneNumbers={() => {}} showWatermark={false} setShowWatermark={() => {}}
      lintIssues={[]} stash={{ rows: [], status: 'ready' } as never} textareaRef={{ current: null }}
      currentScript={{ title: 'Pilot', id: 's' }}
    />);
    expect(screen.getByText(/Empty revision/)).toBeTruthy();
    expect(screen.getByText(/Restore unavailable \(empty\)/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Restore…' }));
    expect(setContent).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Yes, restore' }));
    expect(setContent).toHaveBeenCalledWith('INT. KITCHEN - DAY');
  });
});
