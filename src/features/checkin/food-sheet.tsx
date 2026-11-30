import {
  FOOD_RATINGS,
  type FoodRating,
  PROTEIN_ANSWERS,
  type ProteinAnswer,
} from '@shared/vocab.ts';
import { useState } from 'react';
import {
  clearFoodLog,
  type FoodLog,
  saveFoodLog,
  useFoodLogOnce,
  useFoodSettings,
} from '@/data/daily';
import { useStore } from '@/data/store-context';
import { defaultRating } from '@/domain/food';
import { isoDate } from '@/domain/time';
import { Button } from '@/ui/button';
import { ChoiceChips, MultiChips } from '@/ui/chips';
import { TextField } from '@/ui/field';
import { Sheet } from '@/ui/sheet';
import { dayLabel } from '../progress/format';
import { FOOD_LABEL } from './food-style';

const PROTEIN_LABEL: Record<ProteinAnswer, string> = { yes: 'Yes', unsure: 'Not sure', no: 'No' };

type Props = { date: string | null; onClose: () => void };

/** Answer (or change) how a day's eating went; the day is the one named by `date`. */
export function FoodSheet({ date, onClose }: Props) {
  return (
    <Sheet
      open={date !== null}
      onOpenChange={(open) => !open && onClose()}
      title={date ? `How did you eat · ${dayLabel(date)}?` : 'Food'}
      description="No counting. Just how it went."
    >
      {/* Mounted only while a day is open, so the form starts from that day's answer. */}
      {date && <FoodFormLoader date={date} onDone={onClose} />}
    </Sheet>
  );
}

/** Waits for the saved answer and the settings, so the form never starts from a stale guess. */
function FoodFormLoader({ date, onDone }: { date: string; onDone: () => void }) {
  const existing = useFoodLogOnce(date);
  const settings = useFoodSettings();
  if (existing === undefined || !settings) return null;
  return (
    <FoodForm
      date={date}
      existing={existing}
      weekendDefault={settings.weekendFoodDefault}
      slipTags={settings.slipTags}
      winTags={settings.winTags}
      onDone={onDone}
    />
  );
}

type FormProps = {
  date: string;
  existing: FoodLog | null;
  weekendDefault: boolean;
  slipTags: string[];
  winTags: string[];
  onDone: () => void;
};

function FoodForm({ date, existing, weekendDefault, slipTags, winTags, onDone }: FormProps) {
  const store = useStore();
  const [rating, setRating] = useState<FoodRating | null>(
    () => existing?.rating ?? defaultRating(isoDate(date), weekendDefault),
  );
  const [protein, setProtein] = useState<ProteinAnswer | null>(existing?.protein ?? null);
  const [tags, setTags] = useState<string[]>(existing?.tags ?? []);
  const [note, setNote] = useState(existing?.note ?? '');
  const [busy, setBusy] = useState(false);

  const options = (list: readonly string[]) => list.map((t) => ({ value: t, label: t }));
  // A tag that was saved and later removed from the lists stays selectable on its day.
  const known = new Set([...slipTags, ...winTags]);
  const orphan = tags.filter((t) => !known.has(t));

  async function save() {
    if (!rating) return;
    setBusy(true);
    try {
      await saveFoodLog(store, date, { rating, protein, tags, note: note.trim() || null });
      onDone();
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <ChoiceChips
        label="How the day went"
        value={rating ?? ('' as FoodRating)}
        onChange={setRating}
        options={FOOD_RATINGS.map((r) => ({ value: r, label: FOOD_LABEL[r] }))}
      />
      <Section title="Protein">
        <ChoiceChips
          label="Enough protein"
          value={protein ?? ('' as ProteinAnswer)}
          onChange={setProtein}
          options={PROTEIN_ANSWERS.map((p) => ({ value: p, label: PROTEIN_LABEL[p] }))}
        />
      </Section>
      <Section title="What slipped in">
        <MultiChips
          label="What slipped in"
          value={tags}
          onChange={(next) => setTags((cur) => merge(cur, next, slipTags))}
          options={options([...slipTags, ...orphan])}
        />
      </Section>
      <Section title="What went well">
        <MultiChips
          label="What went well"
          value={tags}
          onChange={(next) => setTags((cur) => merge(cur, next, winTags))}
          options={options(winTags)}
        />
      </Section>
      <TextField
        label="Note"
        value={note}
        onValueChange={setNote}
        maxLength={500}
        placeholder="Optional, e.g. biryani at Nani's"
      />
      <div className="flex flex-col gap-2">
        <Button size="lg" disabled={!rating || busy} onClick={save}>
          Save
        </Button>
        {existing && (
          <Button
            variant="ghost"
            onClick={async () => {
              await clearFoodLog(store, existing);
              onDone();
            }}
          >
            Clear this day's answer
          </Button>
        )}
      </div>
    </>
  );
}

/** Replaces the part of `current` that belongs to one list with `next`, keeping the rest. */
function merge(current: string[], next: string[], list: readonly string[]): string[] {
  const inList = new Set(list);
  return [
    ...current.filter((t) => !inList.has(t)),
    ...next.filter((t) => inList.has(t) || !current.includes(t)),
  ];
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="text-xs font-extrabold tracking-wide text-muted uppercase">{title}</h3>
      {children}
    </div>
  );
}
