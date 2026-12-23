import { describe, expect, it } from 'vitest';
import { noticeElements } from './notice';

const names = (text: string, chars: string[] = []) => noticeElements(text, chars).map((n) => `${n.key}:${n.name}`);

describe('noticeElements', () => {
  it('reads weapons, animals and vehicles written in lower case', () => {
    expect(names('Maya draws a revolver. The horse bolts past the police car.')).toEqual(
      expect.arrayContaining(['props:Revolver', 'vehicles:Horse', 'vehicles:Police Car']),
    );
  });

  it('takes the longest phrase: a police car is not also a car, a machine gun not also a gun', () => {
    const got = names('A police car idles. He racks the machine gun.');
    expect(got).toContain('vehicles:Police Car');
    expect(got).toContain('props:Machine Gun');
    expect(got).not.toContain('vehicles:Car');
    expect(got).not.toContain('props:Gun');
  });

  it('files a plural under its singular, and keeps the word as written', () => {
    expect(noticeElements('Two knives on the table.')).toEqual([{ name: 'Knife', key: 'props', word: 'knives' }]);
    expect(noticeElements('Dogs bark outside.')).toEqual([{ name: 'Dog', key: 'vehicles', word: 'Dogs' }]);
  });

  it('reads stunts from their verbs', () => {
    const got = noticeElements('Ben punches him, then falls down the stairs.');
    expect(got).toEqual(expect.arrayContaining([
      { name: 'Fight', key: 'stunts', word: 'punches' },
      { name: 'Fall', key: 'stunts', word: 'falls down' },
    ]));
  });

  it('reads practical and make-up effects', () => {
    expect(names('Rain hammers the roof. Blood on his collar.')).toEqual(expect.arrayContaining(['sfx:Rain', 'makeup:Blood']));
  });

  it('does not take a verb for a noun', () => {
    expect(names('He opens fire. She smokes by the window. It rains.')).toEqual([]);
    expect(names('The guards fire at the van.')).toEqual(['vehicles:Van']);
  });

  it('does not find words inside other words', () => {
    expect(names('She steps into the cabin and catches her breath in the cardigan.')).toEqual([]);
  });

  it('never offers a character as an element', () => {
    expect(names('Crow watches the river.', ['Crow'])).toEqual([]);
  });
});
