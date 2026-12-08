import { useEffect, useId, useState } from 'react';
import type { ItemResponse } from '@practice/shared';
import { searchItems } from './search';

type ItemPickerProps = {
  label: string;
  items: ItemResponse[];
  onPick: (item: ItemResponse) => void;
};

/**
 * A text field that narrows a list of items as you type (the ARIA combobox
 * pattern). Arrow keys move through the list, Enter or a click picks the
 * highlighted item, and Escape closes the list, then clears the text.
 */
export default function ItemPicker({ label, items, onPick }: ItemPickerProps) {
  const id = useId();
  const listId = `${id}-list`;
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  // The highlighted item, kept by id so a list that changes underneath it
  // (an item added in another tab) never moves the highlight to another item.
  const [activeId, setActiveId] = useState<string | null>(null);

  const matches = searchItems(items, query);
  const activeIndex = matches.findIndex((item) => item.id === activeId);
  const optionId = (index: number) => `${id}-option-${index}`;

  useEffect(() => {
    if (!open || activeIndex === -1) return;
    document.getElementById(`${id}-option-${activeIndex}`)?.scrollIntoView({ block: 'nearest' });
  }, [id, open, activeIndex]);

  function pick(item: ItemResponse) {
    onPick(item);
    setQuery('');
    setOpen(false);
    setActiveId(null);
  }

  function highlight(index: number) {
    setActiveId(matches[index]?.id ?? null);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    // Keys pressed while an input method (IME) is composing text belong to
    // it: Enter there confirms the characters, it doesn't pick an item.
    if (event.nativeEvent.isComposing) return;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        if (matches.length === 0) return;
        const down = event.key === 'ArrowDown';
        if (!open) {
          setOpen(true);
          highlight(down ? 0 : matches.length - 1);
          return;
        }
        // Wraps around at either end.
        const from = activeIndex === -1 ? (down ? -1 : 0) : activeIndex;
        highlight((from + (down ? 1 : -1) + matches.length) % matches.length);
        return;
      }
      case 'Enter': {
        // Enter never submits anything around the picker.
        event.preventDefault();
        const item = open ? matches[activeIndex] : undefined;
        if (item) pick(item);
        return;
      }
      case 'Escape':
        if (open) {
          event.preventDefault();
          setOpen(false);
        } else if (query !== '') {
          event.preventDefault();
          setQuery('');
        }
        return;
    }
  }

  const expanded = open && (matches.length > 0 || query.trim() !== '');

  return (
    <div className="relative">
      <input
        type="text"
        role="combobox"
        aria-label={label}
        aria-expanded={expanded}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={expanded && activeIndex !== -1 ? optionId(activeIndex) : undefined}
        value={query}
        placeholder="Add an item…"
        autoComplete="off"
        onChange={(event) => {
          const next = event.target.value;
          setQuery(next);
          setOpen(true);
          // Typing highlights the best match, so Enter adds it straight away.
          setActiveId(next.trim() === '' ? null : (searchItems(items, next)[0]?.id ?? null));
        }}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={handleKeyDown}
        className="w-full rounded-md bg-zinc-900 px-2 py-1 text-sm placeholder:text-zinc-500"
      />
      <ul
        id={listId}
        role="listbox"
        aria-label={label}
        hidden={!expanded}
        className="absolute inset-x-0 top-full z-20 mt-1 max-h-60 overflow-y-auto rounded-md bg-zinc-900 py-1 text-sm shadow-lg ring-1 ring-zinc-700"
      >
        {matches.map((item, index) => (
          <li
            key={item.id}
            id={optionId(index)}
            role="option"
            aria-selected={index === activeIndex}
            // Keeps focus in the field, so the list isn't closed by its blur.
            onMouseDown={(event) => event.preventDefault()}
            onMouseMove={() => {
              if (item.id !== activeId) setActiveId(item.id);
            }}
            onClick={() => pick(item)}
            className={`cursor-pointer px-2 py-1 wrap-break-word ${
              index === activeIndex ? 'bg-emerald-700 text-white' : 'text-zinc-200'
            }`}
          >
            {item.name}
          </li>
        ))}
        {matches.length === 0 && <li className="px-2 py-1 text-zinc-500">No matching items</li>}
      </ul>
    </div>
  );
}
