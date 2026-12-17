"""Bundle the registry, catalogue photographs, relief and pinned deck.gl for offline access."""
from pathlib import Path
import base64
import json
import re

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
    photo = public / "assets" / item.pop("asset")
    media_type = "image/webp" if photo.suffix == ".webp" else "image/jpeg"
    item.update(lon=site["lon"], lat=site["lat"], ka=site["ka"],
                image=f"data:{media_type};base64,{encoded(photo)}")

html = (root / "map.html").read_text()
parts = {
    "EXHIBIT_STYLE": (root / "exhibit.css").read_text(),
    "REGISTRY_DATA": inline_json(rows),
    "ARTEFACT_DATA": inline_json(artefacts),
    "RELIEF_DATA": encoded(public / "assets" / "relief.webp"),
    "EXHIBIT_JS": (root / "exhibit.js").read_text(),
    "DECK_JS": "/*" + (root / "LICENSE-deck.txt").read_text() + "*/\n" + (root / "deck-9.1.14.js").read_text(),
}
html = re.sub("|".join(parts), lambda match: parts[match[0]], html)
(public / "explorer.html").write_text(html)
