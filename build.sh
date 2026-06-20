#!/bin/bash

# Get fresh Strava access token
RESPONSE=$(curl -X POST https://www.strava.com/oauth/token \
  -d client_id=$STRAVA_CLIENT_ID \
  -d client_secret=$STRAVA_CLIENT_SECRET \
  -d refresh_token=$STRAVA_REFRESH_TOKEN \
  -d grant_type=refresh_token)

ACCESS_TOKEN=$(echo $RESPONSE | grep -o '"access_token":"[^"]*"' | cut -d'"' -f4)

# Export for Hugo
export HUGO_STRAVA_ACCESS_TOKEN=$ACCESS_TOKEN

# Build Hugo
hugo --buildFuture