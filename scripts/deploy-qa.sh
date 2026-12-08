#!/usr/bin/env bash
# Deploy production to Hivepanel on qa.thomasg.be (buurtaal.thomasg.be + public domains).
# See docs/HIVEPANEL.md.
set -euo pipefail

cd "$(dirname "$0")/.."

HOST="${DEPLOY_HOST:-root@qa.thomasg.be}"
SHA="${SHA:-$(git rev-parse HEAD)}"
ARCHIVE="$(mktemp /tmp/taal-XXXXXX.tgz)"
HEALTH_URL="${DEPLOY_HEALTH_URL:-https://buurtaal.thomasg.be/}"

cleanup() { rm -f "$ARCHIVE"; }
trap cleanup EXIT

echo "→ packing sources ($SHA)"
tar czf "$ARCHIVE" \
  --exclude='./.git' \
  --exclude='./.github' \
  --exclude='./.next' \
  --exclude='./node_modules' \
  --exclude='./.pnpm-store' \
  --exclude='./uploads' \
  --exclude='./media' \
  --exclude='./.migration-temp' \
  --exclude='./.env' \
  --exclude='./test.env' \
  --exclude='./tsconfig.tsbuildinfo' \
  -C . .

echo "→ uploading to $HOST"
scp "$ARCHIVE" "$HOST:/tmp/taal-src.tgz"
scp scripts/hive-roll.sh "$HOST:/tmp/taal-hive-roll.sh"

echo "→ build + roll on QA host"
ssh "$HOST" "SHA='$SHA' bash /tmp/taal-hive-roll.sh"

echo "→ waiting for $HEALTH_URL"
ok=0
for _ in $(seq 1 30); do
  code=$(curl -sS -o /dev/null -w '%{http_code}' --max-time 20 "$HEALTH_URL" || true)
  if [ "$code" = "200" ] || [ "$code" = "301" ] || [ "$code" = "302" ] || [ "$code" = "307" ] || [ "$code" = "308" ]; then
    ok=1
    break
  fi
  sleep 5
done
if [ "$ok" != "1" ]; then
  echo "warning: production did not return HTTP 2xx/3xx yet (last=$code)" >&2
  exit 1
fi
echo "✓ $HEALTH_URL  ($code)"
