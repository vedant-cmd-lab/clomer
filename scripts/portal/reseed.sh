#!/usr/bin/env bash
# Resets the portal's demo data: invented schools, matches and results, the four demo staff accounts,
# and the day 1 to 3 recaps. Everything in the current edition is replaced (real staff rows too).
#
# Needs psql, and two values in the environment:
#   SUPABASE_DB_URL       Postgres connection string (Supabase: Connect → Session pooler; use your DB password)
#   PORTAL_DEMO_PASSWORD  the same password as PORTAL_DEMO_PASSWORD in Vercel
#
# Usage: npm run portal:reseed
set -euo pipefail
cd "$(dirname "$0")/../.."

: "${SUPABASE_DB_URL:?Set SUPABASE_DB_URL to the database connection string}"
: "${PORTAL_DEMO_PASSWORD:?Set PORTAL_DEMO_PASSWORD to the demo accounts password}"
if [[ "$PORTAL_DEMO_PASSWORD" == *"'"* ]]; then echo "PORTAL_DEMO_PASSWORD can't contain a single quote" >&2; exit 1; fi

run() { psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 --quiet --no-psqlrc "$@"; }

echo "1/3 demo data (supabase/seed.sql)"
run -f supabase/seed.sql
echo "2/3 demo accounts (scripts/portal/demo-users.sql)"
# the password goes in through a psql variable, never into a file
run -v demo_password="$PORTAL_DEMO_PASSWORD" <<SQL
\set ON_ERROR_STOP on
$(sed "s/'__DEMO_PASSWORD__'/:'demo_password'/" scripts/portal/demo-users.sql)
SQL
echo "3/3 recaps (supabase/seed-recaps.sql)"
run -f supabase/seed-recaps.sql
echo "Done. The demo is back to day 4, 14:45."
