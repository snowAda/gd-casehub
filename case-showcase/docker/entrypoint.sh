#!/bin/sh
set -e

mkdir -p "$UPLOAD_PATH" "$(dirname "$DATABASE_PATH")"

node /app/backend/index.js &
NODE_PID=$!

cleanup() {
  kill "$NODE_PID" 2>/dev/null || true
  nginx -s quit 2>/dev/null || true
}

trap cleanup TERM INT

nginx -g 'daemon off;' &
NGINX_PID=$!

wait "$NGINX_PID"
cleanup
