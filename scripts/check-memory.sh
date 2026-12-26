#!/usr/bin/env bash
# Starts the backend in Docker with a 512 MB limit and checks that it becomes healthy
# without running out of memory. Run from the repository root; needs a .env file.
set -euo pipefail

cleanup() { docker compose down --volumes >/dev/null 2>&1 || true; }
trap cleanup EXIT

docker compose up --build --detach

echo "Waiting for the health check..."
for _ in $(seq 1 60); do
  if curl --silent --fail http://127.0.0.1:8080/api/v1/health | grep -q '"UP"'; then
    break
  fi
  sleep 2
done

body=$(curl --silent http://127.0.0.1:8080/api/v1/health || true)
container=$(docker compose ps --quiet backend)
oom=$(docker inspect --format '{{.State.OOMKilled}}' "$container")
limit=$(docker inspect --format '{{.HostConfig.Memory}}' "$container")
usage=$(docker stats --no-stream --format '{{.MemUsage}}' "$container")

echo "Health: $body"
echo "Memory: $usage (limit $((limit / 1024 / 1024)) MB, killed for memory: $oom)"

if [[ "$body" != '{"status":"UP"}' || "$oom" != "false" || "$limit" != "536870912" ]]; then
  echo "Memory check failed"
  docker compose logs backend | tail -50
  exit 1
fi
echo "Memory check passed"
