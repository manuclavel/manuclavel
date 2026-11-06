"""Write the latest Spotify track cards for Hugo."""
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
                raise SystemExit(f"Spotify request failed (HTTP {error.code})") from None
            time.sleep(int(error.headers.get("Retry-After", "5")))


credentials = os.environ.get("SPOTIFY_CREDENTIALS")
if not credentials:
    credentials = (Path.home() / ".config/manuclavel/spotify.json").read_text()
credentials = json.loads(credentials)
payload = urllib.parse.urlencode({
    "grant_type": "refresh_token",
    "client_id": credentials["client_id"],
    "refresh_token": credentials["refresh_token"],
}).encode()
token = request_json(urllib.request.Request("https://accounts.spotify.com/api/token", data=payload))
response = request_json(urllib.request.Request(
    "https://api.spotify.com/v1/me/player/recently-played?limit=12",
    headers={"Authorization": "Bearer " + token["access_token"]},
))
cards = []
for play in response["items"]:
    track = play["track"]
    url = track["external_urls"].get("spotify")
    if not url:
        continue
    images = track["album"]["images"]
    cards.append({
        "name": track["name"],
        "artist": ", ".join(artist["name"] for artist in track["artists"]),
        "url": url,
        "cover": images[0]["url"] if images else "",
    })
destination = Path(__file__).resolve().parents[1] / "data/spotify_recent.json"
temporary = destination.with_suffix(".tmp")
temporary.write_text(json.dumps(cards, ensure_ascii=False, indent=2) + "\n")
temporary.replace(destination)
