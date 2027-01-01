import { describe, expect, it } from 'vitest';
import { speakerLine } from './speaker-tag';

describe('speakerLine', () => {
  it('reads a plain speaker line as before', () => {
    expect(speakerLine('Maya: Hello there.')).toEqual({ name: 'Maya', tag: null, speech: 'Hello there.' });
    expect(speakerLine('HOST 2: Welcome.')).toEqual({ name: 'HOST 2', tag: null, speech: 'Welcome.' });
  });
  it('reads a language tag between the name and the colon', () => {
    expect(speakerLine('Maria (Spanish): Hola a todos.')).toEqual({ name: 'Maria', tag: '(Spanish)', speech: 'Hola a todos.' });
    expect(speakerLine('ABUELA (in Spanish): Ven aqui.')?.name).toBe('ABUELA');
  });
  it('leaves any other bracket alone, as it was: not a speaker line', () => {
    expect(speakerLine('NOTE (aside): remember the mic')).toBeNull();
    expect(speakerLine('Maya (laughing): fine')).toBeNull();
  });
  it('is not a speaker line without a colon', () => {
    expect(speakerLine('Maria (Spanish) Hola')).toBeNull();
    expect(speakerLine('')).toBeNull();
  });
});

describe('speaker tags through the reader', () => {
  it('a podcast line tagged with a language keeps its speaker and records the tag', async () => {
    const { parseScript } = await import('./parser');
    const read = parseScript('EPISODE 1\n\nMARIA (Spanish): Hola a todos.\nJAN: Welcome.\n', 'podcast');
    const maria = read.lines.find((l) => l.meta?.characterName === 'MARIA');
    expect(maria?.meta?.speakerTag).toBe('(Spanish)');
    expect(read.lines.find((l) => l.meta?.characterName === 'JAN')?.meta?.speakerTag).toBeUndefined();
  });
});
