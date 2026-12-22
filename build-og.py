#!/usr/bin/env python3
"""The link-preview card (og.png, 1200x630): the pond itself, drawn by build-boards.py, with the name over it.

    python3 build-og.py
"""
import io, os, runpy, subprocess, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

art = runpy.run_path(os.path.join(HERE, "build-boards.py"))["pond"](1200, 630, "painterly", "o", lots=((.07, .56, .024), (.25, .55, .02), (.91, .65, .034), (.87, .88, .055)))
page = ('<!doctype html><html><head><meta charset="utf-8">'
        '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,600&family=IBM+Plex+Sans:wght@400&display=swap">'
        '<style>*{margin:0}html,body{width:1200px;height:630px;overflow:hidden}body{position:relative;background:#070b22}svg{display:block}'
        '.t{position:absolute;left:56px;bottom:44px;color:#eef1ff;text-shadow:0 2px 18px #040718,0 0 6px #040718;font-family:"IBM Plex Sans",sans-serif;font-size:26px}'
        'h1{font:600 62px/1.12 "Newsreader",serif;margin-bottom:12px}</style></head><body>'
        + art + '<div class="t"><h1>An imagined world<br>on Indra\u2019s Net</h1>demo.thonly.net \u00b7 drawings</div></body></html>')
with tempfile.TemporaryDirectory() as tmp:
    src, out = os.path.join(tmp, "card.html"), os.path.join(HERE, "og.png")
    io.open(src, "w", encoding="utf-8").write(page)
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
                    "--window-size=1200,730", "--virtual-time-budget=4000", "--screenshot=" + out, "file://" + src], check=True, capture_output=True)
    subprocess.run(["magick", out, "-crop", "1200x630+0+0", "+repage", "-strip", out], check=True)
print("og.png %d bytes" % os.path.getsize(out))
