"""Aggregate imported and recent Spotify plays into the Listening page data."""
from collections import Counter
from datetime import datetime, timezone


def month_key(timestamp):
    return datetime.fromisoformat(timestamp.replace("Z", "+00:00")).astimezone(timezone.utc).strftime("%Y-%m")


def add_play(state, track_id, name, artist, timestamp, milliseconds, estimated=False):
    month = month_key(timestamp)
    bucket = state["months"].setdefault(month, {
        "listenedMilliseconds": 0, "estimatedMilliseconds": 0, "tracks": {}, "artists": {},
    })
    bucket["listenedMilliseconds"] += milliseconds
    if estimated:
        bucket["estimatedMilliseconds"] += milliseconds
    if milliseconds < 30_000:
        return
    artist_key = artist.strip().casefold()
    if artist_key:
        bucket["artists"][artist_key] = True
    track = state["tracks"].setdefault(track_id, {
        "name": name, "artist": artist,
        "url": "https://open.spotify.com/track/" + track_id,
        "firstMonth": month,
    })
    track["firstMonth"] = min(track["firstMonth"], month)
    bucket["tracks"][track_id] = bucket["tracks"].get(track_id, 0) + 1


def summarize(state, today):
    current_month = today.astimezone(timezone.utc).strftime("%Y-%m")
    current_year = current_month[:4]
    months = []
    periods = {}
    for key, prefix in [("month", current_month), ("year", current_year), ("allTime", "")]:
        counts = Counter()
        listened = 0
        estimated = 0
        artists = set()
        for month, bucket in sorted(state["months"].items()):
            if month.startswith(prefix):
                counts.update(bucket["tracks"])
                artists.update(bucket["artists"])
                listened += bucket["listenedMilliseconds"]
                estimated += bucket["estimatedMilliseconds"]
        ranking = counts.most_common(12)
        sample_plays = sum(count for track_id, count in ranking if state["tracks"][track_id].get("durationMilliseconds"))
        sample_time = sum(state["tracks"][track_id].get("durationMilliseconds", 0) * count for track_id, count in ranking)
        periods[key] = {
            "plays": sum(counts.values()), "artists": len(artists - {""}),
            "listenedMilliseconds": listened, "estimatedMilliseconds": estimated,
            "averageMilliseconds": sample_time / sample_plays if sample_plays else 0,
            "topTracks": [{**state["tracks"][track_id], "plays": count} for track_id, count in ranking],
        }
    first_months = Counter(track["firstMonth"] for track in state["tracks"].values())
    for month, bucket in sorted(state["months"].items()):
        plays = sum(bucket["tracks"].values())
        first = first_months[month]
        months.append({"month": month, "plays": plays, "firstPlays": first, "replays": plays - first})
    # Include silent months so the chart's horizontal spacing stays chronological.
    if months:
        by_month = {entry["month"]: entry for entry in months}
        year, month = map(int, months[0]["month"].split("-"))
        last = max(months[-1]["month"], current_month)
        months = []
        while f"{year:04d}-{month:02d}" <= last:
            key = f"{year:04d}-{month:02d}"
            months.append(by_month.get(key, {"month": key, "plays": 0, "firstPlays": 0, "replays": 0}))
            year, month = (year + 1, 1) if month == 12 else (year, month + 1)
    return {"importedThrough": state["importedThrough"], "through": state["through"],
            "monthly": months, "periods": periods}


def enrich_top_tracks(state, token, request_json):
    import urllib.error
    import urllib.request
    snapshot = summarize(state, datetime.now(timezone.utc))
    for period in snapshot["periods"].values():
        for card in period["topTracks"]:
            track_id = card["url"].rsplit("/", 1)[-1]
            track = state["tracks"][track_id]
            if track.get("cover") and track.get("durationMilliseconds"):
                continue
            request = urllib.request.Request("https://api.spotify.com/v1/tracks/" + track_id,
                                             headers={"Authorization": "Bearer " + token})
            try:
                detail = request_json(request)
            except urllib.error.HTTPError as error:
                if error.code != 404:
                    raise
                continue
            images = detail.get("album", {}).get("images", [])
            track["cover"] = images[0]["url"] if images else ""
            track["durationMilliseconds"] = detail.get("duration_ms", 0)
