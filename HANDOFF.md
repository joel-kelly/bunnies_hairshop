# Handoff: next four features

None of these are started. They came from looking at other salon games (store listings and reviews, not played); Joel chose them on 30 December 2026. The player is his young daughter, so big buttons, few words, and nobody leaves upset in Free cut.

Read `README.md` first for the code layout. The order below is a suggestion. Each feature should work as its own pull request.

## Just added
Buns, a ponytail tool, and client requests in Free cut. A bun is a braid with `bun: true` (`addBraid`, `bunRest`, `bunCore` in `js/hair.js`), so anything that loops over `hair.braids` sees braids, ponytails and buns.

Hats and glasses (the `dress` tool). They are listed in `BHS.WEAR` in `js/models.js`, and `hair.wear` holds what is on, so undo covers them.
- A tap on the head dresses or undresses, a drag always turns the chair, and the `#fit` buttons resize and turn.
- `Hair.tuck` keeps hair out of the hat: flat inside it, bent below the brim. The strand shader repeats the same rule, so change both together.
- `placeBraid` slides buns and ponytails out from under a hat. Use `b.at` for where one is drawn and `b.n` for where it was tied (scoring).
- Very long gelled spikes can still cover a small hat such as the party hat.

## 1. Photo booth and album
Seen in Toca Hair Salon 4. After a haircut, pick a backdrop, take a picture, and keep it in an album.
- `portrait(client, bg)` in `js/game.js` already draws the front and back of the head on a flat colour. `hang(pic)` puts good results in the three wall frames, but only until the page reloads.
- Natural place for the button: the result card (`#result` in `index.html`, `showResult`).
- Progress is in `localStorage`, which is small and can throw. Keep pictures small, cap the album, and drop the oldest when full. IndexedDB is the roomier option.
- To decide: poses as well as backdrops? Can she save a picture to the device?

## 2. Themed challenges
Seen in My Animal Hair Salon World. For example mermaid, pirate, alien, unicorn.
- The smallest version is new lines in `BHS.REQUESTS`, scored by several goals each (see the `G` helpers in `js/requests.js`). A `mermaid` picture request already exists.
- Free cut picks from the same lists, so new requests show up there too.
- Hats and glasses now exist (`G.wear` scores them), so a pirate can have a hat. Better still after face paint and outfits.
- To decide: a separate mode with prizes, or special clients mixed into the shop?

## 3. Face paint and outfits
Seen in Toca Hair Salon 4, where the face paint washes off.
- The head is a plain coloured sphere made in `makeClient`, with muzzle, nose and eyes as separate shapes. Paint needs a canvas texture on the head, or stick-on shapes (much simpler: whiskers, stars, hearts).
- The pointer code only starts a tool on hair (`lookUnder`); a drag anywhere else turns the chair. Painting a face needs its own hit test.
- The salon cape hides the clothes while styling, so outfits would show at the reveal or in the photo booth.
- Shampoo is the obvious thing to wash paint off with.

## 4. Beards
Seen in Toca Hair Salon 3 and 4. This is the biggest change.
- Hair roots are placed in the `Hair` constructor, above `hairline(x, z)`. A beard needs roots on the lower face, clear of the mouth and muzzle.
- `neatComb`, the stubble cap (`buildCap`) and scoring all assume scalp hair. `ALL` in `js/requests.js` would start counting the beard, so every existing request needs checking.
- More locks cost speed. The game must still run on a Raspberry Pi (see `LEVELS` in `js/game.js`).
- Muzzles differ by animal. Starting with two or three species is reasonable.

## Testing
There are no automated tests. The last session used Playwright with Chromium:
- `BHS.game.freeze(true)` then `BHS.game.stepFrame()` moves the game forward one frame at a time.
- `BHS.game.force = 'ballet'` picks a request by id; then set `BHS.game.mode` and call `BHS.game.serve()`.
- `BHS.judge(BHS.game.client.hair, BHS.game.goals)` gives the score.
- Without a graphics card, drawing is very slow. Swap `BHS.game.renderer.render` for an empty function while stepping, then restore it before a screenshot.
- Look at the tool icons too. The first bun icon looked like a poop emoji.

Buns and ponytails were tested this way at one screen size with mouse taps. Hats and glasses were tested at desktop, phone and 800x480 sizes with simulated taps. Neither has been tried on a real phone, tablet or Raspberry Pi.

When a feature is finished, delete its section here. When all four are done, delete this file.
