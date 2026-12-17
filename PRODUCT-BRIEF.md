# Georgian Archaeological Universe

A museum visitor starts with a photographed object and asks **where was it found, and how do we know?** The explorer keeps the object, its site and the source within reach. A researcher can then check which other records from that period have usable locations.

## Show this in 60 seconds

1. Open [the explorer](public/explorer.html). Enlarge the bronze torso from Vani and locate its site. The [Fitzwilliam catalogue](https://golden-fleece.fitzmuseum.cam.ac.uk/objects/torso-of-a-youth) places the 1988 discovery on the central terrace. The map pin represents the site. The proposed second-century BCE date remains an estimate.
2. Switch to **Site registry**. Choose **Bronze Age** to get 488 records, then **Uncertain only** to keep 258. This is a separate query. The Vani sculpture is made of bronze and dates much later than the Bronze Age. Material and historical period need separate filters.
3. Reset. Choose #6150 from the record list. Switch to #6151 at the same rounded position and follow each agency link. Ask what evidence would justify merging them. Sharing a pin is insufficient.
4. Search #49968. The title mentions the Bronze Age. The Georgian period field also includes the Iron Age. Both filters should retrieve it. Open [the agency record](https://memkvidreoba.gov.ge/immovable-monument/49968) to check the original.

## What exists today

The combined explorer has three pictured examples and a separate register of sites. The [bilingual atlas](public/index.html) adds 33 profiles and a timeline. Use the running local atlas for navigation between pages. The [first offline map](public/universe.html) is a snapshot of the registry view before the object and shared-point controls were added.

The local [agency export](https://memkvidreoba.gov.ge/download-services) yielded 3,175 archaeology records across 2,165 rounded positions. Of these, 972 carry a location warning and 1,609 lack a classified period. Those groups can overlap. A total of 1,528 records share 518 positions. Place names in Latin script are transliterations. Periods can overlap. [deck.gl](https://deck.gl/examples) draws the terrain, selectable points and 7 km radius hexagons. Column heights represent record counts within the current filter. Survey coverage and cataloguing influence the pattern. It cannot establish the number of ancient inhabitants or trade routes.

## Which ideas earn a place?

| User problem | Mechanism to borrow | Decision and check |
| --- | --- | --- |
| A visitor loses the object while zooming | A museum catalogue keeps its accession number and caption beside the image | Keep the object visible when locating Vani. Ask a visitor to find the excavation context and cite it. |
| Two registry entries land on one point | [OpenRefine reconciliation](https://openrefine.org/docs/manual/reconciling) lets a person judge candidate matches | Keep the shared-point chooser. Next test a side-by-side comparison of Georgian names, periods, IDs and sources. Allow “unresolved”. |
| A translated report disagrees with a registry date | [GitHub change review](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/reviewing-proposed-changes-in-a-pull-request) shows differences before approval | Prototype one cited passage beside the old field. Require a human decision before any update. |
| A cluster looks significant | Compare the same [hexagon layer](https://deck.gl/docs/api-reference/aggregation-layers/hexagon-layer) with and without uncertain locations | Keep as an exploration aid. Defer route animations and inferred historical connections until independent evidence supports them. |

## Next experiment

The riskiest assumption is that curators frequently need to resolve ambiguous matches. Start with one curator and ten real difficult pairs, including distinct records at one point. Compare five pairs using existing tabs and five similarly difficult pairs using a side-by-side view. Give each method ten minutes. Record seconds per decision, supporting citations, false merges and unresolved cases against an expert key. Advance only if the comparison is faster with no extra false merges or missing citations. If the task is rare, keep the visitor experience and skip the review workflow. These are proposed criteria. No user trial has run.

Only add MongoDB once new reports need to be searched or reviewed across sessions. Preserve document, page, language, quotation and source URL per candidate. Start with place names, spatial filtering and period overlap. Test embeddings against that baseline on bilingual queries. A similarity score alone cannot identify a findspot. The current explorer reads a local snapshot and performs no ingestion or automatic matching.
