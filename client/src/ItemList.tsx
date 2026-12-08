import { useCallback, useEffect, useState } from 'react';
import { tagKey, type ItemRequest, type ItemResponse } from '@practice/shared';
import BpmPanel from './BpmPanel';
import ItemForm from './ItemForm';
import SearchBox from './SearchBox';
import TabPanel from './TabPanel';
import TagFilter, { hasTag, useTagFilter } from './TagFilter';
import { useCreateItem, useDeleteItem, useItems, useUpdateItem } from './items';
import { matchesSearch, searchItems, searchWords } from './search';

export default function ItemList({ userId }: { userId: string }) {
  const items = useItems(userId);
  const createItem = useCreateItem();
  const [adding, setAdding] = useState(false);
  const { tags, active, setActive, filtered } = useTagFilter(items.data ?? []);
  // Clears when another tab is opened: this page unmounts.
  const [query, setQuery] = useState('');
  const matches = searchItems(filtered, query);

  // Items with an edit form or tab editor open stay listed whatever the
  // filters, so typing a search doesn't throw away an unsaved edit or tab
  // draft. (A BPM typed but not yet logged is still lost.)
  const [editingIds, setEditingIds] = useState<ReadonlySet<string>>(new Set());
  const setRowEditing = useCallback((id: string, isEditing: boolean) => {
    setEditingIds((ids) => {
      if (ids.has(id) === isEditing) return ids;
      const next = new Set(ids);
      if (isEditing) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);
  const matchIds = new Set(matches.map((item) => item.id));
  const shown = (items.data ?? []).filter(
    (item) => matchIds.has(item.id) || editingIds.has(item.id),
  );

  // An item just saved that the tag filter or search would hide would vanish
  // from the list, looking like the save failed, so the filter in its way is
  // cleared to show it. The filters are read as they are now, not as they
  // were when the save started.
  function keepVisible(saved: ItemResponse) {
    setActive((key) => (key !== null && !hasTag(saved, key) ? null : key));
    setQuery((text) => (matchesSearch(saved, searchWords(text)) ? text : ''));
  }

  function clearFilters() {
    setActive(null);
    setQuery('');
  }

  function handleCreate(item: ItemRequest) {
    createItem.mutate(item, {
      onSuccess: (created) => {
        setAdding(false);
        keepVisible(created);
      },
    });
  }

  return (
    <section className="mt-8 rounded-xl bg-zinc-800 p-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold">Practice items</h2>
        {!adding && (
          <button
            onClick={() => {
              createItem.reset();
              setAdding(true);
            }}
            className="text-sm text-emerald-400 hover:underline"
          >
            Add item
          </button>
        )}
      </div>

      {adding && (
        <div className="mt-4">
          <ItemForm
            submitLabel="Add item"
            isPending={createItem.isPending}
            serverError={createItem.isError ? createItem.error.message : null}
            onSubmit={handleCreate}
            onCancel={() => setAdding(false)}
          />
        </div>
      )}

      {items.isPending && <p className="mt-4 text-zinc-400">Loading…</p>}
      {items.isError && (
        <p className="mt-4 text-red-400">Could not load your items: {items.error.message}</p>
      )}
      {items.data?.length === 0 && !adding && (
        <p className="mt-4 text-zinc-400">No practice items yet. Add your first one.</p>
      )}
      {items.data && items.data.length > 0 && (
        <>
          <div className="mt-4 space-y-3">
            <SearchBox
              label="Search items"
              placeholder="Search items…"
              value={query}
              onChange={setQuery}
            />
            <TagFilter
              label="Filter items by tag"
              tags={tags}
              active={active}
              onChange={setActive}
            />
          </div>
          {/* Only a search can leave nothing matching: every tag is on some item. */}
          {matches.length === 0 && (
            <p className="mt-4 text-sm text-zinc-400">
              No items match &ldquo;{query.trim()}&rdquo;{active && <> tagged {active.name}</>}.{' '}
              <button
                type="button"
                onClick={clearFilters}
                className="text-emerald-400 hover:underline"
              >
                Clear {active ? 'filters' : 'search'}
              </button>
            </p>
          )}
          <ul className="mt-2 divide-y divide-zinc-700">
            {shown.map((item) => (
              <ItemRow
                key={item.id}
                userId={userId}
                item={item}
                outsideFilters={!matchIds.has(item.id)}
                onTagClick={setActive}
                onSaved={keepVisible}
                onEditingChange={setRowEditing}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

type ItemRowProps = {
  userId: string;
  item: ItemResponse;
  /** Listed only because it's being edited: the filters would hide it. */
  outsideFilters: boolean;
  onTagClick: (key: string) => void;
  onSaved: (item: ItemResponse) => void;
  onEditingChange: (id: string, editing: boolean) => void;
};

function ItemRow({
  userId,
  item,
  outsideFilters,
  onTagClick,
  onSaved,
  onEditingChange,
}: ItemRowProps) {
  const updateItem = useUpdateItem(item.id);
  const deleteItem = useDeleteItem(item.id);
  const [editing, setEditing] = useState(false);
  const [tabEditing, setTabEditing] = useState(false);
  const busy = editing || tabEditing;

  useEffect(() => {
    if (!busy) return;
    onEditingChange(item.id, true);
    return () => onEditingChange(item.id, false);
  }, [busy, item.id, onEditingChange]);

  function handleUpdate(values: ItemRequest) {
    updateItem.mutate(values, {
      onSuccess: (saved) => {
        setEditing(false);
        // An open tab editor keeps the row listed, so the filters can stay.
        if (!tabEditing) onSaved(saved);
      },
    });
  }

  function handleDelete() {
    if (window.confirm(`Delete "${item.name}"? This can't be undone.`)) deleteItem.mutate();
  }

  // The tab panel stays mounted while the item form is open, so an unsaved
  // tab draft survives editing the item's other fields.
  return (
    <li className="py-3">
      {outsideFilters && (
        <p className="mb-2 text-xs text-zinc-500">
          Doesn&apos;t match the current filters; shown while you edit it.
        </p>
      )}
      {editing ? (
        <ItemForm
          initial={item}
          submitLabel="Save"
          isPending={updateItem.isPending}
          serverError={updateItem.isError ? updateItem.error.message : null}
          onSubmit={handleUpdate}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <ItemSummary
          item={item}
          onTagClick={onTagClick}
          deletePending={deleteItem.isPending}
          onEdit={() => {
            updateItem.reset();
            deleteItem.reset();
            setEditing(true);
          }}
          onDelete={handleDelete}
        />
      )}
      {!editing && deleteItem.isError && (
        <p role="alert" className="mt-2 text-sm text-red-400">
          Could not delete: {deleteItem.error.message}
        </p>
      )}
      {!editing && <BpmPanel userId={userId} item={item} />}
      <TabPanel
        userId={userId}
        item={item}
        editable
        onEditingChange={setTabEditing}
        // Likewise for a tab save while the item form is still open.
        onSaved={() => {
          if (!editing) onSaved(item);
        }}
      />
    </li>
  );
}

type ItemSummaryProps = {
  item: ItemResponse;
  onTagClick: (key: string) => void;
  deletePending: boolean;
  onEdit: () => void;
  onDelete: () => void;
};

function ItemSummary({ item, onTagClick, deletePending, onEdit, onDelete }: ItemSummaryProps) {
  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-medium wrap-break-word">{item.name}</p>
          {item.description && (
            <p className="mt-1 text-sm wrap-break-word text-zinc-400">{item.description}</p>
          )}
          {item.tags.length > 0 && (
            <ul aria-label={`Tags on ${item.name}`} className="mt-2 flex flex-wrap gap-1">
              {item.tags.map((tag) => (
                <li key={tag}>
                  <button
                    type="button"
                    onClick={() => onTagClick(tagKey(tag))}
                    aria-label={`Show items tagged ${tag}`}
                    className="rounded-full bg-zinc-700 px-2 py-0.5 text-xs text-zinc-300 hover:bg-zinc-600"
                  >
                    {tag}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex shrink-0 gap-3 text-sm">
          <button
            onClick={onEdit}
            disabled={deletePending}
            aria-label={`Edit ${item.name}`}
            className="text-emerald-400 hover:underline disabled:opacity-50"
          >
            Edit
          </button>
          <button
            onClick={onDelete}
            disabled={deletePending}
            aria-label={`Delete ${item.name}`}
            className="text-red-400 hover:underline disabled:opacity-50"
          >
            Delete
          </button>
        </div>
      </div>
    </>
  );
}
