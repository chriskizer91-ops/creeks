#!/bin/sh
# Rebuilds the land, water, planting and packs from nothing (about 15 minutes on 2 cores). Run from gen/.
set -e; mkdir -p /tmp/w; CC="gcc -O3 -march=native -ffast-math -w"
$CC -o /tmp/w/world world.c -lm; $CC -o /tmp/w/rocks rocks.c -lm; $CC -o /tmp/w/bridge bridge.c -lm; $CC -o /tmp/w/sim sim.c -lm; $CC -fopenmp -o /tmp/w/ao ao.c -lm; $CC -shared -fPIC -o /tmp/w/pick.so pick.c -lm
python3 maps.py; FAR=1 python3 maps.py; python3 far.py; /tmp/w/world mesh; /tmp/w/world floor; /tmp/w/rocks; /tmp/w/bridge; python3 place.py
(ulimit -s unlimited; /tmp/w/sim .16 2000)      # lets the creek run until it settles
python3 setpiece.py; : > /tmp/w/crowns.f32; /tmp/w/ao land; python3 mats.py; python3 watermesh.py; python3 stones.py; python3 scatter.py; /tmp/w/ao land; python3 mats.py; python3 watermesh.py; python3 stones.py; node bake.mjs land 640000
python3 packveg.py trees plants; python3 animpack.py; python3 findpack.py; cd .. && python3 build.py
