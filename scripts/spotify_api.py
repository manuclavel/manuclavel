"""Spotify authentication and JSON requests shared by the import and daily sync."""
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path


def request_json(request):
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                return json.load(response)
        except urllib.error.HTTPError as error:
            if error.code != 429 or attempt == 2:
                raise
            time.sleep(int(error.headers.get("Retry-After", "5")))


def access_token():
    credentials = os.environ.get("SPOTIFY_CREDENTIALS")
    if not credentials:
        credentials = (Path.home() / ".config/manuclavel/spotify.json").read_text()
    credentials = json.loads(credentials)
    payload = urllib.parse.urlencode({
        "grant_type": "refresh_token",
        "client_id": credentials["client_id"],
        "refresh_token": credentials["refresh_token"],
    }).encode()
    token = request_json(urllib.request.Request(
        "https://accounts.spotify.com/api/token", data=payload,
    ))
    return token["access_token"]
