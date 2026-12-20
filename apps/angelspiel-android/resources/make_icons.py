"""Erzeugt App-Icon und Splash-Bild für die Angelspiel-App (wie das Favicon des Spiels:
orange abgerundetes Quadrat #ff6a3d mit weißem Fisch).

Einmal lokal ausführen, die PNGs werden eingecheckt (der GitHub-Build braucht kein Python):
    python3 resources/make_icons.py        (im Ordner apps/angelspiel-android, braucht Pillow)

Ergebnis:
    resources/icon-1024.png                       Haupt-Icon (z. B. für Readme/Store)
    resources/android/mipmap-*/ic_launcher.png         klassisches Icon (abgerundetes Quadrat)
    resources/android/mipmap-*/ic_launcher_round.png   rundes Icon
    resources/android/mipmap-*/ic_launcher_foreground.png  Vordergrund fürs adaptive Icon (weißer Fisch, transparent)
    resources/android/drawable-nodpi/splash_icon.png   Icon für den Startbildschirm
"""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw

ORANGE = (0xFF, 0x6A, 0x3D, 255)
WHITE = (255, 255, 255, 255)
SS = 4  # Supersampling für glatte Kanten

OUT = Path(__file__).resolve().parent
DENSITIES = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}


def bezier(p0, p1, p2, p3, n=48):
    pts = []
    for i in range(n + 1):
        t = i / n
        u = 1 - t
        x = u ** 3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t ** 3 * p3[0]
        y = u ** 3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t ** 3 * p3[1]
        pts.append((x, y))
    return pts


def fish_layer(size, cx, cy, width):
    """Weißer Fisch (Form aus dem Favicon) als Maske, mit ausgestanztem Auge.
    Favicon-Koordinaten: Körper x 20..44, Schwanz bis x 52, Mitte y 34 -> Breite 32."""
    s = width / 32.0
    ox, oy = cx - 36 * s, cy - 34 * s  # Favicon-Mitte (36, 34) auf (cx, cy)
    P = lambda x, y: ((ox + x * s) * SS, (oy + y * s) * SS)
    body = bezier(P(20, 34), P(26, 25), P(38, 25), P(44, 34)) + bezier(P(44, 34), P(38, 43), P(26, 43), P(20, 34))[1:]
    tail = [P(43, 34), P(52, 28), P(52, 40)]
    m = Image.new('L', (size * SS, size * SS), 0)
    d = ImageDraw.Draw(m)
    d.polygon(body, fill=255)
    d.polygon(tail, fill=255)
    ex, ey = P(26.6, 32.4)
    r = 1.7 * s * SS
    d.ellipse([ex - r, ey - r, ex + r, ey + r], fill=0)
    return m


def downsample(img, size):
    return img.resize((size, size), Image.LANCZOS)


def rounded_icon(size, radius_frac=14 / 64, margin=0.0, round_shape=False, fish_frac=0.62):
    """Orange Fläche (abgerundetes Quadrat oder Kreis) mit weißem Fisch."""
    big = size * SS
    img = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    bg = Image.new('L', (big, big), 0)
    d = ImageDraw.Draw(bg)
    m = margin * big
    box = [m, m, big - m - 1, big - m - 1]
    if round_shape:
        d.ellipse(box, fill=255)
    else:
        d.rounded_rectangle(box, radius=radius_frac * (big - 2 * m), fill=255)
    img.paste(Image.new('RGBA', (big, big), ORANGE), (0, 0), bg)
    inner = size * (1 - 2 * margin)
    fish = fish_layer(size, size / 2, size / 2, inner * fish_frac)
    fish = ImageChops.multiply(fish, bg)
    img.paste(Image.new('RGBA', (big, big), WHITE), (0, 0), fish)
    return downsample(img, size)


def adaptive_foreground(size):
    """108-dp-Fläche, sichtbar ist die Mitte (72 dp), sichere Zone Kreis 66 dp.
    Fisch 44 dp breit -> passt locker in die sichere Zone."""
    big = size * SS
    img = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    fish = fish_layer(size, size / 2, size / 2, size * 44 / 108)
    img.paste(Image.new('RGBA', (big, big), WHITE), (0, 0), fish)
    return downsample(img, size)


def save(img, rel):
    p = OUT / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    img.save(p, optimize=True)
    print(rel, img.size)


save(rounded_icon(1024), 'icon-1024.png')
for name, f in DENSITIES.items():
    save(rounded_icon(round(48 * f), margin=1 / 48), f'android/mipmap-{name}/ic_launcher.png')
    save(rounded_icon(round(48 * f), margin=1 / 48, round_shape=True, fish_frac=0.6), f'android/mipmap-{name}/ic_launcher_round.png')
    save(adaptive_foreground(round(108 * f)), f'android/mipmap-{name}/ic_launcher_foreground.png')
save(rounded_icon(512), 'android/drawable-nodpi/splash_icon.png')
