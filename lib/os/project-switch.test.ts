// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { SWITCH_PROJECT_EVENT, dropScriptOnSwitch, offerSwitch, projectNamedBy, repointHref } from './project-switch';

describe('one project verb (3.67 slice 5)', () => {
  it('reads the project an address names', () => {
    expect(projectNamedBy('/projects/abc')).toBe('abc');
    expect(projectNamedBy('/projects/abc/pitch')).toBe('abc');
    expect(projectNamedBy('/studio?tab=story&project=xyz')).toBe('xyz');
    expect(projectNamedBy('/projects')).toBeNull();
    expect(projectNamedBy('/editor')).toBeNull();
    expect(projectNamedBy('/studio?tab=story')).toBeNull();
  });

  it('keeps the place and swaps the project', () => {
    expect(repointHref('/projects/abc', 'new')).toBe('/projects/new');
    expect(repointHref('/projects/abc/pitch', 'new')).toBe('/projects/new/pitch');
    expect(repointHref('/projects/abc?view=brief#notes', 'new')).toBe('/projects/new?view=brief#notes');
    expect(repointHref('/studio?tab=post&project=abc&cut=1', 'new')).toBe('/studio?tab=post&project=new&cut=1');
  });

  it('leaves alone an address that names no project, or already the new one', () => {
    expect(repointHref('/editor', 'new')).toBeNull();
    expect(repointHref('/studio?tab=story&section=scenes', 'new')).toBeNull();
    expect(repointHref('/projects', 'new')).toBeNull();
    expect(repointHref('/projects/new', 'new')).toBeNull();
  });

  it('offers the switch to the page first: a page that cancels it has handled it', () => {
    const target = new EventTarget();
    expect(offerSwitch('p1', target)).toBe(true);
    let heard: string | null = null;
    target.addEventListener(SWITCH_PROJECT_EVENT, (e) => { heard = (e as CustomEvent<{ id: string }>).detail.id; e.preventDefault(); });
    expect(offerSwitch('p2', target)).toBe(false);
    expect(heard).toBe('p2');
  });

  it('an editor pane keeps no other project\'s script through a switch', () => {
    expect(dropScriptOnSwitch('/editor?script=s1')).toBe('/editor');
    expect(dropScriptOnSwitch('/editor?script=s1&view=preview#top')).toBe('/editor?view=preview#top');
    expect(dropScriptOnSwitch('/editor')).toBeNull();
    expect(dropScriptOnSwitch('/studio?script=s1')).toBeNull();
  });
});
