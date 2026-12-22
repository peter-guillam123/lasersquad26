// Four jobs. Each map is drawn in text; `legend` turns characters into tiles and
// `marks` puts people, props and items on them. Digits 1 and 2 are the two drop points.
import { dist } from './rules.js';

const wall = { k: 'wall', hp: 26 }, hard = { k: 'wall' };
const base = {
  '.': { k: 'floor' }, 1: { k: 'floor' }, 2: { k: 'floor' }, e: { k: 'floor', f: 'exit' },
  '#': wall, X: hard, G: { k: 'glass' }, '+': { k: 'door' }, L: { k: 'door', locked: true },
  c: { k: 'low', hp: 12, p: 'crate' }, C: { k: 'tall', hp: 24, p: 'container' }, b: { k: 'barrel' },
  d: { k: 'low', hp: 10, p: 'desk' }, ' ': { k: 'void', f: 'none' }, '~': { k: 'water', f: 'none' }, P: { k: 'low', p: 'prop' }, r: { k: 'low', hp: 20, p: 'rock' },
};
const has = (f) => (G) => !!G.flags[f];
const carried = (id) => (G) => G.items.some((i) => i.id === id && i.carrier && G.units.some((u) => u.id === i.carrier && u.side === 'P'));
const near = (G, x, y, r) => G.units.some((u) => u.side === 'P' && !u.down && !u.gone && dist(u.x, u.y, x, y) <= r);
const once = (G, k) => (G.flags[k] ? false : (G.flags[k] = true));

// ---------------------------------------------------------------------------------------
const cold = {
  id: 'cold', name: 'Cold Open', place: 'Halvard Pass, 03:40', theme: 'snow', sight: 14,
  hook: 'Break in, pick up, drive off.',
  brief: [
    'Perpetua stores what it can’t explain in small depots nobody visits. This one has a courier case in the strongroom.',
    'Four bailiffs on the night shift, and they’re cold and bored. Go through the depot, take the case and leave in their snow-crawler.',
  ],
  tip: 'Unalerted guards can’t see behind themselves. If nobody survives to use the radio, there is no alarm.',
  crew: ['gold', 'secret', 'joy'], purse: 360, par: 12,
  drops: [{ name: 'Tree line', note: 'Quiet. A lone guard with his back to you.' }, { name: 'East ridge', note: 'Closer to the crawler, more eyes on you.' }],
  face: [7, 5], shiny: 'Someone’s christening spoon', prize: 'hymnal',
  map: [
    '^^^^^^^^^^^^^^^^^^^^^^^^^^',
    '^......^...........^.eee.^',
    '^.^..................eee.^',
    '^...######+######...c....^',
    '^...#....#......#.......^^',
    '^...#.s..#..dd..#..cc....^',
    '^...#....+...A..G........^',
    '^...######......G...R....^',
    '^.^.#....#..cc..+......b.^',
    '^...#.V..L......#..B.....^',
    '^...#....#..D...#.....c..^',
    '^...##########+##.....c..^',
    '^........................^',
    '^...cc.....b....cc...C...^',
    '^...........H........C.2.^',
    '^..^...cc.............2..^',
    '^.......1....cc..^.....2.^',
    '^.^...1..................^',
    '^.......1..^.......^.....^',
    '^^^^^^^^^^^^^^^^^^^^^^^^^^',
  ],
  legend: { ...base, '^': { k: 'tall', p: 'pine' } },
  indoor: [[4, 3, 16, 11]], floors: [[4, 3, 16, 11, 'plate']],
  marks: {
    A: { foe: 'guard', dir: 2, look: [2, 0, 2, 4] },
    B: { foe: 'guard', dir: 2, route: [[18, 6], [19, 12], [22, 12], [20, 4]] },
    H: { foe: 'guard', dir: 6, look: [6, 6, 0, 6] },
    D: { tile: 'P', prop: { kind: 'terminal', name: 'Strongroom terminal', verb: 'Unlock the strongroom', flag: 'unlocked', unlock: [[9, 9]], hackable: true } },
    R: { tile: 'P', prop: { kind: 'mast', name: 'Radio mast', verb: 'Pull the radio mast fuse', flag: 'mast', hackable: true } },
    V: { item: { kind: 'case', name: 'Courier case', flag: 'case', must: true } },
    s: { item: { kind: 'shiny', name: 'Christening spoon', shiny: true, flag: 'shiny' } },
  },
  objectives: [
    { id: 'case', text: 'Take the courier case from the strongroom', done: carried('V') },
    { id: 'mast', tier: 1, text: 'Pull the fuse on the radio mast', done: has('mast') },
    { id: 'clean', tier: 2, text: 'Leave no bailiff standing', done: (G) => !G.units.some((u) => u.side === 'E' && !u.dead) },
    { id: 'exit', exit: true, text: 'Get the crew to the snow-crawler' },
    { id: 'shiny', optional: true, text: 'Find something shiny', done: has('shiny') },
    { id: 'quiet', optional: true, keep: true, text: 'Never let the alarm go off', failed: (G) => G.alarm },
  ],
  setup(G, a) {
    if (G.tier >= 1) a.spawn('hound', 7, 6, { state: 'idle', dir: 2, how: 'silent' });
    if (G.tier >= 2) { a.spawn('guard', 20, 2, { state: 'idle', dir: 3, how: 'silent' }); a.spawn('warden', 13, 12, { state: 'idle', dir: 2, look: [0, 2, 4, 2], how: 'silent' }); }
  },
  onUse(G, a, p) { if (p.id === 'D') a.radio('mudlark', 'That’s the strongroom open. The case is through the door on the west side.'); if (p.id === 'R') a.radio('mudlark', 'Mast’s down. Nobody’s phoning home tonight.'); },
  onPick(G, a, it) { if (it.id === 'V') a.radio('mudlark', 'Got it. The crawler’s in the north-east corner. Don’t scratch it, we’re keeping it.'); },
  onAlarm(G, a) { a.radio('mudlark', G.flags.mast ? 'They’re awake, but with no mast it’s only them.' : 'Alarm. A response team is coming up the road from the east.'); if (!G.flags.mast) G.flags.response = G.turn + 3; },
  onFoeTurn(G, a) {
    // Coached first mission: a bailiff walks out across open snow, so the player sees opportunity fire work for them.
    if (G.flags.visitor) { delete G.flags.visitor; G.flags.visited = true; a.spawn('guard', 14, 10, { dir: 4, how: 'silent' }); G.units[G.units.length - 1].stroll = [[14, 11], [14, 12], [14, 13], [14, 14]]; }
    if (G.flags.response === G.turn && !G.flags.mast) { a.banner('Response team', 'Arriving from the east', 'bad'); a.spawn('guard', 24, 12); if (G.tier >= 1) a.spawn('guard', 24, 13); } },
  next(G) {
    if (!G.flags.unlocked) return { prop: 'D' };
    if (!carried('V')(G)) return { item: 'V' };
    if (G.tier >= 1 && !G.flags.mast) return { prop: 'R' };
    if (G.tier >= 2 && G.units.some((u) => u.side === 'E' && !u.dead)) return { hunt: true };
    return { exit: true };
  },
};

// ---------------------------------------------------------------------------------------
const orchard = {
  id: 'orchard', name: 'The Glass Orchard', place: 'Biodome 9, visiting hours over', theme: 'orchard', sight: 14,
  hook: 'Get a botanist out of a greenhouse full of guards.',
  brief: [
    'The case holds a ledger of everything Perpetua ever stole. It’s encrypted. Dr Imogen Vale hid the key in the DNA of a pear, and Perpetua is keeping her until she says which one.',
    'Free her from the lab and bring her out alive. The whole place is glass: everybody can see everybody, and broken panes are loud.',
  ],
  tip: 'Silver can open doors and work terminals from 9 tiles away. A music box will empty a room.',
  crew: ['gold', 'secret', 'sorrow', 'silver'], purse: 480, par: 15,
  drops: [{ name: 'Potting shed', note: 'South-west. Plenty of cover, longer walk.' }, { name: 'Irrigation tunnel', note: 'North-west. Close to the lab, and to its guards.' }],
  face: [7, 0], shiny: 'A golden pear', prize: 'cradle',
  map: [
    'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
    'X.2...h..#.....#.....#......hX',
    'X2...hh..#.V...#..d..#.K....hX',
    'X.2......#.....L..d..+......hX',
    'X..2.hh..#.....#...E.#.dd....X',
    'X....hh..#######..S..#..W....X',
    'X........G...G####+####+######',
    'X.hhh.T..G...G...............X',
    'X........+.F.+......T..hh..T.X',
    'X.T..hhh.G...G..hh.....hh....X',
    'X........GGGGG..hh..T......T.X',
    'X..hh.............U..........X',
    'X..hh..A...GGGGGG+GGG..hh....X',
    'X..........G........G..hh..T.X',
    'X.T..hhh...G..dQd...G........X',
    'X..........+....J...+...N....X',
    'X...T......G........G..T..hh.X',
    'X..hh......GGG+GGGGGG.....hh.X',
    'X..hh..T......................X'.slice(0, 29) + 'X',
    'X.........hh....hh....T......X',
    'X..11.....hh....hh........eeeX',
    'X.11..hh.....M........hh..eeeX',
    'X.....hh..............hh..eeeX',
    'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
  ],
  legend: { ...base, h: { k: 'low', hp: 8, p: 'planter' }, T: { k: 'tall', hp: 16, p: 'tree' }, X: { k: 'wall', p: 'dome' } },
  indoor: [[0, 0, 29, 23]],
  floors: [[9, 1, 21, 5, 'tile'], [11, 12, 20, 17, 'tile'], [22, 1, 28, 5, 'tile'], [9, 6, 13, 10, 'moss'], [0, 0, 29, 23, 'grass']],
  marks: {
    E: { foe: 'guard', dir: 4, look: [4, 2, 4, 6] },
    S: { foe: 'warden', dir: 2, min: 1, look: [2, 0, 2, 4] },
    U: { foe: 'guard', dir: 4, route: [[15, 11], [7, 11], [7, 7], [15, 8], [22, 11]] },
    A: { foe: 'guard', dir: 2, look: [2, 0, 2, 4] },
    J: { foe: 'guard', dir: 2, look: [2, 4, 0, 6] },
    N: { foe: 'longcoat', dir: 4, look: [4, 6, 2, 4], min: 1 },
    M: { foe: 'guard', dir: 0, route: [[20, 19], [24, 18], [14, 19], [9, 18]] },
    W: { foe: 'hound', dir: 2, min: 1 },
    V: { tile: 'P', prop: { kind: 'cell', name: 'Dr Vale', verb: 'Cut Dr Vale loose', flag: 'vale' } },
    Q: { tile: 'P', prop: { kind: 'terminal', name: 'Climate control', verb: 'Shut down climate control', flag: 'climate', hackable: true } },
    K: { item: { kind: 'seeds', name: 'Seed cores', flag: 'seeds', must: true, tier: 1 } },
    F: { item: { kind: 'shiny', name: 'Golden pear', shiny: true, flag: 'shiny' } },
  },
  objectives: [
    { id: 'vale', text: 'Free Dr Vale from the lab', done: has('vale') },
    { id: 'seeds', tier: 1, text: 'Take the seed cores from the vault', done: carried('K') },
    { id: 'climate', tier: 2, text: 'Shut down climate control', done: has('climate') },
    { id: 'exit', exit: true, text: 'Bring everyone to the loading dock' },
    { id: 'shiny', optional: true, text: 'Find something shiny', done: has('shiny') },
    { id: 'glass', optional: true, keep: true, text: 'Break no more than two panes', failed: (G) => (G.flags.glass || 0) > 2 },
  ],
  mustLeave: () => ['vale'],
  lose: (G) => (G.units.some((u) => u.id === 'vale' && u.gone) ? 'Dr Vale didn’t make it.' : null),
  setup(G) { if (G.tier === 2) G.units.filter((u) => u.kind === 'guard').slice(0, 2).forEach((u) => u.gear.push('frag')); },
  onUse(G, a, p, u) {
    if (p.id === 'V') {
      G.tiles[p.y * G.w + p.x] = { k: 'floor', f: 'tile', in: 1 };
      a.tile(p.x, p.y, 'floor');
      a.join('vale', p.x, p.y, 0);
      a.radio('vale', 'You’re not from Perpetua. You’re far too quiet. Which way?');
      a.radio('mudlark', 'Loading dock, south-east corner. She can’t fight, so keep her in the middle.');
    }
    if (p.id === 'Q') a.radio('vale', 'The orchard will be fine. The guards will be uncomfortable.');
  },
  onAlarm(G, a) { G.flags.reinf = G.turn + 2; a.radio('mudlark', 'Alarm’s up. Expect company through the loading dock in two turns.'); },
  onFoeTurn(G, a) {
    if (G.flags.reinf !== G.turn) return;
    a.banner('Reinforcements', 'At the loading dock', 'bad');
    a.spawn('guard', 27, 20);
    if (G.tier >= 1) a.spawn(G.tier === 2 ? 'warden' : 'guard', 27, 22);
  },
  next(G) {
    if (!G.flags.vale) return { prop: 'V' };
    if (G.tier >= 1 && !carried('K')(G)) return { item: 'K' };
    if (G.tier >= 2 && !G.flags.climate) return { prop: 'Q' };
    return { exit: true };
  },
};

// ---------------------------------------------------------------------------------------
const CUT = 22;
const train = {
  id: 'train', name: 'The Long Haul', place: 'Perpetua Express, 210 km/h', theme: 'train', sight: 14, hot: false,
  hook: 'A heist on a moving train, before it stops moving.',
  brief: [
    'Reading the ledger needs the Choir, a decryption engine the size of a suitcase. It travels in the front car of a freight train that never stops.',
    'Land on the rear flatcar and fight forward. When it reaches Perpetua City the doors open onto four hundred bailiffs, so be gone by then.',
  ],
  tip: 'Anyone knocked off the side is out of the fight. Joy’s Doorbell knocks people back. So do explosions.',
  crew: ['gold', 'secret', 'joy', 'sorrow', 'silver'], purse: 620, par: 13, limit: [17, 16, 15],
  drops: [{ name: 'Flatcar, left', note: 'Behind the stacked crates.' }, { name: 'Flatcar, right', note: 'Straight onto the outer walkway.' }],
  face: [0, 0], shiny: 'The dining car’s silver bell', prize: 'mirror',
  map: [
    '                                              ',
    ' 1.1...   ..........  ..........  .....eeeeee.',
    ' .1cc..c  .##G++G##.  .#GG+GGG#.  .####+####..',
    ' 1.cc..c  .#......#.  .#..t..t#.  .#......##..',
    ' ..1.b.....+.cc.b.+....+......+....+..c....#..',
    ' ....H.....#..A.C.#....#.t.B..#....#.O...V.+..',
    ' ..2.b.....+.cc...+....+......+....+..c....#..',
    ' 2.cc..c  .#......#.  .#.st..t#.  .#...Z..##..',
    ' .2cc..c  .##G++G##.  .#GGG+GG#.  .####+####..',
    ' 2.2...   ..........  ..........  ...........',
    '                                              ',
  ].map((r) => r.padEnd(46, ' ').slice(0, 46)),
  legend: { ...base, t: { k: 'low', hp: 8, p: 'table' } },
  indoor: [[11, 2, 18, 8], [23, 2, 30, 8], [35, 2, 43, 8]],
  floors: [[11, 3, 18, 7, 'plate'], [23, 3, 30, 7, 'carpet'], [35, 3, 43, 7, 'plate'], [0, 0, 45, 10, 'deck']],
  marks: {
    H: { foe: 'guard', dir: 0, look: [0, 0, 2, 0] },
    A: { foe: 'guard', dir: 4, look: [4, 0, 4, 2] },
    B: { foe: 'warden', dir: 4 },
    O: { foe: 'ox', dir: 4, hold: true },
    Z: { tile: 'P', prop: { kind: 'terminal', name: 'Transponder', verb: 'Kill the transponder', flag: 'transponder', hackable: true } },
    V: { item: { kind: 'choir', name: 'The Choir', flag: 'choir', must: true } },
    s: { item: { kind: 'shiny', name: 'Silver bell', shiny: true, flag: 'shiny' } },
  },
  objectives: [
    { id: 'choir', text: 'Take the Choir from the front car', done: carried('V') },
    { id: 'cut', tier: 1, text: 'Uncouple the rear cars', done: has('cut') },
    { id: 'transponder', tier: 2, text: 'Kill the transponder before turn 10', done: has('transponder'), failed: (G) => G.turn > 10 && !G.flags.transponder, lose: 'The transponder gave you away.' },
    { id: 'exit', exit: true, text: 'Reach the skiff alongside the front car' },
    { id: 'shiny', optional: true, text: 'Find something shiny', done: has('shiny') },
    { id: 'thrown', optional: true, text: 'Knock someone off the train', done: has('thrown') },
  ],
  lose: (G) => (G.turn > train.limit[G.tier] ? 'The train pulled into Perpetua City.' : null),
  setup(G, a) {
    G.props.push({ id: 'K', x: CUT - 1, y: 3, kind: 'lever', name: 'Coupling release', verb: 'Uncouple the rear cars', flag: 'cut', ap: 4, hackable: false,
      only: undefined });
    G.tiles[3 * G.w + CUT - 1] = { k: 'low', p: 'prop' };
    G.flags.limit = train.limit[G.tier];
    if (G.tier >= 1) { a.spawn('guard', 27, 6, { state: 'idle', dir: 4, how: 'silent' }); a.spawn('longcoat', 32, 5, { state: 'idle', dir: 4, how: 'silent' }); }
    if (G.tier >= 2) { a.spawn('hound', 14, 4, { state: 'idle', dir: 4, how: 'silent' }); a.spawn('turret', 34, 1, { state: 'idle', dir: 4, how: 'silent' }); }
  },
  tick(G) {
    // The lever only works once nobody would be left behind.
    const k = G.props.find((p) => p.id === 'K');
    if (k) k.off = G.units.some((u) => u.side === 'P' && !u.gone && !u.turned && u.x < CUT);
  },
  onUse(G, a, p) {
    if (p.id === 'K') {
      a.emit({ t: 'cut', x: CUT - 1 });
      for (let y = 0; y < G.h; y++) for (let x = 0; x < CUT - 1; x++) G.tiles[y * G.w + x] = { k: 'void', f: 'none' };
      for (const u of G.units) if (u.x < CUT - 1 && !u.dead && !u.gone) a.kill(u, 'fall');
      for (const it of G.items) if (!it.carrier && !it.taken && it.x < CUT - 1) it.taken = true;
      a.env({});
      a.radio('mudlark', 'Rear cars away. Nobody’s getting on behind you now.');
    }
    if (p.id === 'Z') a.radio('mudlark', 'Transponder’s dead. As far as they know, the train doesn’t exist.');
  },
  onPick(G, a, it) { if (it.id === 'V') a.radio('mudlark', 'That’s the Choir. The skiff is alongside, front left. Go, go.'); },
  onCrewTurn(G, a) {
    const phase = G.turn % 5, dark = phase === 0;
    if (phase === 4) a.radio('mudlark', 'Tunnel next turn. It’ll be black as a boot for one turn, so use it.');
    if (dark) { a.env({ sight: 5, tunnel: true }); a.banner('Tunnel', 'Nobody sees further than 5 tiles', 'dark'); } else if (G.env.tunnel) a.env({ sight: 14, tunnel: false });
    const left = train.limit[G.tier] - G.turn + 1;
    if (left === 5) a.radio('mudlark', 'Five turns to the city.');
    if (left === 1) a.banner('Last turn', 'Get on the skiff', 'bad');
  },
  onFoeTurn(G, a) {
    if (G.flags.cut || !G.alarm) return;
    if (G.turn >= 6 && G.turn % 3 === 0) { a.spawn('guard', 6, G.turn % 2 ? 1 : 9, { how: 'drop' }); if (once(G, 'saidDrop')) a.radio('mudlark', 'They’re dropping bailiffs on the rear flatcar. Uncoupling it would stop that.'); }
  },
  next(G) {
    if (G.tier >= 2 && !G.flags.transponder) return { prop: 'Z' };
    if (G.tier >= 1 && !G.flags.cut) return G.units.some((u) => u.side === 'P' && !u.gone && !u.turned && u.x < CUT) ? { area: [CUT + 5, 5], via: 'K' } : { prop: 'K' };
    if (!carried('V')(G)) return { item: 'V' };
    return { exit: true };
  },
};

// ---------------------------------------------------------------------------------------
const WAVES = [
  { t: 2, at: 's', foes: [['guard', 0], ['guard', 0]] },
  { t: 4, at: 'e', foes: [['hound', 0], ['guard', 0], ['hound', 1]] },
  { t: 6, at: 'w', foes: [['warden', 0], ['guard', 0], ['longcoat', 1]] },
  { t: 7, at: 'n', foes: [['hound', 1], ['guard', 2]] },
  { t: 8, at: 's', foes: [['registrar', 1], ['ox', 0], ['guard', 2]] },
];
const PIERS = { n: [14, 1, 'north'], e: [26, 13, 'east'], s: [13, 26, 'south'], w: [1, 14, 'west'] };
const lamp = {
  id: 'lamp', name: 'Keep the Light On', place: 'Skerrow Light, gale warning', theme: 'storm', sight: 10, hot: true,
  hook: 'Hold a lighthouse while the truth uploads.',
  brief: [
    'The ledger is readable. All that’s left is to tell everyone. Skerrow Light has the last transmitter Perpetua doesn’t own, and it’s slow.',
    'Keep the transmitter running for ten turns. They’ll come by boat from every side. You get one quiet turn first.',
  ],
  tip: 'The lamp turns a quarter each turn. Whoever it lights up is visible from anywhere, and shoots worse.',
  crew: ['gold', 'secret', 'joy', 'sorrow', 'silver'], purse: 680, par: 11, need: 10,
  drops: [{ name: 'Lamp room door', note: 'Start inside, spread out from there.' }, { name: 'South yard', note: 'Start outside, nearer the first boat.' }],
  face: [2, 2], shiny: 'The keeper’s brass compass', prize: 'gilt',
  map: [
    '~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
    '~~~~~~~~~~~~~...~~~~~~~~~~~~',
    '~~~~~~~r....~...~...r~~~~~~~',
    '~~~~~......r.....r.....~~~~~',
    '~~~r.....................~~~',
    '~~~...cc.............###.~~~',
    '~~...........r..r....#Y+.~~~',
    '~~.r.................###..~~',
    '~~.......XXXG+GXXX.......~~~',
    '~~...c...X.......X..rr...~~~',
    '~~...c...X.......X.......~~~',
    '~~.......X..1.1..X....c..~~~',
    '~~.......G...1...G.......~~~',
    '~....r...+..d.d..+........~~',
    '..........1..U..1........c..',
    '~....r...G..d.d..G...r....~~',
    '~~.......X.......X...r...~~~',
    '~~.......X.......X.......~~~',
    '~~.rr....X.......X..c....~~~',
    '~~.......XXXG+GXXX..c....~~~',
    '~~~......................~~~',
    '~~~.####.....2.2...rr...~~~~',
    '~~~.#s.#...r.....r......~~~~',
    '~~~.#..+...2..2..2.....~~~~~',
    '~~~~####...............~~~~~',
    '~~~~~~...r..cc.cc..r..~~~~~~',
    '~~~~~~~~~~~~...~~~~~~~~~~~~~',
    '~~~~~~~~~~~~...~~~~~~~~~~~~~',
  ],
  legend: { ...base, X: { k: 'wall', hp: 60 } },
  indoor: [[9, 8, 17, 19], [21, 5, 23, 7], [4, 21, 7, 24]],
  floors: [[9, 8, 17, 19, 'boards'], [21, 5, 23, 7, 'plate'], [4, 21, 7, 24, 'boards'], [0, 0, 27, 27, 'rock']],
  marks: {
    U: { tile: 'P', prop: { kind: 'uplink', name: 'Transmitter', hp: 60, hpMax: 60, siege: true } },
    Y: { tile: 'P', prop: { kind: 'generator', name: 'Generator', verb: 'Restart the generator', flag: 'restarted', repeat: true, off: true, hackable: true } },
    s: { item: { kind: 'shiny', name: 'Brass compass', shiny: true, flag: 'shiny' } },
  },
  objectives: [
    { id: 'send', text: 'Keep the transmitter running until the ledger is out', done: (G) => (G.flags.sent || 0) >= 100 },
    { id: 'power', tier: 1, text: 'Restart the generator when the storm trips it', done: has('restarted') },
    { id: 'boss', tier: 2, text: 'Take down the Registrar', done: has('registrar') },
    { id: 'shiny', optional: true, text: 'Find something shiny', done: has('shiny') },
    { id: 'whole', optional: true, keep: true, text: 'Nobody in the crew goes down', failed: (G) => G.log.downs > 0 },
  ],
  lose: (G) => (G.props.some((p) => p.id === 'U' && p.hp <= 0) ? 'The transmitter was destroyed.' : null),
  setup(G, a) {
    Object.assign(G.env, { beam: 1, bx: 13, by: 14 });
    G.flags.sent = 0;
    for (const u of G.units) if (u.side === 'P') u.gear.push('mine');
    G.ver++;
  },
  onDeath(G, a, u) { if (u.kind === 'registrar') { G.flags.registrar = true; a.radio('mudlark', 'That was the Registrar. I’ll be telling people about this for years.'); } },
  onUse(G, a, p) { if (p.id === 'Y') { p.off = true; G.flags.tripped = false; a.radio('mudlark', 'Power’s back. Carry on talking to the world.'); } },
  onCrewTurn(G, a) {
    if (!G.flags.tripped) G.flags.sent = Math.min(100, G.flags.sent + 100 / lamp.need);
    a.emit({ t: 'upload', pct: Math.round(G.flags.sent), stalled: !!G.flags.tripped });
    if (G.tier >= 1 && G.turn === 5) {
      G.flags.tripped = true; G.props.find((p) => p.id === 'Y').off = false;
      a.banner('Power cut', 'The generator shed is north-east', 'bad');
      a.radio('mudlark', 'Lightning strike. The upload has stopped until someone restarts the generator. Silver can do it from range.');
    }
    a.env({ beam: (G.env.beam + 1) % 4 });
    const w = WAVES.find((q) => q.t === G.turn && q.foes.some((f) => f[1] <= G.tier));
    if (w) a.radio('mudlark', `Boat coming in from the ${PIERS[w.at][2]}. They land when you end this turn.`);
  },
  onFoeTurn(G, a) {
    for (const w of WAVES) if (w.t === G.turn) {
      const [x, y, side] = PIERS[w.at], foes = w.foes.filter((f) => f[1] <= G.tier);
      if (!foes.length) continue;
      a.emit({ t: 'boat', x, y, side: w.at });
      a.banner('Landing', `From the ${side}`, 'bad');
      foes.forEach(([k], i) => a.spawn(k, x, y, { goal: i % 2 ? null : 'U', how: 'boat' }));
    }
  },
  next(G) { return G.flags.tripped ? { prop: 'Y' } : { guard: [13, 14] }; },
};

export const MISSIONS = [cold, orchard, train, lamp];
/** Waves still to land, for the HUD. */
export const upcomingWave = (G) => (G.mission === 'lamp' ? WAVES.filter((w) => w.t >= G.turn && w.foes.some((f) => f[1] <= G.tier)).map((w) => ({ in: w.t - G.turn, side: PIERS[w.at][2] }))[0] : null);
