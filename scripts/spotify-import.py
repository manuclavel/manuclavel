"""Import Spotify Extended Streaming History without publishing raw account data."""
import argparse
from datetime import datetime, timezone
import json
from pathlib import Path, PurePosixPath
import zipfile

from spotify_api import access_token, request_json
from spotify_history import add_play, enrich_top_tracks, summarize


def import_history(archive):
    events = set()
    with zipfile.ZipFile(archive) as bundle:
        files = [item for item in bundle.infolist()
                 if PurePosixPath(item.filename).name.startswith("Streaming_History_Audio_")
                 and item.filename.endswith(".json")]
        if not files:
            raise ValueError("No Extended Streaming History audio files found in ZIP.")
        for item in files:
            with bundle.open(item) as source:
                for row in json.load(source):
                    uri = row.get("spotify_track_uri") or ""
                    milliseconds = row.get("ms_played", 0)
                    if uri.startswith("spotify:track:") and milliseconds > 0:
                        timestamp = datetime.fromisoformat(row["ts"].replace("Z", "+00:00"))
                        events.add((timestamp, uri.split(":")[-1], milliseconds,
                                    row.get("master_metadata_track_name") or "",
                                    row.get("master_metadata_album_artist_name") or ""))
    if not events:
        raise ValueError("The ZIP contains no Spotify music plays with listening time.")
    through = max(event[0] for event in events).astimezone(timezone.utc).isoformat()
    state = {"schema": 1, "importedThrough": through, "through": through, "months": {}, "tracks": {}}
    for timestamp, track_id, milliseconds, name, artist in sorted(events):
        add_play(state, track_id, name, artist, timestamp.isoformat(), milliseconds)
    return state


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive")
    parser.add_argument("--with-covers", action="store_true")
    parser.add_argument("--state-output", type=Path, help="Save monthly track counts for the daily sync")
    args = parser.parse_args()
    state = import_history(args.archive)
    if args.with_covers:
        enrich_top_tracks(state, access_token(), request_json)
    if args.state_output:
        args.state_output.write_text(json.dumps(state, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(json.dumps(summarize(state, datetime.now(timezone.utc)), ensure_ascii=False, indent=2))
