"""Publish a reviewed photo set to MongoDB and export its verified public snapshot."""

import argparse
import hashlib
import json
import os
import re
import subprocess
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1] / "public"
FIELDS = {
    "id",
    "profile",
    "agency",
    "asset",
    "en",
    "ka",
    "source",
    "author",
    "license",
    "terms",
    "record",
    "reference",
}


def prepare():
    rows = json.loads((ROOT / "finds.json").read_text())
    profiles = {
        p["id"]: str(p.get("agency"))
        for p in json.loads((ROOT / "profiles.json").read_text())
    }
    result = []
    for item in rows:
        path = item["asset"]
        if (
            set(item) != FIELDS
            or not all(isinstance(v, str) for v in item.values())
            or not re.fullmatch(r"(?:finds/)?[a-z0-9-]+\.jpg", path)
            or item["id"] != Path(path).stem
            or not item["agency"].isdigit()
            or profiles.get(item["profile"]) != item["agency"]
            or not item["source"].startswith("https://commons.wikimedia.org/wiki/File:")
            or not item["terms"].startswith("https://creativecommons.org/")
            or (item["reference"] and not item["reference"].startswith("https://"))
            or not all(item[k] for k in ("author", "license", "en", "ka"))
        ):
            raise ValueError("Invalid photo or profile association")
        file = (ROOT / "assets" / path).resolve()
        if not file.is_relative_to(ROOT / "assets"):
            raise ValueError("Image outside assets")
        data = file.read_bytes()
        if not data.startswith(b"\xff\xd8\xff") or len(data) > 12_000_000:
            raise ValueError("Invalid JPEG or size")
        sha = hashlib.sha256(data).hexdigest()
        version = hashlib.sha256(
            (json.dumps(item, sort_keys=True) + sha).encode()
        ).hexdigest()
        result.append(
            {
                "_id": f"GE:find:{item['id']}:{version}",
                "siteId": "GE:registry:" + item["agency"],
                "metadata": item,
                "sha256": sha,
                "jpeg": data,
            }
        )
    if not result or len({d["metadata"]["id"] for d in result}) != len(rows):
        raise ValueError("Expected distinct find IDs")
    return result


def sync(db, docs, apply):
    ids = {doc["siteId"] for doc in docs}
    if db.sites.count_documents({"_id": {"$in": list(ids)}}) != len(ids):
        raise ValueError("Unknown registry site")
    images = db.artifact_images
    if apply:
        for doc in docs:
            images.update_one({"_id": doc["_id"]}, {"$setOnInsert": doc}, upsert=True)
    records = []
    for doc in docs:
        stored = images.find_one({"_id": doc["_id"]})
        if stored != doc:
            raise ValueError("MongoDB snapshot mismatch")
        records.append(stored["metadata"])
    return records


def main():
    from pymongo import MongoClient

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--apply", action="store_true", help="Insert missing versions, never overwrite"
    )
    parser.add_argument(
        "--export", type=Path, help="Write verified public metadata to this JSON file"
    )
    args = parser.parse_args()
    docs = prepare()
    uri = (
        os.environ.get("MONGODB_URI")
        or subprocess.check_output(
            [
                "secret-tool",
                "lookup",
                "service",
                "mongodb-atlas",
                "project",
                "Hackathons",
                "database",
                "archaeology",
            ],
            text=True,
            timeout=10,
            stderr=subprocess.DEVNULL,
        ).strip()
    )
    url = urlsplit(uri)
    if (
        url.scheme != "mongodb+srv"
        or url.path != "/archaeology"
        or not (url.hostname or "").endswith(".mongodb.net")
    ):
        raise ValueError("Expected the archaeology project")
    with MongoClient(
        uri, serverSelectionTimeoutMS=9000, socketTimeoutMS=30000
    ) as client:
        records = sync(client.archaeology, docs, args.apply)
    if args.export:
        args.export.write_text(json.dumps(records, ensure_ascii=False, indent=2) + "\n")
    print(
        "Verified",
        len(records),
        "photos,",
        len({d["siteId"] for d in docs}),
        "sites,",
        sum(len(d["jpeg"]) for d in docs),
        "bytes",
    )


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:  # noqa: BLE001 - never echo database errors or credentials
        raise SystemExit(
            f"Finds sync failed ({type(exc).__name__}). Check site IDs, image files and Atlas access."
        ) from None
