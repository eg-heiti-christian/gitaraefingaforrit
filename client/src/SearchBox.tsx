import { useRef } from 'react';

type SearchBoxProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
};

/** A search field with a button that clears it; Escape clears it too. */
export default function SearchBox({ label, value, onChange, placeholder }: SearchBoxProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="relative">
      <input
        ref={input}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && value !== '' && !event.nativeEvent.isComposing) {
            event.preventDefault();
            onChange('');
          }
        }}
        aria-label={label}
        placeholder={placeholder}
        autoComplete="off"
        // The browser's own clear button is hidden so there's only one.
        className="w-full rounded-md bg-zinc-900 py-1.5 pr-8 pl-3 text-sm placeholder:text-zinc-500 [&::-webkit-search-cancel-button]:appearance-none"
      />
      {value !== '' && (
        <button
          type="button"
          // The button goes once the field is empty, so focus goes back to the
          // field rather than falling to the page.
          onClick={() => {
            onChange('');
            input.current?.focus();
          }}
          aria-label="Clear search"
          className="absolute inset-y-0 right-0 px-2.5 text-zinc-400 hover:text-zinc-200"
        >
          ✕
        </button>
      )}
    </div>
  );
}
