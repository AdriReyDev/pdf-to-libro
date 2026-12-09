from xml.sax.saxutils import escape
NAVY="#1f3a5f"; BLUE="#2b6cb0"; LBLUE="#e6eefa"; ORANGE="#dd6b20"; LORANGE="#fdf0e6"
GREEN="#2f855a"; LGREEN="#e7f5ec"; RED="#c53030"; LRED="#fdecec"; GRAY="#4a5568"; LGRAY="#edf0f4"
MGRAY="#a0aec0"; PURPLE="#6b46c1"; LPURPLE="#f0ebfb"; TEAL="#2c7a7b"; LTEAL="#e6f4f4"
FONT="Inter, DejaVu Sans, sans-serif"; MONO="DejaVu Sans Mono, monospace"
class SVG:
    def __init__(s, w, h): s.w, s.h, s.p = w, h, []
    def add(s, x): s.p.append(x)
    def render(s):
        d = "".join(f'<marker id="ah{c[1:]}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{c}"/></marker>' for c in (NAVY,BLUE,ORANGE,GREEN,RED,GRAY,PURPLE,TEAL,MGRAY))
        return f'<svg xmlns="http://www.w3.org/2000/svg" width="{s.w}" height="{s.h}" viewBox="0 0 {s.w} {s.h}" font-family="{FONT}"><defs>{d}</defs>' + "".join(s.p) + "</svg>"
    def text(s, x, y, t, size=12, anchor="middle", weight="normal", color=GRAY, mono=False, italic=False):
        f = f' font-family="{MONO}"' if mono else ""; it = ' font-style="italic"' if italic else ""
        L = t.split("\n")
        for i, l in enumerate(L):
            yy = y + (i - (len(L)-1)/2) * size * 1.25
            s.add(f'<text x="{x}" y="{yy:.1f}" font-size="{size}" text-anchor="{anchor}" dominant-baseline="central" font-weight="{weight}" fill="{color}"{f}{it}>{escape(l)}</text>')
    def rect(s, x, y, w, h, fill=LBLUE, stroke=BLUE, rx=8, sw=1.5, dash=None):
        d = f' stroke-dasharray="{dash}"' if dash else ""
        s.add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{d}/>')
    def box(s, x, y, w, h, label, fill=LBLUE, stroke=BLUE, color=NAVY, size=12, weight="600", rx=8, mono=False, dash=None):
        s.rect(x, y, w, h, fill, stroke, rx, 1.5, dash)
        if label: s.text(x+w/2, y+h/2, label, size, "middle", weight, color, mono)
    def circle(s, cx, cy, r, label="", fill=LBLUE, stroke=BLUE, color=NAVY, size=12):
        s.add(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}" stroke="{stroke}" stroke-width="1.5"/>')
        if label: s.text(cx, cy, label, size, "middle", "600", color)
    def line(s, x1, y1, x2, y2, color=GRAY, sw=1.6, dash=None, arrow=True, both=False):
        d = f' stroke-dasharray="{dash}"' if dash else ""
        m = (f' marker-end="url(#ah{color[1:]})"' if arrow else "") + (f' marker-start="url(#ah{color[1:]})"' if both else "")
        s.add(f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{color}" stroke-width="{sw}"{d}{m}/>')
    def path(s, d, color=GRAY, sw=1.6, dash=None, arrow=True):
        da = f' stroke-dasharray="{dash}"' if dash else ""; m = f' marker-end="url(#ah{color[1:]})"' if arrow else ""
        s.add(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{sw}"{da}{m}/>')
    def label(s, x, y, t, size=10.5, color=GRAY, mono=False):  # texto con fondo blanco sobre flechas
        L = t.split("\n"); w = max(map(len, L)) * size * (0.62 if mono else 0.55) + 8; h = len(L) * size * 1.25 + 4
        s.add(f'<rect x="{x-w/2:.1f}" y="{y-h/2:.1f}" width="{w:.1f}" height="{h:.1f}" rx="3" fill="white" opacity="0.92"/>')
        s.text(x, y, t, size, "middle", "normal", color, mono)
    def save(s, path): open(path, "w", encoding="utf-8").write(s.render())
