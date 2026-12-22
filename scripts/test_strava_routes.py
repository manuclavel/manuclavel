"""Render synthetic activities using the real Hugo partials, without Strava access."""
import json
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import unittest


class RoutePrivacyTest(unittest.TestCase):
    def test_only_normalized_public_outlines_are_published(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "layouts/partials").mkdir(parents=True)
            (root / "data").mkdir()
            (root / "hugo.yaml").write_text("baseURL: https://example.org/\n")
            for name in ("strava-route.html", "strava-recent-activities.html"):
                source = Path(__file__).resolve().parents[1] / "layouts/partials" / name
                shutil.copy(source, root / "layouts/partials")
            (root / "layouts/index.html").write_text(
                '{{ partial "strava-recent-activities.html" hugo.Data.activities }}'
            )

            def activity(route, private=False, visibility="everyone"):
                return dict(map={"summary_polyline": route}, private=private,
                            visibility=visibility, type="Run", distance=1000,
                            moving_time=300, total_elevation_gain=10,
                            start_date="2026-01-01T10:00:00Z", name="Test")

            # Same triangle at two origins, plus hidden, incomplete and missing routes.
            rows = [activity("??AC@B"), activity("SUAC@B"), activity("??AC@B", True),
                    activity("??AC@B", visibility="followers_only"),
                    activity("??AC_"), activity("")]
            (root / "data/activities.json").write_text(json.dumps(rows))
            subprocess.run(["hugo", "--quiet"], cwd=root, check=True)
            html = (root / "public/index.html").read_text()
            self.assertNotIn("data-route", html)
            self.assertNotIn("summary_polyline", html)
            for row in rows:
                if row["map"]["summary_polyline"]:
                    self.assertNotIn(row["map"]["summary_polyline"], html)
            paths = re.findall(r'<polyline points="([^"]+)"', html)
            self.assertEqual(len(paths), 2)
            self.assertEqual(paths[0], paths[1])
            self.assertEqual([float(n) for n in re.split("[ ,]", paths[0])],
                             [3, 36.5, 69, 3.5, 3, 36.5])
