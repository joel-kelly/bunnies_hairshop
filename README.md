# Bunnies Hair Shop

A 3D hairdressing game for the browser. You are a bunny with a pair of scissors; your clients are animals with a lot of hair.

- **Open the shop**: clients ask for a haircut (or show you a picture to copy), rate it in carrots, and tip. Tips buy new tools.
- **Free cut**: every tool, no rules.

## Controls

| | Mouse / touch | Keyboard |
|---|---|---|
| Use the tool | Drag on hair | |
| Turn and lift the chair | Drag anywhere else, or two fingers | Arrow keys or WASD |
| Lean the chair back | Chair button | R |
| Zoom | Wheel or pinch | |
| Undo, brush size | Buttons | Z, `[` and `]` |

Braid-o-matic: tap for a ponytail, hold to weave a braid, tap a braid to undo it.

## Running it

There is no build step. Serve the folder and open it: `python3 -m http.server`. Three.js and the fonts load from CDNs.

## Code

- `js/hair.js`: the hair engine (lock shapes, physics, braids, picking, undo snapshots)
- `js/models.js`: animals, bunny, salon, chair, tools and clips, all built from simple shapes
- `js/requests.js`: tool list and prices, starting hair, client requests, picture styles, scoring
- `js/game.js`: camera, input, what each tool does, client flow, UI
- `js/audio.js`: synthesised sounds

To add a request, add a line to `BHS.REQUESTS`. To add a tool, add it to `BHS.TOOLS`, give it a model in `TOOLS3D`, and a case in `useTool`.
