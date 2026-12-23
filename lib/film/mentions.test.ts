import { describe, it, expect } from 'vitest';
import { activeQuery, diffMentions, insertMention, mentionedIds, mentionedPeople, newlyMentionedPeople, plain, segments, token, tokenize, mentionablePeople } from './mentions';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';

describe('mentionedIds', () => {
  it('lists each mentioned entity once, in order', () => {
    expect(mentionedIds(`Check @[Kitchen](${A}) and @[Roof](${B}) then @[Kitchen again](${A})`)).toEqual([A, B]);
  });
  it('ignores things that only look like a token', () => {
    expect(mentionedIds('@[Kitchen](not-a-uuid) and @Kitchen and [x](' + A + ')')).toEqual([]);
  });
});

describe('segments and plain', () => {
  const text = `Book the van for @[Roof](${B}) soon`;
  it('splits plain runs from mentions', () => {
    expect(segments(text)).toEqual([
      { type: 'text', text: 'Book the van for ' },
      { type: 'mention', id: B, label: 'Roof' },
      { type: 'text', text: ' soon' },
    ]);
  });
  it('reads with the current label, falling back to the stored one', () => {
    expect(plain(text)).toBe('Book the van for @Roof soon');
    expect(plain(text, (id) => (id === B ? 'Rooftop' : undefined))).toBe('Book the van for @Rooftop soon');
  });
  it('plain text without tokens is one run; empty text is nothing', () => {
    expect(segments('just text')).toEqual([{ type: 'text', text: 'just text' }]);
    expect(segments('')).toEqual([]);
  });
});

describe('token', () => {
  it('is parsed back to the same id, and brackets in a label cannot break it', () => {
    const t = token(A, 'Scene [12]\nroof');
    expect(t).toBe(`@[Scene (12) roof](${A})`);
    expect(mentionedIds(t)).toEqual([A]);
  });
});

describe('activeQuery', () => {
  it('finds the @ being typed at the start or after a space', () => {
    expect(activeQuery('@kit', 4)).toEqual({ start: 0, query: 'kit' });
    expect(activeQuery('see @ro', 7)).toEqual({ start: 4, query: 'ro' });
    expect(activeQuery('see @', 5)).toEqual({ start: 4, query: '' });
  });
  it('is not an email, not a finished token, not after a line break, not too long', () => {
    expect(activeQuery('mail me@x', 9)).toBeNull();
    expect(activeQuery(`@[Roof](${B}) and`, 40)).toBeNull();
    expect(activeQuery('@a\nb', 4)).toBeNull();
    expect(activeQuery('@' + 'x'.repeat(41), 42)).toBeNull();
    expect(activeQuery('no at sign', 5)).toBeNull();
    // a finished pick leaves a trailing space: the list closes, so Enter submits
    expect(activeQuery('@Kitchen ', 9)).toBeNull();
    expect(activeQuery('@Kitchen s', 10)).toEqual({ start: 0, query: 'Kitchen s' });
  });
});

describe('insertMention', () => {
  it('replaces the typed @query with the token and a space, moving the caret after it', () => {
    const r = insertMention('Prep @kit now', 9, A, 'Kitchen')!;
    expect(r.text).toBe(`Prep ${token(A, 'Kitchen')}  now`);
    expect(r.caret).toBe(`Prep ${token(A, 'Kitchen')} `.length);
  });
  it('does nothing when no mention is being typed', () => {
    expect(insertMention('plain', 5, A, 'Kitchen')).toBeNull();
  });
});

describe('diffMentions', () => {
  it('adds what is new and removes what is gone, ignoring case', () => {
    expect(diffMentions([A], [A, B])).toEqual({ add: [B], remove: [] });
    expect(diffMentions([A, B], [B])).toEqual({ add: [], remove: [A] });
    expect(diffMentions([A.toUpperCase()], [A])).toEqual({ add: [], remove: [] });
    expect(diffMentions([], [])).toEqual({ add: [], remove: [] });
  });
});

describe('tokenize', () => {
  it('turns picked @Labels back into tokens', () => {
    expect(tokenize('Book @Kitchen and @Roof', [{ id: A, label: 'Kitchen' }, { id: B, label: 'Roof' }]))
      .toBe(`Book ${token(A, 'Kitchen')} and ${token(B, 'Roof')}`);
  });
  it('matches the longer label first', () => {
    expect(tokenize('@Kitchen sink and @Kitchen', [{ id: A, label: 'Kitchen' }, { id: B, label: 'Kitchen sink' }]))
      .toBe(`${token(B, 'Kitchen sink')} and ${token(A, 'Kitchen')}`);
  });
  it('leaves text alone when the pick was edited away or nothing was picked', () => {
    expect(tokenize('Book the kitchen', [{ id: A, label: 'Kitchen' }])).toBe('Book the kitchen');
    expect(tokenize('plain', [])).toBe('plain');
  });
  it('does not touch a longer word that starts with a picked label', () => {
    expect(tokenize('@Rooftop and @Roof', [{ id: B, label: 'Roof' }])).toBe(`@Rooftop and ${token(B, 'Roof')}`);
  });
  it('round-trips through mentionedIds', () => {
    expect(mentionedIds(tokenize('See @Kitchen twice: @Kitchen', [{ id: A, label: 'Kitchen' }]))).toEqual([A]);
  });
});

describe('people mentions', () => {
  const SAM = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const JO = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const crew = [SAM, JO];

  it('finds the people among the mentions, and only them', () => {
    const text = `${token(JO, 'jordan')} check ${token(A, 'Kitchen')} with ${token(SAM, 'sam')} and ${token(JO, 'jordan')}`;
    expect(mentionedPeople(text, crew)).toEqual([JO, SAM]);
    expect(mentionedPeople(text, [])).toEqual([]);
    // Case of the stored id does not matter.
    expect(mentionedPeople(text, [JO.toUpperCase()])).toEqual([JO]);
  });

  it('tells only who an edit newly mentions', () => {
    const before = `Ask ${token(SAM, 'sam')}`;
    const after = `Ask ${token(SAM, 'sam')} and ${token(JO, 'jordan')}`;
    expect(newlyMentionedPeople(before, after, crew)).toEqual([JO]);
    expect(newlyMentionedPeople(after, after, crew)).toEqual([]);
    expect(newlyMentionedPeople('', after, crew)).toEqual([SAM, JO]);
    // Dropping a person tells nobody.
    expect(newlyMentionedPeople(after, before, crew)).toEqual([]);
  });

  it('a person token reads as @name in plain text', () => {
    expect(plain(`Ask ${token(JO, 'jordan')}`)).toBe('Ask @jordan');
  });
});

describe('mentionablePeople', () => {
  const owner = { id: 'o', username: 'sam' };
  const crew = [
    { user_id: 'c1', status: 'confirmed', username: 'jordan' },
    { user_id: 'c2', status: null, username: 'older-row' },
    { user_id: 'c3', status: 'invited', username: 'not-yet' },
    { user_id: 'o', status: 'confirmed', username: 'sam' },
  ];
  it('is the owner and the confirmed crew on a shared project, each once', () => {
    expect(mentionablePeople(owner, crew, 'crew').map((p) => p.id)).toEqual(['o', 'c1', 'c2']);
    expect(mentionablePeople(owner, crew, 'public').map((p) => p.id)).toEqual(['o', 'c1', 'c2']);
  });
  it('is the owner alone when the project is private: crew cannot read it, so a mention would leak the task', () => {
    expect(mentionablePeople(owner, crew, 'private').map((p) => p.id)).toEqual(['o']);
  });
  it('is empty with no owner on a private project', () => {
    expect(mentionablePeople(null, crew, 'private')).toEqual([]);
  });
});
