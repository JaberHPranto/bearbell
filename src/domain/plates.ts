/**
 * Plate maths: what to put on the left and right of a bar or machine so both sides weigh the
 * same, from the plates actually free. When there are enough of each plate the two sides are
 * identical; when there aren't (one 25 left), each side gets its own plates of equal weight
 * (25 on one side, 15 + 10 on the other).
 */

/** How many of each plate, by its weight in kg, can be put on (both sides together). */
export type PlateStock = Readonly<Record<number, number>>;

export type PlateLoad = {
  /** Plates per side, biggest first: the order they go on. */
  left: number[];
  right: number[];
  /** The total this loads, which is the target unless it couldn't be made. */
  totalKg: number;
  /** The target was made exactly. */
  exact: boolean;
  /** The sides carry different plates (still the same weight). */
  mixed: boolean;
};

/** Hundredths of a kilogram, so 1.25 and 2.5 add up without float drift. */
const units = (kg: number) => Math.round(kg * 100);
const kgOf = (u: number) => u / 100;

const SEARCH_LIMIT = 400;

/** Ways to make `target` units from `stock`, using heavier plates first; capped for speed. */
function combos(target: number, sizes: number[], stock: Record<number, number>): number[][] {
  const out: number[][] = [];
  const picked: number[] = [];
  const walk = (i: number, rest: number) => {
    if (rest === 0) {
      out.push([...picked]);
      return;
    }
    if (i === sizes.length || out.length >= SEARCH_LIMIT) return;
    const size = sizes[i] as number;
    const max = Math.min(stock[size] ?? 0, Math.floor(rest / units(size)));
    for (let n = max; n >= 0; n--) {
      for (let k = 0; k < n; k++) picked.push(size);
      walk(i + 1, rest - n * units(size));
      picked.length -= n;
    }
  };
  walk(0, target);
  return out;
}

const fewest = (list: number[][]) =>
  list.reduce((a, b) => (b.length < a.length ? b : a), list[0] as number[]);

/** One side's weight in units → the two sides' plates, or null when the stock can't make it. */
function sides(side: number, sizes: number[], stock: PlateStock) {
  if (side < 0) return null;
  // Identical sides first: half of each plate's stock per side, fewest plates.
  const half: Record<number, number> = {};
  for (const s of sizes) half[s] = Math.floor((stock[s] ?? 0) / 2);
  const even = combos(side, sizes, half);
  if (even.length) {
    const plates = fewest(even);
    return { left: plates, right: plates };
  }
  // Otherwise two different sets that each make the weight, fewest plates in all.
  const firsts = combos(side, sizes, { ...stock })
    .sort((a, b) => a.length - b.length)
    .slice(0, 60);
  let best: { left: number[]; right: number[] } | null = null;
  for (const left of firsts) {
    const rest: Record<number, number> = { ...stock };
    for (const p of left) rest[p] = (rest[p] ?? 0) - 1;
    const options = combos(side, sizes, rest);
    if (!options.length) continue;
    const right = fewest(options);
    if (!best || left.length + right.length < best.left.length + best.right.length)
      best = { left, right };
  }
  return best;
}

/**
 * The plates for `targetKg` on a bar or machine weighing `baseKg`. If the target can't be made
 * (an odd number, or not enough plates), it loads the nearest lighter total that can be.
 */
export function loadPlates(targetKg: number, baseKg: number, stock: PlateStock): PlateLoad {
  const sizes = Object.keys(stock)
    .map(Number)
    .filter((s) => s > 0 && (stock[s] ?? 0) > 0)
    .sort((a, b) => b - a);
  const base = units(Math.max(0, baseKg));
  // Totals move in steps of two of the smallest plate (one on each side).
  const step = 2 * units(sizes.at(-1) ?? 1.25);
  let total = base + Math.floor(Math.max(0, units(targetKg) - base) / step) * step;
  let pair = sides((total - base) / 2, sizes, stock);
  while (!pair && total > base) {
    total -= step;
    pair = sides((total - base) / 2, sizes, stock);
  }
  const left = pair?.left ?? [];
  const right = pair?.right ?? [];
  const totalKg = kgOf(pair ? total : base);
  return {
    left,
    right,
    totalKg,
    exact: Math.abs(totalKg - targetKg) < 0.001,
    mixed: left.join() !== right.join(),
  };
}

/** A full set of plates to start from: `perSide` of each size on each side. */
export function stockOf(sizes: readonly number[], perSide = 2): Record<number, number> {
  return Object.fromEntries(sizes.map((s) => [s, perSide * 2]));
}
