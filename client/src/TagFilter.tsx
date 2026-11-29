import { useState, type ReactNode } from 'react';
import { compareTagKeys, tagKey, type ItemResponse } from '@practice/shared';

export interface Tag {
  key: string;
  name: string;
}

/** The distinct tags on these items, sorted. The server keeps one spelling per tag. */
export function tagsOf(items: readonly ItemResponse[]): Tag[] {
  const byKey = new Map<string, string>();
  for (const item of items) {
    for (const name of item.tags) {
      const key = tagKey(name);
      if (!byKey.has(key)) byKey.set(key, name);
    }
  }
  return [...byKey]
    .map(([key, name]) => ({ key, name }))
    .sort((a, b) => compareTagKeys(a.key, b.key));
}

export function hasTag(item: ItemResponse, key: string) {
  return item.tags.some((name) => tagKey(name) === key);
}

/**
 * The chosen tag and the items carrying it. A tag no item has any more (its
 * last use was just removed) clears the filter, so adding that tag again later
 * doesn't switch the filter back on by itself.
 */
export function useTagFilter(items: ItemResponse[]) {
  const [chosen, setChosen] = useState<string | null>(null);
  const tags = tagsOf(items);
  const active = tags.find((tag) => tag.key === chosen) ?? null;
  // Adjusting state while rendering, as React's docs suggest for state that
  // follows props: React re-renders straight away, before painting.
  if (chosen !== null && active === null) setChosen(null);
  return {
    tags,
    active,
    setActive: setChosen,
    filtered: active ? items.filter((item) => hasTag(item, active.key)) : items,
  };
}

type TagFilterProps = {
  label: string;
  tags: Tag[];
  active: Tag | null;
  onChange: (key: string | null) => void;
};

/** One tag at a time: choosing the active tag again clears the filter. */
export default function TagFilter({ label, tags, active, onChange }: TagFilterProps) {
  if (tags.length === 0) return null;
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      <Chip pressed={active === null} onClick={() => onChange(null)}>
        All
      </Chip>
      {tags.map((tag) => (
        <Chip
          key={tag.key}
          pressed={active?.key === tag.key}
          onClick={() => onChange(active?.key === tag.key ? null : tag.key)}
        >
          {tag.name}
        </Chip>
      ))}
    </div>
  );
}

function Chip({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`rounded-full px-3 py-1 text-sm ${
        pressed ? 'bg-emerald-600 text-white' : 'bg-zinc-700 text-zinc-200 hover:bg-zinc-600'
      }`}
    >
      {children}
    </button>
  );
}
