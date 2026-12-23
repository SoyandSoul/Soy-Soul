# Erzeugt die App-Icons: rotes Revier auf Karten-Dunkelblau.  python3 resources/make_icons.py
import os, cairocffi as c
B = os.path.join(os.path.dirname(os.path.abspath(__file__)), "android")
P = [(5, 7.5), (13, 4), (20, 9.5), (17, 18.5), (6.5, 19.5)]
def draw(n, scale, bg):
    s = c.ImageSurface(c.FORMAT_ARGB32, n, n); x = c.Context(s)
    if bg == "sq":
        r = n * .22; x.new_sub_path()
        for cx, cy, a in ((n - r, r, -1.5708), (n - r, n - r, 0), (r, n - r, 1.5708), (r, r, 3.14159)): x.arc(cx, cy, r, a, a + 1.5708)
        x.close_path()
    if bg == "ro": x.arc(n / 2, n / 2, n / 2, 0, 6.2832)
    if bg: x.set_source_rgb(20/255, 32/255, 46/255); x.fill_preserve(); x.clip()
    k = n * scale / 24; x.translate(n / 2 - 12.5 * k, n / 2 - 11.75 * k); x.scale(k, k)
    x.set_line_join(c.LINE_JOIN_ROUND); x.set_line_cap(c.LINE_CAP_ROUND)
    if bg is not None:
        x.set_source_rgba(1, 1, 1, .16); x.set_line_width(1.1)
        for a, b in (((-8, 13), (32, 9)), ((9, -8), (12.4, 32)), ((-8, 1), (32, 2.6)), ((23, -8), (21, 32))): x.move_to(*a); x.line_to(*b); x.stroke()
    for i, p in enumerate(P): (x.line_to if i else x.move_to)(*p)
    x.close_path(); x.set_source_rgb(232/255, 70/255, 46/255); x.fill_preserve(); x.set_source_rgb(1, 1, 1); x.set_line_width(1.7); x.stroke()
    return s
for d, m in (("mdpi", 1), ("hdpi", 1.5), ("xhdpi", 2), ("xxhdpi", 3), ("xxxhdpi", 4)):
    o = os.path.join(B, "mipmap-" + d); os.makedirs(o, exist_ok=True)
    draw(int(48 * m), .92, "sq").write_to_png(o + "/ic_launcher.png"); draw(int(48 * m), .8, "ro").write_to_png(o + "/ic_launcher_round.png"); draw(int(108 * m), .5, "").write_to_png(o + "/ic_launcher_foreground.png")
draw(512, .92, "sq").write_to_png(os.path.join(B, "..", "icon-512.png"))
