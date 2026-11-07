"""Accumulate new Spotify plays and refresh the Listening data."""
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import urllib.parse
import urllib.request

from spotify_api import access_token, request_json
from spotify_history import add_play, enrich_top_tracks, summarize
from spotify_state import decrypt_state, encrypt_state


def sync(state, token):
    cursor = datetime.fromisoformat(state["through"].replace("Z", "+00:00"))
    url = "https://api.spotify.com/v1/me/player/recently-played?" + urllib.parse.urlencode({
        "limit": 50, "after": int(cursor.timestamp() * 1000),
    })
    headers = {"Authorization": "Bearer " + token}
    plays = {}
    visited = set()
    while url:
        parsed = urllib.parse.urlsplit(url)
        if parsed.scheme != "https" or parsed.netloc != "api.spotify.com" or parsed.path != "/v1/me/player/recently-played":
            raise ValueError("Unexpected Spotify pagination URL")
        if url in visited:
            raise ValueError("Spotify returned a repeated pagination URL")
        visited.add(url)
        response = request_json(urllib.request.Request(url, headers=headers))
        for play in response["items"]:
            track_id = play["track"].get("id")
            timestamp = datetime.fromisoformat(play["played_at"].replace("Z", "+00:00"))
            if track_id and timestamp > cursor:
                plays[(timestamp, track_id)] = play["track"]
        url = response.get("next")
    for (timestamp, track_id), track in sorted(plays.items()):
        artist = ", ".join(part["name"] for part in track["artists"])
        add_play(state, track_id, track["name"], artist, timestamp.isoformat(), track["duration_ms"], estimated=True)
        if track_id in state["tracks"]:
            saved = state["tracks"][track_id]
            saved["durationMilliseconds"] = track["duration_ms"]
            images = track["album"]["images"]
            saved["cover"] = images[0]["url"] if images else ""
        state["through"] = timestamp.isoformat()
    enrich_top_tracks(state, token, request_json)


def main():
    directory = Path(__file__).resolve().parents[1] / "data"
    state_path = directory.parent / "private" / "spotify-state.enc"
    key = bytes.fromhex(os.environ["SPOTIFY_HISTORY_KEY"])
    state = decrypt_state(state_path.read_bytes(), key)
    before = json.dumps(state, ensure_ascii=False, separators=(",", ":"))
    sync(state, access_token())
    snapshot = summarize(state, datetime.now(timezone.utc))
    state_after = json.dumps(state, ensure_ascii=False, separators=(",", ":"))
    if before != state_after:
        temporary = state_path.with_suffix(".tmp")
        temporary.write_bytes(encrypt_state(state, key))
        temporary.replace(state_path)
    path = directory / "spotify_history.json"
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n")
    temporary.replace(path)



if __name__ == "__main__":
    main()
