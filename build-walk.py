#!/usr/bin/env python3
"""Fill walk.html's logo and stamp its own scripts with content hashes (GitHub Pages caches for 10 minutes).

    python3 build-walk.py        # walk.html is hand-written; this only refreshes the logo and the ?v= stamps
"""
import hashlib, io, os, re, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
def read(p): return io.open(os.path.join(HERE, p), encoding="utf-8").read()
def v(p): return hashlib.sha256(io.open(os.path.join(HERE, p), "rb").read()).hexdigest()[:8]
def write(p, s): io.open(os.path.join(HERE, p), "w", encoding="utf-8").write(s)

# selftest.js and world.js must import the SAME world.js URL, or the browser loads two copies.
def restamp(path, name):
    write(path, re.sub(r'from "\./%s\.js(\?v=[0-9a-f]+)?"' % name, 'from "./%s.js?v=%s"' % (name, v("walk/%s.js" % name)), read(path)))
restamp("walk/art.js", "paint")            # first: each stamp includes the ones before it
restamp("walk/world.js", "art")
restamp("walk/world.js", "paint")          # first: world.js's own stamp includes this one
restamp("walk/selftest.js", "world")

s = read("walk.html")
s = s.replace("@TH@", read("brand/th-logo.svg").strip())
for f in ("things", "world", "selftest", "sound", "icons"):
    s, n = re.subn(r'"\./walk/%s\.js(\?v=[0-9a-f]+)?"' % f, '"./walk/%s.js?v=%s"' % (f, v("walk/%s.js" % f)), s)
    assert n == 1, f
write("walk.html", s)
subprocess.run(["python3", os.path.join(HERE, "stamp-analytics.py")], check=True)
print("walk.html stamped")
