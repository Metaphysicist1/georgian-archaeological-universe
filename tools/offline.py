"""Pack only atlas files into a portable document. No network or local server needed."""

import json
import re
from base64 import b64encode
from pathlib import Path

public = Path("public")
assets = public / "assets"


def asset(name, mime):
    return (
        "data:" + mime + ";base64," + b64encode((assets / name).read_bytes()).decode()
    )


def bundle():
    doc = (public / "index.html").read_text()
    # The companion explorer is served separately and cannot travel with this file.
    doc = re.sub(r'<a\s+[^>]*id="deck-explorer"[^>]*>.*?</a>', "", doc, flags=re.DOTALL)
    css = (public / "style.css").read_text()
    doc = doc.replace('<link rel="stylesheet" href="journey.css" />', "")
    css += "\n" + (public / "journey.css").read_text()
    for font in ["serif", "sans"]:
        name = font + ".woff2"
        css = css.replace("assets/" + name, asset(name, "font/woff2"))
    doc = doc.replace("assets/sun.svg", asset("sun.svg", "image/svg+xml")).replace(
        '<link rel="stylesheet" href="style.css" />', "<style>" + css + "</style>"
    )
    tables = [
        json.loads((public / f"{name}.json").read_text())
        for name in ["registry", "profiles", "credits", "finds"]
    ]
    images = {
        key: asset(
            "finds/vani-gold.jpg" if key == "vani" else key + ".jpg", "image/jpeg"
        )
        for key in tables[2]
    }
    for item in tables[3]:
        default = (
            "finds/vani-gold.jpg"
            if item["profile"] == "vani"
            else item["profile"] + ".jpg"
        )
        if item["asset"] != default:
            images["find:" + item["id"]] = asset(item["asset"], "image/jpeg")
    package = {
        "tables": tables,
        "images": images,
        "licenses": [
            (assets / name).read_text() for name in ["dmsans.txt", "ebgaramond.txt"]
        ],
    }
    payload = json.dumps(package, ensure_ascii=False, separators=(",", ":")).replace(
        "<", r"\u003c"
    )
    doc = doc.replace(
        "</head>",
        '<script type="application/json" id="offline">' + payload + "</script></head>",
    )
    for name in ["sky", "journey", "app"]:
        source = (public / f"{name}.js").read_text()
        if "</script" in source.lower():
            raise ValueError("Unsafe inline script")
        doc = doc.replace(
            f'<script src="{name}.js"></script>', "<script>" + source + "</script>"
        )
    for suffix, mime in [("webp", "image/webp"), ("mp4", "video/mp4")]:
        name = "cinema/flight." + suffix
        data = b64encode((public / name).read_bytes()).decode()
        doc = doc.replace(name, "data:" + mime + ";base64," + data)
    doc = doc.replace("assets/relief.webp", asset("relief.webp", "image/webp"))
    if "<script src=" in doc or 'href="style.css"' in doc:
        raise ValueError("Unexpected template")
    Path("Atlas.html").write_text(doc)


if __name__ == "__main__":
    bundle()
