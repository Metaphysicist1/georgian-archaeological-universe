"""Bundle the registry, catalogue photographs, relief and pinned deck.gl for offline access."""
import base64
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parent
public = root.parent / "public"


def inline_json(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")


def encoded(path):
    return base64.b64encode(path.read_bytes()).decode("ascii")


rows = json.loads((public / "registry.json").read_text())
profiles = {row["id"]: row for row in json.loads((public / "profiles.json").read_text())}
artefacts = json.loads((root / "artefacts.json").read_text())
for item in artefacts:
    site = profiles[item["siteId"]]
    asset = item.pop("asset")
    photo = root / "vani-detail.webp" if item["siteId"] == "vani" else public / "assets" / asset
    media_type = "image/webp" if photo.suffix == ".webp" else "image/jpeg"
    item.update(lon=site["lon"], lat=site["lat"], ka=site["ka"],
                history=site["phases"][0]["text"], period=site["phases"][0]["date"],
                references=[{"title": source["title"], "url": source["url"]} for source in site["sources"]],
                image=f"data:{media_type};base64,{encoded(photo)}")

html = (root / "map.html").read_text().replace("EXHIBIT_STYLE", (root / "exhibit.css").read_text())
parts = {
    "SUN_MARK": encoded(public / "assets" / "sun.svg"),
    "DISPLAY_FONT": encoded(public / "assets" / "serif.woff2"),
    "BODY_FONT": encoded(public / "assets" / "sans.woff2"),
    "FONT_LICENSES": "\n".join(
        line.rstrip() for name in ("ebgaramond.txt", "dmsans.txt")
        for line in (public / "assets" / name).read_text().splitlines()
    ),
    "FILM_STILL": encoded(public / "cinema" / "flight.webp"),
    "PANZOOM_JS": "/*" + (root / "LICENSE-panzoom.txt").read_text() + "*/\n"
                  + (root / "panzoom-4.6.0.min.js").read_text(),
    "REGISTRY_DATA": inline_json(rows),
    "ARTEFACT_DATA": inline_json(artefacts),
    "RELIEF_DATA": encoded(public / "assets" / "relief.webp"),
    "EXHIBIT_JS": (root / "exhibit.js").read_text(),
    "DECK_JS": "/*" + (root / "LICENSE-deck.txt").read_text() + "*/\n" + (root / "deck-9.1.14.js").read_text(),
}
html = re.sub("|".join(parts), lambda match: parts[match[0]], html)
(public / "explorer.html").write_text(html)
