import { Cancel01Icon, Mic01Icon } from '@hugeicons/core-free-icons';
import { useState } from 'react';
import { AI_ERROR_TEXT } from '@/data/ai';
import { applyFoodLine, parseQuickLog, prepareApply, useQuickLogContext } from '@/data/quick-log';
import { useStore } from '@/data/store-context';
import {
  applyToWorkout,
  chooseFor,
  describeLine,
  type QuickLine,
  type QuickLogContext,
} from '@/domain/quick-log';
import type { SetSource, WorkoutDraft } from '@/domain/workout';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { cn } from '@/ui/cn';
import { inputClass } from '@/ui/field';
import { Icon } from '@/ui/icon';
import { Sheet } from '@/ui/sheet';
import { useSpeech } from './use-speech';
import { useWorkout } from './workout-store';

/** Say or type what you did; check the list it understood; one tap puts it in the workout. */
export function QuickLog({ draft }: { draft: WorkoutDraft }) {
  const ctx = useQuickLogContext(draft);
  const speech = useSpeech();
  const [text, setText] = useState('');
  const [viaVoice, setViaVoice] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [lines, setLines] = useState<QuickLine[] | null>(null);

  async function send() {
    const note = text.trim();
    if (!note || !ctx || busy) return;
    setBusy(true);
    setProblem(null);
    const result = await parseQuickLog(note, ctx);
    setBusy(false);
    if (!result.ok) return setProblem(AI_ERROR_TEXT[result.code]);
    if (result.data.lines.length === 0)
      return setProblem(
        "Couldn't find anything to log in that. Try again, or tick the sets by hand.",
      );
    setLines(result.data.lines);
  }

  return (
    <Card className="flex flex-col gap-2 p-3">
      <h2 className="px-1 font-display text-lg font-semibold">Quick log</h2>
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <input
          className={cn(inputClass, 'min-w-0 flex-1')}
          value={text}
          maxLength={1000}
          placeholder="bench 60 for 8, 3 sets"
          aria-label="What did you do?"
          onChange={(e) => {
            setText(e.target.value);
            setViaVoice(false);
          }}
        />
        {speech.supported && (
          <Button
            variant={speech.listening ? 'primary' : 'secondary'}
            size="icon"
            aria-label={speech.listening ? 'Stop listening' : 'Speak'}
            aria-pressed={speech.listening}
            onClick={() =>
              speech.listening
                ? speech.stop()
                : speech.start((heard) => {
                    setText(heard);
                    setViaVoice(true);
                  })
            }
          >
            <Icon icon={Mic01Icon} size={22} />
          </Button>
        )}
        <Button type="submit" disabled={!text.trim() || !ctx || busy}>
          {busy ? '…' : 'Log'}
        </Button>
      </form>
      {speech.listening && <p className="px-1 text-sm font-bold text-muted">I'm listening…</p>}
      {(problem ?? speech.error) && (
        <p role="alert" className="px-1 text-sm font-bold text-danger">
          {problem ?? speech.error}
        </p>
      )}
      {ctx && lines && (
        <ConfirmSheet
          draft={draft}
          ctx={ctx}
          lines={lines}
          source={viaVoice ? 'voice' : 'text'}
          onLines={setLines}
          onClose={() => setLines(null)}
          onDone={() => {
            setLines(null);
            setText('');
            setViaVoice(false);
          }}
        />
      )}
    </Card>
  );
}

function ConfirmSheet({
  draft,
  ctx,
  lines,
  source,
  onLines,
  onClose,
  onDone,
}: {
  draft: WorkoutDraft;
  ctx: QuickLogContext;
  lines: QuickLine[];
  source: SetSource;
  onLines: (lines: QuickLine[]) => void;
  onClose: () => void;
  onDone: () => void;
}) {
  const store = useStore();
  const update = useWorkout((s) => s.update);
  const [busy, setBusy] = useState(false);
  const ready = lines.filter((l) => l.kind !== 'unclear');

  async function apply() {
    setBusy(true);
    try {
      const input = await prepareApply(store, draft, ready, source);
      update((d) => applyToWorkout(d, ready, input));
      for (const line of ready) if (line.kind === 'food') await applyFoodLine(store, line);
      onDone();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title="Check before saving"
      description="Nothing is saved until you tap Apply."
    >
      <ul className="flex flex-col gap-2">
        {lines.map((line, i) => (
          // The list only ever shrinks or swaps a line in place, so the position is a stable key.
          // biome-ignore lint/suspicious/noArrayIndexKey: see above
          <li key={i} className="rounded-tile border border-line bg-bg p-3">
            <div className="flex items-start gap-2">
              <p className={cn('flex-1 font-extrabold', line.kind === 'unclear' && 'text-muted')}>
                {describeLine(line)}
              </p>
              <button
                type="button"
                className="flex size-11 shrink-0 items-center justify-center rounded-xl active:bg-sub"
                aria-label={`Leave out: ${describeLine(line)}`}
                onClick={() => onLines(lines.filter((_, n) => n !== i))}
              >
                <Icon icon={Cancel01Icon} size={18} />
              </button>
            </div>
            {line.kind === 'unclear' && line.choices.length > 0 && (
              <div className="mt-1 flex flex-wrap gap-2">
                {line.choices.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    className="min-h-11 rounded-full border border-line bg-surface px-4 font-extrabold active:bg-sub"
                    onClick={() =>
                      onLines(lines.map((l, n) => (n === i ? chooseFor(line, choice, ctx) : l)))
                    }
                  >
                    {choice.name}
                  </button>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-2">
        <Button size="lg" onClick={apply} disabled={busy || ready.length === 0}>
          {ready.length === 0 ? 'Nothing to apply' : `Apply ${ready.length}`}
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </Sheet>
  );
}
