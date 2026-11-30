import { sql } from 'drizzle-orm';
import {
  check,
  date,
  index,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { MEASUREMENT_KINDS, PHOTO_POSES } from '../../shared/vocab.ts';
import { ownerPolicies, syncColumns } from './columns';

export { MEASUREMENT_KINDS, PHOTO_POSES };

export const measurementKindEnum = pgEnum('measurement_kind', MEASUREMENT_KINDS);
export const photoPoseEnum = pgEnum('photo_pose', PHOTO_POSES);

/** Body weight, kg. One live row per date. */
export const bodyWeights = pgTable(
  'body_weights',
  {
    ...syncColumns,
    date: date('date', { mode: 'string' }).notNull(),
    kg: numeric('kg', { precision: 5, scale: 2, mode: 'number' }).notNull(),
  },
  (t) => [
    index('body_weights_pull_cursor').on(t.userId, t.updatedAt, t.id),
    uniqueIndex('body_weights_one_per_date')
      .on(t.userId, t.date)
      .where(sql`${t.deletedAt} is null`),
    check('body_weights_range', sql`${t.kg} between 20 and 500`),
    ...ownerPolicies(),
  ],
);

/** A tape measurement, cm. One live row per date and kind. */
export const measurements = pgTable(
  'measurements',
  {
    ...syncColumns,
    date: date('date', { mode: 'string' }).notNull(),
    kind: measurementKindEnum('kind').notNull(),
    cm: numeric('cm', { precision: 5, scale: 1, mode: 'number' }).notNull(),
  },
  (t) => [
    index('measurements_pull_cursor').on(t.userId, t.updatedAt, t.id),
    uniqueIndex('measurements_one_per_date_kind')
      .on(t.userId, t.date, t.kind)
      .where(sql`${t.deletedAt} is null`),
    check('measurements_range', sql`${t.cm} between 5 and 300`),
    ...ownerPolicies(),
  ],
);

/**
 * A progress photo. The picture lives in the private `progress-photos` Storage bucket at
 * `<user id>/<photo id>.jpg`; it is shown through short-lived signed links. `uploaded_at` stays
 * empty until the file has reached Storage (photos are taken offline too).
 */
export const progressPhotos = pgTable(
  'progress_photos',
  {
    ...syncColumns,
    date: date('date', { mode: 'string' }).notNull(),
    pose: photoPoseEnum('pose').notNull().default('front'),
    storagePath: text('storage_path').notNull(),
    uploadedAt: timestamp('uploaded_at', { withTimezone: true, mode: 'string' }),
  },
  (t) => [
    index('progress_photos_pull_cursor').on(t.userId, t.updatedAt, t.id),
    index('progress_photos_by_date').on(t.userId, t.date),
    check(
      'progress_photos_path',
      sql`${t.storagePath} = ${t.userId}::text || '/' || ${t.id}::text || '.jpg'`,
    ),
    ...ownerPolicies(),
  ],
);
