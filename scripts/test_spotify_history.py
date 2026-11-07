"""Regression checks for import totals and incremental Spotify updates."""
from copy import deepcopy
from datetime import datetime, timezone
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import zipfile

from spotify_history import add_play, summarize


def load_script(name):
    spec = importlib.util.spec_from_file_location(name, Path(__file__).with_name(name + ".py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class SpotifyHistoryTests(unittest.TestCase):
    def setUp(self):
        self.state = {"schema": 1, "importedThrough": "2026-10-31T12:00:00+00:00",
                      "through": "2026-10-31T12:00:00+00:00", "months": {}, "tracks": {}}
        add_play(self.state, "one", "One", "Artist", "2026-10-31T12:00:00Z", 60000)
        self.today = datetime(2026, 11, 7, tzinfo=timezone.utc)

    def test_encrypted_history_rejects_wrong_keys_and_modified_data(self):
        from cryptography.exceptions import InvalidTag
        from spotify_state import encrypt_state, decrypt_state
        key = bytes(range(32))
        encrypted = encrypt_state(self.state, key)
        self.assertEqual(decrypt_state(encrypted, key), self.state)
        with self.assertRaises(InvalidTag):
            decrypt_state(encrypted, bytes(reversed(range(32))))
        damaged = encrypted[:-1] + bytes([encrypted[-1] ^ 1])
        with self.assertRaises(InvalidTag):
            decrypt_state(damaged, key)

    def test_first_plays_repeats_skips_and_month_rollover(self):
        add_play(self.state, "one", "One", "Artist", "2026-11-01T12:00:00Z", 90000)
        add_play(self.state, "two", "Two", "Other", "2026-11-01T12:01:00Z", 5000)
        summary = summarize(self.state, self.today)
        self.assertEqual(summary["periods"]["allTime"]["plays"], 2)
        self.assertEqual(summary["periods"]["allTime"]["listenedMilliseconds"], 155000)
        self.assertEqual(summary["periods"]["month"]["artists"], 1)
        self.assertEqual(summary["monthly"][-1]["firstPlays"], 0)
        self.assertEqual(summary["monthly"][-1]["replays"], 1)
        next_year = summarize(self.state, datetime(2027, 1, 1, tzinfo=timezone.utc))
        self.assertEqual(next_year["periods"]["year"]["plays"], 0)
        self.assertEqual(next_year["monthly"][-1]["month"], "2027-01")

    def test_sync_pagination_duplicates_and_retry_are_idempotent(self):
        sync = load_script("spotify-sync")
        track = {"id": "one", "name": "One", "artists": [{"name": "Artist"}],
                 "duration_ms": 180000, "album": {"images": [{"url": "https://example.com/art.jpg"}]}}
        old = {"played_at": self.state["through"], "track": track}
        new = {"played_at": "2026-11-01T12:00:00Z", "track": track}
        responses = [{"items": [new, old], "next": "https://api.spotify.com/v1/me/player/recently-played?after=1"},
                     {"items": [new], "next": None}]
        with patch.object(sync, "request_json", side_effect=responses), patch.object(sync, "enrich_top_tracks"):
            sync.sync(self.state, "test")
        result = deepcopy(self.state)
        with patch.object(sync, "request_json", return_value={"items": [new], "next": None}), patch.object(sync, "enrich_top_tracks"):
            sync.sync(self.state, "test")
        self.assertEqual(self.state, result)
        summary = summarize(self.state, self.today)
        self.assertEqual(summary["periods"]["allTime"]["plays"], 2)
        self.assertEqual(summary["periods"]["month"]["estimatedMilliseconds"], 180000)

    def test_import_deduplicates_files_and_excludes_private_metadata(self):
        importer = load_script("spotify-import")
        row = {"ts": "2026-11-01T12:00:00Z", "spotify_track_uri": "spotify:track:one",
               "ms_played": 60000, "master_metadata_track_name": "One",
               "master_metadata_album_artist_name": "Artist", "ip_addr": "private",
               "username": "private"}
        with tempfile.TemporaryDirectory() as directory:
            archive = Path(directory) / "export.zip"
            with zipfile.ZipFile(archive, "w") as bundle:
                bundle.writestr("nested/Streaming_History_Audio_0.json", json.dumps([row, row]))
                bundle.writestr("nested/Streaming_History_Video_0.json", json.dumps([row]))
            state = importer.import_history(archive)
        self.assertEqual(summarize(state, self.today)["periods"]["allTime"]["plays"], 1)
        self.assertNotIn("private", json.dumps(state))


if __name__ == "__main__":
    unittest.main()
