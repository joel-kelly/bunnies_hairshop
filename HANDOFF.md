# Handoff: next features

Only dress-up parties (1) are started. The ideas came from looking at other salon games (store listings and reviews, not played); Joel chose them on 30 December 2026. The player is his young daughter, so big buttons, few words, and nobody leaves upset in Free cut.

Read `README.md` first for the code layout. The order below is a suggestion. Each feature should work as its own pull request.

## Just added
Buns, a ponytail tool, and client requests in Free cut. A bun is a braid with `bun: true` (`addBraid`, `bunRest`, `bunCore` in `js/hair.js`), so anything that loops over `hair.braids` sees braids, ponytails and buns.

Hats and glasses (the `dress` tool). They are listed in `BHS.WEAR` in `js/models.js`, and `hair.wear` holds what is on, so undo covers them.
- A tap on the head dresses or undresses, a drag always turns the chair, and the `#fit` buttons resize and turn.
- `Hair.tuck` keeps hair out of the hat: flat inside it, bent below the brim. The strand shader repeats the same rule, so change both together.
- `placeBraid` slides buns and ponytails out from under a hat. Use `b.at` for where one is drawn and `b.n` for where it was tied (scoring).
- Very long gelled spikes can still cover a small hat such as the party hat.

Photo booth and album. The backdrops, poses and storage are in `js/booth.js`; the screens are in `js/game.js` (`openBooth`, `snap`, `drawAlbum`).
- While `G.phase` is `'booth'`, `advance` hands over to `boothFrame`. The client moves into the small `booth` scene, drawn on the main canvas under `#finder`. The shadow of `#finder` covers the rest.
- The cape comes off in the booth, so new outfits would show there.
- Photos are 640 px JPEGs (about 80 KB) in IndexedDB, up to 60, dropping the oldest. If the browser blocks storage they last until the page closes, and the game says so once.
- "Save a copy" is a plain download link. It has not been tried on an iPad or inside the published artifact, where downloads or storage may be blocked.

Pets. Models, mud and clothes are in `js/pets.js`; the flow is in `js/game.js` (`bringPet`, `petTurn`, `scrub`, `drawWardrobe`, `petReveal`).
- `G.pet` is the pet and `G.petTurn` is true from the end of the haircut. While `G.phase` is `'pet'`, `G.stage` is `'wash'` or `'dress'`.
- Clothes are fitted from the measurements in each `BHS.PETS` entry (`neck`, `waist`, `torso`, `feet`), so a new pet gets every outfit.
- Mud is only put where the front view can see it, so nobody has to turn the pet to finish.
- Parties never have pets. Otherwise the first client of each visit brings one (except the very first in a new shop), and never two in a row without.

## 1. More dress-up parties
The mode is built, with pirate, mermaid and unicorn. Joel chose: its own mode, every party open from the start, prizes to keep. Let his daughter play these first.
- Next ideas: alien (green hair, spikes, wobbly antennae), royal (curls, bun, crown clip), ice cream (swirl, pink hair, cherry). Butterfly and tiger suit face paint.
- A party is one entry in `BHS.THEMES` (`js/requests.js`) plus a prize in `BHS.WEAR` with `prize: '<party id>'`. Tool sizes, colours and the hat to pick up go in each wish's `use`.
- Three wishes, three different tools, one silly thing you can spot at a glance. Big hats flatten hair, so don't pair them with spikes, swirls or top buns. Small things on the head can be `open: true`, which leaves the hair alone.
- Every wish must start at 0 on all nine animals (watch natural hair colours), and `f`, the card picture, should score all three. Pointy ears leave fewer locks at the sides.

## 2. Face paint and outfits
Seen in Toca Hair Salon 4, where the face paint washes off.
- The head is a plain coloured sphere made in `makeClient`, with muzzle, nose and eyes as separate shapes. Paint needs a canvas texture on the head, or stick-on shapes (much simpler: whiskers, stars, hearts).
- The pointer code only starts a tool on hair (`lookUnder`); a drag anywhere else turns the chair. Painting a face needs its own hit test.
- The salon cape hides the clothes while styling, so outfits would show at the reveal or in the photo booth.
- Shampoo is the obvious thing to wash paint off with.

## 3. Beards
Seen in Toca Hair Salon 3 and 4. This is the biggest change.
- Hair roots are placed in the `Hair` constructor, above `hairline(x, z)`. A beard needs roots on the lower face, clear of the mouth and muzzle.
- `neatComb`, the stubble cap (`buildCap`) and scoring all assume scalp hair. `ALL` in `js/requests.js` would start counting the beard, so every existing request needs checking.
- More locks cost speed. The game must still run on a Raspberry Pi (see `LEVELS` in `js/game.js`).
- Muzzles differ by animal. Starting with two or three species is reasonable.

## Testing
There are no automated tests. The last session used Playwright with Chromium:
- `BHS.game.freeze(true)` then `BHS.game.stepFrame()` moves the game forward one frame at a time.
- `BHS.game.force = 'ballet'` picks a request by id; then set `BHS.game.mode` and call `BHS.game.serve()`.
- Parties: set `BHS.game.mode = 'theme'` and `BHS.game.theme = BHS.THEMES[0]`, then `BHS.game.serve()`. `BHS.game.ticks` shows which wishes are done.
- Pets: set `BHS.game.forcePet = 'fish'`, then `BHS.game.start('free')`.
- `BHS.judge(BHS.game.client.hair, BHS.game.goals)` gives the score.
- Without a graphics card, drawing is very slow. Swap `BHS.game.renderer.render` for an empty function while stepping, then restore it before a screenshot.
- Look at the tool icons too. The first bun icon looked like a poop emoji.

Buns and ponytails were tested this way at one screen size with mouse taps. Hats and glasses were tested at desktop, phone and 800x480 sizes with simulated taps. The photo booth was tested at the same three sizes with simulated taps. Dress-up parties were played through at desktop size with simulated drags, and looked at on phone and 800x480 sizes. Pets were tested at the same three sizes with simulated drags. None of these has been tried on a real phone, tablet or Raspberry Pi.

When a feature is finished, delete its section here. When all three are done, delete this file.
