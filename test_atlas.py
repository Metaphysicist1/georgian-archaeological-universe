import json
import re
import unittest
from collections import Counter
from pathlib import Path
from urllib.parse import urlparse


def load(file):
    return json.loads(Path(file + ".json").read_text())


registry = load("public/registry")
profiles = load("public/profiles")


class Atlas(unittest.TestCase):
    def test_snapshot(self):
        report = load("data/checks")
        self.assertEqual(len({r["id"] for r in registry}), 3175)
        self.assertEqual(len(registry), report["selected"])
        self.assertEqual(sum(not r["precise"] for r in registry), report["uncertain"])
        self.assertEqual(
            Counter(e for r in registry for e in r["epochs"]), report["epochs"]
        )
        for r in registry:
            self.assertEqual(r["epochs"] == ["unknown"], not r["period"])
            self.assertTrue(r["ka"] and r["name"])
        self.assertEqual(
            next(r for r in registry if r["id"] == "49968")["epochs"],
            ["bronze", "iron"],
        )

    def test_places(self):
        ids = set()
        for r in profiles + registry:
            self.assertRegex(r["id"], r"^[a-z0-9-]+$")
            self.assertNotIn(r["id"], ids)
            ids.add(r["id"])
            self.assertTrue(39.9 < r["lon"] < 46.9 and 41 < r["lat"] < 43.7)
            for k in ["lat", "lon"]:
                self.assertEqual(r[k], round(r[k], 2))

    def test_profiles(self):
        self.assertEqual(len(profiles), 33)
        mapped = {r["id"]: r for r in registry}
        for r in profiles:
            self.assertGreaterEqual(
                len({urlparse(s["url"]).hostname for s in r["sources"]}), 2
            )
            for p in r["phases"]:
                self.assertTrue(
                    re.search("[ა-ჰ]", p["ka"])
                    and p["text"]
                    and p["dateKa"]
                    and p["date"]
                )
                self.assertIn(p["epoch"], load("data/checks")["epochs"])
            if "agency" in r:
                other = mapped[str(r["agency"])]
                self.assertEqual(other["region"], r["region"])
                for k in ["lat", "lon"]:
                    self.assertLess(abs(other[k] - r[k]), 0.05)

    def test_credits(self):
        credits = load("public/credits")
        self.assertEqual(
            set(credits), {p.stem for p in Path("public/assets").glob("*.jpg")}
        )
        for key, (url, author, license_name, terms) in credits.items():
            self.assertIn(key, {r["id"] for r in profiles})
            self.assertTrue(
                url.startswith("https://commons.wikimedia.org/")
                and author
                and license_name
                and terms.startswith("https://")
            )
