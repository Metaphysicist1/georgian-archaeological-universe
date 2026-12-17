#!/bin/bash
set -eu
mkdir -p .cache
cd .cache
base=https://memkvidreoba.gov.ge/downloads/PS.ImmovableMonumentObjectP
file=$base/PS.ImmovableMonumentObjectP_${1:-17.12.2026}
get() { curl --max-time 240 -fLsS --retry 2 "$1" -o "$2.part" && mv "$2.part" "$2"; }
get "$file.geojson" points.json &
a=$!
get "${file}_Shapefile.zip" points.zip &
b=$!
get "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson" world.json &
c=$!
export -f get
seq 154 163 | xargs -P 4 -I {} bash -ec 'for y in {91..98}; do get https://s3.amazonaws.com/elevation-tiles-prod/terrarium/8/{}/$y.png {}-$y.png; done'
wait "$a"
wait "$b"
wait "$c"
