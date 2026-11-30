import type { FoodRating } from '@shared/vocab.ts';

export const FOOD_LABEL: Record<FoodRating, string> = {
  clean: 'Clean',
  mostly: 'Mostly clean',
  junk: 'Had junk',
  treat: 'Planned treat',
};

/** Mint is clean, light mint is mostly, grey is junk, dashed is a planned treat. */
export const FOOD_DOT: Record<FoodRating | 'none', string> = {
  clean: 'bg-mint border-mint',
  mostly: 'bg-mint-soft border-mint-soft',
  junk: 'bg-line border-line',
  treat: 'border-dashed border-muted bg-transparent',
  none: 'border-line bg-transparent',
};
