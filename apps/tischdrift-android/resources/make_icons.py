"""Erzeugt App-Icon und Startbild für Tischdrift: ein Driftauto von oben mit Reifenspuren auf grüner Schneidematte.
Einmal lokal ausführen, die PNGs werden eingecheckt:  python3 resources/make_icons.py   (braucht Pillow)"""
import math
from pathlib import Path
from PIL import Image, ImageDraw
GRUEN, GITTER, ORANGE, DUNKEL, CREME, SPUR = (0x1F, 0x6A, 0x5E, 255), (0xE2, 0xF4, 0xD6, 40), (0xFF, 0x6A, 0x3D, 255), (0x17, 0x1B, 0x20, 255), (0xFF, 0xF3, 0xDC, 255), (0x0E, 0x35, 0x2F, 255)
OUT, SS = Path(__file__).resolve().parent, 4


def motiv(px, breite):
    """Auto mit Spuren, mittig, auf durchsichtigem Grund. breite: Länge des Autos als Anteil der Fläche"""
    n = px * SS; im = Image.new('RGBA', (n, n), (0, 0, 0, 0)); d = ImageDraw.Draw(im); L = n * breite; w = math.radians(-38); cx, cy = n * .54, n * .46
    p = lambda x, y: (cx + (x * math.cos(w) - y * math.sin(w)) * L, cy + (x * math.sin(w) + y * math.cos(w)) * L)
    # Reifenspuren: zwei Bögen, die unter den Hinterrädern enden
    for s in (-1, 1):
        a = p(-.33, .2 * s); pts = []
        for i in range(41):
            t = i / 40; pts.append((a[0] - L * (.5 * t + .06 * t * t), a[1] + L * (.10 * t + .36 * t * t)))
        d.line(pts, fill=SPUR, width=round(L * .085), joint='curve')
        for q in (pts[0], pts[-1]): r = L * .0425; d.ellipse([q[0] - r, q[1] - r, q[0] + r, q[1] + r], fill=SPUR)

    def kasten(x0, y0, x1, y1, r, f):
        k = []
        for (ax, ay, st) in ((x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180), (x1 - r, y0 + r, 270)):
            for g in range(0, 91, 6): b = math.radians(st + g); k.append(p(ax + r * math.cos(b), ay + r * math.sin(b)))
        d.polygon(k, fill=f)
    for x in (-.29, .3):
        for s in (-1, 1): kasten(x - .1, .235 * s - .05, x + .1, .235 * s + .05, .025, DUNKEL)
    kasten(-.5, -.235, .5, .235, .13, ORANGE); kasten(-.5, -.075, .5, -.03, .01, CREME); kasten(-.5, .03, .5, .075, .01, CREME)
    kasten(-.27, -.185, .2, .185, .09, DUNKEL); kasten(-.17, -.165, .07, .165, .06, ORANGE); kasten(-.17, -.075, .07, -.03, .005, CREME); kasten(-.17, .03, .07, .075, .005, CREME)
    kasten(-.56, -.23, -.48, .23, .03, DUNKEL)
    for s in (-1, 1): kasten(.42, .155 * s - .045, .492, .155 * s + .045, .03, CREME)
    return im.resize((px, px), Image.LANCZOS)


def icon(px, rund=False, breite=.56, rand=1 / 48):
    n = px * SS; m = n * rand; maske = Image.new('L', (n, n), 0); d = ImageDraw.Draw(maske); b = [m, m, n - m - 1, n - m - 1]
    d.ellipse(b, fill=255) if rund else d.rounded_rectangle(b, radius=n * .22, fill=255)
    g = Image.new('RGBA', (n, n), GRUEN); q = Image.new('RGBA', (n, n), (0, 0, 0, 0)); z = ImageDraw.Draw(q)
    for i in range(1, 6): v = n * i / 6; z.line([v, 0, v, n], fill=GITTER, width=max(1, round(n * .006))); z.line([0, v, n, v], fill=GITTER, width=max(1, round(n * .006)))
    g = Image.alpha_composite(g, q); aus = Image.new('RGBA', (n, n), (0, 0, 0, 0)); aus.paste(g, (0, 0), maske); aus = aus.resize((px, px), Image.LANCZOS); r = Image.alpha_composite(aus, motiv(px, breite)); r.putalpha(maske.resize((px, px), Image.LANCZOS)); return r


def sichere(im, rel):
    p = OUT / rel; p.parent.mkdir(parents=True, exist_ok=True); im.save(p); print(rel, im.size)


sichere(icon(1024), 'icon-1024.png'); sichere(icon(512), 'android/drawable-nodpi/splash_icon.png')
for name, f in {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}.items():
    sichere(icon(round(48 * f)), f'android/mipmap-{name}/ic_launcher.png'); sichere(icon(round(48 * f), True, .5), f'android/mipmap-{name}/ic_launcher_round.png'); sichere(motiv(round(108 * f), .37), f'android/mipmap-{name}/ic_launcher_foreground.png')
