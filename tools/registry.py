"""Reconcile both public encodings. Run from repository root with pyshp 2.3.1."""

import hashlib
import json
from collections import Counter
from pathlib import Path

import shapefile

CACHE = Path(".cache")
REGIONS = dict(
    zip(
        [
            "აფხაზეთი",
            "აჭარა",
            "გურია",
            "იმერეთი",
            "კახეთი",
            "მცხეთა-მთიანეთი",
            "რაჭა-ლეჩხუმი-ქვემო სვანეთი",
            "სამეგრელო-ზემო სვანეთი",
            "სამცხე-ჯავახეთი",
            "ქვემო ქართლი",
            "შიდა ქართლი",
            "თბილისი",
        ],
        [
            "Abkhazia",
            "Adjara",
            "Guria",
            "Imereti",
            "Kakheti",
            "Mtskheta-Mtianeti",
            "Racha-Lechkhumi and Kvemo Svaneti",
            "Samegrelo-Zemo Svaneti",
            "Samtskhe-Javakheti",
            "Kvemo Kartli",
            "Shida Kartli",
            "Tbilisi",
        ],
        strict=True,
    )
)
TRANSLIT = str.maketrans(
    dict(
        zip(
            "აბგდევზთიკლმნოპჟრსტუფქღყშჩცძწჭხჯჰ",
            [
                "a",
                "b",
                "g",
                "d",
                "e",
                "v",
                "z",
                "t",
                "i",
                "k",
                "l",
                "m",
                "n",
                "o",
                "p",
                "zh",
                "r",
                "s",
                "t",
                "u",
                "p",
                "k",
                "gh",
                "q",
                "sh",
                "ch",
                "ts",
                "dz",
                "ts",
                "ch",
                "kh",
                "j",
                "h",
            ],
            strict=True,
        )
    )
)
TYPES = {
    "სამაროვან": "Burial ground",
    "სასაფლაო": "Cemetery",
    "სამარხ": "Burial",
    "ყორღან": "Burial mound",
    "აკლდამ": "Tomb",
    "დოლმენ": "Dolmen",
    "სადგომ": "Occupation site",
    "გამოქვაბულ": "Cave",
    "მღვიმე": "Cave",
    "ნამოსახლარ": "Settlement",
    "ნასოფლარ": "Former village",
    "ნაქალაქარ": "Ancient town",
    "ნასახლარ": "Dwelling remains",
    "ნაეკლესიარ": "Church remains",
    "ეკლესი": "Church",
    "სამონასტრ": "Monastic site",
    "მონასტერ": "Monastery",
    "ტაძარ": "Temple",
    "კოშკ": "Tower",
    "ნაციხარ": "Fortress ruins",
    "ციხ": "Fortress",
    "გალავან": "Enclosure wall",
    "საწნახელ": "Wine press",
    "მარან": "Wine cellar",
    "ქურ": "Furnace",
    "სახელოსნო": "Workshop",
    "ხიდი": "Bridge",
    "აბანო": "Baths",
    "ნაგებობ": "Structure",
    "ნანგრევ": "Ruins",
    "სალოცავ": "Shrine",
    "დარბაზ": "Hall",
    "კედელ": "Wall",
    "ქვევრ": "Qvevri",
    "კერამიკ": "Ceramics",
    "ხუროთმოძღვრ": "Architecture",
}
EPOCHS = {
    "paleo": ("პალეოლით", "მეზოლით"),
    "neo": ("ნეოლით", "ენეოლით", "ქალკოლით"),
    "bronze": ("ბრინჯაო",),
    "iron": ("რკინის ხანა",),
    "classical": ("ანტიკურ",),
    "medieval": ("შუა საუკუნე",),
    "modern": ("ახალი და უახლესი",),
}


def classify(period):
    return [k for k, words in EPOCHS.items() if any(w in period for w in words)] or [
        "unknown"
    ]


def roman(s):
    return (s or "").strip().translate(TRANSLIT).capitalize()


def match(full, short):
    value = full.strip()
    prefix = short.strip().rstrip("�").strip()
    if prefix == value:
        return 0
    if len(prefix.encode()) >= 249 and value.startswith(prefix):
        return 1
    raise ValueError(f"Field disagreement {value!r} vs {prefix!r}")


def main():
    files = [CACHE / "points.json", CACHE / "points.zip"]
    raw = json.loads(files[0].read_text())["features"]
    geo = {o["properties"]["ID"]: o for o in raw}
    records = []
    truncated = Counter()
    with shapefile.Reader(str(files[1]), encodingErrors="replace") as shapes:
        if len(geo) != shapes.numRecords or len(geo) != len(raw):
            raise ValueError("Inconsistent source counts")
        for sr in shapes.iterShapeRecords():
            s = sr.record
            if s is None or sr.shape is None or not sr.shape.points:
                raise ValueError("Missing Shapefile attributes or point")
            feature = geo.pop(s.ID)
            p = feature["properties"]
            if p["Country"] != "საქართველო" or "არქეოლოგიური" not in (
                p["Classification"] or ""
            ):
                continue
            for key in ["Name", "Period"]:
                truncated[key] += match(p[key], s[key])
            if (
                s.Region != p["Region"]
                or s.Accuracy != (p["Accuracy"] or "")
                or "არქეოლოგიური" not in s.Classific
            ):
                raise ValueError(f"Attribute disagreement {s.ID}")
            lon, lat = feature["geometry"]["coordinates"][0]
            for a, b in [sr.shape.points[0], (p["X"], p["Y"])]:
                if abs(a - lon) > 0.0001 or abs(b - lat) > 0.0001:
                    raise ValueError(f"Point disagreement {s.ID}")
            if not (39.9 < lon < 46.9 and 41 < lat < 43.7):
                raise ValueError(f"Out of extent {s.ID}")
            ka = p["Name"].strip()
            kind = next((v for k, v in TYPES.items() if k in ka), "Archaeological site")
            place = (p["Settlement"] or p["Municipality"] or "").strip()
            records.append(
                {
                    "id": str(s.ID),
                    "ka": ka,
                    "name": roman(ka),
                    "type": kind,
                    "place": place,
                    "locality": roman(place),
                    "region": REGIONS[p["Region"]],
                    "regionKa": p["Region"],
                    "lon": round(lon, 2),
                    "lat": round(lat, 2),
                    "precise": p["Accuracy"] == "სწორია",
                    "period": p["Period"],
                    "date": p["ExactDate"] or "",
                    "epochs": classify(p["Period"]),
                }
            )
    if geo or not records:
        raise ValueError("Incomplete registry")
    report = {
        "sha256": {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in files},
        "total": len(raw),
        "selected": len(records),
        "shortened": dict(truncated),
        "uncertain": sum(not p["precise"] for p in records),
        "epochs": dict(Counter(e for a in records for e in a["epochs"])),
    }
    Path("public/registry.json").write_text(
        json.dumps(records, ensure_ascii=False, separators=(",", ":"))
    )
    Path("data/checks.json").write_text(json.dumps(report, indent=2) + "\n")
    print(report)


if __name__ == "__main__":
    main()
