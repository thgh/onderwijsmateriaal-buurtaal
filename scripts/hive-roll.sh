#!/bin/bash
# Build and roll production on qa.thomasg.be (Hivepanel / Swarm).
# Expects /tmp/taal-src.tgz already uploaded. Env: SHA (commit id).
set -euo pipefail

case "${SHA:-}" in
  [0-9a-f]*) ;;
  *) printf 'SHA must be a commit id\n' >&2; exit 1 ;;
esac
if [ "${#SHA}" -lt 7 ]; then
  printf 'SHA must be a commit id\n' >&2
  exit 1
fi

SERVICE="${SERVICE:-taal}"
IMAGE_TAG="taal:${SHA}"
WORK="/tmp/taal-build"
ARCHIVE="/tmp/taal-src.tgz"
ENV_FILE="/var/lib/taal/qa.env"
NODE_IMAGE="node:24.22.1-alpine"
# Primary + production public hostnames (must stay on every roll)
HOSTNAMES='buurtaal.thomasg.be,onderwijsmateriaal-buurtaal.nl,www.onderwijsmateriaal-buurtaal.nl,unterrichtsmaterial-nachbarsprache.de,www.unterrichtsmaterial-nachbarsprache.de'
CADDY_SITES="$(printf '%s' "$HOSTNAMES" | tr ',' '\n')"

exec 9>/tmp/taal-docker.lock
flock 9

rm -rf "$WORK"
mkdir -p "$WORK"
tar -xzf "$ARCHIVE" -C "$WORK"

# Build Next standalone inside Node (host has no Node toolchain).
docker pull "$NODE_IMAGE"
docker run --rm \
  --memory 8g \
  -v "$WORK:/app" \
  -w /app \
  -e NEXT_TELEMETRY_DISABLED=1 \
  -e NODE_OPTIONS='--no-deprecation --max-old-space-size=6144' \
  "$NODE_IMAGE" \
  sh -c 'corepack enable && corepack prepare pnpm@10.24.0 --activate && pnpm install --frozen-lockfile && pnpm build && rm -rf .next/cache'

docker build -t "$IMAGE_TAG" "$WORK"
docker image inspect "$IMAGE_TAG" >/dev/null
rm -rf "$WORK" "$ARCHIVE"

wait_running() {
  local name=$1
  local expect=$2
  local i state="" image=""
  for i in $(seq 1 40); do
    state=$(docker service ps --no-trunc "$name" --format '{{.CurrentState}}' | head -n 1 || true)
    image=$(docker service ps --no-trunc "$name" --format '{{.Image}}' | head -n 1 || true)
    case "$state" in
      Running*)
        case "$image" in
          "$expect"*) return 0 ;;
        esac
        ;;
      Failed*|Rejected*)
        printf 'service %s state %s image %s\n' "$name" "$state" "$image" >&2
        docker service logs --tail 80 --raw "$name" 2>&1 | tail -n 80 >&2 || true
        return 1
        ;;
    esac
    sleep 3
  done
  printf 'service %s did not start (%s, %s)\n' "$name" "${state:-unknown}" "${image:-unknown}" >&2
  docker service logs --tail 80 --raw "$name" 2>&1 | tail -n 80 >&2 || true
  return 1
}

if [ ! -s "$ENV_FILE" ]; then
  printf 'missing %s — create it with PAYLOAD_SECRET / DATABASE_URI / MAIL_SMTP\n' "$ENV_FILE" >&2
  exit 1
fi

# Next.js binds to process.env.HOSTNAME; Swarm sets that to the task id, so
# the server only listens on the overlay IP and mesh routing fails. Force all-interfaces.
if ! grep -q '^HOSTNAME=0.0.0.0$' "$ENV_FILE"; then
  printf 'HOSTNAME=0.0.0.0\n' >> "$ENV_FILE"
fi

env_add_args=(--env-add 'HOSTNAME=0.0.0.0')
while IFS= read -r line || [ -n "$line" ]; do
  case "$line" in
    ''|\#*|HOSTNAME=*) continue ;;
  esac
  env_add_args+=(--env-add "$line")
done < "$ENV_FILE"

if ! docker service inspect "$SERVICE" >/dev/null 2>&1; then
  docker service create \
    --name "$SERVICE" \
    --network hivenet \
    --replicas 1 \
    --no-resolve-image \
    --limit-memory 1g \
    --mount type=volume,source=taal-uploads,target=/app/uploads \
    --env-file "$ENV_FILE" \
    --label "hive.hostnames=${HOSTNAMES}" \
    --label 'hive.tint=28' \
    --label "caddy=${CADDY_SITES}" \
    --label 'caddy.reverse_proxy={{upstreams}}' \
    "$IMAGE_TAG" >/dev/null
else
  docker service update \
    --detach \
    --no-resolve-image \
    --update-order stop-first \
    --image "$IMAGE_TAG" \
    --limit-memory 1g \
    --mount-add type=volume,source=taal-uploads,target=/app/uploads \
    --label-add "hive.hostnames=${HOSTNAMES}" \
    --label-add 'hive.tint=28' \
    --label-add "caddy=${CADDY_SITES}" \
    --label-add 'caddy.reverse_proxy={{upstreams}}' \
    "${env_add_args[@]}" \
    "$SERVICE" >/dev/null
fi

wait_running "$SERVICE" "$IMAGE_TAG"
printf 'rolled %s → %s\n' "$SERVICE" "$IMAGE_TAG"
