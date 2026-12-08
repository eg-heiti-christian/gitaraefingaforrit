import { lazy, Suspense, useEffect, useState } from 'react';
import { MAX_TAB_LENGTH, tabRequestSchema, type ItemResponse } from '@practice/shared';
import { STARTER_TAB, useSaveTab, useTab } from './tab';

// alphaTab is large, so it loads only when a tab is first opened.
const TabView = lazy(() => import('./TabView'));

const PREVIEW_DELAY_MS = 400;

type TabPanelProps = {
  userId: string;
  item: ItemResponse;
  /** Allow writing and changing the tab (the Items page); otherwise view and play only. */
  editable?: boolean;
  /** Told when the tab editor opens and closes. */
  onEditingChange?: (editing: boolean) => void;
  /** Called after the tab is saved or deleted. */
  onSaved?: () => void;
};

/** An item's tablature: collapsed until opened, then rendered with a player. */
export default function TabPanel({
  userId,
  item,
  editable = false,
  onEditingChange,
  onSaved,
}: TabPanelProps) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const tab = useTab(userId, item.id, open);

  // The editor is only there once the tab has loaded: before that (or if
  // loading fails) there's no draft to keep.
  const editorOpen = open && editing && tab.data !== undefined;
  useEffect(() => {
    onEditingChange?.(editorOpen);
  }, [editorOpen, onEditingChange]);

  if (!item.hasTab && !editable) return null;

  function close() {
    setOpen(false);
    setEditing(false);
  }

  if (!open) {
    return (
      <button
        onClick={() => {
          setOpen(true);
          setEditing(!item.hasTab);
        }}
        className="mt-3 text-sm text-emerald-400 hover:underline"
      >
        {item.hasTab ? 'Show tab' : 'Add tab'}
      </button>
    );
  }

  return (
    <div className="mt-3 space-y-3 rounded-lg bg-zinc-900/60 p-3 text-sm">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-medium">Tab</p>
        <div className="flex gap-3">
          {editable && !editing && tab.data && (
            <button onClick={() => setEditing(true)} className="text-emerald-400 hover:underline">
              Edit tab
            </button>
          )}
          {/* While editing, the editor's own buttons close it; if the tab
              couldn't load, there's no editor, so this is the way out. */}
          {(!editing || tab.isError) && (
            <button onClick={close} className="text-emerald-400 hover:underline">
              Hide tab
            </button>
          )}
        </div>
      </div>

      {tab.isPending && <p className="text-zinc-400">Loading…</p>}
      {tab.isError && <p className="text-red-400">Could not load the tab: {tab.error.message}</p>}
      {tab.data &&
        (editing ? (
          <TabEditor
            userId={userId}
            itemId={item.id}
            initial={tab.data.tab || STARTER_TAB}
            canDelete={tab.data.tab !== ''}
            onDone={(saved) => {
              if (saved === '') close();
              else setEditing(false);
              onSaved?.();
            }}
            onCancel={() => (tab.data.tab === '' ? close() : setEditing(false))}
          />
        ) : tab.data.tab === '' ? (
          <p className="text-zinc-400">No tab yet.</p>
        ) : (
          <Suspense fallback={<p className="text-zinc-400">Loading tab viewer…</p>}>
            <TabView tex={tab.data.tab} player bpm={item.suggestion?.bpm ?? item.currentBpm} />
          </Suspense>
        ))}
    </div>
  );
}

type TabEditorProps = {
  userId: string;
  itemId: string;
  initial: string;
  /** Whether there's a saved tab to delete. */
  canDelete: boolean;
  /** Called with the saved text after a successful save. */
  onDone: (saved: string) => void;
  onCancel: () => void;
};

/** The alphaTex source, with a live preview below it. */
function TabEditor({ userId, itemId, initial, canDelete, onDone, onCancel }: TabEditorProps) {
  const saveTab = useSaveTab(userId, itemId);
  const [draft, setDraft] = useState(initial);
  const [preview, setPreview] = useState(initial);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Rendering takes a moment, so the preview waits for a pause in typing.
  useEffect(() => {
    const timer = setTimeout(() => setPreview(draft), PREVIEW_DELAY_MS);
    return () => clearTimeout(timer);
  }, [draft]);

  function save(tab: string) {
    const parsed = tabRequestSchema.safeParse({ tab });
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? 'Invalid tab');
      return;
    }
    setValidationError(null);
    saveTab.mutate(parsed.data, { onSuccess: (saved) => onDone(saved.tab) });
  }

  function remove() {
    if (window.confirm('Delete this tab? This can’t be undone.')) save('');
  }

  const error = validationError ?? (saveTab.isError ? saveTab.error.message : null);

  return (
    <div className="space-y-3">
      <label className="block">
        <span className="flex items-baseline justify-between gap-3 text-zinc-400">
          <span>
            alphaTex{' '}
            <a
              href="https://alphatab.net/docs/alphatex/introduction"
              target="_blank"
              rel="noreferrer"
              className="text-emerald-400 hover:underline"
            >
              syntax guide
            </a>
          </span>
          <span className="tabular-nums">
            {draft.length.toLocaleString()} / {MAX_TAB_LENGTH.toLocaleString()}
          </span>
        </span>
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={MAX_TAB_LENGTH}
          rows={8}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          className="mt-1 block w-full rounded-lg border border-zinc-600 bg-zinc-900 p-2 font-mono text-xs leading-relaxed text-zinc-100 focus:border-emerald-500 focus:outline-none"
        />
      </label>

      {error && (
        <p role="alert" className="text-red-400">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => save(draft)}
          disabled={saveTab.isPending}
          className="flex-1 rounded-lg bg-emerald-600 py-2 font-semibold hover:bg-emerald-500 disabled:opacity-50"
        >
          {saveTab.isPending ? 'Saving…' : 'Save tab'}
        </button>
        <button
          onClick={onCancel}
          disabled={saveTab.isPending}
          className="rounded-lg bg-zinc-700 px-4 py-2 hover:bg-zinc-600 disabled:opacity-50"
        >
          Cancel
        </button>
        {canDelete && (
          <button
            onClick={remove}
            disabled={saveTab.isPending}
            className="rounded-lg px-3 py-2 text-red-400 hover:underline disabled:opacity-50"
          >
            Delete tab
          </button>
        )}
      </div>

      <div>
        <p className="mb-1 text-zinc-400">Preview</p>
        {preview.trim() === '' ? (
          <p className="text-zinc-400">Nothing to show yet.</p>
        ) : (
          <Suspense fallback={<p className="text-zinc-400">Loading preview…</p>}>
            <TabView tex={preview} />
          </Suspense>
        )}
      </div>
    </div>
  );
}
