# NetQuest

COMP 4320 (Introduction to Computer Networks) as a first-person 3D game. Three connected worlds, sixteen 3D zones, twelve chapter games on terminals inside the worlds, and twelve hidden data shards. Plain HTML and JavaScript, no build step, progress saved in the browser.

## Play

**[Play it in your browser](https://coopermay.github.io/netquest/)**. It needs a computer with a keyboard and mouse.

To run it on your own machine:

```bash
python3 -m http.server 8791
```

Then open http://localhost:8791. The 3D version needs the server (browsers do not load modules from `file://`) and an internet connection the first time, because three.js comes from unpkg.

| Key | Does |
|---|---|
| W A S D, mouse | Move and look. Arrow keys also turn. Shift runs. |
| E or click | Use what the crosshair is on |
| C | Codex: zones, shards, travel between worlds |
| Esc | Free the mouse, or close a terminal |

Every zone starts from a glowing pedestal. Each is a short staged lesson: one rule changes per stage, and a card explains what you just saw.

| World | Zone | What you do | Course topic |
|---|---|---|---|
| The Homelab | The Scope | Read bits off a wire, lose count when the clocks drift, then decode Manchester | Physical layer, line coding, baud rate |
| | The Framer | Stuff a 0 after five 1s on a moving belt, then un-stuff as the receiver | Framing, bit stuffing, HDLC, PPP |
| | The Parity Rings | Find the flipped bit from the rings that turn red, then watch two flips fool the decoder | Parity, Hamming (7,4), Hamming distance |
| | The Divider | Work out a CRC by long division, check one as the receiver, then watch a damaged frame get past | CRC, generator polynomials, what a CRC can and cannot catch |
| | The Cable | Send frames on a shared cable and watch them collide | ALOHA, CSMA, CSMA/CD, backoff, minimum frame size |
| | The Token Ring | Wait for the token, then break the ring | Token ring, token bus, FDDI |
| | The Airspace | Collide with a station you cannot hear, then fix it | Hidden terminal, RTS/CTS, CSMA/CA, Bluetooth |
| The City | The Trunk | Fill ten lanes with circuits, then with packets, then overload it | Circuit and packet switching, statistical multiplexing |
| | Courier | Be the packet, with a map and then without one | Link state, distance vector, count to infinity |
| | Rush Hour | Find a path's limit by hand, then watch TCP do it | Slow start, AIMD, fast retransmit, timeout |
| | The Directory | Resolve names as a DNS resolver with an empty cache, then a warm one | Iterative and recursive queries, caching, TTL |
| The Stack | The Descent | Wrap a message down the layers and say how far each device unwraps it | Encapsulation, switch against router, demultiplexing |
| | The Block | Size, find and carve subnets on a wall of 256 addresses | CIDR, masks, VLSM, route aggregation |
| | The Gap | Launch frames across a lossy gap under three protocols | Stop-and-wait, Go-Back-N, Selective Repeat |
| | The Handshake | Fill in the numbers on a TCP ladder diagram | Three-way handshake, seq and ack, duplicate ACKs, closing |
| | The Socket Room | Run a Java client's and server's calls in an order that works | TCP and UDP sockets, accept, byte streams |

Terminals: framing, error codes and medium access in the Homelab; switching, routing and congestion in the City; layers, ARQ, subnets, TCP, DNS and sockets in the Stack.

### If it is not smooth

The counter at the bottom left shows frames per second and the size being drawn. The game lowers its resolution, then turns the glow off, if the frame rate drops, and raises it again when there is room. Glow can also be switched off by hand in the codex (C).

The preview pane inside the Claude desktop app repaints at 30 frames per second whatever the page does. Open http://localhost:8791 in Chrome or Safari for the full rate.

`classic.html` is the flat version: the same twelve chapters on a map, plus the final exam. It also opens straight from the file, with no server.

## Check it

```bash
node test.js
```

Every generated problem is graded by a function in `logic.js`, and the 3D zones run on the simulations in `sims.js`. `test.js` checks both against textbook examples.

To play-test the 3D world, open the browser console on the game and run:

```js
(await import('./world/playtest.js')).run().then(console.table)
```

A scripted player finishes all sixteen zones and tries every terminal, lift, portal and shard. `run(['rush', 'blocks'])` plays only the zones named. It puts your saved progress back when it is done; reload the page afterwards.

## Files

| File | What it is |
|---|---|
| `engine.js`, `style.css`, `classic.html` | The flat game engine. Nothing in here is about networking. |
| `logic.js`, `sims.js`, `test.js` | Pure maths and simulations for this course, and their checks. |
| `chapters-*.js` | The course itself: one `chapter({...})` call per chapter. |
| `index.html`, `world/main.js`, `world/kit.js`, `world/world.css` | The 3D engine: movement, interaction, HUD, cards, terminals, travel. Not about networking either. |
| `world/homelab.js`, `world/city.js`, `world/tower.js` | The three worlds, each with its first zone (the Cable, Courier, the Gap). |
| `world/zones-link.js`, `world/zones-city.js`, `world/zones-stack.js` | The other twelve zones, written with the `zone()` helper. |
| `world/lore.js` | The text on the data shards. |
| `world/playtest.js` | The scripted play-test. |
| `skill/course-game/SKILL.md` | The process used to build this, written up so it can be repeated for another class. |

## Add a chapter

Add a `chapter({ id, act, title, topic, story, brief, goal, game, quiz, field })` call to a `chapters-*.js` file. `game(el, win)` draws into `el` and calls `win(score)` with a number from 0 to 1. The helpers `rounds`, `mcq`, `pickOne`, `typed`, `order` and `stages` in `engine.js` cover most game shapes. To put it in the 3D world, add one `terminal(W, G, id, x, y, z, ry)` line to a world file.

## Add a 3D zone

Put the rules in `sims.js` as pure functions and test them first. Then call `zone(W, G, {...})` from `world/kit.js`, as the `zones-*.js` files do:

```js
const z = zone(W, G, {
  id: 'trunk', title: 'The Trunk', label: 'THE TRUNK\ncircuits vs packets', color: C.teal,
  at: [-70, 0, -8],            // where the pedestal stands in the world
  origin: [700, 0, 0],         // where the arena is built, far from everything else
  view: () => [0, 10, 21, 0, -0.5], // camera: x, y, z from the origin, yaw, pitch
  stages: [{ name, intro, setup(z), run(z) }],
  tick(dt, z) {}, key(code, z) {}, hud: z => '', outro: '<p>What to remember…</p>',
  auto(z) {},                  // one correct move, for the play-test
});
z.arena.add(...);              // everything in the zone goes in here
```

Inside a stage, `await z.quiz(question, [right, ...wrong], why)` asks on the HUD, `await z.fly(mesh, [x, y, z], seconds)` and `await z.wait(seconds)` animate, `z.temp(mesh)` adds something that is cleared when the stage ends, and `z.win(html)` moves to the next stage or finishes. Add the zone's id to `ZONES` in `world/main.js` and in `world/playtest.js`.

## Where the content comes from

Chapters 1 to 10 follow Auburn's Spring 2016 COMP 4320 syllabus (Tanenbaum and Wetherall, *Computer Networks*). Chapters 11 and 12 add what most current courses cover on top: subnetting, NAT, the TCP handshake, HTTP and TLS. If the real syllabus differs, the chapter list is the thing to change.

## License

[MIT](LICENSE)
