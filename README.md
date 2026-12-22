# demo.thonly.net

Drawings of the first frames of a walkable world for `thonly.net`: arriving at a pond at night, one thing with its note, the rise to Earth, and coming down at the Tonlé Sap, on a phone and on a desktop, in English and Khmer. The setting follows the essay [*The Pond at Night*](https://thonly.org/research/the-pond-at-night). These are drawings. Nothing is live, you cannot walk in them yet, and they charge nobody.

**Front door:** <https://demo.thonly.net/> · **The wall** (every frame at once): <https://demo.thonly.net/wall.html>

## Rebuild

```sh
python3 build-boards.py                              # the frames + board.css + canvas.json
python3 build-index.py && python3 build-wall.py      # the front door and the wall, generated from canvas.json
python3 build-og.py                                  # the link-preview card
node scripts/check-brand.mjs                         # the vendored brand layer still matches brand.lock
```

⛔ Never hand-edit a generated file (`*.html`, `board.css`, `canvas.json`). Edit `build-boards.py` or `board.base.css`.

The notes on the things are drafts. The Khmer is our own draft until a native reader approves it, and every Khmer frame says so. The desktop frames are a smoother stand-in, not yet the realistic look. The spec these follow is private. This repo is public.
