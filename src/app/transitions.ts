import type { ParsedLocation } from '@tanstack/react-router';

/**
 * Which page transition a navigation gets (CSS in src/styles/app.css). Tabs slide sideways in
 * tab-bar order; anything that isn't a tab (a workout, an award list, a past session) pushes in
 * from the right and slides back out the way it came. Same-page changes get none.
 */
const TABS = ['', 'progress', 'plan', 'profile'];

const section = (path: string) => path.split('/')[1] ?? '';
const tabIndex = (path: string) => TABS.indexOf(section(path));

export function transitionTypes({
  fromLocation,
  toLocation,
}: {
  fromLocation?: ParsedLocation;
  toLocation: ParsedLocation;
}): string[] | false {
  if (!fromLocation) return false;
  const from = fromLocation.pathname;
  const to = toLocation.pathname;
  if (from === to) return false;
  const a = tabIndex(from);
  const b = tabIndex(to);
  if (a >= 0 && b >= 0) {
    if (a === b) return ['fade']; // a sub-page of the same tab, e.g. Progress › History
    return [b > a ? 'tab-next' : 'tab-prev'];
  }
  if (a >= 0 || to.split('/').length > from.split('/').length) return ['push'];
  return ['pop'];
}
