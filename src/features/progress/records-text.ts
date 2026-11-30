import type { RecordKind } from '@shared/vocab.ts';
import { formatKg } from '@/domain/workout';

type Rec = { kind: RecordKind; value: number; weightKg: number; reps: number };

/** "65 kg heaviest", "78 kg est. 1RM", "9 reps at 60 kg". */
export function recordText(r: Rec): string {
  switch (r.kind) {
    case 'heaviest':
      return `${formatKg(r.value)} kg heaviest`;
    case 'e1rm':
      return `${formatKg(r.value)} kg est. 1RM`;
    case 'most_reps_at_weight':
      return `${r.reps} reps at ${formatKg(r.weightKg)} kg`;
  }
}
