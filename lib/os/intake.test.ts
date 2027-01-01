import { describe, it, expect } from 'vitest';
import { intakeKind, proposeFromScript, type IntakeInput } from './intake';

const people = [{ id: 'h', name: 'MAYA' }, { id: 'g1', name: 'ADA LOVELACE' }, { id: 'g2', name: 'GRACE' }, { id: 'v', name: 'NARRATOR' }];
const links = [
  ...['s1', 's2', 's3', 's4'].map((s) => ({ scene_id: s, character_id: 'h' })),
  { scene_id: 's2', character_id: 'g1' }, { scene_id: 's3', character_id: 'g1' }, { scene_id: 's4', character_id: 'g2' }, { scene_id: 's1', character_id: 'v' },
];
const base: IntakeInput = { format: 'Podcast', characters: people, sceneCharacters: links, sceneIds: ['s1', 's2', 's3', 's4'], items: [] };

describe('proposeFromScript', () => {
  it('proposes guests: not the host in every segment, not a narrator', () => {
    const got = proposeFromScript(base);
    expect(got.map((g) => [g.kind, g.label, g.sceneIds])).toEqual([['guest', 'Ada Lovelace', ['s2', 's3']], ['guest', 'Grace', ['s4']]]);
  });
  it('leaves out people the project already has, in any case', () => {
    const got = proposeFromScript({ ...base, items: [{ kind: 'guest', label: 'ada  lovelace' }] });
    expect(got.map((g) => g.label)).toEqual(['Grace']);
  });
  it('a documentary’s speakers become interviews about them, once', () => {
    const doc = { ...base, format: 'Documentary', items: [{ kind: 'interview', label: 'Chat', fields: { subject: 'Grace' } }] };
    const got = proposeFromScript(doc);
    expect(got).toEqual([{ kind: 'interview', label: 'Interview with Ada Lovelace', fields: { subject: 'Ada Lovelace' }, sceneIds: ['s2', 's3'] }]);
  });
  it('reads nothing for a pack that does not take people from scripts, or from scenes that are gone', () => {
    expect(proposeFromScript({ ...base, format: 'Feature' })).toEqual([]);
    expect(intakeKind('Feature')).toBeNull();
    expect(proposeFromScript({ ...base, sceneIds: [] })).toEqual([]);
  });
  it('with only one or two segments, a speaker who is in all of them can still be a guest', () => {
    const got = proposeFromScript({ ...base, sceneIds: ['s2', 's3'], sceneCharacters: [{ scene_id: 's2', character_id: 'g1' }, { scene_id: 's3', character_id: 'g1' }] });
    expect(got.map((g) => g.label)).toEqual(['Ada Lovelace']);
  });
  it('a game reads its non-player speakers as characters in the game', () => {
    const chars = [{ id: 'p', name: 'PLAYER' }, { id: 'k', name: 'OLD KEEPER' }, { id: 'n', name: 'NARRATOR' }];
    const sceneCharacters = [{ scene_id: 's1', character_id: 'p' }, { scene_id: 's1', character_id: 'k' }, { scene_id: 's2', character_id: 'k' }, { scene_id: 's1', character_id: 'n' }];
    expect(intakeKind('Video Game')).toBe('npc');
    const got = proposeFromScript({ format: 'Video Game', characters: chars, sceneCharacters, sceneIds: ['s1', 's2'], items: [] });
    expect(got).toEqual([{ kind: 'npc', label: 'Old Keeper', fields: {}, sceneIds: ['s1', 's2'] }]);
    expect(proposeFromScript({ format: 'Video Game', characters: chars, sceneCharacters, sceneIds: ['s1', 's2'], items: [{ kind: 'npc', label: 'Old Keeper' }] })).toEqual([]);
  });
  it('music reads no people from its script', () => {
    expect(intakeKind('Music')).toBeNull();
    expect(proposeFromScript({ ...base, format: 'Music' })).toEqual([]);
  });
});
