import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { useState } from 'react';
import { type FoodSettings, updateFoodSettings, useFoodSettings } from '@/data/daily';
import { useStore } from '@/data/store-context';
import { cleanTagList } from '@/domain/food';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { inputClass } from '@/ui/field';
import { Icon } from '@/ui/icon';
import { Stepper } from '@/ui/stepper';

/** Food check-in settings: weekly goal, weekend default, reminder time, and the tag lists. */
export function FoodSettingsCard() {
  const store = useStore();
  const settings = useFoodSettings();
  if (!settings) return null;
  const save = (changes: Partial<FoodSettings>) => updateFoodSettings(store, changes);

  return (
    <Card className="flex flex-col gap-4">
      <h2 className="font-display text-lg font-semibold">Food check-in</h2>
      <Stepper
        label="Clean days a week"
        value={settings.cleanGoal}
        canDecrement={settings.cleanGoal > 1}
        canIncrement={settings.cleanGoal < 7}
        onStep={(by) => save({ cleanGoal: settings.cleanGoal + by })}
      />
      <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-extrabold">
        Weekends start as planned treat
        <input
          type="checkbox"
          className="size-6 accent-[var(--ember)]"
          checked={settings.weekendFoodDefault}
          onChange={(e) => save({ weekendFoodDefault: e.target.checked })}
        />
      </label>
      <label className="flex items-center justify-between gap-3 text-sm font-extrabold">
        Morning check-in time
        <input
          type="time"
          className={`${inputClass} w-32`}
          value={settings.foodCheckinTime.slice(0, 5)}
          onChange={(e) => e.target.value && save({ foodCheckinTime: `${e.target.value}:00` })}
        />
      </label>
      <TagEditor
        title="What slips in"
        tags={settings.slipTags}
        onChange={(slipTags) => save({ slipTags })}
      />
      <TagEditor
        title="What goes well"
        tags={settings.winTags}
        onChange={(winTags) => save({ winTags })}
      />
    </Card>
  );
}

function TagEditor({
  title,
  tags,
  onChange,
}: {
  title: string;
  tags: string[];
  onChange: (tags: string[]) => void;
}) {
  const [text, setText] = useState('');
  const add = () => {
    const next = cleanTagList([...tags, text]);
    if (next.length !== tags.length) onChange(next);
    setText('');
  };
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-xs font-extrabold tracking-wide text-muted uppercase">{title}</h3>
      <ul className="flex flex-wrap gap-1.5">
        {tags.map((tag) => (
          <li
            key={tag}
            className="flex items-center gap-1 rounded-full bg-sub pl-3 text-[13px] font-extrabold"
          >
            {tag}
            <button
              type="button"
              aria-label={`Remove ${tag}`}
              onClick={() => onChange(tags.filter((t) => t !== tag))}
              className="flex size-11 items-center justify-center text-muted"
            >
              <Icon icon={Cancel01Icon} size={14} />
            </button>
          </li>
        ))}
      </ul>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input
          aria-label={`Add to ${title}`}
          className={inputClass}
          value={text}
          maxLength={24}
          placeholder="Add a tag"
          onChange={(e) => setText(e.target.value)}
        />
        <Button type="submit" variant="secondary" disabled={!text.trim()}>
          Add
        </Button>
      </form>
    </div>
  );
}
