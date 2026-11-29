import { uuidv7 } from 'uuidv7';

/**
 * IDs are created on the phone so rows can be made offline. UUIDv7 is time-ordered,
 * which keeps inserts index-friendly and lets IDs sort by creation time.
 */
export const newId = (): string => uuidv7();
