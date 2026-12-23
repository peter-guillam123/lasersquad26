# Magpie Protocol

A turn-based squad tactics game for the browser. Five professional thieves, four jobs, seen from nearly overhead in 3D.

It is an original game in the tradition of the 8-bit and 16-bit squad tactics classics. The story, cast, maps, art and music are all its own.

## Play

Play it at https://peter-guillam123.github.io/lasersquad26/, or open `play/index.html` in a browser. It is one self-contained file and works offline. "Learn to play" teaches the game in the first mission, one step at a time.

## What's in it

- **Four missions:** a snowbound depot, a glass biodome, a moving train and a lighthouse siege. Each has two drop points.
- **Three difficulties**, which add objectives as well as tougher enemies, plus optional aims and a hidden item on every map that unlocks new kit.
- **Opportunity fire:** action points you don't spend are used to shoot at anyone who crosses your view on the enemy turn. It works the same way for them.
- **Stealth, facing, cover, noise, pinning fire,** breakable walls and glass, explosive barrels, doors, mines and gadgets.
- **Enemies that only act on what they have seen or heard.**
- **Undo** for moves that revealed nothing, **rewind** for a whole turn, exact hit and kill odds, and enemy view overlays. Nobody dies for good.

## Work on it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # writes play/index.html
npm test         # rules, maps, and a full playthrough of every mission at every difficulty
npm run sim      # win rates for the auto-player
```

- `src/core`: the rules, AI and missions. No graphics, plain JSON state, so games can be replayed from a seed.
- `src/view`: Three.js scenery, characters, effects and the battle director.
- `src/view/sculpt.js`, `bodies.js`, `figures.js`: the characters. Bodies are modelled in code, then posed and animated on a skeleton.
- `src/ui/lesson.js`: the guided mission as plain logic. `test/lesson.test.js` follows its instructions word for word and checks that they win the mission.
- `src/ui`, `src/audio.js`, `src/main.js`: HUD, guide, synthesised sound and menus.
- `test/browser-replay.cjs`: plays a full mission through the real interface (needs Playwright).

Fonts are Barlow and Barlow Condensed (SIL Open Font License). Rendering uses Three.js (MIT).
