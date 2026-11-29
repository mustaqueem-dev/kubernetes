#!/bin/sh
set -eu

# Generate runtime config from API_BASE_URL if provided at container startup
if [ -n "${API_BASE_URL:-}" ]; then
  escaped=$(printf '%s' "$API_BASE_URL" | sed 's/\\/\\\\/g; s/"/\\"/g')
  printf 'window.__APP_CONFIG__ = { API_BASE_URL: "%s" };\n' "$escaped" > /usr/share/nginx/html/config.js
fi
