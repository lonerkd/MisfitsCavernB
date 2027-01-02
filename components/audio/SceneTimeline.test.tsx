// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const spotify = { playUri: vi.fn() };
const audio = vi.hoisted(() => ({
  listAudioRefs: vi.fn(), listProjectScripts: vi.fn(), loadScriptForTimeline: vi.fn(), moveAudioRefScene: vi.fn(), tagAudioRef: vi.fn(), deleteAudioRef: vi.fn(),
}));
const toast = vi.fn();
const undo = vi.hoisted(() => ({ pushUndo: vi.fn(), undoOrigin: vi.fn(() => ({ scope: 'soundtrack' })) }));
vi.mock('@/lib/os/SpotifyContext', () => ({ useSpotify: () => spotify }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/lib/supabase/client', () => ({ supabase: {} }));
vi.mock('@/lib/supabase/audio', async (orig) => ({ ...(await orig<typeof import('@/lib/supabase/audio')>()), ...audio }));
vi.mock('@/lib/os/undo', async (orig) => ({ ...(await orig<typeof import('@/lib/os/undo')>()), ...undo }));
vi.mock('@/lib/os/usePhone', () => ({ usePhoneLayout: () => ({ phone: false, landscape: false, keyboard: 0, typing: false, height: 800, offset: 0 }) }));
vi.mock('@/lib/os/PillContext', () => ({ usePillStage: () => {} }));
vi.mock('@/lib/os/facts', () => ({ readAnswers: vi.fn(async () => ({})) }));
import { SceneTimeline } from './SceneTimeline';

const script = 'INT. KITCHEN - DAY\n\nHe runs. Guns fire. A chase.\n\nEXT. GARDEN - NIGHT\n\nShe waits in silence.\n';
const scenes = [
  { id: 's1', scene_number: 1, heading: 'INT. KITCHEN - DAY', time_of_day: 'DAY', est_duration: '16/8', read_seconds: null },
  { id: 's2', scene_number: 2, heading: 'EXT. GARDEN - NIGHT', time_of_day: 'NIGHT', est_duration: '8/8', read_seconds: null },
];
const refs = [{ id: 'r1', project_id: 'p', reference_type: 'spotify', uri: 'spotify:track:1', title: 'Chase Theme', for_scene: 's1', role: 'theme', tags: ['tense'], description: null }];

beforeEach(() => {
  audio.listProjectScripts.mockResolvedValue([{ id: 'sc', title: 'Pilot', updated_at: null }]);
  audio.loadScriptForTimeline.mockResolvedValue({ content: script, scenes });
  audio.listAudioRefs.mockResolvedValue(refs);
  audio.moveAudioRefScene.mockResolvedValue(true);
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });
const open = async (canTag = true, onFind = vi.fn()) => {
  render(<SceneTimeline projectId="p" projectTitle="Undertow" canTag={canTag} onFind={onFind} />);
  await screen.findByRole('button', { name: /^Scene 1,/ });
  return onFind;
};

describe('SceneTimeline', () => {
  it('draws each scene with its mood, length and whether it has music', async () => {
    await open();
    expect(screen.getByRole('button', { name: 'Scene 1, Action, 2:00, 1 track' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Scene 2, .*1:00, no music$/ })).toBeTruthy();
    expect(screen.getByText('2 scenes, 3:00 · 1 with no music')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Scene 1,/ }).textContent).toContain('INT. KITCHEN - DAY');
  });

  it('opens a scene’s detail with its tracks, and "Find music" hands the mood’s search and the scene to the page', async () => {
    const onFind = await open();
    fireEvent.click(screen.getByRole('button', { name: /^Scene 1,/ }));
    const detail = within(screen.getByRole('region', { name: 'Scene 1' }));
    expect(detail.getByText('Chase Theme')).toBeTruthy();
    expect(detail.getByText(/Length estimated from page length/)).toBeTruthy();
    fireEvent.click(detail.getByRole('button', { name: /Find music for this scene/ }));
    expect(onFind).toHaveBeenCalledWith('driving percussion film score', 's1');
  });

  it('links a scene’s detail to that scene in the script editor', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: /^Scene 2,/ }));
    const link = within(screen.getByRole('region', { name: 'Scene 2' })).getByRole('link', { name: /Open in the script/ });
    expect(link.getAttribute('href')).toBe('/editor?script=sc&scene=s2');
  });

  it('offers a table read from that scene', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: /^Scene 2,/ }));
    const link = within(screen.getByRole('region', { name: 'Scene 2' })).getByRole('link', { name: /Read from here/ });
    expect(link.getAttribute('href')).toMatch(/^\/editor\?script=.+&scene=.+&panel=audio&read=1$/);
  });

  it('says so when a scene has no music', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: /^Scene 2,/ }));
    expect(within(screen.getByRole('region', { name: 'Scene 2' })).getByText('No music in this scene yet.')).toBeTruthy();
  });

  it('plays a bar through Spotify', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Chase Theme, in scene 1' }));
    expect(spotify.playUri).toHaveBeenCalledWith('spotify:track:1');
  });

  it('drags a bar to another scene (one conditional write) and offers an undo that moves it back', async () => {
    await open();
    const bar = screen.getByRole('button', { name: 'Chase Theme, in scene 1' });
    const lane = bar.parentElement!;
    const cell = lane.querySelectorAll('div')[1]; // scene 2's drop cell
    fireEvent.dragStart(bar);
    fireEvent.dragOver(cell);
    fireEvent.drop(cell);
    await waitFor(() => expect(audio.moveAudioRefScene).toHaveBeenCalledWith('r1', 's1', 's2'));
    expect(undo.pushUndo).toHaveBeenCalledOnce();
    await undo.pushUndo.mock.calls[0][1]();
    expect(audio.moveAudioRefScene).toHaveBeenLastCalledWith('r1', 's2', 's1');
    await undo.pushUndo.mock.calls[0][4](); // the redo it declared moves it there again, conditionally
    expect(audio.moveAudioRefScene).toHaveBeenLastCalledWith('r1', 's1', 's2');
  });

  it('says nothing moved when the track changed since it was seen', async () => {
    audio.moveAudioRefScene.mockResolvedValueOnce(false);
    await open();
    const bar = screen.getByRole('button', { name: 'Chase Theme, in scene 1' });
    fireEvent.dragStart(bar);
    fireEvent.drop(bar.parentElement!.querySelectorAll('div')[1]);
    await waitFor(() => expect(toast).toHaveBeenCalledWith('That track was changed (or you cannot edit it), so nothing moved.', 'error'));
    expect(undo.pushUndo).not.toHaveBeenCalled();
  });

  it('gives someone who may not tag a read-only timeline: no drag, no Tag or Remove', async () => {
    await open(false);
    const bar = screen.getByRole('button', { name: 'Chase Theme, in scene 1' });
    expect(bar.getAttribute('draggable')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: /^Scene 1,/ }));
    const detail = within(screen.getByRole('region', { name: 'Scene 1' }));
    expect(detail.queryByRole('button', { name: 'Tag' })).toBeNull();
    expect(detail.queryByRole('button', { name: 'Remove Chase Theme' })).toBeNull();
  });

  it('says so for a script with no scenes', async () => {
    audio.loadScriptForTimeline.mockResolvedValue({ content: '', scenes: [] });
    render(<SceneTimeline projectId="p" projectTitle="Undertow" canTag onFind={vi.fn()} />);
    expect(await screen.findByText(/This script has no scenes yet/)).toBeTruthy();
  });
  it('draws the whole script as a strip with a block per scene, every one filled, paler when it has no music', async () => {
    await open();
    const strip = within(screen.getByRole('group', { name: 'Whole script' }));
    expect(strip.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Scene 1', 'Scene 2']);
    const [one, two] = [strip.getByRole('button', { name: 'Scene 1' }), strip.getByRole('button', { name: 'Scene 2' })];
    // Every segment has a colour and a width, so a script with no music still reads as a strip of scenes (not an empty outline).
    for (const b of [one, two]) { expect(b.style.background).not.toBe('transparent'); expect(parseFloat(b.style.width)).toBeGreaterThan(0); }
    expect(Number(one.style.opacity)).toBeGreaterThan(Number(two.style.opacity));
  });

  it('a click on the strip scrolls the timeline so the pressed point is centred', async () => {
    await open();
    const box = screen.getByRole('group', { name: 'Scenes timeline' });
    const scrollTo = vi.fn();
    Object.defineProperty(box, 'clientWidth', { configurable: true, value: 40 });
    Object.defineProperty(box, 'scrollTo', { configurable: true, value: scrollTo });
    const strip = screen.getByRole('group', { name: 'Whole script' });
    vi.spyOn(strip, 'getBoundingClientRect').mockReturnValue({ left: 0, width: 400, top: 0, right: 400, bottom: 14, height: 14, x: 0, y: 0, toJSON: () => ({}) } as DOMRect);
    // The axis is 320 px (the floor). A press at 200 px of a 400 px strip is the middle: 160 px, centred in 40 px = 140.
    fireEvent.click(strip, { clientX: 200, detail: 1 });
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 140, behavior: 'smooth' });
  });

  it('activating a scene’s block on the strip (keyboard) centres that scene', async () => {
    await open();
    const box = screen.getByRole('group', { name: 'Scenes timeline' });
    const scrollTo = vi.fn();
    Object.defineProperty(box, 'clientWidth', { configurable: true, value: 40 });
    Object.defineProperty(box, 'scrollTo', { configurable: true, value: scrollTo });
    fireEvent.click(within(screen.getByRole('group', { name: 'Whole script' })).getByRole('button', { name: 'Scene 2' }));
    // Scene 2 runs from minute 2 for 1 minute: its middle is 2.5 * 16 = 40 px; centred in 40 px = 20.
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 20, behavior: 'smooth' });
  });

  it('moves focus between scenes with the arrow keys, Home and End (roving focus)', async () => {
    await open();
    const s1 = screen.getByRole('button', { name: /^Scene 1,/ });
    const s2 = screen.getByRole('button', { name: /^Scene 2,/ });
    expect(s1.tabIndex).toBe(0);
    expect(s2.tabIndex).toBe(-1);
    s1.focus();
    fireEvent.keyDown(s1, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(s2);
    expect(s2.tabIndex).toBe(0);
    expect(s1.tabIndex).toBe(-1);
    fireEvent.keyDown(s2, { key: 'ArrowRight' }); // already the last scene: stays put
    expect(document.activeElement).toBe(s2);
    fireEvent.keyDown(s2, { key: 'Home' });
    expect(document.activeElement).toBe(s1);
    fireEvent.keyDown(s1, { key: 'End' });
    expect(document.activeElement).toBe(s2);
    fireEvent.keyDown(s2, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(s1);
  });

  it('T finds music for the focused scene, through the same flow as the detail’s button', async () => {
    const onFind = await open();
    const s2 = screen.getByRole('button', { name: /^Scene 2,/ });
    fireEvent.keyDown(s2, { key: 't' });
    expect(onFind).toHaveBeenCalledWith('tense pulsing strings film score', 's2');
  });

  it('says how to move between scenes, for a screen reader', async () => {
    await open();
    const box = screen.getByRole('group', { name: 'Scenes timeline' });
    const hint = document.getElementById(box.getAttribute('aria-describedby')!);
    expect(hint?.textContent).toContain('Use the arrow keys to move between scenes');
    expect(hint?.className).toContain('sr-only');
  });
});
