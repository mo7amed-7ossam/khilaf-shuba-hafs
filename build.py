"""template.html + the fonts + Tanzil's Hafs text -> index.html (one file). uv run --with fonttools --with brotli build.py"""
import base64, gzip, io, os
from fontTools.ttLib import TTFont
os.chdir(os.path.dirname(os.path.abspath(__file__)))
b64 = lambda b: base64.b64encode(b).decode()
def w(f):
    t = TTFont(f); t.flavor = "woff2"; b = io.BytesIO(); t.save(b); return b64(b.getvalue())
raw = open("hafs-tanzil.txt", "rb").read(); lines = [l for l in raw.decode().splitlines() if l[:1].isdigit()]
assert len(lines) == 6236 and b"tanzil.net" in raw   # whole and with its licence: the text may not be changed
for l in lines:
    n, a, t = l.split("|")
    if a == "1" and n not in ("1", "9"): assert [x for x in t.split(" ")[3] if "\u0621" <= x <= "\u064A" or x == "\u0671"] == list("ٱلرحيم"), l   # the page drops these four words
c = TTFont("AmiriQuran-Regular.ttf").getBestCmap()
marks = {*range(0x64B, 0x656), 0x640, 0x670, 0x671, 0x6DC, 0x6DF, 0x6E1, 0x6E2, 0x6E5, 0x6E6, 0x6E7, 0x6E8, 0x6EA, 0x6EB, 0x6EC, 0x6ED, 0x8F0, 0x8F1, 0x8F2, *(ord(x) for l in lines for x in l.split("|")[2])}
print("missing marks:", [hex(x) for x in sorted(marks) if x not in c])
s = open("template.html", encoding="utf-8").read()
for k, v in {"QURAN": w("AmiriQuran-Regular.ttf"), "AMIRI": w("Amiri-Regular.ttf"), "PLEX": w("IBMPlexSansArabic-Regular.ttf"), "PLEXB": w("IBMPlexSansArabic-SemiBold.ttf"), "HAFS": b64(gzip.compress(raw, 9, mtime=0))}.items():
    assert s.count("@@" + k + "@@") == 1, k; s = s.replace("@@" + k + "@@", v)
open("index.html", "w", encoding="utf-8", newline="\n").write(s); print(len(s) // 1024, "KB")
