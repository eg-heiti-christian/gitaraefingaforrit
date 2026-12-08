import type { ItemResponse } from '@practice/shared';

/**
 * Text as search compares it: case, accents and spacing don't count, so
 * "etude" finds "Étude 3", and compatibility forms (ligatures such as "ﬁ",
 * full-width letters) match their plain letters. Letters that are not a base
 * letter plus an accent, such as æ, ð, þ and ø, stay as they are.
 */
export function searchKey(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/\p{Mn}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** The words of a search, as searchKey compares them. */
export function searchWords(query: string): string[] {
  const key = searchKey(query);
  return key === '' ? [] : key.split(' ');
}

/** Whether every word of the search is in the item's name, description or tags. */
export function matchesSearch(item: ItemResponse, words: readonly string[]): boolean {
  if (words.length === 0) return true;
  const haystack = searchKey([item.name, item.description, ...item.tags].join('\n'));
  return words.every((word) => haystack.includes(word));
}

/** The items matching the search, in their order. An empty search matches all. */
export function searchItems<T extends ItemResponse>(items: readonly T[], query: string): T[] {
  const words = searchWords(query);
  return items.filter((item) => matchesSearch(item, words));
}
