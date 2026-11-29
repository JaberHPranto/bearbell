// Fails if two migrations share a timestamp. The Supabase CLI uses the timestamp as the
// migration version, so duplicates (easy to get from two quick drizzle-kit runs) would collide.
import { readdirSync } from 'node:fs';

const dir = new URL('../supabase/migrations/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.sql'));
const seen = new Map();
let failed = false;

for (const file of files) {
  const version = file.split('_')[0];
  if (!/^\d{14}$/.test(version ?? '')) {
    console.error(`✗ ${file}: name must start with a 14-digit timestamp`);
    failed = true;
    continue;
  }
  if (seen.has(version)) {
    console.error(`✗ ${file} and ${seen.get(version)} share version ${version}`);
    failed = true;
  }
  seen.set(version, file);
}

if (failed) {
  console.error('Rename the later file (and its tag in meta/_journal.json) to a newer timestamp.');
  process.exit(1);
}
process.stdout.write(`✓ ${files.length} migrations, all versions unique\n`);
