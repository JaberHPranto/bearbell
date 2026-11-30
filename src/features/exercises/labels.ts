import type { Equipment, Muscle } from '@shared/vocab.ts';
import type { MuscleGroup } from '@/domain/exercises';

export const MUSCLE_LABEL: Record<Muscle, string> = {
  chest: 'Chest',
  upper_back: 'Upper back',
  lats: 'Lats',
  traps: 'Traps',
  front_delts: 'Front delts',
  side_delts: 'Side delts',
  rear_delts: 'Rear delts',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  calves: 'Calves',
  abs: 'Abs',
};

export const EQUIPMENT_LABEL: Record<Equipment, string> = {
  barbell: 'Barbell',
  dumbbell: 'Dumbbell',
  machine: 'Machine',
  cable: 'Cable',
  smith: 'Smith',
  ez_bar: 'EZ bar',
  bodyweight: 'Bodyweight',
  other: 'Other',
};

export const GROUP_LABEL: Record<MuscleGroup | 'all' | 'favourites', string> = {
  all: 'All',
  favourites: 'Favourites',
  chest: 'Chest',
  back: 'Back',
  shoulders: 'Shoulders',
  arms: 'Arms',
  legs: 'Legs',
  core: 'Core',
};
