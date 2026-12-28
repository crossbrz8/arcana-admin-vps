#!/usr/bin/env bash
set -euo pipefail

# Arcana Control (painel-admin) — VPS update script.
# Usage: bash /opt/project-arcana/admin/deploy/update.sh [/tmp/arcana-admin-release.tar.gz]

APP_DIR="/opt/project-arcana/admin"
ARCHIVE="${1:-}"
COMPOSE_FILE="${APP_DIR}/deploy/docker-compose.shared-caddy.yml"
ENV_FILE="${APP_DIR}/deploy/.env"

if [ -n "${ARCHIVE}" ] && [ -f "${ARCHIVE}" ]; then
  TMP_ENV=""
  if [ -f "${ENV_FILE}" ]; then
    TMP_ENV="$(mktemp)"
    cp -p "${ENV_FILE}" "${TMP_ENV}"
  fi

  mkdir -p "${APP_DIR}"
  tar -xzf "${ARCHIVE}" -C "${APP_DIR}"
  rm -f "${ARCHIVE}"

  if [ -n "${TMP_ENV}" ]; then
    mv -f "${TMP_ENV}" "${ENV_FILE}"
    chmod 600 "${ENV_FILE}"
  fi
fi

# Build new image first while live dashboard stays online
docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" build admin

# If an older container named arcana-admin was created under another compose project (e.g. "deploy"),
# remove it right before recreation so compose can take ownership cleanly.
OLD_PROJECT="$(docker inspect -f '{{ index .Config.Labels "com.docker.compose.project" }}' arcana-admin 2>/dev/null || true)"
if [ -n "${OLD_PROJECT}" ] && [ "${OLD_PROJECT}" != "arcana-admin" ]; then
  docker rm -f arcana-admin >/dev/null 2>&1 || true
fi

# Swap container cleanly without touching Colyseus or /srv/sales
docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" up -d --no-deps admin

# Wait up to 40s for healthcheck
for i in $(seq 1 20); do
  if curl -sf http://127.0.0.1:3216/login >/dev/null; then
    echo "arcana-admin is healthy!"
    docker image prune -f >/dev/null 2>&1 || true
    exit 0
  fi
  sleep 2
done

echo "ERROR: arcana-admin did not become healthy in time" >&2
docker logs --tail 40 arcana-admin >&2 || true
exit 1
