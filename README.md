# Towline

A single-screen arcade game for a desktop browser. You pilot a little salvage
tug in a night harbour: cargo pods drift in on the tide, you hook them onto
your towline, and you haul the chain into the glowing dock berth to bank it.

A lone pod pays 10 points. A chain pays ten times its length squared — two
pods 40, three 90, four 160, five 250 — so the whole game is one decision:
bank now, safe and small, or tow one more pod and risk the lot. Drifting
mines guard the water: one that touches your tug costs a hull, one that
touches a towed pod blows the chain off the line. Skim a mine's ring and you
are paid +5 GRAZE for your nerve. Space drops a flare — three a game — that
pulls every mine in a wide radius toward it for three seconds.

Clear each wave's pod quota and the next wave seeds, a little faster and a
little meaner. Every third wave is a storm: rain slants across the screen
and a sideways current pushes tug, pods and mines alike. The best score is
kept on the machine between runs; nothing leaves the browser.

## Controls

- WASD or arrow keys to thrust; hold the mouse button to steer toward it.
- SPACE drops a flare. P pauses. ENTER starts. R restarts instantly.

## Play it

Serve the `game/` folder from any static HTTP server and open
`game/index.html` in a desktop browser. No build step, no network.

## Screenshots

`?shot=cover|chain|storm|over&seed=N` stages a scene from the real game
state and freezes one frame: the cover, a five-pod bank, a storm wave with a
flare burning, and the game-over screen.
