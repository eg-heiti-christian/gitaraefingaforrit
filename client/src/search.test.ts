import { describe, expect, it } from 'vitest';
import type { ItemResponse } from '@practice/shared';
import { searchItems, searchKey, searchWords } from './search';

function item(name: string, description = '', tags: string[] = []): ItemResponse {
  return {
    id: name,
    name,
    description,
    targetBpm: null,
    bpmStep: 5,
    currentBpm: null,
    suggestion: null,
    hasTab: false,
    practiceMinutes: null,
    tags,
  };
}

const items = [
  item('Étude 3', 'Carcassi, in A'),
  item('Arpeggio sweep drill', 'Three-string shapes', ['Sweep Picking']),
  item('Minor pentatonic', 'Box 1 to box 5', ['scales']),
  item('Spider walk', 'Chromatic warm-up'),
];

function names(query: string) {
  return searchItems(items, query).map((found) => found.name);
}

describe('searchKey', () => {
  it('ignores case, accents and spacing', () => {
    expect(searchKey('  ÉTUDE   Nr 3 ')).toBe('etude nr 3');
  });

  it('treats composed and decomposed accents alike', () => {
    const composed = String.fromCodePoint(0xe9); // é as one character
    const decomposed = `e${String.fromCodePoint(0x301)}`; // e + combining acute
    expect(searchKey(composed)).toBe(searchKey(decomposed));
  });
});

describe('searchKey compatibility forms', () => {
  it('matches ligatures and full-width letters to their plain letters', () => {
    expect(searchKey(`${String.fromCodePoint(0xfb01)}nger`)).toBe('finger'); // ﬁ ligature
    expect(searchKey(String.fromCodePoint(0xff21, 0xff4d))).toBe('am'); // full-width Ａｍ
  });

  it('keeps letters that are not accented base letters', () => {
    expect(searchKey('Æfing með þumli')).toBe('æfing með þumli');
  });
});

describe('searchWords', () => {
  it('has no words for an empty or blank search', () => {
    expect(searchWords('')).toEqual([]);
    expect(searchWords('   ')).toEqual([]);
  });
});

describe('searchItems', () => {
  it('matches everything for an empty or blank search', () => {
    expect(names('')).toHaveLength(items.length);
    expect(names('  ')).toHaveLength(items.length);
  });

  it('matches part of the name, ignoring case and accents', () => {
    expect(names('etude')).toEqual(['Étude 3']);
    expect(names('PENTA')).toEqual(['Minor pentatonic']);
  });

  it('matches the description', () => {
    expect(names('carcassi')).toEqual(['Étude 3']);
    expect(names('warm-up')).toEqual(['Spider walk']);
  });

  it('matches tags', () => {
    expect(names('scales')).toEqual(['Minor pentatonic']);
    expect(names('picking')).toEqual(['Arpeggio sweep drill']);
  });

  it('needs every word, in any order, anywhere in the item', () => {
    expect(names('sweep arp')).toEqual(['Arpeggio sweep drill']);
    expect(names('drill picking')).toEqual(['Arpeggio sweep drill']);
    expect(names('sweep scales')).toEqual([]);
  });

  it('keeps the items in their order', () => {
    expect(names('i')).toEqual([
      'Étude 3',
      'Arpeggio sweep drill',
      'Minor pentatonic',
      'Spider walk',
    ]);
  });

  it('matches nothing when no item has the text', () => {
    expect(names('tremolo')).toEqual([]);
  });
});
