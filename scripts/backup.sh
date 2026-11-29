#!/usr/bin/env bash
# Off-site backup of the production database.
# Reads PROD_DATABASE_URL from .env (never committed) and writes a pg_dump custom-format file
# into backups/ (git-ignored). Restore with: pg_restore --clean --no-owner -d <url> <file>
set -euo pipefail

cd "$(dirname "$0")/.."

if [[ -f .env ]]; then
  # shellcheck disable=SC1091
  set -a; source .env; set +a
fi

: "${PROD_DATABASE_URL:?Set PROD_DATABASE_URL in .env (Supabase › Project Settings › Database › Connection string)}"

if ! command -v pg_dump >/dev/null; then
  echo "pg_dump not found. Install the PostgreSQL client matching the server's major version." >&2
  exit 1
fi

mkdir -p backups
file="backups/bearbell-$(date +%Y%m%d-%H%M).dump"

# Only our data: Supabase-managed schemas are recreated by the platform.
pg_dump "$PROD_DATABASE_URL" \
  --format=custom \
  --no-owner \
  --no-privileges \
  --schema=public \
  --file="$file"

echo "Backup written to $file ($(du -h "$file" | cut -f1))"
