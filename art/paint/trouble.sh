#!/usr/bin/env bash
# What comes with size: men with torches, fire in the thatch, and carts on the road out.
# (Blackened crops and snow on roofs are made from the other sprites when the game loads.)
set -euo pipefail
source "$(dirname "$0")/../lib.sh"

# Raiders are villagers in darker cloth.
b="$ART/sprites/villager.klad"
klad palette "$b" --new-variant raider >/dev/null 2>&1 || klad palette "$b" --variant raider >/dev/null
klad palette "$b" --recolour cloth-1 --to "#241d2a" >/dev/null
klad palette "$b" --recolour cloth-2 --to "#40353f" >/dev/null
klad palette "$b" --recolour cloth-3 --to "#65535a" >/dev/null
klad palette "$b" --variant base >/dev/null

new torch 5x12 2
TORCH='o = lava-1
r = lava-2
y = lava-3
w = lamp-2
b = wood-2
'
grid torch 0 <<GRID
$TORCH
..r..
.rr..
.ryr.
.ryr.
rywyr
.ryr.
..b..
..b..
..b..
..b..
..b..
..b..
GRID
grid torch 1 <<GRID
$TORCH
...r.
..rr.
.ryr.
.ryr.
rywyr
.ryr.
..b..
..b..
..b..
..b..
..b..
..b..
GRID

FLAME='o = lava-1
r = lava-2
y = lava-3
w = lamp-2
'
new flame 11x15 3
grid flame 0 <<GRID
$FLAME
.....o.....
.....oo....
....ooo....
....oroo...
...oorro.o.
...orrro.o.
.o.orryrooo
.oooryyrroo
ooorryyyrro
oorryyyyrro
orryywyyrro
orryywwyyro
orrywwwyyro
.orrywwyro.
..ooryyro..
GRID
grid flame 1 <<GRID
$FLAME
....o......
...oo......
...ooo.....
...oroo....
.o.orroo...
.o.orrroo..
ooorryrro.o
oorryyrrooo
oorryyyrroo
orryyyyyrro
orryywyyrro
oryywwyyrro
oryywwwyrro
.orywwyrro.
..oryyroo..
GRID
grid flame 2 <<GRID
$FLAME
......o....
.....oo....
.....oro...
....oorro..
....orrro..
o..oorrroo.
oo.orryrro.
oooorryyrro
oorryyyyrro
orryyyyyyro
orryywwyyro
oryywwwyrro
oryywwyyrro
.orywwyrro.
..ooryroo..
GRID

new cart 26x14
grid cart 0 <<'GRID'
k = ink
w = wood-3
W = wood-2
l = wood-4
t = thatch-3
T = thatch-2
c = cloth-2
C = cloth-3
g = grain-2

........tttt..............
......ttTTTTtt...CCC......
.....tTTTTTTTTt.CcccC.....
....ttTTTTTTTTttcccccgg...
..llllllllllllllllllllll..
..wwwwwwwwwwwwwwwwwwwwww..
..WWWWWWWWWWWWWWWWWWWWWWlll
....kkkk..........kkkk....
...kwwwwk........kwwwwk...
..kwwkkwwk......kwwkkwwk..
..kwkkkkwk......kwkkkkwk..
..kwwkkwwk......kwwkkwwk..
...kwwwwk........kwwwwk...
....kkkk..........kkkk....
GRID
