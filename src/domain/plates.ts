/**
 * Plate maths for loading a bar by hand: you put on whatever plates you can find, left and
 * right, and these say how each side stands against the goal and whether the sides match.
 */

/** Hundredths of a kilogram, so 1.25 and 2.5 add up without float drift. */
const units = (kg: number) => Math.round(kg * 100);
const kgOf = (u: number) => u / 100;

/** What one side should weigh: half of the goal after the bar or machine. Never below 0. */
export function sideTargetKg(goalKg: number, baseKg: number): number {
  return Math.max(0, kgOf(units(goalKg - baseKg) / 2));
}

export function plateSum(plates: readonly number[]): number {
  return kgOf(plates.reduce((n, p) => n + units(p), 0));
}

export type SideStatus =
  | { state: 'done' }
  | { state: 'short'; kg: number }
  | { state: 'over'; kg: number };

/** How a side's plates compare with its target. */
export function sideStatus(plates: readonly number[], targetKg: number): SideStatus {
  const diff = units(targetKg) - units(plateSum(plates));
  if (diff === 0) return { state: 'done' };
  return diff > 0 ? { state: 'short', kg: kgOf(diff) } : { state: 'over', kg: kgOf(-diff) };
}

export type BarSummary = {
  /** Bar or machine plus both sides. */
  totalKg: number;
  /** Total minus goal: negative when short, positive when over. */
  offGoalKg: number;
  /** Left minus right: 0 when the sides match. */
  sideGapKg: number;
};

export function barSummary(
  left: readonly number[],
  right: readonly number[],
  baseKg: number,
  goalKg: number,
): BarSummary {
  const l = units(plateSum(left));
  const r = units(plateSum(right));
  const total = units(baseKg) + l + r;
  return {
    totalKg: kgOf(total),
    offGoalKg: kgOf(total - units(goalKg)),
    sideGapKg: kgOf(l - r),
  };
}

/** Plates heaviest first, the order they go on, so a side reads the same however it was tapped. */
export const stacked = (plates: readonly number[]) => [...plates].sort((a, b) => b - a);
