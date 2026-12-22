// Static game data. Everything here is plain data so both the rules engine and
// the armoury screen can read it.

export const AP = { move: 2, diag: 3, face: 1, door: 1, throw: 8, reload: 5, interact: 4, heal: 8, melee: 6, breach: 6, mine: 5, force: 10 };

export const WEAPONS = {
  // --- Magpie arsenal ---
  carbine: { name: 'Lineman', kind: 'Carbine', cost: 60, dmg: [7, 10], opt: 9, fall: 4, mag: 12, noise: 12, snd: 'rifle', tracer: 0x7fe8ff,
    modes: { snap: { ap: 6, acc: 66 }, aimed: { ap: 10, acc: 92 }, burst: { ap: 9, acc: 50, shots: 3 } },
    blurb: 'Does everything, complains about nothing. Good at any range.' },
  smg: { name: 'Wasp', kind: 'Submachine gun', cost: 50, dmg: [4, 7], opt: 5, fall: 6, mag: 16, noise: 10, snd: 'smg', tracer: 0xffe27a,
    modes: { snap: { ap: 5, acc: 72 }, burst: { ap: 7, acc: 60, shots: 4 } },
    blurb: 'Cheap to fire, so it reacts more often. Bursts pin people down.' },
  rifle: { name: 'Long Tom', kind: 'Marksman rifle', cost: 90, dmg: [13, 17], opt: 18, fall: 1, near: 4, mag: 5, noise: 14, snd: 'sniper', tracer: 0xd6b8ff,
    modes: { snap: { ap: 8, acc: 58 }, aimed: { ap: 12, acc: 104 } },
    blurb: 'One shot, one apology. Clumsy up close.' },
  scatter: { name: 'Doorbell', kind: 'Scattergun', cost: 55, dmg: [13, 19], opt: 3, fall: 13, mag: 4, noise: 13, snd: 'shotgun', tracer: 0xffb36b, push: 1, wreck: 14,
    modes: { snap: { ap: 7, acc: 88 } },
    blurb: 'Knocks people back a tile. Mind the edge. Or don’t.' },
  pistol: { name: 'Whisper', kind: 'Silenced pistol', cost: 40, dmg: [6, 9], opt: 6, fall: 6, mag: 8, noise: 2, snd: 'silent', tracer: 0xbfffd8,
    modes: { snap: { ap: 5, acc: 78 }, aimed: { ap: 8, acc: 100 } },
    blurb: 'Barely louder than a cough. Lovely on people who haven’t noticed you.' },
  kettle: { name: 'Kettle', kind: 'Grenade launcher', cost: 100, dmg: [9, 13], opt: 12, fall: 0, mag: 3, noise: 16, snd: 'thump', blast: 1.9, range: 12,
    modes: { lob: { ap: 10, acc: 100 } },
    blurb: 'Lobs a shell over walls you can see past. Opens rooms the hard way.' },
  hymnal: { name: 'Hymnal', kind: 'Beam cutter', cost: 120, dmg: [11, 15], opt: 12, fall: 0, mag: 3, noise: 12, snd: 'beam', tracer: 0xff5fb0, range: 12, unlock: 'cold',
    modes: { line: { ap: 12, acc: 100 } },
    blurb: 'Never misses. Burns through everyone in a line, and the wall behind them.' },
  cradle: { name: 'Cat’s Cradle', kind: 'Arc projector', cost: 95, dmg: [7, 11], opt: 6, fall: 7, mag: 6, noise: 9, snd: 'arc', tracer: 0x86a8ff, chain: 2, unlock: 'orchard',
    modes: { snap: { ap: 7, acc: 90 } },
    blurb: 'Lightning jumps to two more targets. Double damage to machines.' },
  none: { name: 'Unarmed', kind: '', cost: 0, dmg: [0, 0], opt: 1, fall: 0, mag: 0, noise: 0, modes: {}, hidden: true, blurb: '' },

  // --- Perpetua issue ---
  service: { name: 'Service rifle', kind: '', hidden: true, dmg: [5, 8], opt: 9, fall: 4, mag: 99, noise: 11, snd: 'rifle', tracer: 0xff6a4d,
    modes: { snap: { ap: 6, acc: 60 }, aimed: { ap: 10, acc: 82 } } },
  sidearm: { name: 'Riot pistol', kind: '', hidden: true, dmg: [5, 8], opt: 5, fall: 6, mag: 99, noise: 10, snd: 'smg', tracer: 0xff6a4d,
    modes: { snap: { ap: 6, acc: 66 } } },
  longrifle: { name: 'Auditor rifle', kind: '', hidden: true, dmg: [9, 13], opt: 16, fall: 1, near: 4, mag: 99, noise: 14, snd: 'sniper', tracer: 0xff3355,
    modes: { snap: { ap: 8, acc: 52 }, aimed: { ap: 13, acc: 88 } } },
  turretgun: { name: 'Sentry gun', kind: '', hidden: true, dmg: [4, 7], opt: 9, fall: 4, mag: 99, noise: 11, snd: 'smg', tracer: 0xff6a4d,
    modes: { snap: { ap: 6, acc: 58 }, burst: { ap: 10, acc: 46, shots: 3 } } },
  rotary: { name: 'Rotary cannon', kind: '', hidden: true, dmg: [4, 7], opt: 8, fall: 5, mag: 99, noise: 13, snd: 'smg', tracer: 0xff8a2d,
    modes: { snap: { ap: 6, acc: 50 }, burst: { ap: 9, acc: 44, shots: 4 } } },
  jaws: { name: 'Jaws', kind: '', hidden: true, dmg: [6, 9], opt: 1, fall: 50, mag: 99, noise: 3, snd: 'bite', melee: true, modes: {} },
  gavel: { name: 'The Gavel', kind: '', hidden: true, dmg: [8, 12], opt: 10, fall: 3, mag: 99, noise: 15, snd: 'arc', tracer: 0xffd24a, chain: 1,
    modes: { snap: { ap: 7, acc: 62 }, aimed: { ap: 11, acc: 84 } } },
};

export const MODE_NAMES = { snap: 'Snap', aimed: 'Aimed', burst: 'Burst', lob: 'Lob', line: 'Cut' };
export const MODE_HINTS = {
  snap: 'Quick and cheap. This is what opportunity fire uses.',
  aimed: 'Slower, far more accurate.',
  burst: 'Several rounds. Pins the target: no opportunity fire, and fewer AP next turn.',
  lob: 'Arcs over cover. Hits everything in the blast, friends included.',
  line: 'Always hits. Burns through every person and wall along the line.',
};

export const GEAR = {
  frag: { name: 'Frag grenade', cost: 20, range: 8, radius: 1.9, dmg: [10, 14], throw: true, blurb: 'Hurts people and removes their cover.' },
  smoke: { name: 'Smoke grenade', cost: 12, range: 8, radius: 1.9, throw: true, blurb: 'Nobody sees through it for two turns. Cross open ground safely.' },
  dazzler: { name: 'Dazzler', cost: 15, range: 8, radius: 2.3, throw: true, blurb: 'Blinds and pins. Cancels their opportunity fire.' },
  music: { name: 'Music box', cost: 10, range: 9, radius: 0.5, throw: true, blurb: 'Plays a tune. Unalerted guards nearby go to look at it.' },
  medkit: { name: 'Medkit', cost: 18, blurb: 'Heals 14, or gets a downed Magpie back up.' },
  breach: { name: 'Breach charge', cost: 18, blurb: 'Stick it on an adjacent wall. Blows inward, away from you.' },
  mine: { name: 'Shock mine', cost: 15, blurb: 'Goes off when an enemy comes next to it.' },
};

export const ARMOUR = {
  coat: { name: 'Night coat', cost: 0, armour: 0, ap: 2, blurb: 'No protection, but +2 AP.' },
  vest: { name: 'Plated vest', cost: 25, armour: 2, ap: 0, blurb: 'Stops 2 damage from the front and sides.' },
  shell: { name: 'Siege shell', cost: 50, armour: 4, ap: -2, blurb: 'Stops 4 damage from the front and sides. −2 AP.' },
  mirror: { name: 'Mirror coat', cost: 45, armour: 1, ap: 1, mirror: true, unlock: 'train', blurb: 'The first hit you take each turn slides right off.' },
};

export const CREW = {
  gold: { name: 'Gold', full: 'Adaeze “Gold” Okoro', role: 'Crew lead', hp: 30, ap: 20, aim: 5, colour: 0xf2b632, skin: 0x7a4a2c, hair: 0x1b1412,
    ability: 'rally', bio: 'Used to insure Perpetua’s vaults. Knows where every one of them is.',
    kit: { weapon: 'carbine', armour: 'vest', gear: ['medkit', 'frag', 'smoke'] } },
  secret: { name: 'Secret', full: 'Name withheld', role: 'Infiltrator', hp: 24, ap: 22, aim: 3, colour: 0x39d6c0, skin: 0xd9a77f, hair: 0x0e1a24,
    ability: 'vanish', bio: 'Payroll has three different birthdays on file, all of them lies.',
    kit: { weapon: 'pistol', armour: 'coat', gear: ['music', 'smoke', 'dazzler'] } },
  joy: { name: 'Joy', full: 'Josephine “Joy” Marsh', role: 'Demolitions', hp: 36, ap: 19, aim: 0, colour: 0xff6b5e, skin: 0xf0c3a0, hair: 0xb5432a,
    ability: 'kick', bio: 'Primary school teacher, eleven years. Loud noises no longer register.',
    kit: { weapon: 'scatter', armour: 'vest', gear: ['breach', 'frag', 'frag'] } },
  sorrow: { name: 'Sorrow', full: 'Tomas “Sorrow” Lindqvist', role: 'Marksman', hp: 25, ap: 20, aim: 10, colour: 0x9a8cff, skin: 0xe8cdb8, hair: 0xd8d4c8,
    ability: 'breath', bio: 'Birdwatcher. Patient. Has never once raised his voice on the radio.',
    kit: { weapon: 'rifle', armour: 'coat', gear: ['smoke', 'medkit', 'mine'] } },
  silver: { name: 'Silver', full: 'Mei “Silver” Tanaka', role: 'Engineer', hp: 27, ap: 20, aim: 2, colour: 0xc9d6e6, skin: 0xe6bd94, hair: 0x5b6d85,
    ability: 'hack', bio: 'Built half the locks she now opens. Considers this a warranty issue.',
    kit: { weapon: 'smg', armour: 'vest', gear: ['mine', 'dazzler', 'medkit'] } },
  vale: { name: 'Dr Vale', full: 'Dr Imogen Vale', role: 'Botanist', hp: 20, ap: 18, aim: -20, colour: 0x9be564, skin: 0xc99872, hair: 0x6d3f2b, guest: true,
    ability: null, bio: 'Hid an encryption key in the DNA of a pear.',
    kit: { weapon: 'none', armour: 'coat', gear: ['smoke'] } },
};

export const ABILITIES = {
  rally: { name: 'On your feet', ap: 4, cd: 3, target: 'ally', range: 9, blurb: 'Give a nearby Magpie 8 more AP, right now.' },
  vanish: { name: 'Vanish', ap: 5, cd: 4, target: 'self', blurb: 'Invisible until your next turn starts, or until you attack.' },
  kick: { name: 'Battering ram', ap: 6, cd: 2, target: 'wall', blurb: 'Smash straight through an adjacent wall, crate or locked door. No charge needed.' },
  breath: { name: 'Held breath', ap: 2, cd: 2, target: 'self', blurb: 'The next shot ignores cover and gets +20 to hit.' },
  hack: { name: 'Skeleton key', ap: 6, cd: 2, target: 'machine', range: 9, blurb: 'Turn a machine to your side, or work a terminal or lock from up to 9 tiles away.' },
};

export const FOES = {
  guard: { name: 'Bailiff', hp: 17, ap: 16, aim: 0, armour: 1, weapon: 'service', role: 'line', blurb: 'Standard Perpetua muscle.' },
  warden: { name: 'Shieldbearer', hp: 18, ap: 14, aim: 0, armour: 1, weapon: 'sidearm', role: 'push', shield: true, blurb: 'Shrugs off almost everything from the front. Get round the side, or use explosives.' },
  longcoat: { name: 'Auditor', hp: 14, ap: 16, aim: 4, armour: 0, weapon: 'longrifle', role: 'snipe', blurb: 'Long range, hits hard. Fragile. Smoke ruins their day.' },
  hound: { name: 'Repo hound', hp: 13, ap: 22, aim: 0, armour: 1, weapon: 'jaws', role: 'rush', machine: true, blurb: 'Fast, has to reach you to bite. Opportunity fire is the answer.' },
  turret: { name: 'Sentry', hp: 22, ap: 14, aim: 0, armour: 2, weapon: 'turretgun', role: 'static', machine: true, still: true, blurb: 'Can’t move and can’t see behind itself. Silver can turn it.' },
  ox: { name: 'Enforcer', hp: 36, ap: 13, aim: 0, armour: 3, weapon: 'rotary', role: 'push', blurb: 'Slow, armoured, very loud. Flank to ignore the armour.' },
  registrar: { name: 'The Registrar', hp: 58, ap: 17, aim: 4, armour: 3, weapon: 'gavel', role: 'push', boss: true, blurb: 'Perpetua’s head of collections, in person.' },
};

export const TIERS = [
  { id: 0, name: 'Hatchling', blurb: 'The core job. Forgiving enemies, tougher crew, three rewinds.', foeHp: 0.8, foeAim: -12, foeAp: -2, crewHp: 1.25, rewinds: 3, purse: 1.2 },
  { id: 1, name: 'Fledged', blurb: 'An extra objective, a fair fight, one rewind. The intended way to play.', foeHp: 1, foeAim: -3, foeAp: 0, crewHp: 1.05, rewinds: 1, purse: 1 },
  { id: 2, name: 'Corvid', blurb: 'Every objective, more of them, no rewinds. Bring a plan.', foeHp: 1.1, foeAim: 3, foeAp: 0, crewHp: 1, rewinds: 0, purse: 1 },
];
