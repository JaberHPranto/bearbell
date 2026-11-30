import { daysBetween, type IsoDate } from './time';

/*
 * Smart swap: which alternative to offer first when a machine is taken. Plain rules, no AI:
 * the exercises you haven't done for the longest come first (so the rotation stays even), then
 * ones you've never logged, and a slot's usual picks win ties. Nothing is hidden or reordered
 * beyond that; the pool stays the pool.
 */

export type SwapOption = { exerciseId: string; isUsual: boolean };

export type RankedSwap<O extends SwapOption> = {
  option: O;
  /** Days since it was last done; null when it has never been logged on this phone. */
  daysAgo: number | null;
  /** One plain-words reason to show next to the name. */
  reason: string;
};

export function rankSwapOptions<O extends SwapOption>(
  options: readonly O[],
  lastDone: ReadonlyMap<string, IsoDate>,
  today: IsoDate,
): RankedSwap<O>[] {
  return options
    .map((option, order) => {
      const last = lastDone.get(option.exerciseId);
      const daysAgo = last ? Math.max(0, daysBetween(last, today)) : null;
      return { option, daysAgo, order, reason: reasonFor(daysAgo, option.isUsual) };
    })
    .sort(
      (a, b) =>
        // Done before comes before never done; among those, the longest ago first.
        Number(a.daysAgo === null) - Number(b.daysAgo === null) ||
        (b.daysAgo ?? 0) - (a.daysAgo ?? 0) ||
        Number(b.option.isUsual) - Number(a.option.isUsual) ||
        a.order - b.order,
    )
    .map(({ option, daysAgo, reason }) => ({ option, daysAgo, reason }));
}

function reasonFor(daysAgo: number | null, isUsual: boolean): string {
  const when =
    daysAgo === null
      ? 'Not logged yet'
      : daysAgo === 0
        ? 'Done today'
        : daysAgo === 1
          ? 'Last done yesterday'
          : `Last done ${daysAgo} days ago`;
  return isUsual ? `${when} · usual pick` : when;
}
