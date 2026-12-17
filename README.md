# Georgian Archaeological Universe

An interactive English and Georgian atlas of archaeological records and site histories. Run this command from the project root with Python 3.10 or later.

```sh
python3 -m http.server 4392 --bind 127.0.0.1 --directory public
```

Open [the Atlas](http://127.0.0.1:4392/). To use it without a server, run `python3 tools/offline.py` and open `Atlas.html`. The app uses local data, terrain, images and fonts. Following a source or credit link needs an internet connection. The separate Artefacts explorer link is available only in the served version.

## Photo constellation and Vani journey

The homepage opens the interactive photo constellation. Press Escape or close the constellation to return to the atlas. Select the sun to play the Vani journey, or open `#view=journey`.

The Atlas opens in English. Choose **ქა** for Georgian, or open a link ending in `#lang=ka`. The flight over Vani plays behind the gold ornament. Scroll, swipe or use the arrows to bring the stag closer, locate Vani on the map and see the sites grouped by period. Reverse the gesture to retrace the journey. Home and End jump to the beginning and the constellation. Choose **Explore in 3D** to rotate the universe with Vani selected. The brief ring of points around the photograph is a transition with no spatial meaning.

At **Hidden deer**, move the pointer over the ornament, tap the gold, or drag the lens. With keyboard focus on the magnifier, use the arrows to move and Enter to recenter. Escape or **Atlas** opens the full Atlas. Select the sun to replay. Links to a specific site, view or filter bypass the opening. Pause freezes the film and particles. Reduced motion starts with a still frame and instant navigation. The same still replaces unavailable video. Both the film and the still travel with the offline file.

The [Fitzwilliam Museum catalogue](https://golden-fleece.fitzmuseum.cam.ac.uk/objects/headdress/) identifies the ornament from Grave 24 at Vani as GNM 1-2005/1. [Adam Jones’s photograph](https://commons.wikimedia.org/wiki/File:Gold_Headdress_-_Pre-Christian_Era_-_Pre-Christian_Gold_Relic_-_Museum_of_Georgia_-_Tbilisi_-_Georgia_(18711160870).jpg) is included unchanged under [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/). The Atlas crops and magnifies it on screen. These detail views retain the same license. The separate artefact explorer uses its own photographs and credits.

## Exploring

- Use the bottom timeline to select or play through epochs. Try **49968** in search. Both the Bronze Age and Iron Age filters should retain it. Unassigned records are excluded from playback.
- Try **დმანისი** or **Dmanisi**. Select a profile and expand Sources. Click a photograph for its author and license.
- Drag the map to pan or the universe to rotate. Use the wheel or zoom buttons. With the canvas focused, use arrows, plus, minus or Home. Press / to search. Index provides a list of the same entries. Select the filter button to limit by region or collection.
- The URL retains the view, epoch, selected ID, language, region and collection. Text searches and camera movements are temporary.

## What the dots mean

The [National Agency for Cultural Heritage Preservation of Georgia](https://memkvidreoba.gov.ge/download-services) published 20,724 immovable heritage point records in the 17 December 2026 export. The atlas retains 3,175 with country საქართველო and classification containing არქეოლოგიური. These include parts of monuments and places with several entries. They are not a count of unique sites or portable finds.

[Checks](data/checks.json) records the source hashes and counts. We compared GeoJSON and Shapefile IDs, first point coordinates, region, accuracy, archaeological classification, name and structured period. The DBF shortens 435 period fields and 3 names. Their retained prefixes match and the atlas uses the full GeoJSON fields. These are consistency checks on one publisher. The public coordinates are rounded to hundredths of a degree. 972 entries lack an affirmative accuracy flag. Fainter dots mark this uncertainty. Use the map for study, not navigation.

[Early](data/early.json) and [later](data/later.json) profiles provide separately researched narratives with 78 citation entries across 33 places. Each has at least two publishers. [Related records](data/crosswalk.json) connect 24 profiles with agency entries by name and locality. A related monument can cover different phases. Some markers use nearby localities, including Didi Kldeisi for the Bedeni group, Tsalka for Trialeti, Sairkhe village and the Dighomi valley for Treli. Coordinates can differ between a profile and its registry entry.

Period names group overlapping regional conventions. The scale is categorical. Its labels show approximate dates, not a continuous clock. Paleolithic includes Mesolithic, Neolithic includes Chalcolithic. Site histories describe selected phases. Registry filters use the structured period only. 1,609 entries have no such period, even when other fields contain a date. All epochs colors an entry by its first group. Multiple periods can match one record. The original Georgian names, date strings and period labels are preserved. English names in the registry are transliterated. Broad English types are inferred from Georgian keywords. The sourced profiles have original English and Georgian summaries. Citation notes are in English.

The universe projects 3D points by epoch with offsets for region, type and deterministic spacing. Rotation changes the projection. Lines indicate a shared region and assigned epoch with the selection. Distance and lines do not establish historic contact, trade or cultural affinity.

## Data and checks

The checked-in snapshot runs as static HTML. To rebuild with the original inputs, install pyshp 2.3.1, NumPy, SciPy and Pillow. Use a disposable checkout for a new snapshot. The agency may rotate dated download URLs. Verify the date and hashes before replacing the reference files.

```sh
bash tools/fetch.sh 17.12.2026
python3 tools/registry.py
python3 tools/relief.py
python3 tools/combine.py
python3 tools/offline.py
python3 -m unittest -v
python3 browser_check.py
```

The browser checks use Python Playwright and installed Google Chrome, plus optional axe-core at `.cache/node_modules/axe-core/axe.min.js`. They serve only public files on a disposable loopback port and exercise the offline file when present. Source links are evidence references, not a guarantee of continued availability.

Relief uses [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) with [source attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md), including NASA SRTM, USGS, GMTED2010 and ETOPO1. The national outline uses [Natural Earth](https://www.naturalearthdata.com/). It gives geographic context only. Wikimedia Commons photographs are distributed with [individual credits and licenses](public/credits.json). DM Sans and EB Garamond use the SIL Open Font License included in public/assets.

## Across Georgia

Open [Across Georgia](public/across-georgia.html) and select Vani, Uplistsikhe or Dmanisi directly on the map. The flight uses sampled Mapzen elevation with vertical exaggeration. Scrub back to the constellation or pause to orbit the landscape. Each destination includes a photograph and links to its evidence. The page bundles its terrain, records and photographs for offline use. Opening linked sources requires a connection.
