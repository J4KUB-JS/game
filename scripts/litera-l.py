"""Robi czcionkę z samymi literami ł i Ł: litera l z Titan One i grubsza kreska, żeby „łyk” nie czytał się jak „tyk”.
Uruchom: uv run --with fonttools --with brotli --with skia-pathops python scripts/litera-l.py
"""
import pathops
from fontTools import subset
from fontTools.pens.t2CharStringPen import T2CharStringPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

SRC = 'node_modules/@fontsource/titan-one/files/titan-one-%s-400-normal.woff2'
base, ext = TTFont(SRC % 'latin'), TTFont(SRC % 'latin-ext')
glyphs = base.getGlyphSet()

def build(letter, y0, y1, thick, reach, pad):
    """Kreska idzie w górę w prawo i wystaje z obu stron pnia o `reach`."""
    path = pathops.Path()
    glyphs[base.getBestCmap()[ord(letter)]].draw(path.getPen(glyphSet=glyphs))
    left, _, right, _ = path.bounds
    if letter == 'L':
        right = left + STEM
    a, b = left - reach, right + reach
    bar = path.getPen()
    bar.moveTo((a, y0)); bar.lineTo((a, y0 + thick)); bar.lineTo((b, y1 + thick)); bar.lineTo((b, y1)); bar.closePath()
    path.simplify(fix_winding=True)
    left, _, right, _ = path.bounds
    shift = pad - left
    moved = pathops.Path()
    path.draw(TransformPen(moved.getPen(), (1, 0, 0, 1, shift, 0)))
    return moved, round(right - left + 2 * pad)

upem = base['head'].unitsPerEm
probe = pathops.Path(); glyphs[base.getBestCmap()[ord('l')]].draw(probe.getPen(glyphSet=glyphs))
l0, _, l1, top = probe.bounds
STEM = l1 - l0
print('upem', upem, 'l', probe.bounds)
cmap = ext.getBestCmap()
options = subset.Options(); options.layout_features = []; options.name_IDs = [1, 2, 4, 6, 13, 14]; options.notdef_outline = True
sub = subset.Subsetter(options); sub.populate(unicodes=[0x141, 0x142]); sub.subset(ext)
for code, args in ((0x142, ('l', top * .24, top * .60, top * .17, STEM * .46, upem * .012)), (0x141, ('L', top * .30, top * .62, top * .17, STEM * .42, upem * .012))):
    path, width = build(*args)
    name = cmap[code]
    if 'glyf' in ext:
        pen = TTGlyphPen(None); path.draw(Cu2QuPen(pen, 1.0)); ext['glyf'][name] = pen.glyph()
    else:
        top_dict = ext['CFF '].cff.topDictIndex[0]
        pen = T2CharStringPen(width, None); path.draw(pen)
        top_dict.CharStrings[name] = pen.getCharString(top_dict.Private, top_dict.GlobalSubrs)
    ext['hmtx'][name] = (width, round(path.bounds[0]))
for record in ext['name'].names:
    if record.nameID in (1, 4): record.string = 'Gra L'
    if record.nameID == 6: record.string = 'GraL'
ext.flavor = 'woff2'
ext.save('src/client/czcionka/gra-l.woff2')
