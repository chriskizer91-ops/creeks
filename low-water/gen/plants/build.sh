#!/bin/sh
# rebuilds everything: layout -> 3D leaves -> pictures -> plants -> far-level pictures -> plants with far level -> manifest
cd "$(dirname "$0")" && mkdir -p /tmp/plants && python3 layout.py && nice python3 tiles.py && nice python3 render_tiles.py 12 >/tmp/plants/r.log 2>&1 && python3 compose.py && python3 plants.py >/dev/null && python3 impostors.py && python3 plants.py --far && python3 manifest.py
