# Bunnies Hair Shop

A 3D hairdressing game for the browser. You are a bunny with a pair of scissors; your clients are animals with a lot of hair.

- **Open the shop**: clients ask for a haircut (or show you a picture to copy), rate it in carrots, and tip. Tips buy new tools.
- **Dress-up party**: pick pirate, mermaid or unicorn. The client has three wishes, which tick themselves off as you work; tap one to pick up the right tool. Get all three to win a hat or glasses to keep in every mode.
- **Free cut**: every tool, no money. Clients still ask for things, but nobody leaves upset if you do your own idea instead.
- **Pets**: in the shop and in Free cut, some clients bring a muddy hamster, fish, butterfly or fly. It waits on a stool during the haircut. Then it gets a bath (sponge, shower, towel) and clothes: wellies, tutu, jumper, cape and more, plus every hat and pair of glasses. In the shop it earns an extra tip.
- **Photo booth**: after any haircut, tap Take a photo. Pick a pose and a backdrop, drag to turn, and press the camera. Photos go in the album (on the front door screen once there is one) and the newest hang on the salon wall.

## Controls

| | Mouse / touch | Keyboard |
|---|---|---|
| Use the tool | Drag on hair | |
| Turn and lift the chair | Drag anywhere else, or two fingers | Arrow keys or WASD |
| Lean the chair back | Chair button | R |
| Zoom | Wheel or pinch | |
| Undo, brush size | Buttons | Z, `[` and `]` |

**Dev mode:** press backtick (`` ` ``) to freeze the game, draw on the picture and leave a note. In the published artifact, notes are saved with a screenshot and the game state in its database (`feedback` collection). Elsewhere, use Copy.

No keyboard? Hold the sound button for a second and a half instead.

**Speed:** the game times its own frames and picks one of five quality steps (`LEVELS` in `js/game.js`), remembering the choice in that browser. Dev mode shows the frame rate and lets you fix a step by hand.

Ponytail bobbles and Bun twister: pick a size, then tap hair to tie it up. Tap again to let it down.

Hats and glasses: tap one to put it on, then use the buttons on the left to resize and turn it. Tap it again to take it off. Dragging anywhere turns the chair.

Washing a pet: rub it with the sponge. When each job is done the next tool is picked up for you. Dressing a pet: tap clothes to put them on, tap again to take them off. "Dress up" skips the bath.

Braid-o-matic: tap for a ponytail, hold to weave a braid, tap a braid to undo it.

## Running it

There is no build step. Serve the folder and open it: `python3 -m http.server`. Three.js (r160) and the fonts are in `vendor/`, so the game works offline.

Planned features and notes for whoever builds them: `HANDOFF.md`.

## Code

- `js/hair.js`: the hair engine (lock shapes, physics, braids, picking, undo snapshots)
- `js/models.js`: animals, bunny, salon, chair, tools and clips, all built from simple shapes
- `js/pets.js`: pets, their mud, clothes and bath tools
- `js/requests.js`: tool list and prices, starting hair, client requests, picture styles, scoring
- `js/game.js`: camera, input, what each tool does, client flow, UI
- `js/booth.js`: photo booth backdrops and poses, and the album's storage
- `js/audio.js`: synthesised sounds
- `js/dev.js`: dev mode and feedback notes

To add a request, add a line to `BHS.REQUESTS`. To add a dress-up party, add an entry to `BHS.THEMES` and its prize to `BHS.WEAR`. To add a backdrop or a pose, add an entry to `BHS.BACKDROPS` or `BHS.POSES`. To add a pet, add an entry to `BHS.PETS`; to add pet clothes, add to `BHS.PETWEAR`. To add a tool, add it to `BHS.TOOLS`, give it a model in `TOOLS3D`, and a case in `useTool`.
