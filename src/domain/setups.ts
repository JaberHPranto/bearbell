import type { SetupItem } from './workout';

export const SETUP_ITEMS_MAX = 8;
export const SETUP_TEXT_MAX = 30;

/** Trims, drops rows with no label, and keeps at most SETUP_ITEMS_MAX of them. */
export function cleanSetup(items: readonly SetupItem[]): SetupItem[] {
  return items
    .map((i) => ({
      label: i.label.trim().slice(0, SETUP_TEXT_MAX),
      value: i.value.trim().slice(0, SETUP_TEXT_MAX),
    }))
    .filter((i) => i.label !== '')
    .slice(0, SETUP_ITEMS_MAX);
}

/** The setup to show for an exercise: today's if there is one, otherwise the saved one. */
export function effectiveSetup(
  today: readonly SetupItem[] | null,
  saved: readonly SetupItem[] | undefined,
): SetupItem[] {
  return [...(today ?? saved ?? [])];
}
