#!/usr/bin/env bash
# The mountain's face: an eye in five states of interest and one of sleep, a mouth, and the marks that say somebody
# wants the god: a villager's, the mountain's own, and the small blue sign of an omen that is waiting.
set -euo pipefail
source "$(dirname "$0")/../lib.sh"

EYE='o = lava-1
r = lava-2
y = lava-3
k = ink
'
new eye 17x10 6
grid eye 0 <<GRID
$EYE
.................
.................
.................
.................
kkkkkkkk.........
kkkkkkkkkkkkkk...
.kkoooorrrroookk.
...kkkkooooookkkk
.......kkkkkkkk..
.................
GRID
grid eye 1 <<GRID
$EYE
.................
.................
kkkkkkkk.........
kkkkkkkkkkkkk....
kkkkkkkkkkkkkkkk.
korrrrrkkkkkkkkkk
.korryyyyyrrrrrok
..kkorryyyyrrrok.
....kkkooooookk..
........kkkkk....
GRID
grid eye 2 <<GRID
$EYE
kkkkk............
kkkkkkkkkk.......
kkorrkkkkkkkkk...
korryyrrkkkkkkkk.
korryyyyyyrrrkkkk
korryyyyyyyyrrrok
.korryyyyyyyrrrok
..kkorryyyyrrrok.
....kkkooooookk..
........kkkkk....
GRID
grid eye 3 <<GRID
$EYE
....kkkkkkkkk....
..kkkoooooookkk..
.kkorrrrrrrrrokk.
.korryyyyyyyrrrok
korryyyyyyyyyrrok
korryyyyyyyyyrrok
korryyyyyyyyyrrok
.korryyyyyyyrrok.
..kkorrrrrrrokk..
....kkkoooookk...
GRID
grid eye 4 <<GRID
$EYE
.................
kkkkkk...........
kkkkkkkkkkk......
kkorrrrkkkkkkkk..
korryyyyrrrrkkkkk
korryyyyyyyrrrrok
.kkkkoooorryyrrok
..kkkkkkkkkoorrok
...........kkkkk.
.................
GRID
grid eye 5 <<GRID
$EYE
.................
.................
.................
k...............k
kk.............kk
kkkk.........kkkk
.kkkkkk...kkkkkk.
...kkkkkkkkkkk...
......kkkkk......
.................
GRID
# What comes out of it when it sleeps.
new zed 7x7
grid zed <<GRID
w = snow

wwwwwww
wwwwwww
....ww.
...ww..
..ww...
wwwwwww
wwwwwww
GRID

MOUTH='o = lava-1
r = lava-2
y = lava-3
k = ink
'
new mouth 31x8 4
grid mouth 0 <<GRID
$MOUTH
...............................
...............................
...............................
kkkk.......kkkkkk..............
...kkkkkkkkk....kkkkkkk.....kkk
......................kkkkkkk..
...............................
...............................
GRID
grid mouth 1 <<GRID
$MOUTH
...............................
...............................
kkkk......kkkkkkkk.............
.kkokkkkkkkoorrrookkkkk.....kkk
..kkkookkkkorryyrrookkookkkkkk.
......kkkkkkkoooookkkkkkkkk....
............kkkkkkk............
...............................
GRID
grid mouth 2 <<GRID
$MOUTH
...............................
kkkk.....kkkkkkkkk.............
.kkrokkkkkkorrrrrokkkkk.....kkk
..korrrooorryyyyyrroorrokkkkokk
...kkorryyryyyyyyyyrryyrrrook..
....kkkoorrryyyyyyrrryroookk...
.......kkkkoorrrrroookkkkk.....
...........kkkkkkkkkk..........
GRID
grid mouth 3 <<GRID
$MOUTH
...............................
kk............................k
.kkk........................kkk
...kkkkk.......kkkk......kkkk..
......kkkkkkkkkkkkkkkkkkkkk....
...........kkkkk...............
...............................
...............................
GRID

new ask 9x13
grid ask 0 <<'GRID'
y = lamp-1
Y = lamp-2
k = ink

.kkkkkkk.
kYYYYYYyk
kYykkkyyk
kYykkkyyk
kYykkkyyk
kYyykyyyk
kYyykyyyk
kYyyyyyyk
kYyykyyyk
kyyyyyyyk
.kkkykkk.
...kyk...
....k....
GRID
new ask_hot 9x13
grid ask_hot 0 <<'GRID'
o = lava-1
r = lava-2
y = lava-3
k = ink

.kkkkkkk.
krrrrrrok
kryyyyrok
kryyyyrok
kryyyyrok
krryyrrok
krryyrrok
krrrrrrok
krryyrrok
koooooook
.kkkokkk.
...kok...
....k....
GRID
new rune 7x9
grid rune 0 <<'GRID'
u = god-2
l = god-3
w = god-4

...w...
..lul..
.lu.ul.
lu.w.ul
lu.w.ul
.lu.ul.
..lul..
...u...
...u...
GRID
