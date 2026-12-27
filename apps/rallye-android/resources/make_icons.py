"""Erzeugt App-Icon und Startbild für Nordschotter: Rallyeauto von vorn mit vier Lampen vor Fichten und Sonne.
Einmal lokal ausführen, die PNGs werden eingecheckt:  python3 resources/make_icons.py   (braucht Pillow)"""
from pathlib import Path
from PIL import Image, ImageDraw
OUT, SS = Path(__file__).resolve().parent, 4
def grund(n):
    im = Image.new('RGBA', (n, n)); d = ImageDraw.Draw(im); a, b = (0xF6, 0xD9, 0xA4), (0x5E, 0x9A, 0x9C)
    for y in range(n): t = min(1, y / n * 1.25); d.line([0, y, n, y], fill=tuple(round(b[i] + (a[i] - b[i]) * t) for i in range(3)) + (255,))
    d.ellipse([n * .56, n * .16, n * .80, n * .40], fill=(0xFF, 0xF1, 0xCF, 255))
    for reihe, (f, h, y, s) in enumerate([((0x7F, 0xA8, 0x9C, 255), .34, .62, .125), ((0x3C, 0x6E, 0x62, 255), .40, .72, .17), ((0x1F, 0x4A, 0x45, 255), .46, .82, .24)]):
        x = -.05 - reihe * .04; k = 0
        while x < 1.1:
            g = h * (.8 + .3 * ((k * 7 + reihe * 3) % 5) / 4)
            for l in range(4): w = s * (.62 - l * .13); t0 = y - g * (.24 * l); d.polygon([(n * (x - w), n * t0), (n * (x + w), n * t0), (n * x, n * (t0 - g * .42))], fill=f)
            d.rectangle([n * (x - .008), n * (y - .01), n * (x + .008), n], fill=f); x += s * .92; k += 1
    d.rectangle([0, n * .80, n, n], fill=(0xC9, 0x9B, 0x6E, 255)); return im
def motiv(px, breite):
    n = px * SS; im = Image.new('RGBA', (n, n), (0, 0, 0, 0)); d = ImageDraw.Draw(im); L = n * breite; cx, cy = n / 2, n * .54; P = lambda x, y: (cx + x * L, cy + y * L)
    poly = lambda pts, f: d.polygon([P(*p) for p in pts], fill=f); rect = lambda x0, y0, x1, y1, f, r=.0: d.rounded_rectangle([*P(x0, y0), *P(x1, y1)], radius=r * L, fill=f); C, R, G, D, S = (0xF6, 0xEE, 0xDB, 255), (0xD8, 0x4E, 0x30, 255), (0xF2, 0xB8, 0x4B, 255), (0x16, 0x1F, 0x22, 255), (0x23, 0x3A, 0x42, 255)
    for s in (-1, 1): rect(*sorted((s * .47, s * .31)), .20, .20, .20, D) if False else d.rounded_rectangle([*P(min(s * .47, s * .30), .12), *P(max(s * .47, s * .30), .40)], radius=.05 * L, fill=D)
    poly([(-.29, -.36), (.29, -.36), (.40, -.08), (-.40, -.08)], C); poly([(-.25, -.325), (.25, -.325), (.345, -.10), (-.345, -.10)], S); poly([(-.12, -.40), (.12, -.40), (.12, -.355), (-.12, -.355)], R)
    poly([(-.41, -.09), (.41, -.09), (.48, .06), (-.48, .06)], C); poly([(-.12, -.09), (.12, -.09), (.145, .06), (-.145, .06)], R); poly([(-.165, -.09), (-.12, -.09), (-.145, .06), (-.20, .06)], G); poly([(.165, -.09), (.12, -.09), (.145, .06), (.20, .06)], G)
    rect(-.49, .05, .49, .30, C, .03); rect(-.44, .075, .44, .165, D, .015); rect(-.49, .235, .49, .33, D, .025); rect(-.47, .30, .47, .345, R, .02)
    for s in (-1, 1): d.rounded_rectangle([*P(min(s * .44, s * .31), .075), *P(max(s * .44, s * .31), .165)], radius=.01 * L, fill=(0xFF, 0xF4, 0xD2, 255)); d.rounded_rectangle([*P(min(s * .56, s * .44), -.17), *P(max(s * .56, s * .44), -.09)], radius=.02 * L, fill=C)
    for x, r in ((-.27, .075), (-.095, .085), (.095, .085), (.27, .075)):
        for q, f in ((r, D), (r * .84, (0xFF, 0xF4, 0xD2, 255)), (r * .45, (0xFF, 0xFF, 0xF6, 255))): d.ellipse([*P(x - q, .19 - q), *P(x + q, .19 + q)], fill=f)
    return im.resize((px, px), Image.LANCZOS)
def icon(px, rund=False, breite=.66, rand=1 / 48):
    n = px * SS; m = n * rand; maske = Image.new('L', (n, n), 0); d = ImageDraw.Draw(maske); b = [m, m, n - m - 1, n - m - 1]; d.ellipse(b, fill=255) if rund else d.rounded_rectangle(b, radius=n * .22, fill=255)
    r = Image.alpha_composite(grund(n).resize((px, px), Image.LANCZOS), motiv(px, breite)); r.putalpha(maske.resize((px, px), Image.LANCZOS)); return r
def sichere(im, rel): p = OUT / rel; p.parent.mkdir(parents=True, exist_ok=True); im.save(p); print(rel, im.size)
def voll(px): n = px * SS; return Image.alpha_composite(grund(n).resize((px, px), Image.LANCZOS), motiv(px, .44))
sichere(icon(1024), 'icon-1024.png'); sichere(icon(512), 'android/drawable-nodpi/splash_icon.png')
for name, f in {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}.items():
    sichere(icon(round(48 * f)), f'android/mipmap-{name}/ic_launcher.png'); sichere(icon(round(48 * f), True, .58), f'android/mipmap-{name}/ic_launcher_round.png'); sichere(voll(round(108 * f)), f'android/mipmap-{name}/ic_launcher_foreground.png')
