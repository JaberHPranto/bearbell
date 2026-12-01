import type { ParsedLocation } from '@tanstack/react-router';

/**
 * Which page transition a navigation gets (CSS in src/styles/app.css). Tabs slide sideways in
 * tab-bar order; anything that isn't a tab (a workout, an award list, a past session) pushes in
 * from the right and slides back out the way it came. Same-page changes get none.
 */
const TABS = ['', 'progress', 'plan', 'profile'];

/** Sub-pages of a tab, in the order of their segmented tabs. */
const SUBPAGES: Record<string, string[]> = {
  progress: ['', 'history'],
  plan: ['', 'routines', 'exercises'],
};

const section = (path: string) => path.split('/')[1] ?? '';
const subIndex = (path: string) => SUBPAGES[section(path)]?.indexOf(path.split('/')[2] ?? '') ?? -1;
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
    if (a === b) {
      // Progress › Stats to History: only the content slides; title and tabs stay put.
      const x = subIndex(from);
      const y = subIndex(to);
      if (x >= 0 && y >= 0 && x !== y) return [y > x ? 'sub-next' : 'sub-prev'];
      return ['fade'];
    }
    return [b > a ? 'tab-next' : 'tab-prev'];
  }
  if (a >= 0 || to.split('/').length > from.split('/').length) return ['push'];
  return ['pop'];
}
