#!/usr/bin/env python3
"""Draw the boards for thonly.net's walkable world, and canvas.json. Never hand-edit the output.

    python3 build-boards.py

One layout, two looks: the phone is painterly (displaced edges, brush dabs), the desktop is smoother
(reflections, finer light). The scene is the same function, so the two can be compared honestly.
"""
import hashlib, io, json, os, random
from brand import tok

HERE = os.path.dirname(os.path.abspath(__file__))
LOGO = os.path.join(HERE, "brand", "th-logo.svg")   # the THonly logo, vendored from the brand layer
TH = io.open(LOGO, encoding="utf-8").read().strip()

# ---------------------------------------------------------------- words
W = {
 "en": dict(brand="THonly™ Worlds", other="ខ្មែរ", chip="Imagined", title="An imagined world on Indra’s Net",
    sub="Walk through one person’s world of thanks.", tour="Show me around", walk="Walk on my own",
    hint="Drag to look. Tap the ground to walk.", sound="Sound off", sala="A village sala",
    salanote="Thank you to the village that built a room with no walls and charged no one.",
    read="You can read here. Only someone there in person can write.", close="Close",
    rise="Places in this world", tonle="The Tonlé Sap", river="Renowned as the river that reverses",
    tonlenote="Thank you for turning back every year.", down="Go down", back="Back to the pond", tap="A thing is near. Walk up to read it.", hintw="Drag to look. Walk with W A S D or the arrow keys.",
    dnote="Draft note, not yet approved", kmd="",
    about="This is a walk through a pond at night, a picture from an essay by Thon Ly. Along the way are things he is thankful for, each with a short note.",
    nod="Your device can’t draw the world here. You can still read the essay it comes from.",
    essay="Read The Pond at Night", idea="This shows an idea. It is not an app you can use yet."),
 "km": dict(brand="THonly™ Worlds", other="English", chip="ការស្រមៃ", title="ពិភពស្រមៃមួយ លើបណ្ដាញព្រះឥន្ទ្រ",
    sub="ដើរកាត់ពិភពនៃការអរគុណ របស់មនុស្សម្នាក់។", tour="នាំខ្ញុំដើរមើល", walk="ដើរដោយខ្លួនឯង",
    hint="អូសដើម្បីមើល។ ចុចលើដី ដើម្បីដើរ។", sound="សំឡេងបិទ", sala="សាលាក្នុងភូមិ",
    salanote="អរគុណដល់ភូមិ ដែលបានសង់សាលាគ្មានជញ្ជាំង ហើយមិនដែលយកលុយពីនរណាឡើយ។",
    read="អ្នកអាចអាននៅទីនេះ។ មានតែអ្នកដែលនៅទីនោះផ្ទាល់ ទើបអាចសរសេរបាន។", close="បិទ",
    rise="ទីកន្លែងក្នុងពិភពនេះ", tonle="ទន្លេសាប", river="ល្បីថាជាទន្លេដែលហូរត្រឡប់",
    tonlenote="អរគុណដែលបានហូរត្រឡប់វិញរៀងរាល់ឆ្នាំ។", down="ចុះទៅ", back="ត្រឡប់ទៅស្រះ", tap="មានអ្វីមួយនៅជិត។ ដើរទៅជិត ដើម្បីអាន។", hintw="អូសដើម្បីមើល។ ដើរដោយគ្រាប់ចុច W A S D ឬគ្រាប់ព្រួញ។",
    dnote="សារព្រាង មិនទាន់អនុម័ត", kmd="ភាសាខ្មែរព្រាង",
    about="នេះជាការដើរកាត់ស្រះមួយនៅពេលយប់ ជារូបភាពមួយពីអត្ថបទរបស់ Thon Ly។ តាមផ្លូវ មានអ្វីៗដែលគាត់ដឹងគុណ ហើយមួយៗមានសារខ្លីមួយ។",
    nod="ឧបករណ៍របស់អ្នកមិនអាចបង្ហាញពិភពនេះបានទេ។ អ្នកនៅតែអាចអានអត្ថបទដើមបាន។",
    essay="អាន The Pond at Night (ជាភាសាអង់គ្លេស)", idea="នេះបង្ហាញពីគំនិតមួយ។ វាមិនទាន់ជាកម្មវិធីដែលអ្នកអាចប្រើបានទេ។"),
}
# ---------------------------------------------------------------- drawing
def E(cx, cy, rx, ry, fill, op=1, extra=""):
    return '<ellipse cx="%.1f" cy="%.1f" rx="%.1f" ry="%.1f" fill="%s" opacity="%.2f" %s></ellipse>' % (cx, cy, rx, ry, fill, op, extra)
def P(d, fill="none", stroke="none", sw=0, op=1, extra=""):
    return '<path d="%s" fill="%s" stroke="%s" stroke-width="%.1f" opacity="%.2f" stroke-linecap="round" stroke-linejoin="round" %s></path>' % (d, fill, stroke, sw, op, extra)

def defs(p):
    g = lambda i, a, b, c=None: '<linearGradient id="%s%s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="%s"/>%s<stop offset="1" stop-color="%s"/></linearGradient>' % (p, i, a, '<stop offset=".62" stop-color="%s"/>' % b if c else "", c or b)
    r = lambda i, col: '<radialGradient id="%s%s"><stop offset="0" stop-color="%s" stop-opacity=".9"/><stop offset=".45" stop-color="%s" stop-opacity=".3"/><stop offset="1" stop-color="%s" stop-opacity="0"/></radialGradient>' % (p, i, col, col, col)
    return ('<defs>' + g("sky", "#070b22", "#152254", "#3b4f86") + g("water", "#223766", "#10204a", "#060c24")
            + r("moon", "#fbf3d2") + r("warm", "#ffc46b") + r("teal", "#4fd1c5") + r("violet", "#9d8cff") + r("dusk", "#040817")
            + '<filter id="%sbrush" x="-5%%" y="-5%%" width="110%%" height="110%%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="7" xChannelSelector="R" yChannelSelector="G"/></filter></defs>' % p)

def palm(x, y, h, col="#0a1030"):
    s = P("M%.1f %.1f q%.1f %.1f %.1f %.1f" % (x, y, h*.05, -h*.5, h*.02, -h), stroke=col, sw=h*.055)
    tx, ty = x + h*.02, y - h
    for dx, dy in ((-.34, .02), (-.3, -.17), (-.13, -.3), (.08, -.31), (.27, -.2), (.34, .0), (-.2, .15), (.22, .14)):
        s += P("M%.1f %.1f q%.1f %.1f %.1f %.1f" % (tx, ty, dx*h*.55, dy*h*.9-h*.08, dx*h, dy*h), stroke=col, sw=h*.045)
    return s + E(tx, ty, h*.07, h*.07, col)

def sala(x, y, s, glow=True, p=""):
    """An open hall with a tiered roof, standing at the water: s is its width."""
    o = []
    if glow: o.append(E(x, y - s*.16, s*.95, s*.55, "url(#%swarm)" % p, .75))
    o.append(P("M%.1f %.1f h%.1f v%.1f h%.1f z" % (x - s*.5, y, s, s*.07, -s), "#2a2350"))
    o.append(P("M%.1f %.1f h%.1f v%.1f h%.1f z" % (x - s*.4, y - s*.3, s*.8, s*.3, -s*.8), "#ffd48a", op=.92))
    for k in (-.4, -.2, 0, .2, .4):
        o.append(P("M%.1f %.1f v%.1f" % (x + s*k, y - s*.3, s*.3), stroke="#4a3568", sw=s*.028))
    def roof(w, top, base, col):
        return P("M%.1f %.1f q%.1f %.1f %.1f %.1f L%.1f %.1f q%.1f %.1f %.1f %.1f z" % (
            x - w/2 - s*.06, base - s*.025, s*.12, s*.02, s*.19, -(base-top), x + w/2 - s*.13, top,
            s*.07, (base-top) + s*.02, s*.19, base - top - s*.025), col)
    o.append(roof(s*.96, y - s*.44, y - s*.29, "#3a2a5e"))
    o.append(roof(s*.66, y - s*.57, y - s*.43, "#4b3470"))
    o.append(roof(s*.36, y - s*.68, y - s*.56, "#5d4083"))
    o.append(P("M%.1f %.1f v%.1f" % (x, y - s*.68, -s*.13), stroke="#e9c27a", sw=s*.018))
    return "".join(o)

def lotus(x, y, r, bloom=True, under=False):
    o = []
    op = .35 if under else 1
    o.append(P("M%.1f %.1f a%.1f %.1f 0 1 0 %.1f %.1f L%.1f %.1f z" % (x + r*1.5, y + r*.1, r*1.6, r*.55, -r*.45, -r*.38, x, y + r*.05), "#1f6f66", op=op))
    if bloom and not under:
        for dx, h, col in ((-.85, .75, "#e78fb5"), (.85, .75, "#e78fb5"), (-.45, 1.05, "#f4aecb"), (.45, 1.05, "#f4aecb"), (0, 1.3, "#ffd3e4")):
            o.append(P("M%.1f %.1f q%.1f %.1f %.1f %.1f q%.1f %.1f %.1f %.1f z" % (
                x - r*.2, y, dx*r*.9 - r*.25, -h*r*.55, dx*r + r*.2, -h*r, r*.45, h*r*.5, -dx*r + r*.0, h*r), col))
        o.append(E(x, y - r*.18, r*.22, r*.13, "#ffd97a"))
    return "".join(o)

def dabs(rng, n, x0, x1, y0, y1, cols, rx, ry, op):
    return "".join(E(rng.uniform(x0, x1), rng.uniform(y0, y1), rng.uniform(*rx), rng.uniform(*ry), rng.choice(cols), rng.uniform(*op)) for _ in range(n))

def village_sala(x, y, s, p, glow=True):
    """A rest house with no walls: floor, posts, a plain roof, a lamp. The pond shows through it."""
    o = [E(x, y - s*.28, s*.6, s*.34, "url(#%swarm)" % p, .55)] if glow else []
    for k in (-.42, -.22, .22, .42): o.append(P("M%.1f %.1f v%.1f" % (x + s*k, y, -s*.1), stroke="#3b2a2c", sw=s*.035))
    for k in (-.3, .3): o.append(P("M%.1f %.1f v%.1f" % (x + s*k, y - s*.13, -s*.3), stroke="#5b4038", sw=s*.018))
    o.append(P("M%.1f %.1f h%.1f v%.1f h%.1f z" % (x - s*.48, y - s*.13, s*.96, s*.045, -s*.96), "#8a5f43"))
    for k in (-.43, -.15, .15, .43): o.append(P("M%.1f %.1f v%.1f" % (x + s*k, y - s*.13, -s*.32), stroke="#8a5f43", sw=s*.028))
    o.append(P("M%.1f %.1f L%.1f %.1f H%.1f L%.1f %.1f z" % (x - s*.58, y - s*.43, x - s*.3, y - s*.68, x + s*.3, x + s*.58, y - s*.43), "#7c4a3a"))
    o.append(P("M%.1f %.1f H%.1f" % (x - s*.3, y - s*.68, x + s*.3), stroke="#b27a52", sw=s*.022))
    for k in (-.34, -.17, 0, .17, .34): o.append(P("M%.1f %.1f L%.1f %.1f" % (x + s*k*.82, y - s*.67, x + s*k*1.5, y - s*.445), stroke="#66392f", sw=s*.01, op=.8))
    o.append(P("M%.1f %.1f v%.1f" % (x, y - s*.43, s*.08), stroke="#c99a5b", sw=s*.008))
    o.append(E(x, y - s*.33, s*.07, s*.07, "url(#%swarm)" % p, 1) + E(x, y - s*.33, s*.022, s*.03, "#ffe3ab"))
    o.append(E(x + s*.3, y - s*.17, s*.045, s*.055, "#a4553a") + E(x + s*.3, y - s*.22, s*.026, s*.01, "#c97755"))
    return "".join(o)

def mud(x0, y0, w0, x1, y1, w1, rng):
    """The causeway the visitor stands on: from the feet (x1, y1) to the sala (x0, y0)."""
    mid = (x0 + x1) / 2 + (x1 - x0) * .2
    d = "M%.1f %.1f Q%.1f %.1f %.1f %.1f H%.1f Q%.1f %.1f %.1f %.1f z" % (x1 - w1/2, y1, mid - w1*.22, (y0+y1)/2, x0 - w0/2, y0, x0 + w0/2, mid + w1*.22, (y0+y1)/2, x1 + w1/2, y1)
    o = [P(d, "#4b3540"), P(d, stroke="#7a5a52", sw=2, op=.6)]
    for i in range(70):
        t = rng.random() ** .7
        cx, half = x0 + (x1 - x0)*t, (w0 + (w1 - w0)*t*t) / 2
        o.append(E(cx + rng.uniform(-.6, .6)*half, y0 + (y1 - y0)*t, 2 + 9*t, 1 + 2.4*t, rng.choice(("#6a4b4c", "#3a2934", "#8a6a55")), rng.uniform(.3, .7)))
    return "".join(o)

def shade_tree(x, y, h, p):
    o = [E(x, y, h*.34, h*.06, "#3a2934"), P("M%.1f %.1f v%.1f M%.1f %.1f l%.1f %.1f M%.1f %.1f l%.1f %.1f" % (x, y, -h*.55, x, y - h*.38, -h*.17, -h*.2, x, y - h*.42, h*.18, -h*.19), stroke="#6d4633", sw=h*.055)]
    for dx, dy, r, c in ((-.2, -.62, .2, "#1f6b4c"), (.22, -.64, .21, "#24795a"), (0, -.76, .28, "#2f8a63"), (-.08, -.66, .18, "#3a9a6e")):
        o.append(E(x + h*dx, y + h*dy, h*r, h*r*.68, c))
    return "".join(o)

def rice(x, y, s, p):
    return (E(x, y - s*.1, s*1.3, s*.9, "url(#%swarm)" % p, .6) + E(x, y + s*.22, s*.95, s*.2, "#8a6a3f") + E(x, y - s*.2, s*.5, s*.24, "#fffdf6")
            + P("M%.1f %.1f H%.1f Q%.1f %.1f %.1f %.1f Q%.1f %.1f %.1f %.1f z" % (x - s*.6, y - s*.18, x + s*.6, x + s*.5, y + s*.28, x, y + s*.3, x - s*.5, y + s*.28, x - s*.6, y - s*.18), "#3f7fbf"))

def pond(w, h, look, p, near=False, lots=None):
    """The one world. look = painterly | smooth. near = standing close to the village sala."""
    rng = random.Random(11)
    tall = h > w
    hz = h * ((.4 if near else .42) if tall else .5)
    paint = look == "painterly"
    u = min(w, h)
    sky, far, water, front = [], [], [], []
    sky.append('<rect width="%d" height="%d" fill="url(#%ssky)"></rect>' % (w, int(hz) + 2, p))
    sky.append(E(w*.28, hz*.55, w*.55, hz*.3, "url(#%steal)" % p, .34))
    sky.append(E(w*.72, hz*.72, w*.6, hz*.32, "url(#%sviolet)" % p, .4))
    if paint: sky.append(dabs(rng, 60, 0, w, hz*.28, hz*.9, ["#4fb7b0", "#8a7ae6", "#3f5aa8"], (14, 42), (2, 5), (.07, .18)))
    sky.append(dabs(rng, 80, 0, w, 0, hz*.75, ["#fff6da", "#cfe0ff"], (.5, 1.6), (.5, 1.6), (.35, .95)))
    mx, my, mr = w*.83, hz*(.36 if tall else .26), u*.05
    sky += [E(mx, my, mr*3.4, mr*3.4, "url(#%smoon)" % p, .55), E(mx, my, mr, mr, "#fbf3d2"), E(mx - mr*.3, my - mr*.2, mr*.22, mr*.18, "#e6dcb8", .7), E(mx + mr*.25, my + mr*.3, mr*.16, mr*.13, "#e6dcb8", .6)]
    far.append(P("M0 %.1f C%.1f %.1f %.1f %.1f %.1f %.1f S%.1f %.1f %d %.1f V%.1f H0z" % (hz - u*.04, w*.2, hz - u*.09, w*.35, hz - u*.02, w*.55, hz - u*.05, w*.82, hz - u*.1, w, hz - u*.035, hz + 3), "#0c1438"))
    for x, sz in ((.04, .2), (.11, .14), (.9, .18), (.97, .12), (.72, .08)):
        far.append(palm(w*x, hz - u*.03, u*sz))
    water.append('<rect y="%.1f" width="%d" height="%.1f" fill="url(#%swater)"></rect>' % (hz, w, h - hz, p))
    # the glass halls of the essay, far off, like lanterns
    halls = [(.17, hz + u*.02, u*.2), (.34, hz + u*.006, u*.09)] if tall else [(.2, hz + u*.015, u*.2), (.34, hz + u*.005, u*.09), (.93, hz + u*.01, u*.13)]
    for fx, y, sz in halls:
        water.append('<g opacity="%.2f" transform="translate(0 %.1f) scale(1 -.7)">%s</g>' % (.34 if paint else .5, y*1.7 + sz*.08, sala(w*fx, y, sz, False, p)))
    for i in range(16):  # the moon on the water, broken by the ripples
        y = hz + 10 + i * (h - hz) / 26
        water.append(E(mx + rng.uniform(-8, 8), y, mr*(1.1 - i*.04) * rng.uniform(.5, 1.1), 1.6, "#fbf3d2", .55 - i*.028))
    water.append(dabs(rng, 110 if paint else 60, 0, w, hz + 8, h, ["#3d5c9a", "#4fb7b0", "#6f62b8"] if paint else ["#4a6aa8", "#5ab8b4"], (10, 34) if paint else (24, 80), (1, 2.6) if paint else (.6, 1.1), (.14, .42) if paint else (.12, .3)))
    for fx, y, sz in halls: water.append(sala(w*fx, y, sz, True, p))
    # the village sala and the way to it
    if near: sx, sy, ss = (w*.5, hz + h*.12, u*.76) if tall else (w*.37, h*.7, u*.6)
    else: sx, sy, ss = (w*.62, hz + h*.075, u*.42) if tall else (w*.62, hz + h*.1, u*.32)
    ex = w*.46 if tall else w*.64
    front.append(mud(sx, sy - 2, ss*.5, ex, h + 6, w*.82 if tall else w*.34, rng))
    front.append(village_sala(sx, sy, ss, p))
    if near: lot = ((.09, .62, .045), (.92, .6, .034), (.14, .69, .055)) if tall else ((.06, .7, .045), (.12, .86, .06), (.66, .62, .03), (.6, .9, .05))
    else: lot = ((.08, .555, .026), (.9, .535, .022), (.2, .63, .036), (.9, .645, .038)) if tall else ((.07, .56, .024), (.25, .55, .02), (.44, .66, .03), (.91, .65, .034), (.87, .88, .055), (.43, .93, .05))
    for fx, fy, r in (lot if lots is None else lots): front.append(lotus(w*fx, h*fy, u*r))
    if not near:
        front.append(shade_tree(w*.13 if tall else w*.8, h*.575 if tall else h*.72, h*.17 if tall else h*.34, p))
        front.append(rice(w*.8 if tall else w*.53, h*.592 if tall else h*.74, u*.052 if tall else u*.045, p))
        front.append(E(w*.18 if tall else w*.12, h*.96 if tall else h*.82, w*.95 if tall else w*.34, h*.24 if tall else h*.34, "url(#%sdusk)" % p, 1))
    front.append(E(ex, h*.99, u*.5, u*.2, "url(#%swarm)" % p, .36))  # the visitor's own light: local, never sums
    f = ' filter="url(#%sbrush)"' % p if paint else ""
    return '<svg viewBox="0 0 %d %d" width="%d" height="%d" aria-hidden="true">%s%s<g%s>%s%s</g><g%s>%s</g></svg>' % (w, h, w, h, defs(p), "".join(sky), f, "".join(far), "".join(water), f, "".join(front))

def globe(w, h, p):
    """Painterly, from far above. A drawing of mainland Southeast Asia, not a map."""
    rng = random.Random(5)
    cx, cy, R = (w*.5, h*.46, min(w*.62, h*.4)) if h > w else (w*.62, h*.5, h*.45)
    o = ['<rect width="%d" height="%d" fill="#050819"></rect>' % (w, h), dabs(rng, 110, 0, w, 0, h, ["#fff6da", "#cfe0ff"], (.5, 1.5), (.5, 1.5), (.3, .9)),
         E(cx, cy, R*1.14, R*1.14, "url(#%steal)" % p, .75), '<clipPath id="%sc"><circle cx="%.1f" cy="%.1f" r="%.1f"></circle></clipPath>' % (p, cx, cy, R), E(cx, cy, R, R, "#1b3f74")]
    X = lambda v: cx + v*R
    Y = lambda v: cy + v*R
    land = [(-.95,-.62),(-.45,-.75),(.05,-.66),(.22,-.5),(.12,-.34),(.36,-.14),(.47,.1),(.4,.27),(.2,.36),(.08,.47),(.0,.3),(-.14,.2),(-.24,.25),(-.28,.45),(-.2,.68),(-.1,.86),(-.2,.9),(-.36,.62),(-.4,.34),(-.44,.08),(-.56,.14),(-.62,-.12),(-.82,-.22),(-1.05,-.3)]
    d = "M" + " L".join("%.1f %.1f" % (X(a), Y(b)) for a, b in land) + " z"
    body = [P(d, "#2f7a5e"), dabs(rng, 130, X(-.75), X(.3), Y(-.6), Y(.2), ["#3f9a72", "#267055", "#58a97a"], (8, 24), (3, 8), (.25, .6)),
            P("M%.1f %.1f C%.1f %.1f %.1f %.1f %.1f %.1f S%.1f %.1f %.1f %.1f S%.1f %.1f %.1f %.1f" % (X(-.3), Y(-.7), X(-.05), Y(-.45), X(-.14), Y(-.34), X(.04), Y(-.14), X(.1), Y(.08), X(.02), Y(.16), X(.12), Y(.34), X(.06), Y(.44)), stroke="#6fc3e8", sw=3.2),
            P("M%.1f %.1f Q%.1f %.1f %.1f %.1f" % (X(.02), Y(.16), X(-.05), Y(.12), X(-.11), Y(.07)), stroke="#6fc3e8", sw=2.6),
            E(X(-.16), Y(.035), R*.085, R*.04, "#6fc3e8", 1, 'transform="rotate(34 %.1f %.1f)"' % (X(-.16), Y(.035)))]
    o.append('<g clip-path="url(#%sc)"><g filter="url(#%sbrush)">%s</g>%s</g>' % (p, p, "".join(body), '<linearGradient id="%sn" x1="0" y1="0" x2="1" y2="0"><stop offset=".42" stop-color="#03061a" stop-opacity="0"/><stop offset="1" stop-color="#03061a" stop-opacity=".82"/></linearGradient>' % p + E(cx, cy, R, R, "url(#%sn)" % p)))
    o += [E(X(-.16), Y(.035), 34, 34, "url(#%swarm)" % p, .95), E(X(-.16), Y(.035), 6, 6, "#ffe3ab")]
    return '<svg viewBox="0 0 %d %d" width="%d" height="%d" aria-hidden="true">%s%s</svg>' % (w, h, w, h, defs(p), "".join(o)), (X(-.16), Y(.035))

def river(w, h, p):
    """Down at the Tonlé Sap river: flooded forest on both banks, an empty boat, the current running upstream to the lake."""
    rng = random.Random(23)
    hz = h*.38
    o = ['<rect width="%d" height="%d" fill="url(#%ssky)"></rect>' % (w, int(hz) + 2, p), E(w*.5, hz*.9, w*.8, hz*.4, "url(#%sviolet)" % p, .5),
         dabs(rng, 70, 0, w, 0, hz*.7, ["#fff6da"], (.5, 1.5), (.5, 1.5), (.3, .9)), E(w*.76, hz*.34, 62, 62, "url(#%smoon)" % p, .55), E(w*.76, hz*.34, 18, 18, "#fbf3d2"),
         '<rect y="%.1f" width="%d" height="%.1f" fill="url(#%swater)"></rect>' % (hz, w, h - hz, p), E(w*.5, hz + 3, w*.34, 5, "#9fb6ee", .55)]
    b = []
    for side in (-1, 1):
        edge = lambda v: w*.5 + side*(w*.13 + (w*.42)*v**1.5)  # the bank, from the far mouth toward the feet
        pts = [(edge(i/12), hz + (h*.72 - hz)*i/12) for i in range(13)]
        d = "M" + " L".join("%.1f %.1f" % xy for xy in pts) + " L%.1f %.1f V%.1f z" % (-20 if side < 0 else w + 20, h*.74, hz)
        b.append(P(d, "#0d1a33"))
        for i in range(30):
            v = rng.random()
            x, y, r = edge(v) + side*rng.uniform(-6, w*.14), hz + (h*.72 - hz)*v, 7 + 24*v
            b.append(P("M%.1f %.1f v%.1f" % (x, y - r*.4, r*1.1), stroke="#0a1128", sw=1.5 + 3*v) + E(x, y - r*.8, r, r*.7, rng.choice(("#123a3c", "#0f2c3d", "#17464a", "#1d5650"))) + E(x, y + r*.75, r*.7, 2, "#17464a", .6))
    b.append(dabs(rng, 90, w*.18, w*.82, hz + 12, h, ["#3d5c9a", "#4fb7b0", "#6f62b8", "#c79a6a"], (8, 34), (1, 2.4), (.14, .45)))
    for i in range(14):  # the current: small wakes pointing upstream, toward the lake
        v = (i + .5) / 14
        x, y, k = w*.5 + rng.uniform(-1, 1)*(w*.08 + w*.2*v), hz + 14 + (h*.68 - hz)*v, 5 + 13*v
        b.append(P("M%.1f %.1f L%.1f %.1f L%.1f %.1f" % (x - k, y + k*.55, x, y, x + k, y + k*.55), stroke="#a8e0ff", sw=1 + 1.6*v, op=.6))
    bx, by = w*.46, hz + (h*.72 - hz)*.55
    b.append(E(bx, by + 24, 70, 5, "#c99a6a", .35))
    b.append(P("M%.1f %.1f Q%.1f %.1f %.1f %.1f Q%.1f %.1f %.1f %.1f z" % (bx - 78, by - 6, bx - 6, by + 38, bx + 82, by - 14, bx - 2, by + 10, bx - 78, by - 6), "#b9804c"))
    b.append(P("M%.1f %.1f Q%.1f %.1f %.1f %.1f" % (bx - 78, by - 6, bx - 2, by + 10, bx + 82, by - 14), stroke="#f0c68a", sw=2.5))
    b.append(E(bx + 40, by - 12, 30, 24, "url(#%swarm)" % p, .95) + E(bx + 40, by - 12, 4, 6, "#ffe3ab"))
    o.append('<g filter="url(#%sbrush)">%s</g>' % (p, "".join(b)))
    o.append(E(w*.5, h*.99, w*.5, w*.2, "url(#%swarm)" % p, .4))
    return '<svg viewBox="0 0 %d %d" width="%d" height="%d" aria-hidden="true">%s%s</svg>' % (w, h, w, h, defs(p), "".join(o))

def thing(kind, p="i"):
    """A 72px drawing of one of the seven things."""
    b = ['<rect width="72" height="72" rx="16" fill="#121b44"></rect>', E(36, 40, 32, 28, "url(#%swarm)" % p, .4)]
    if kind == "letter":
        b += [P("M14 22 H58 V52 H14 z", "#f5ead0"), P("M14 22 L36 40 L58 22", stroke="#b59a68", sw=2.4), P("M22 14 H50 V26 L36 38 L22 26 z", "#fffaf0"), P("M27 20 H45 M29 25 H43", stroke="#8a7a58", sw=1.8)]
    elif kind == "page":
        b += [P("M20 10 H52 V62 H20 z", "#f1e3bd"), P("M26 19 H46 M26 26 H44 M26 33 H46 M26 40 H40 M26 47 H46 M26 54 H36", stroke="#7a5b30", sw=2.2), P("M39 54 h3", stroke="#c2571f", sw=3)]
    elif kind == "rice":
        b += [E(36, 36, 20, 11, "#fffdf6"), P("M13 37 H59 Q56 58 36 59 Q16 58 13 37 z", "#3f7fbf"), P("M19 45 H53", stroke="#e9f2ff", sw=2), P("M28 20 q-4 -6 1 -10 M40 22 q4 -6 -1 -11", stroke="#cfd9f5", sw=2.2, op=.8)]
    elif kind == "fish":
        b += [P("M14 38 Q30 20 50 32 L62 24 L59 38 L62 52 L50 44 Q30 56 14 38 z", "#7fd0c6"), P("M22 40 q14 8 28 0", stroke="#3f8f95", sw=2.4), E(24, 34, 2.6, 2.6, "#0b1030"), P("M34 30 q6 8 0 16", stroke="#3f8f95", sw=2)]
    elif kind == "tree":
        b += [P("M36 62 V38 M36 46 L27 36 M36 44 L46 34", stroke="#8a5a3c", sw=5), E(36, 27, 24, 17, "#2f8a63"), E(24, 32, 13, 10, "#3fa374"), E(48, 30, 14, 11, "#27734f"), E(36, 63, 20, 3, "#27734f", .7)]
    elif kind == "sala":
        b += [village_sala(36, 58, 58, p, False)]
    else:
        b += [E(36, 40, 28, 15, "#2f6fae"), P("M12 40 q6 -4 12 0 t12 0 t12 0 t12 0 M18 48 q6 -4 12 0 t12 0 t12 0", stroke="#a8e0ff", sw=2.2), P("M24 30 Q36 18 49 28 M49 28 l-8 -1 M49 28 l-1 -8", stroke="#ffd48a", sw=2.6)]
    return '<svg viewBox="0 0 72 72" width="72" height="72" aria-hidden="true">%s%s</svg>' % (defs(p), "".join(b))

SHARE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>'
SPK = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6"/></svg>'

def kmd(t):
    return '<span class="kmd">%s</span>' % t["kmd"] if t["kmd"] else ""

def head(t):
    return '<header><span class="brand">%s<b>%s</b></span><span class="right"><button>%s</button><button class="ic" aria-label="Share">%s</button></span></header>%s' % (TH, t["brand"], t["other"], SHARE, kmd(t))

def page(lang, width, body, cls=""):
    return ('<!doctype html>\n<html lang="%s">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=%d">\n'
            '<meta name="googlebot" content="noindex,nofollow">\n<meta name="bingbot" content="noindex,nofollow">\n<meta name="slurp" content="noindex,nofollow">\n<meta name="yandex" content="noindex,nofollow">\n'
            '<title>thonly.net drawing</title>\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,500;6..72,600&family=IBM+Plex+Sans:wght@400;500;600&family=Noto+Sans+Khmer:wght@400;600&family=Noto+Serif+Khmer:wght@500;600&display=swap">\n'
            '<link rel="stylesheet" href="board.css?v=%s">\n</head>\n<body class="%s %s" style="width:%dpx">\n%s\n</body>\n</html>\n') % (lang, width, CSSV, cls, lang, width, body)

def arrive(lang, w, h, look):
    t = W[lang]
    return ('<div class="stage" style="width:%dpx;height:%dpx">%s%s<div class="intro"><span class="chip">%s</span><h1>%s</h1><p>%s</p>'
            '<div class="row"><button class="go">%s</button><button class="alt">%s</button></div><p class="hint">%s</p></div>'
            '<button class="sound">%s<span>%s</span></button></div>') % (w, h, pond(w, h, look, "a"), head(t), t["chip"], t["title"], t["sub"], t["tour"], t["walk"], t["hint"] if h > w else t["hintw"], SPK, t["sound"])

def card(t, kind, title, note, kicker=""):
    return ('<div class="card"><button class="x" aria-label="%s">×</button><div class="ct">%s<div>%s<h2>%s</h2></div></div>'
            '<p class="note">%s</p><p class="draft">%s</p><p class="only">%s</p></div>') % (t["close"], thing(kind), '<small>%s</small>' % kicker if kicker else "", title, note, t["dnote"], t["read"])

def noted(lang, w, h, look):
    t = W[lang]
    return '<div class="stage" style="width:%dpx;height:%dpx">%s%s<span class="chip float">%s</span>%s</div>' % (w, h, pond(w, h, look, "b", True), head(t), t["chip"], card(t, "sala", t["sala"], t["salanote"]))

def rise(lang, w, h):
    t = W[lang]
    g, (x, y) = globe(w, h, "c")
    return ('<div class="stage" style="width:%dpx;height:%dpx">%s%s<div class="title"><span class="chip">%s</span><h2>%s</h2></div>'
            '<span class="pin" style="left:%dpx;top:%dpx">%s</span>'
            '<div class="dock"><button class="go">%s</button><button class="alt">%s</button></div></div>') % (w, h, g, head(t), t["chip"], t["rise"], x + 14, y - 40, t["tonle"], t["down"], t["back"])

def down(lang, w, h):
    t = W[lang]
    return '<div class="stage" style="width:%dpx;height:%dpx">%s%s<span class="chip float">%s</span>%s</div>' % (w, h, river(w, h, "d"), head(t), t["chip"], card(t, "tonle", t["tonle"], t["tonlenote"], t["river"]))

def words(lang):
    t = W[lang]
    return ('<div class="doc"><header><span class="brand">%s<b>%s</b></span><span class="right"><button>%s</button><button class="ic" aria-label="Share">%s</button></span></header>'
            '<main><span class="chip">%s</span><h1>%s</h1><p class="warn">%s</p><p>%s</p><a class="go">%s</a><p class="dim">%s</p></main>'
            '<footer><span>THonly™ · Visits are counted without cookies.%s</span><span class="theme">System · Light · Dark</span></footer></div>') % (TH, t["brand"], t["other"], SHARE, t["chip"], t["title"], t["nod"], t["about"], t["essay"], t["idea"], " · " + t["kmd"] if t["kmd"] else "")

# ---------------------------------------------------------------- write
BOARDS = []  # file, title, x, y, w, h
CSS = (":root{%s}\n" % "".join("--%s-%s:%s;" % (m, k, tok("%s-%s" % (m, k))) for m in "ld" for k in ("bg", "ink", "ink-dim", "line"))
       + io.open(os.path.join(HERE, "board.base.css"), encoding="utf-8").read())
io.open(os.path.join(HERE, "board.css"), "w", encoding="utf-8").write(CSS)
CSSV = hashlib.sha256(CSS.encode()).hexdigest()[:8]
def add(name, title, w, h, x, y, lang, body, cls=""):
    pg = "words" if name[0] == "W" else "desktop" if name[0] == "D" else "phone"
    io.open(os.path.join(HERE, name), "w", encoding="utf-8").write(page(lang, w, body, cls))
    BOARDS.append(dict(file=name, title=title, x=x, y=y, w=w, h=h, page=pg))

for lang, y, tag in (("en", 0, ""), ("km", 960, "Km")):
    L = "" if lang == "en" else " (Khmer)"
    add("P1%s.html" % tag, "1 · Arrive, phone (painterly)" + L, 390, 844, 0, y, lang, arrive(lang, 390, 844, "painterly"))
    add("P2%s.html" % tag, "2 · A thing and its note" + L, 390, 844, 470, y, lang, noted(lang, 390, 844, "painterly"))
    add("P3%s.html" % tag, "3 · Rise to Earth" + L, 390, 844, 940, y, lang, rise(lang, 390, 844))
    add("P4%s.html" % tag, "4 · Down at the Tonlé Sap" + L, 390, 844, 1410, y, lang, down(lang, 390, 844))
for lang, y, tag in (("en", 1940, ""), ("km", 2860, "Km")):
    L = "" if lang == "en" else " (Khmer)"
    add("D1%s.html" % tag, "5 · Arrive, desktop (stand-in, not yet realistic)" + L, 1280, 800, 0, y, lang, arrive(lang, 1280, 800, "smooth"), "wide")
    add("D2%s.html" % tag, "6 · A thing and its note, desktop (stand-in)" + L, 1280, 800, 1360, y, lang, noted(lang, 1280, 800, "smooth"), "wide")
    add("D3%s.html" % tag, "7 · Rise to Earth, desktop (stand-in)" + L, 1280, 800, 2720, y, lang, rise(lang, 1280, 800), "wide")
add("W1.html", "8 · The words beside the world (no 3D)", 390, 780, 0, 3780, "en", words("en"), "light")
add("W1Dark.html", "8 · The words beside the world, dark", 390, 780, 470, 3780, "en", words("en"), "dark")
add("W1Km.html", "8 · The words beside the world (Khmer)", 390, 780, 940, 3780, "km", words("km"), "light")
io.open(os.path.join(HERE, "canvas.json"), "w", encoding="utf-8").write(json.dumps(
    dict(pages=[dict(id="phone", name="Phone"), dict(id="desktop", name="Desktop"), dict(id="words", name="Words only")], artboards=BOARDS,
         annotations=[dict(page="desktop", x=4080, y=1940, w=300, text="These are a smoother stand-in. The realistic desktop look is not drawn yet.")]), indent=1, ensure_ascii=False))
print("%d boards" % len(BOARDS))
