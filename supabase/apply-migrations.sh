#!/usr/bin/env bash
# Applies supabase/migrations/*.sql through the Supabase Management API.
# Needs only SUPABASE_ACCESS_TOKEN and SUPABASE_PROJECT_ID (no DB password).
# Applied versions are recorded in supabase_migrations.schema_migrations —
# the same table the Supabase CLI uses, so `supabase db push` stays compatible.
# Each migration runs in one transaction together with its bookkeeping row.
set -euo pipefail

: "${SUPABASE_ACCESS_TOKEN:?missing}" "${SUPABASE_PROJECT_ID:?missing}"
API="https://api.supabase.com/v1/projects/${SUPABASE_PROJECT_ID}/database/query"
DIR="$(cd "$(dirname "$0")" && pwd)/migrations"

q() {
  jq -n --arg q "$1" '{query: $q}' |
    curl -sS --fail-with-body -X POST "$API" \
      -H "Authorization: Bearer ${SUPABASE_ACCESS_TOKEN}" \
      -H "Content-Type: application/json" --data-binary @-
}

q "create schema if not exists supabase_migrations;
   create table if not exists supabase_migrations.schema_migrations
     (version text primary key, statements text[], name text);" >/dev/null

applied="$(q "select coalesce(json_agg(version), '[]'::json) as v from supabase_migrations.schema_migrations" | jq -r '.[0].v[]')"

count=0
for f in $(ls "$DIR"/*.sql | sort); do
  base="$(basename "$f" .sql)"
  version="${base%%_*}"
  name="${base#*_}"
  [[ "$version" =~ ^[0-9]+$ && "$name" =~ ^[A-Za-z0-9_]+$ ]] || { echo "bad migration file name: $base" >&2; exit 1; }
  if grep -qx "$version" <<<"$applied"; then echo "skip   $base"; continue; fi
  echo "apply  $base"
  q "begin;
$(cat "$f")
;
insert into supabase_migrations.schema_migrations (version, name) values ('$version', '$name');
commit;" >/dev/null
  count=$((count + 1))
done
echo "done: $count migration(s) applied"
