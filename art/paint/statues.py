#!/usr/bin/env python3
"""What they think the god looks like: a statue for every way they have misremembered him.

Each stands on the same plinth as the shrine, once with candle, flowers and a bowl of grain
(frame 0) and once with none of them (frame 1). Run from anywhere; writes art/sprites/statue_*.klad.
"""
import subprocess
from pathlib import Path

ART = Path(__file__).resolve().parent.parent
W = 18
LEGEND = """a = stone-1
b = stone-2
c = stone-3
d = stone-4
l = god-3
w = god-4
u = god-2
f = lamp-1
F = lamp-2
p = cloth-3
P = cloth-2
g = grass-2
G = grass-4
y = grain-3
r = lava-2
R = lava-3
s = snow
k = ink
"""
TENDED = ['.F.dcccccccccbb.p.', '.f.dcyyyyyyycbb.Pp', 'gfgdcccccccccbbgGg', 'GggbbbbbbbbbbaaggG', '.GggggggggggggggG.']
BARE = ['...dcccccccccbb...', '...dcccbbbcccbb...', 'g.gdcccccccccbbg.g', 'GggbbbbbbbbbbaaggG', '.GggggggggggggggG.']

SHAPES = {
    'goat': """
............ab.b
...........ab.ab
...........bccb
..........dcccbb
..........dckccbb
..........dcccccb
.b........dccbba
.bb.....ddccbba
..dddddddcccbbd
..dccccccccccbb
..dccccccccccbb
..dcccccccccbba
..dcbbbbbbbbbba
..db.db...db.ba
..db.db...db.ba""",
    'heron': """
.........dcc
........dccccc
........dckcbaaaa
........dccb
.........dcb
..........dcb
.........ddcb
.....ddddcccb
...ddcccccccb
..dcccccccbba
...bbbccbbaa
.......ab
.......ab
.......ab
......aab""",
    'jar': """
.
.....dccccbb
......dccbb
......dcbba
.....dcccbba
....dcccccbba
...dcccccccbba
...dcccccccbba
...dluuluulbba
...duuluuluubba
...dcccccccbba
...dcccccccbba
....dcccccbba
.....dcccbba
.....bbbbbaa""",
    'owl': """
...d.........b
...dd.......bb
...dccccccccbb
..dclllccclllbb
..dclklccclklbb
..dclllcaclllbb
..dcccccaccccbb
..dccccccccccbb
..dcbcbcbcbcbba
..dccbcbcbcbbba
..dcbcbcbcbcbba
..dccbcbcbcbbba
...dccccccccba
....bbbbbbbba
....aa....aa""",
    'sheaf': """
...y.y..y..y.y
..y.yy.yyy.yy.y
..yy.yyyyyyy.yy
...yyydyyydyyy
....dccyccyccb
.....dccccccb
......dccccb
......uuuuuu
......dccccb
.....dccccccb
....dbdbdbdbba
....dbdbdbdbba
...dbdbdbdbdbba
...dbdbdbdbdbba
...bbbbbbbbbbaa""",
    'fish': """
.......dcb
......dcccb
.....dcccccb
.....dckcccb
.....dcccaab
....bdccccbb
...bbdcbcbbbb
..bbbdccccbbbb
...bbdcbcbbbb
....bdccccbb
.....dcbcbb
......dccb
.......cb
.....ddccbb
....dd.cb.bb""",
    'gran': """
......dcccb
.....dcccccb
.....dbbbbbb
.....dckckcb
.....dcccccb
....uuuccbuu
...uuuuuuuuuu..a
...uuuuuuuuuuu.a
...duuuuuuuubb.a
...dccuuuucbbcca
...dcccuuccbba.a
...dcccccccbba.a
..dccccccccbba.a
..dcccccccccbb.a
..bbbbbbbbbbaa.a""",
    'bear': """
...dcc......ccb
...dccc....cccb
....dccccccccb
...dccccccccccb
...dckccccckccb
...dcccddccccbb
...dccdkkdcccbb
....dccddcccbb
...dccccccccccb
..dcccccccccccbb
..dcbcccccccbcbb
..dcbcccccccbcbb
..dcbcccccccbcba
...dcccccccccba
...bbba...bbbaa""",
    'mountain': """
.......rRr
......drrrb
.....ddccbbb
.....dsccbsb
....dssccbbsa
....dccccbbba
...dccccccbbba
...dRRcccbRRba
..dccrRccbRrbba
..dccccccccbbba
..dcccccccccbbba
.dccccaaaabbbbba
.dcccccccccbbbbba
dccccccccccbbbbbba
bbbbbbbbbbbbbaaaaa""",
    'heads': """
...dccb...dccb
..dccccb.dccccb
..dckckb.dkckcb
..dccccb.dccccb
...dccb...dccb
....dccb.dccb
...uuuuuuuuuuu
..uuuuuuuuuuuuu
..dcuuuuuuuuucb
..dc.duuuuuub.cb
..dc.dccccccb.cb
.....dccccccb
.....dccbdccb
.....dccbdccb
.....bbbabbba""",
    'prophet': """
......dccb
.....dccccb
....dccccccb
....dcuuuucb
....dclwlkcb
....dclllddddb
....dculcccccccb
....dccccbbbbbb
....dccccccbb
...dccccccccbb
...dcccccccccbb
...dccccccccbba
...dccccccccbba
...dccccccccbba
...bbbbbbbbbaaa""",
}


def run(*args, text=None):
    subprocess.run(['klad', *args], input=text, text=True, check=True, stdout=subprocess.DEVNULL)


def main():
    lines = ['# bundle  frame  variant  sprite-name-in-the-game']
    for name, art in SHAPES.items():
        rows = [('' if r == '.' else r).ljust(W, '.') for r in art.strip('\n').split('\n')]
        assert len(rows) == 15 and all(len(r) == W for r in rows), (name, [len(r) for r in rows], len(rows))
        bundle = ART / 'sprites' / f'statue_{name}.klad'
        subprocess.run(['rm', '-rf', str(bundle)], check=True)
        run('new', str(bundle), '--pixel', f'{W}x20', '--frames', '2')
        run('palette', str(bundle), '--load', str(ART / 'palette.gpl'))
        run('add', str(bundle), 'cel', '--in', 'l1', 'frame=1')
        for frame, base in enumerate((TENDED, BARE)):
            assert all(len(r) == W for r in base)
            run('pixel', str(bundle), 'l1', '--frame', str(frame), '--grid', '-', text=LEGEND + '\n' + '\n'.join(rows + base) + '\n')
            lines.append(f"statue_{name} {frame} - statue_{name}{'_bare' if frame else ''}")
    (ART / 'manifest' / 'statues.txt').write_text('\n'.join(lines) + '\n')


main()
