const day = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/** "2026-11-30" → "Mon 30 Nov" (the training date is already a Dhaka calendar day). */
export const dayLabel = (trainingDate: string) => day.format(new Date(`${trainingDate}T00:00:00`));
