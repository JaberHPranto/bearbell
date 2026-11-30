/** A labelled on/off switch: a real checkbox in a label, 44 px tall. */
export function Toggle({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-extrabold">
      {label}
      <input
        type="checkbox"
        className="size-6 shrink-0 accent-[var(--ember)]"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}
