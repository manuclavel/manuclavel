#!/bin/bash
set -euo pipefail

: "${STRAVA_CLIENT_ID:?Set STRAVA_CLIENT_ID in the Cloudflare build environment}"
: "${STRAVA_CLIENT_SECRET:?Set STRAVA_CLIENT_SECRET in the Cloudflare build environment}"
: "${STRAVA_REFRESH_TOKEN:?Set STRAVA_REFRESH_TOKEN in the Cloudflare build environment}"

RESPONSE=$(curl --fail --silent --show-error --max-time 30 \
  -X POST https://www.strava.com/api/v3/oauth/token \
  --data-urlencode "client_id=$STRAVA_CLIENT_ID" \
  --data-urlencode "client_secret=$STRAVA_CLIENT_SECRET" \
  --data-urlencode "refresh_token=$STRAVA_REFRESH_TOKEN" \
  --data-urlencode "grant_type=refresh_token")

ACCESS_TOKEN=$(printf '%s' "$RESPONSE" | python3 -c '
import json
import sys

token = json.load(sys.stdin).get("access_token")
if not isinstance(token, str) or not token:
    sys.exit("Strava did not return an access token. Check the build credentials.")
print(token)
')

export HUGO_STRAVA_ACCESS_TOKEN="$ACCESS_TOKEN"
hugo --buildFuture

# Check the actual output, including static files and Hugo page resources.
metadata_deps=$(mktemp -d)
python3 -m pip install --quiet --only-binary=:all: --target "$metadata_deps" Pillow==12.2.0
PYTHONPATH="$metadata_deps" python3 scripts/check_image_gps.py public
