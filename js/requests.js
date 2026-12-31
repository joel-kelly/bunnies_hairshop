// Tool catalogue, starting hairstyles, picture styles, and what clients ask for.
{
const { clamp, SEG, P, HR } = BHS;
const C = h => new THREE.Color(h);

BHS.TOOLS = [
  { id: 'scissors', name: 'Snippy scissors', price: 0, tip: 'Snip a lock and everything below the cut falls off.', loop: '', bg: '#ffd3cc' },
  { id: 'comb', name: 'Comb', price: 0, tip: 'Drag to brush hair in any direction. Smooths tangles too.', bg: '#cdeaf7' },
  { id: 'clippers', name: 'Buzzy clippers', price: 0, tip: 'Buzzes hair right down to fuzz.', loop: 'clip', bg: '#d8dfec' },
  { id: 'shampoo', name: 'Bubble shampoo', price: 0, tip: 'Washes out mud, dye, gel and glitter. Leaves hair wet.', loop: 'fizz', bg: '#ffdbe7' },
  { id: 'braider', name: 'Braid-o-matic', price: 12, tip: 'Tap for a ponytail. Press and hold to weave a braid. Tap a braid to undo it.', bg: '#fff0bd' },
  { id: 'ties', name: 'Ponytail bobbles', price: 8, tip: 'Tap to tie a ponytail. Tap a ponytail to let it down.', bg: '#cdeaf7' },
  { id: 'bun', name: 'Bun twister', price: 14, tip: 'Tap to twist hair up into a bun. Tap a bun to let it down.', bg: '#e6daf8' },
  { id: 'dryer', name: 'Blow dryer', price: 12, tip: 'Dries wet hair and makes it big and swooshy.', loop: 'air', bg: '#ffd5e2' },
  { id: 'dye', name: 'Hair paint', price: 16, tip: 'Paint any part of the hair. Pick a colour first.', loop: 'hum', bg: '#ffe0c2' },
  { id: 'clips', name: 'Bows and clips', price: 16, tip: 'Tap to pin one on. Tap one again to take it off.', bg: '#ffd5e8' },
  { id: 'dress', name: 'Hats and glasses', price: 18, tip: 'Tap one to put it on. Tap it again to take it off.', bg: '#fff0bd' },
  { id: 'curler', name: 'Curling wand', price: 20, tip: 'Winds hair into bouncy ringlets.', loop: 'hum', bg: '#e6daf8' },
  { id: 'straightener', name: 'Straightener', price: 20, tip: 'Irons hair flat, smooth and shiny.', loop: 'hum', bg: '#cdeee9' },
  { id: 'gel', name: 'Cactus gel', price: 22, tip: 'Makes hair stand straight up in spikes.', loop: 'hum', bg: '#d9f2cc' },
  { id: 'tonic', name: 'Carrot tonic', price: 26, tip: 'Hair grows while you hold it. Good for oopsies.', loop: 'fizz', bg: '#ffdcc0' },
  { id: 'glitter', name: 'Glitter wand', price: 28, tip: 'Sprinkles twinkly sparkles.', loop: 'fizz', bg: '#fff0bd' },
  { id: 'mower', name: 'Tiny lawnmower', price: 32, tip: 'Mows everything to one neat, medium length.', loop: 'mow', bg: '#d9f2cc' },
  { id: 'balloon', name: 'Static balloon', price: 36, tip: 'Rub it on hair for a shocking frizz.', loop: 'hum', bg: '#ffd3cc' },
  { id: 'rainbow', name: 'Rainbow ray', price: 44, tip: 'Zaps stripes of every colour into the hair.', loop: 'ray', bg: '#e6daf8' },
  { id: 'candy', name: 'Candyfloss puffer', price: 50, tip: 'Puffs hair into a fluffy sugar cloud.', loop: 'air', bg: '#ffdbf0' },
  { id: 'swirler', name: 'Soft-serve swirler', price: 60, tip: 'Winds hair up into an ice cream swirl.', loop: 'hum', bg: '#fdeacb' }
];
BHS.COLORS = [['Pink', 0xff4f9a], ['Red', 0xe32636], ['Orange', 0xff7f1a], ['Yellow', 0xffd21f], ['Green', 0x3fb84a], ['Mint', 0x6fe0c0], ['Blue', 0x2f7fe8], ['Purple', 0x8a45d6], ['Lilac', 0xc9a2f2], ['White', 0xfbf6ee], ['Brown', 0x6b3a20], ['Black', 0x241c2c]];
BHS.CLIPS = ['bow', 'flower', 'star', 'butterfly', 'carrot', 'cherry', 'crown'];
const colorHex = n => BHS.COLORS.find(c => c[0] === n)[1];

/* ---------- starting hair ---------- */
BHS.STARTS = {
  shaggy: { len: 1.2, vary: 0.14, fringe: true, frizz: 0.35 },
  long: { len: 1.9, vary: 0.08 }, medium: { len: 1.0, vary: 0.1 }, short: { len: 0.5, vary: 0.1 },
  curly: { len: 1.6, vary: 0.1, curl: 0.95, fluff: 0.2 }, muddy: { len: 1.0, vary: 0.14, frizz: 0.6, dirt: 1 }
};
BHS.applyStart = (h, key, color) => {
  const s = BHS.STARTS[key], c = C(color);
  h.each(i => {
    h.len[i] = s.len * (1 + (Math.random() * 2 - 1) * s.vary); h.curl[i] = s.curl || 0; h.fluff[i] = s.fluff || 0; h.frizz[i] = s.frizz || 0.06; h.dirt[i] = s.dirt || 0;
    h.neatComb(i, s.fringe); h.natural.set([c.r, c.g, c.b], i * 3); h.setColor(i, c);
  });
  h.len0 = h.len.slice(); h.start = key; h.touchAll();
};

/* ---------- measuring a haircut ---------- */
const TOP = (x, y) => y > 0.74, FRONT = (x, y, z) => z > 0.35 && y <= 0.85, SIDE = (x, y) => Math.abs(x) > 0.55 && y <= 0.74, BACK = (x, y, z) => z < -0.3 && y <= 0.74, ALL = () => true, LOWER = (x, y, z) => y <= 0.62;
const avg = (h, f, reg = ALL) => { let s = 0, n = 0; h.each((i, x, y, z) => { if (reg(x, y, z)) { s += f(i); n++; } }); return s / (n || 1); };
const ramp = (v, bad, good) => clamp((v - bad) / (good - bad));
const band = (v, lo, hi, soft) => v < lo ? clamp(1 - (lo - v) / soft) : v > hi ? clamp(1 - (v - hi) / soft) : 1;
const ratio = (h, reg) => avg(h, i => h.len[i] / h.len0[i], reg);
const fringeInEyes = h => { let n = 0; for (let i = 0; i < h.N; i++) { if (h.braidOf[i] >= 0) continue; for (let k = 2; k < P; k++) { const o = (i * P + k) * 3, y = h.rest[o + 1]; if (h.rest[o + 2] > 0.6 && Math.abs(h.rest[o]) < 0.58 && y < 0.3 && y > -0.4) { n++; break; } } } return n; };
// share of the hair that is close to a colour
const hsl = {}, tmp = new THREE.Color();
const isColor = (r, g, b, target) => { const d = Math.hypot(Math.sqrt(r) - Math.sqrt(target.r), Math.sqrt(g) - Math.sqrt(target.g), Math.sqrt(b) - Math.sqrt(target.b)); return d < 0.3; };
// Things tied into the hair: plaits and ponytails hang, buns do not.
const buns = h => h.braids.filter(b => b.bun), tails = h => h.braids.filter(b => !b.bun && b.woven <= 0.25);
const bothSides = (a, off = 0.25) => a.some(b => b.n[0] > off) && a.some(b => b.n[0] < -off) ? 1 : 0, gathered = a => a.reduce((s, b) => s + b.mem.length, 0);
const colorShare = (h, hex) => { const t = C(hex); return avg(h, i => { let n = 0; for (let k = 2; k < P; k += 3) { const o = (i * P + k) * 3; if (isColor(h.col[o], h.col[o + 1], h.col[o + 2], t)) n++; } return n / 5; }); };
const colorsUsed = h => { const bins = {}; for (let i = 0; i < h.N; i++) for (let k = 2; k < P; k += 4) { const o = (i * P + k) * 3; if (Math.hypot(h.col[o] - h.natural[i * 3], h.col[o + 1] - h.natural[i * 3 + 1], h.col[o + 2] - h.natural[i * 3 + 2]) < 0.06) continue; tmp.setRGB(h.col[o], h.col[o + 1], h.col[o + 2]).getHSL(hsl); const key = hsl.s < 0.2 ? 'n' : Math.floor(hsl.h * 8); bins[key] = (bins[key] || 0) + 1; } return Object.values(bins).filter(v => v > 40).length; };
BHS.effects = h => { const e = []; const t = (n, v) => v && e.push(n);
  t('colour', colorsUsed(h) >= 1); t('rainbow', colorsUsed(h) >= 4); t('clips', h.acc.length >= 2); t('dressed', h.wear.hat || h.wear.glasses); t('braids', h.braids.length > buns(h).length); t('buns', buns(h).length >= 1); t('spikes', avg(h, i => h.lift[i] > 0.5 ? 1 : 0) > 0.15); t('curls', h.start !== 'curly' && avg(h, i => h.curl[i]) > 0.25);
  t('swirl', avg(h, i => h.swirl[i]) > 0.2); t('puff', avg(h, i => h.fluff[i]) > 0.35); t('frizz', avg(h, i => h.frizz[i]) > 0.7); t('sparkle', h.glit.length > 25); t('length', Math.abs(ratio(h, ALL) - 1) > 0.25); return e; };

// Goals: q(h) returns 0..1. `keep` goals only matter once the main ones are met.
const G = {
  trim: (reg, lo, hi, ok, bad) => ({ q: h => { const r = ratio(h, reg); return r > hi ? ramp(r, 0.99, hi) : band(r, lo, hi, 0.35); }, ok, bad: h => ratio(h, reg) > hi ? bad : 'Eek, that is a lot shorter than I meant.' }),
  keep: (reg, bad) => ({ keep: true, q: h => ramp(ratio(h, reg), 0.45, 0.82), ok: '', bad: () => bad }),
  shorterThan: (reg, L, ok, bad) => ({ q: h => 1 - ramp(avg(h, i => h.len[i], reg), L, L * 2.6), ok, bad: () => bad }),
  attr: (a, lo, hi, ok, bad, reg) => ({ q: h => ramp(avg(h, i => h[a][i], reg), lo, hi), ok, bad: () => bad }),
  color: (name) => ({ q: h => ramp(colorShare(h, colorHex(name)), 0.05, 0.65), ok: `${name} hair! I feel brand new.`, bad: () => `I was hoping for more ${name.toLowerCase()}.` }),
  braids: (n, ok, bad) => ({ q: h => { const w = h.braids.filter(b => b.woven > 0.25).length, t = w + (h.braids.length - w - buns(h).length) * 0.4; return t <= n ? t / n : clamp(1 - (t - n) * 0.2, 0.4); }, ok, bad: () => bad }),
  buns: (n, ok, bad) => ({ q: h => { const k = buns(h).length; return k <= n ? k / n : clamp(1 - (k - n) * 0.2, 0.4); }, ok, bad: () => bad }),
  tails: (n, ok, bad) => ({ q: h => { const k = tails(h).length; return k <= n ? k / n : clamp(1 - (k - n) * 0.2, 0.4); }, ok, bad: () => bad }),
  wear: (slot, type, ok, bad) => ({ q: h => { const w = h.wear[slot]; return !w ? 0 : !type || w.type === type ? 1 : 0.4; }, ok, bad: () => bad }),
  clips: (type, n, ok, bad) => ({ q: h => clamp(h.acc.filter(a => !type || a.type === type).length / n), ok, bad: () => bad })
};
const R = (id, say, need, start, goals) => ({ id, say, need, start, goals });
BHS.REQUESTS = [
  R('top', 'Just a bit off the top, please!', [], 'medium', [G.trim(TOP, 0.35, 0.85, 'Nice and tidy on top!', 'The top still feels long.'), G.keep(SIDE, 'I only wanted the top cut, not the sides!')]),
  R('fringe', 'I keep bumping into things. Can you get this hair out of my eyes?', [], 'shaggy', [{ q: h => 1 - ramp(fringeInEyes(h), 9, 40), ok: 'I can see! Was that lamp always there?', bad: () => 'Hello? It is still dark in here.' }, G.keep(BACK, 'It is so breezy at the back now.')]),
  R('buzz', 'It is boiling outside. Buzz it all off!', [], 'medium', [G.shorterThan(ALL, 0.22, 'Ahh, so cool and breezy!', 'I still feel hot. There is hair left!')]),
  R('brush', 'Brush cut, please! Short all round, and fuzzy like a hedgehog on top.', [], 'medium', [{ q: h => 1 - ramp(avg(h, i => h.len[i], LOWER), 0.2, 0.6), ok: 'So neat! Go on, feel how fuzzy it is.', bad: () => 'The sides should be much shorter.' }, { q: h => band(avg(h, i => h.len[i], TOP), 0.1, 0.42, 0.3), ok: 'Bristly! I love it.', bad: h => avg(h, i => h.len[i], TOP) > 0.42 ? 'The top is too long to stand up.' : 'I wanted a little fuzz left on top.' }]),
  R('mud', 'I fell in a puddle. Can you wash my hair?', [], 'muddy', [{ q: h => 1 - ramp(avg(h, i => h.dirt[i]), 0.06, 0.8), ok: 'Squeaky clean! I smell like strawberries.', bad: () => 'I think there is still mud in there.' }, G.keep(ALL, 'I wanted a wash, not a chop!')]),
  R('sides', 'Short back and sides, but leave the top long.', [], 'medium', [G.shorterThan(SIDE, 0.38, 'Very smart! Look at those sides.', 'The sides are still a bit bushy.'), G.shorterThan(BACK, 0.42, 'The back feels great.', 'The back still tickles my neck.'), G.keep(TOP, 'Oh no, where did my long top go?')]),
  R('half', 'I have had long hair forever. Chop it to about half!', [], 'long', [G.trim(ALL, 0.36, 0.68, 'So light and swishy!', 'Hmm, it is still very long.')]),
  R('twobraids', 'Two braids, please! One on each side.', ['braider'], 'long', [G.braids(2, 'My braids are perfect! Swish, swish.', 'I wanted two braids.'), { q: h => h.braids.some(b => b.n[0] > 0.25) && h.braids.some(b => b.n[0] < -0.25) ? 1 : 0, ok: 'One on each side, just right.', bad: () => 'There should be one on each side.' }, G.keep(ALL, 'I wanted braids, not a big chop!')]),
  R('onebraid', 'Can you do one big braid down my back?', ['braider'], 'long', [G.braids(1, 'What a braid! I feel like a pirate captain.', 'Where is my one big braid?'), { q: h => { const b = h.braids[0]; return b ? clamp(b.mem.length / 130) * (b.n[2] < 0.1 ? 1 : 0.4) : 0; }, ok: 'So thick and long!', bad: () => 'I wanted a really big one at the back.' }]),
  R('manybraids', 'Braids everywhere! As many as you can!', ['braider'], 'long', [{ q: h => clamp(h.braids.filter(b => b.woven > 0.2).length / 6), ok: 'So many braids! I cannot count them all.', bad: () => 'I wanted even more braids!' }]),
  R('pony', 'I have football today. Just a ponytail, please.', ['braider'], 'long', [{ q: h => h.braids.length > buns(h).length ? 1 : 0, ok: 'Ready to score some goals!', bad: () => 'I needed a ponytail for football.' }, { q: h => clamp(h.braids.reduce((s, b) => s + b.mem.length, 0) / 130), ok: 'Nothing is falling in my face!', bad: () => 'Lots of hair escaped the ponytail.' }]),
  R('twotails', 'Two ponytails, please! One on each side.', ['ties'], 'long', [G.tails(2, 'Swish, swish! I have two tails now. Well, three.', 'I wanted two ponytails.'), { q: h => bothSides(tails(h)), ok: 'One on each side, just right.', bad: () => 'There should be one on each side.' }, G.keep(ALL, 'Ponytails need long hair!')]),
  R('fountain', 'Can you do a ponytail right on top, like a pineapple?', ['ties'], 'long', [G.tails(1, 'I am a pineapple! Hooray!', 'I wanted one ponytail on top.'), { q: h => tails(h).some(b => b.n[1] > 0.85) ? 1 : 0, ok: 'Right on top, just like a pineapple!', bad: () => 'It should be right on top of my head.' }]),
  R('ballet', 'I have ballet today. One neat bun, please!', ['bun'], 'long', [G.buns(1, 'Look, I can twirl and it stays put!', 'I need one bun for ballet.'), { q: h => clamp(gathered(buns(h)) / 110), ok: 'So neat! My teacher will be proud.', bad: () => 'Lots of hair escaped the bun.' }, G.keep(ALL, 'A bun needs long hair!')]),
  R('twobuns', 'Two buns on top, please! Like teddy bear ears.', ['bun'], 'long', [G.buns(2, 'Now I have extra ears!', 'I wanted two buns.'), { q: h => bothSides(buns(h)), ok: 'One on each side. Perfect teddy ears!', bad: () => 'There should be one on each side.' }, G.keep(ALL, 'Buns need long hair!')]),
  R('manybuns', 'Buns, buns, buns! Cover my whole head in little ones!', ['bun'], 'long', [{ q: h => clamp(buns(h).length / 5), ok: 'I look like a bakery!', bad: () => 'I wanted even more buns!' }]),
  R('curls', 'I dream of bouncy curls. Boing!', ['curler'], 'medium', [G.attr('curl', 0.1, 0.62, 'Boing boing boing!', 'I wanted it curlier.'), G.keep(ALL, 'Curls need some hair to curl!')]),
  R('sleek', 'My curls are a jungle. Make it smooth and straight!', ['straightener'], 'curly', [{ q: h => 1 - ramp(avg(h, i => h.curl[i]), 0.15, 0.85), ok: 'Smooth as a slide!', bad: () => 'It is still pretty curly.' }, G.keep(ALL, 'It got awfully short.')]),
  R('rock', 'I am in a rock band. Give me spikes!', ['gel'], 'medium', [G.attr('lift', 0.08, 0.5, 'ROCK AND ROLL!', 'I need more spikes for the show.')]),
  R('mohawk', 'Mohawk, please! Short sides and spiky in the middle.', ['gel'], 'medium', [{ q: h => 1 - ramp(avg(h, i => h.len[i], x => Math.abs(x) > 0.52), 0.25, 0.75), ok: 'The sides are super short!', bad: () => 'A mohawk needs shorter sides.' }, { q: h => ramp(avg(h, i => h.lift[i] * clamp(h.len[i] / 0.45), x => Math.abs(x) < 0.26), 0.08, 0.6), ok: 'Look at that mohawk stand!', bad: () => 'The middle should stand up tall.' }]),
  ...['Pink', 'Blue', 'Purple', 'Green'].map(n => R('dye' + n, `My favourite colour is ${n.toLowerCase()}. Can my hair be ${n.toLowerCase()} too?`, ['dye'], 'medium', [G.color(n), G.keep(ALL, 'It is a lovely colour, but where did the rest go?')])),
  R('party', 'Silly party hair, please! The sillier the better!', ['dye'], 'medium', [{ q: h => clamp(BHS.effects(h).length / 4), ok: 'HA HA! Everyone at the party will love it!', bad: () => 'Good start, but it could be way sillier.' }]),
  R('bows', 'I love bows! Can I have three?', ['clips'], 'medium', [G.clips('bow', 3, 'Bows! Bows! Bows!', 'I asked for three bows.')]),
  R('garden', 'Turn my head into a flower garden!', ['clips'], 'curly', [G.clips('flower', 5, 'A bee just followed me. It works!', 'My garden needs more flowers.')]),
  R('friends', 'Can some butterflies live in my hair?', ['clips'], 'long', [G.clips('butterfly', 4, 'They are fluttering! Hello, little friends.', 'I hoped for more butterflies.')]),
  R('birthday', 'It is my birthday! Can I wear a party hat?', ['dress'], 'medium', [G.wear('hat', 'party', 'Hip hip hooray! Who wants cake?', 'I need a party hat for my birthday.')]),
  R('clever', 'I want to look very clever. Glasses, please!', ['dress'], 'medium', [G.wear('glasses', '', 'I feel cleverer already. Two plus two is... fish!', 'I need glasses to look clever.')]),
  R('beach', 'I am off to the beach! I need a sun hat and sunglasses.', ['dress'], 'long', [G.wear('hat', 'sunhat', 'Perfect! Now, where is my bucket?', 'I need a sun hat for the beach.'), G.wear('glasses', 'shades', 'So cool! The sun cannot catch me.', 'I need sunglasses for the beach.')]),
  R('big', 'Make it BIG. Bigger than my sister\'s!', ['dryer'], 'medium', [G.attr('fluff', 0.05, 0.42, 'It is HUGE! She will be so jealous.', 'Hmm, my sister\'s is still bigger.'), G.keep(ALL, 'Big hair needs hair!')]),
  R('grow', 'I cut my own hair. It went badly. Can you make it long again?', ['tonic'], 'short', [{ q: h => ramp(ratio(h, ALL), 1.1, 2.3), ok: 'It is back! I promise never to do that again.', bad: () => 'Can it be a little longer?' }]),
  R('sparkle', 'I want to twinkle like the night sky.', ['glitter'], 'long', [{ q: h => clamp(h.glit.length / 70), ok: 'I am a galaxy!', bad: () => 'A few more twinkles, maybe?' }]),
  R('even', 'My brother cut this. Please make it all even!', ['mower'], 'shaggy', [{ q: h => { const m = avg(h, i => h.len[i]); return (1 - ramp(Math.sqrt(avg(h, i => (h.len[i] - m) ** 2)), 0.09, 0.3)) * (m < 0.8 ? 1 : 0.2); }, ok: 'So neat! Like a fresh football pitch.', bad: () => 'Some bits are still longer than others.' }]),
  R('shock', 'Make me look like I was hit by lightning!', ['balloon'], 'medium', [G.attr('frizz', 0.1, 0.62, 'BZZZT! I look electric!', 'I should look more shocked than this.')]),
  R('rainbow', 'Can I be a rainbow?', ['rainbow'], 'long', [{ q: h => clamp(colorsUsed(h) / 4), ok: 'I am every colour at once!', bad: () => 'Rainbows have more colours than that.' }]),
  R('cloud', 'I want to look like a cloud. A soft one.', ['candy'], 'medium', [G.attr('fluff', 0.1, 0.65, 'So soft! I might float away.', 'Clouds are puffier than this.')]),
  R('icecream', 'I am so hungry. Make my hair look like ice cream!', ['swirler'], 'long', [G.attr('swirl', 0.08, 0.6, 'Yum! Nobody lick me, please.', 'It needs a bit more swirl.')])
];
// Free cut: most clients ask for something, and nobody leaves upset if you do your own thing.
BHS.FREE_ASKS = 0.85;
BHS.FREE_OWN = ['That is not what I asked for, but I like it!', 'Ooh, a surprise! I did not expect that.', 'Your idea was fun too!'];
BHS.FREE = ['Surprise me!', 'You are the artist. Do anything you like!', 'I trust you. Go wild!', 'I just came for the fun. Your choice!'];

/* ---------- "make me look like this picture" ---------- */
const paint = (h, i, f) => { const c = new THREE.Color(); for (let k = 0; k < P; k++) { f(k / SEG, c); const o = (i * P + k) * 3; h.col[o] = c.r; h.col[o + 1] = c.g; h.col[o + 2] = c.b; } };
const clip = (h, type, color, dir) => { let best = 9, at = 0; h.each((i, x, y, z) => { const d = Math.hypot(x - dir[0], y - dir[1], z - dir[2]); if (d < best) { best = d; at = i; } }); h.addAcc(type, color, { i: at, k: 4 }); };
BHS.PICTURES = [
  { id: 'bowl', need: [], start: 'shaggy', f: h => h.each((i, x, y, z) => { h.neatComb(i, true); h.frizz[i] = 0; h.len[i] = clamp(0.2 + (y - 0.08) * 0.95 - Math.max(0, z) * 0.12, 0.2, 1.1); }) },
  { id: 'mop', need: [], start: 'medium', f: h => h.each((i, x, y) => { h.len[i] = y > 0.72 ? 0.85 : 0.12; }) },
  { id: 'brush', need: [], start: 'medium', f: h => h.each((i, x, y) => { h.len[i] = y > 0.6 ? 0.28 : 0.09; }) },
  { id: 'pixie', need: [], start: 'long', f: h => h.each((i, x, y, z) => { h.len[i] = 0.42; }) },
  { id: 'monk', need: [], start: 'medium', f: h => h.each((i, x, y) => { h.len[i] = y > 0.72 ? 0.1 : 0.85; }) },
  { id: 'pigtails', need: ['braider', 'clips'], start: 'long', f: h => { h.addBraid(0.95, 0.3, 0, 1.4, 0.8, 0xff5a8a); h.addBraid(-0.95, 0.3, 0, 1.4, 0.8, 0xff5a8a); clip(h, 'bow', 0xff4f9a, [0.6, 0.7, 0.4]); clip(h, 'bow', 0xff4f9a, [-0.6, 0.7, 0.4]); } },
  { id: 'teddy', need: ['bun', 'clips'], start: 'long', f: h => { h.addBraid(0.62, 0.72, 0.1, 1.2, 0, 0xff5a8a, true); h.addBraid(-0.62, 0.72, 0.1, 1.2, 0, 0xff5a8a, true); clip(h, 'flower', 0xffffff, [0.1, 0.8, 0.6]); } },
  { id: 'punk', need: ['gel', 'dye'], start: 'medium', f: h => h.each((i, x) => { const m = Math.abs(x) < 0.34; h.len[i] = m ? 0.95 : 0.1; h.lift[i] = m ? 1 : 0; if (m) paint(h, i, (t, c) => c.setHex(0x3fb84a)); }) },
  { id: 'gumball', need: ['dye', 'curler'], start: 'medium', f: h => h.each(i => { h.curl[i] = 1; h.fluff[i] = 0.1; paint(h, i, (t, c) => c.setHex(0xff4f9a)); }) },
  { id: 'mermaid', need: ['dye'], start: 'long', f: h => h.each(i => paint(h, i, (t, c) => c.setHex(t < 0.45 ? 0x8a45d6 : 0x6fe0c0))) },
  { id: 'dips', need: ['dye'], start: 'long', f: h => h.each(i => { const o = h.natural.slice(i * 3, i * 3 + 3); paint(h, i, (t, c) => t < 0.55 ? c.setRGB(...o) : c.setHex(0x2f7fe8)); }) },
  { id: 'dandelion', need: ['gel', 'dryer'], start: 'medium', f: h => h.each(i => { h.len[i] = 0.8; h.lift[i] = 1; h.fluff[i] = 0.5; }) },
  { id: 'sundae', need: ['swirler', 'dye', 'clips'], start: 'long', f: h => { h.each((i, x, y) => { h.swirl[i] = 1; const pink = i % 3 === 0; paint(h, i, (t, c) => c.setHex(pink ? 0xff4f9a : 0xfbf6ee)); }); clip(h, 'cherry', 0xe0203a, [0, 1, 0]); h.acc[0].k = SEG; } },
  { id: 'crowned', need: ['curler', 'clips'], start: 'long', f: h => { h.each(i => { h.curl[i] = 0.9; }); clip(h, 'crown', 0xffc02e, [0, 0.97, 0.2]); h.acc[0].k = 2; } }
];
/* ---------- dress-up parties ----------
   Each has three wishes, ticked off while she works. q(h): 0..1, and 1 ticks it.
   use: what tapping the wish picks up. f: the picture on the party's card.
   The hat or glasses whose `prize` is the party's id can be borrowed during it and kept after winning. */
const dyed = (h, name) => { const t = C(colorHex(name)); return avg(h, i => { let n = 0; for (let k = 2; k < P; k += 3) { const o = (i * P + k) * 3, N = i * 3; if (Math.hypot(h.col[o] - h.natural[N], h.col[o + 1] - h.natural[N + 1], h.col[o + 2] - h.natural[N + 2]) > 0.06 && isColor(h.col[o], h.col[o + 1], h.col[o + 2], t)) n++; } return n / 5; }); };
const changed = h => avg(h, i => { let n = 0; for (let k = 2; k < P; k += 3) { const o = (i * P + k) * 3, N = i * 3; if (Math.hypot(h.col[o] - h.natural[N], h.col[o + 1] - h.natural[N + 1], h.col[o + 2] - h.natural[N + 2]) > 0.06) n++; } return n / 5; });
const wearWish = (type, text) => ({ text, miss: text.toLowerCase(), use: { tool: 'dress', wear: type }, q: h => Object.values(h.wear).some(w => w && w.type === type) ? 1 : 0 });
BHS.dyed = dyed;
BHS.THEMES = [
  { id: 'pirate', name: 'Pirate', title: 'a pirate', say: 'Ahoy! I am going to a party. Make me a pirate!', ok: 'Arrr! Now, who has seen my treasure?', prize: 'patch', start: 'long', card: 'dog', bg: '#9fd6ea',
    wishes: [
      wearWish('pirate', 'A pirate hat'),
      { text: 'One big braid', miss: 'one big braid', use: { tool: 'braider', size: 2 }, q: h => clamp(Math.max(0, ...h.braids.filter(b => !b.bun).map(b => b.mem.length * (b.woven > 0.25 ? 1 : 0.4))) / 100) },
      { text: 'A bright red stripe', miss: 'a bright red stripe', use: { tool: 'dye', colors: ['Red'] }, q: h => clamp(dyed(h, 'Red') / 0.045) }
    ],
    f: h => { h.each((i, x, y, z) => { if (x > 0.3 && x < 0.62 && z > -0.2) paint(h, i, (t, c) => c.setHex(0xe32636)); }); h.addBraid(-0.8, 0.1, 0.2, 1.1, 0.8, 0xffc02e); h.setWear('hat', { type: 'pirate', color: 0x241c2c, size: 1, turn: 0 }); h.setWear('glasses', { type: 'patch', color: 0x241c2c, size: 1, turn: 0 }); } },
  { id: 'mermaid', name: 'Mermaid', title: 'a mermaid', say: 'It is a party under the sea! Make me a mermaid!', ok: 'Splish, splash! Now I only need a tail.', prize: 'tiara', start: 'long', card: 'cat', bg: '#a9ead9',
    wishes: [
      { text: 'Purple and mint hair', miss: 'purple and mint hair', use: { tool: 'dye', colors: ['Purple', 'Mint'] }, q: h => (clamp(dyed(h, 'Purple') / 0.2) + clamp(dyed(h, 'Mint') / 0.2)) / 2 },
      { text: 'Wavy curls', miss: 'more wavy curls', use: { tool: 'curler', size: 2 }, q: h => clamp(avg(h, i => h.curl[i]) / 0.42) },
      wearWish('tiara', 'A shell tiara')
    ],
    f: h => { h.each(i => { h.curl[i] = 0.8; paint(h, i, (t, c) => c.setHex(t < 0.45 ? 0x8a45d6 : 0x6fe0c0)); }); h.setWear('hat', { type: 'tiara', color: 0xff8fc0, size: 1, turn: 0 }); } },
  { id: 'unicorn', name: 'Unicorn', title: 'a unicorn', say: 'I am off to a magic party. Make me a unicorn!', ok: 'I feel so magical! Neigh!', prize: 'horn', start: 'long', card: 'pig', bg: '#e3d2fb',
    wishes: [
      { text: 'Rainbow hair', miss: 'more rainbow hair', use: { tool: 'rainbow', size: 2 }, q: h => Math.min(clamp(colorsUsed(h) / 4), clamp(changed(h) / 0.35)) },
      { text: 'Lots of glitter', miss: 'more glitter', use: { tool: 'glitter', size: 2 }, q: h => clamp(h.glit.length / 50) },
      wearWish('horn', 'A unicorn horn')
    ],
    f: h => { h.each(i => paint(h, i, (t, c) => c.setHSL((t * h.len[i] * 0.75 + 0.02) % 1, 0.95, 0.6))); for (let i = 0; i < 80; i++) h.addGlitter(Math.random() * h.N | 0, 2 + (Math.random() * (P - 3) | 0)); h.setWear('hat', { type: 'horn', color: 0xfbf6ee, size: 1, turn: 0 }); } }
];
BHS.judgeTheme = (theme, h) => { const left = theme.wishes.filter(w => w.q(h) < 1); return { stars: 5 - Math.min(2, left.length), won: !left.length, line: left.length ? `I like it! I would love ${left[0].miss} too.` : theme.ok }; };
// Compare against the picture, relative to how far off the client was to begin with.
BHS.pictureGoals = (pic, before, target) => {
  const T = target, col = (A, B) => { let s = 0; for (let j = 0; j < A.length; j += 9) s += Math.min(1, Math.hypot(Math.sqrt(A[j]) - Math.sqrt(B[j]), Math.sqrt(A[j + 1]) - Math.sqrt(B[j + 1]), Math.sqrt(A[j + 2]) - Math.sqrt(B[j + 2]))); return s / (A.length / 9); };
  const mean = (A, B, cap = 9) => { let s = 0; for (let i = 0; i < A.length; i++) s += Math.min(cap, Math.abs(A[i] - B[i])); return s / A.length; };
  const goals = [], rel = (name, err, floor, ok, bad) => { const e0 = err(before); goals.push(e0 > floor ? { q: h => clamp((1 - err(h) / e0) / 0.62), ok, bad: () => bad } : { keep: true, q: h => clamp(1 - (err(h) - e0 - 0.05) / 0.4), ok: '', bad: () => bad }); };
  const braided = T.braids.length > 0;
  rel('length', s => mean(s.len, T.len, 0.8), 0.12, 'The length is just like the picture!', 'The length does not match my picture.');
  rel('colour', s => col(s.col, T.col), 0.08, 'You got the colours just right!', 'The colours are not quite like the picture.');
  if (!braided) for (const [a, ok, bad] of [['curl', 'The curls are spot on!', 'The curls do not match my picture.'], ['lift', 'It stands up just like the picture!', 'The spikes do not match my picture.'], ['fluff', 'So puffy, just like the photo!', 'The puffiness is not quite right.'], ['swirl', 'What a swirl!', 'The swirl does not match my picture.']]) rel(a, s => mean(s[a], T[a]), 0.12, ok, bad);
  const nBuns = buns(T).length, nBraids = T.braids.length - nBuns;
  if (nBraids) goals.push(G.braids(nBraids, 'The braids match!', 'The braids do not match my picture.'));
  if (nBuns) goals.push(G.buns(nBuns, 'The buns match!', 'The buns do not match my picture.'));
  for (const type of new Set(T.acc.map(a => a.type))) { const n = T.acc.filter(a => a.type === type).length; goals.push(G.clips(type, n, `I love the ${type}!`, `The picture has ${n > 1 ? n + ' ' + type + 's' : 'a ' + type}.`)); }
  return goals;
};
BHS.judge = (h, goals) => {
  const rs = goals.map(g => ({ g, v: g.q(h) })), main = rs.filter(r => !r.g.keep), keep = rs.filter(r => r.g.keep), m = a => a.reduce((s, r) => s + r.v, 0) / (a.length || 1);
  const score = m(main) * (keep.length ? 0.55 + 0.45 * m(keep) : 1), worst = rs.slice().sort((a, b) => a.v - b.v)[0], best = main.slice().sort((a, b) => b.v - a.v)[0];
  const stars = score > 0.84 ? 5 : score > 0.64 ? 4 : score > 0.42 ? 3 : score > 0.2 ? 2 : 1;
  return { score, stars, line: stars >= 4 ? best.g.ok : worst.g.bad(h) };
};
}
