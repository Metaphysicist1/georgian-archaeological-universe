import json
from pathlib import Path
from urllib.parse import urlparse

dates = json.loads(Path("data/dates-ka.json").read_text())
links = json.loads(Path("data/crosswalk.json").read_text())
profiles = []
for name in ["early", "later"]:
    for row in json.loads(Path(f"data/{name}.json").read_text()):
        assert len({urlparse(s["url"]).hostname for s in row["sources"]}) >= 2, row[
            "id"
        ]
        assert all(s["url"].startswith("https://") for s in row["sources"]), row["id"]
        if row["id"] in links:
            row["agency"] = links[row["id"]]
        for phase, date in zip(row["phases"], dates[row["id"]], strict=True):
            phase["dateKa"] = date
        profiles.append(row)
assert len({r["id"] for r in profiles}) == len(profiles)
Path("public/profiles.json").write_text(
    json.dumps(profiles, ensure_ascii=False, indent=2) + "\n"
)
print(len(profiles), "profiles")
