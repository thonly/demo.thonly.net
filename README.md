# demo.thonly.net

Drawings of the first frames of a walkable world for `thonly.net`: arriving at a pond at night, one thing with its note, the rise to Earth, and coming down at the Tonlé Sap, on a phone and on a desktop, in English and Khmer. The setting follows the essay [*The Pond at Night*](https://thonly.org/research/the-pond-at-night). Beside the drawings is an early walk: how you move was settled in plain shapes, and the pond is now painted. Nothing here is the real site, and nothing charges anybody.

**Front door:** <https://demo.thonly.net/> · **The walk:** <https://demo.thonly.net/walk.html> · **The wall** (every frame at once): <https://demo.thonly.net/wall.html>

## Rebuild

```sh
python3 build-boards.py                              # the frames + board.css + canvas.json
python3 build-walk.py                                # walk.html's logo and script stamps (walk.html and walk/ are hand-written)
node kit/shots.mjs                 # covers, both front pages, the wall and the link-preview card
python3 kit/check.py               # the template is the released one, untouched
python3 build-og.py                                  # the two link-preview cards
node scripts/check-brand.mjs                         # the vendored brand layer still matches brand.lock
```

⛔ Never hand-edit a generated file (the frames, `index.html`, `wall.html`, `board.css`, `canvas.json`). Edit `build-boards.py` or `board.base.css`. `walk.html` and `walk/` are the exception: they are source.

**The walk.** `walk/world.js` (where you can stand and how you move), `walk/paint.js` and `walk/art.js` (the painted look, with no image files) and `walk/sound.js` (the night sound, made in the page, off until turned on) are plain three.js and Web Audio; three.js is copied into `vendor/`, MIT license beside it. No framework. ⚠️ They have moved into the real site's app: the walk here is a frozen early version, so change the app, not these files. `walk/things.js` holds the seven things. Test queries: `?at=sala` · `?lang=km` · `?stats` (frame rate and size) · `?still` (the reduced-motion path) · `?nogl` (the words page) · `?selftest`.

The Khmer is our own draft until a native reader approves it, and every Khmer frame says so. The desktop frames are a smoother stand-in, not yet the realistic look. The spec these follow is private. This repo is public.

## The front page and the wall (2026-12-25)

They come from the template every demo site shares: `kit/` is a copy of `brand.333.eco/demo/`, never edited here. This site's own words, colors and groups are in `demo.json`. After any change: `node kit/shots.mjs`, then `python3 kit/check.py`. The drawings themselves are not touched by it: they are dated records.
