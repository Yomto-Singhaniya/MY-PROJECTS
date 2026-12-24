#!/usr/bin/env bash
# Run this once after `aws amplifygen3 local run` is up.
# It creates the five demo accounts with a known password, then seeds the data.
#
# Usage:
#   DEMO_PASSWORD="YourDemoPassword1!" bash scripts/create-demo-users.sh

set -euo pipefail

if [ -z "${DEMO_PASSWORD:-}" ]; then
  echo "Set DEMO_PASSWORD before running this script." >&2
  exit 1
fi

users=(
  "raj@alpha.com"
  "priya@alpha.com"
  "tom@beta.com"
  "linda@beta.com"
  "owner@corp.com"
)

for email in "${users[@]}"; do
  echo "Creating $email …"
  printf %s "$DEMO_PASSWORD" | aws amplifygen3 local backend user create \
    --email "$email" \
    --email-verified \
    2>/dev/null || echo "  (already exists, skipping)"
done

echo "Seeding data …"
aws amplifygen3 local backend seed

echo ""
echo "Done. All five demo accounts are ready."
echo "Sign in with any of the emails above and password: $DEMO_PASSWORD"
