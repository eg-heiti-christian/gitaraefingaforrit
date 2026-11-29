import { useState } from 'react';
import { tagKey, type ItemRequest, type ItemResponse } from '@practice/shared';
import BpmPanel from './BpmPanel';
import ItemForm from './ItemForm';
import TabPanel from './TabPanel';
import TagFilter, { hasTag, useTagFilter } from './TagFilter';
import { useCreateItem, useDeleteItem, useItems, useUpdateItem } from './items';

export default function ItemList({ userId }: { userId: string }) {
  const items = useItems(userId);
  const createItem = useCreateItem();
  const [adding, setAdding] = useState(false);
  const { tags, active, setActive, filtered } = useTagFilter(items.data ?? []);

  // An item just saved without the filtered tag would vanish from the list,
  // looking like the save failed, so the filter is cleared to show it.
  function keepVisible(saved: ItemResponse) {
    if (active && !hasTag(saved, active.key)) setActive(null);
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
          <div className="mt-4">
            <TagFilter
              label="Filter items by tag"
              tags={tags}
              active={active}
              onChange={setActive}
            />
          </div>
          <ul className="mt-2 divide-y divide-zinc-700">
            {filtered.map((item) => (
              <ItemRow
                key={item.id}
                userId={userId}
                item={item}
                onTagClick={setActive}
                onSaved={keepVisible}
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
  onTagClick: (key: string) => void;
  onSaved: (item: ItemResponse) => void;
};

function ItemRow({ userId, item, onTagClick, onSaved }: ItemRowProps) {
  const updateItem = useUpdateItem(item.id);
  const deleteItem = useDeleteItem(item.id);
  const [editing, setEditing] = useState(false);

  function handleUpdate(values: ItemRequest) {
    updateItem.mutate(values, {
      onSuccess: (saved) => {
        setEditing(false);
        onSaved(saved);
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
      <TabPanel userId={userId} item={item} editable />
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
