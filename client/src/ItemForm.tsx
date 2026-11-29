import { useState, type FormEvent } from 'react';
import {
  DEFAULT_BPM_STEP,
  itemRequestSchema,
  MAX_BPM,
  MAX_BPM_STEP,
  MIN_BPM,
  MAX_ITEM_DESCRIPTION_LENGTH,
  MAX_ITEM_NAME_LENGTH,
  MAX_PRACTICE_MINUTES,
  type ItemRequest,
} from '@practice/shared';
import Field from './Field';

type ItemFormProps = {
  initial?: ItemRequest;
  submitLabel: string;
  isPending: boolean;
  serverError: string | null;
  onSubmit: (item: ItemRequest) => void;
  onCancel: () => void;
};

/** The item's fields, for adding an item or editing one. */
export default function ItemForm({
  initial,
  submitLabel,
  isPending,
  serverError,
  onSubmit,
  onCancel,
}: ItemFormProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  // Kept as typed, so the fields can be cleared; parsed on submit.
  const [targetBpm, setTargetBpm] = useState(initial?.targetBpm?.toString() ?? '');
  const [bpmStep, setBpmStep] = useState(String(initial?.bpmStep ?? DEFAULT_BPM_STEP));
  const [practiceMinutes, setPracticeMinutes] = useState(
    initial?.practiceMinutes?.toString() ?? '',
  );
  const [tags, setTags] = useState(initial?.tags.join(', ') ?? '');
  const [validationError, setValidationError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = itemRequestSchema.safeParse({
      name,
      description,
      targetBpm: targetBpm.trim() === '' ? null : Number(targetBpm),
      bpmStep: Number(bpmStep),
      practiceMinutes: practiceMinutes.trim() === '' ? null : Number(practiceMinutes),
      tags: tags
        .split(',')
        .map((tag) => tag.trim())
        .filter((tag) => tag !== ''),
    });
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? 'Invalid item');
      return;
    }
    setValidationError(null);
    onSubmit(parsed.data);
  }

  const error = validationError ?? serverError;

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Field
        label="Name"
        required
        maxLength={MAX_ITEM_NAME_LENGTH}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <Field
        label="Description"
        hint="Optional"
        maxLength={MAX_ITEM_DESCRIPTION_LENGTH}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <div className="grid grid-cols-2 gap-3">
        <Field
          label="Target BPM"
          hint="Optional. Set it to track tempo."
          type="number"
          inputMode="numeric"
          min={MIN_BPM}
          max={MAX_BPM}
          step={1}
          value={targetBpm}
          onChange={(e) => setTargetBpm(e.target.value)}
        />
        <Field
          label="BPM step"
          hint="How much to speed up each time"
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_BPM_STEP}
          step={1}
          required
          value={bpmStep}
          onChange={(e) => setBpmStep(e.target.value)}
        />
      </div>
      <Field
        label="Practice minutes"
        hint="Optional. The timer counts down from it; leave empty for a stopwatch."
        type="number"
        inputMode="numeric"
        min={1}
        max={MAX_PRACTICE_MINUTES}
        step={1}
        value={practiceMinutes}
        onChange={(e) => setPracticeMinutes(e.target.value)}
      />
      <Field
        label="Tags"
        hint="Optional. Separate with commas, e.g. scales, sweep picking"
        value={tags}
        onChange={(e) => setTags(e.target.value)}
      />

      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={isPending}
          className="flex-1 rounded-lg bg-emerald-600 py-2 font-semibold hover:bg-emerald-500 disabled:opacity-50"
        >
          {isPending ? 'Saving…' : submitLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={isPending}
          className="rounded-lg bg-zinc-700 px-4 py-2 hover:bg-zinc-600 disabled:opacity-50"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
