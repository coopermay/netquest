---
name: course-game
description: Build an interactive study game that teaches a whole college course before the semester starts. Use when the user names a class (for example "COMP 3500 Operating Systems") and wants a game, interactive course or fun way to prepare for it.
---

# Course game

Turn a course into a campaign of small games, where each game makes the player perform the exact procedure the exam will ask for. The first one built this way is NetQuest (COMP 4320, computer networks) at `~/code/netquest`. Copy its engine; do not rewrite it.

## 1. Find out what the course actually covers

The school's own syllabus beats any textbook's table of contents, because it shows where the lecture hours go.

1. Search for `"<course code>" <school> syllabus` and for the school's bulletin entry. Departments often host old syllabus PDFs.
2. If a fetched PDF comes back as unreadable bytes, read the saved file directly. Do not give up on it.
3. Search GitHub for `<school> <course code>`. Student repos show what the programming projects are and in which language.
4. Only then fill gaps from the standard textbooks for the subject.

Write down the topic list with the hours per topic. Hours decide how many chapters a topic gets. Say plainly how old the syllabus is and what you could not confirm.

## 2. Find the user's own hooks

Search memory for the user's projects and setup (homelab, apps they built, languages they use). Each chapter should point at something they already own: a port they opened, a file they wrote, a tool they run. Use it in the story line, the examples and the field mission. Do not put their real addresses or hostnames in the game; use a well-known placeholder.

## 3. Map each topic to a mechanic

Pick the mechanic by what the exam asks the student to do, not by what would look impressive.

| The exam asks you to... | Mechanic | NetQuest example |
|---|---|---|
| Carry out an algorithm step by step | Play the algorithm: choose the next step, get told why a wrong step is wrong | Dijkstra, DNS resolution |
| Transform some data by a rule | Click the positions that change | Bit stuffing, Go-Back-N retransmissions |
| Find the fault | Click the broken item | Hamming error position |
| Compute a number | Type it, then show the full working | CRC remainder, subnet address |
| Know a sequence | Put shuffled steps in order, with decoys that never belong | Socket calls, encapsulation |
| Explain a trade-off or a formula's shape | Tune a simulation until you hit a target | ALOHA throughput, statistical multiplexing |
| Understand a control loop | Beat a bot that runs the real policy | Congestion window against TCP |
| Recall a fact or classify | Multiple choice, kept for the boss quiz | Layer of a protocol |

Every chapter has four parts: a short briefing, the game, a boss quiz of exam-style questions (each with a one-line reason), and a field mission of real commands on the user's own machine.

## 4. Ask before building

Ask these four with AskUserQuestion, each with a recommended option. Show the topic-to-mechanic table first.

1. Where it lives: local web app (default), local plus deployed somewhere of theirs, or a published artifact.
2. Style: one story campaign (default), an arcade of separate games, or a deeper sandbox.
3. What they already know, so the briefings start at the right level.
4. Scope: the school's syllabus plus common extras (default), the syllabus only, or a newer syllabus they paste in.

## 5. Build

1. Copy `classic.html`, `style.css` and `engine.js` from `~/code/netquest` into a new folder. The engine is course-agnostic: campaign map, unlocks, stars, progress in localStorage, boss quiz, final exam, and the helpers `rounds`, `mcq`, `pickOne`, `typed`, `order`, `stages`. Change the title and the localStorage key.
2. Write `logic.js`: pure functions for every calculation the games grade. No DOM. Generated problems get their answers from these functions, never from a hand-typed answer key.
3. Write `test.js` first for the parts with textbook worked examples, and assert against those examples.
4. Write the chapters as `chapter({...})` calls, in syllabus order, grouped into acts. Keep briefings short: the rule, one worked example, one table.
5. Where two textbooks use different conventions (for example what an ACK number means), pick one, say so in the briefing, and say where the other shows up.

## 6. Go 3D only where 3D teaches

The first NetQuest was flat, and the user asked for something much bigger. A 3D world is worth building when the idea is about **space, time or point of view**, and the flat game has to tell the student what the 3D one lets them see:

| The idea | Why 3D helps | NetQuest zone |
|---|---|---|
| Something takes time to travel | You watch it cross the room and arrive too late | The Cable: collisions, the blind spot of carrier sense, minimum frame size |
| A local view against the whole picture | First person gives you only what one node knows | Courier: distance vector with no map, count to infinity |
| Several things in flight at once | You see the window, the buffer and the waste together | The Gap: Go-Back-N against Selective Repeat |

After the slice, the user asked for all of it, and nearly every topic turned out to have a picture worth walking into. The ones that worked:

| The idea | The picture |
|---|---|
| A rule applied to a stream (bit stuffing) | A conveyor belt and one button, to a beat |
| A code with structure (Hamming) | Overlapping rings on the floor that turn red; the answer is where the red ones cross |
| Sharing (multiplexing, congestion) | Lanes that fill, a queue that grows, a chart that draws itself as you play |
| A hierarchy you query (DNS) | The tree in front of you, lit where your cache already reaches |
| Wrapping (encapsulation) | The message gains a block per floor, and each device lifts it only as high as it reads |
| Address arithmetic (subnets) | A wall of 256 tiles that recolours as the prefix changes |
| A protocol exchange (TCP) | The ladder diagram from the exam, built one arrow at a time by the student's answers |
| An API with an order (sockets) | Every call is a button; calling one too early gives the real exception |
| A hand calculation (CRC division) | The divisor is a block that slides under the bits; one key to XOR, one to slide |

Pure recall (port numbers, header fields, who wrote which RFC) still gains nothing. Put it in the cards and the flat quizzes.

How to build it:

1. Ask first: which worlds, which game systems (collectibles, XP, bosses, timers), which controls, and whether to build a slice or everything. Build the slice: movement, one flagship zone per world, every flat chapter on a terminal. Convert more only after the user has played it.
2. Copy `index.html` and `world/main.js`, `world/kit.js`, `world/world.css`. They are course-agnostic: first-person movement, things you can use, HUD, cards that pause the world, terminals that open the flat chapters, travel between worlds.
3. Write each zone's rules in `sims.js` as pure functions and test them in `test.js` before drawing anything.
4. A zone is a staged lesson, not a toy. Each stage changes one rule, and a card explains what the player just saw in the course's own terms. Script the teaching moment (the first collision, the lost frame) so every player meets it once; do not leave it to chance, and do not let it repeat until it is a punishment.
5. Lock the camera where the whole scene fits, and work the position out from the window's aspect ratio.
6. After the third zone, stop writing zones by hand. NetQuest's `zone()` helper in `world/kit.js` owns the pedestal, the stages, the intro and outro cards, the HUD, timed waits, flights, HUD questions, cleanup and leaving. With it a zone is 40 to 80 lines, and twelve were written in one sitting. Give each zone its own arena far from the world and hide the world while the player is in it.
7. Every zone gets an `auto()` that plays one correct move. The play-test then needs no per-zone code.
8. Work out the camera from the scene's size and the part of the window the HUD leaves free, never by eye. The question box sits along the bottom and the lesson panel top left; a scene centred on the screen ends up underneath both. NetQuest's `G.frame(x0, x1, y0, y1)` does this for a flat scene, and top-down scenes are slid up with a projection offset. Check one tall window and one wide one: a view tuned in one was wrong in the other every time.
9. Arrange the pedestals on an arc around the spawn point. In a straight line their labels hide each other.

Performance, measured on integrated graphics (Intel UHD 630), in the order it mattered:

1. **Lit materials were the largest cost**: about 8 ms of a 19 ms frame. Use unlit materials and bake a sky-above, dark-below gradient into vertex colours once.
2. **Anti-aliasing on the canvas is wasted** when a post-processing pass follows. Turn it off.
3. **Run the glow pass at half size.** It looks the same.
4. **Measure with a forced sync** (`gl.readPixels` of one pixel after each render), not the frame counter. An empty scene measured 6 to 7 ms this way, which is the floor of the method; a full world was 8 to 9 ms. When content is within 2 ms of empty, stop optimising the scene.
5. **Then fix the hitches, which matter more than the average.** The first frame of each new world took 110 to 220 ms (geometry, texture and shader upload). Build every world behind the title screen and draw each once into an 8 by 8 off-screen target with everything visible and culling off. First frames then cost the same as any other.
6. **Stop drawing when nothing moves**: behind a card or an open terminal the world is paused, so render two frames and wait.
7. Let resolution follow the frame rate, but check that a cut actually helped and undo it if not. A desktop app's preview pane may repaint at 30 frames per second whatever the page does; a scaler that does not check will shrink the picture for nothing.
8. Free one-off objects (labels, lines) when a stage ends, or each replay leaks textures.

## 7. Check it

Run all three. Each one has caught a real bug.

1. `node test.js`.
2. A random-click bot on every game, in the browser, to find crashes and dead ends:

```js
const errs = []; addEventListener('error', e => errs.push(e.message));
for (const c of chapters) for (let i = 0; i < 40; i++) {
  const el = document.body.appendChild(document.createElement('div')); let score = null;
  c.game(el, s => (score = s));
  for (let n = 0; n < 800 && score === null; n++) {
    const inp = el.querySelector('input[type=text]:not(:disabled)');
    if (inp && !inp.value) { inp.value = '1'; inp.form.requestSubmit(); continue; }
    const b = [...el.querySelectorAll('button:not(:disabled), circle')];
    b[Math.floor(Math.random() * b.length)]?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  }
  if (score === null) errs.push(c.id + ' never finished'); el.remove();
}
errs
```

3. A perfect-player bot per game that reads the screen, works out the answer with its own code (not `logic.js`), and must score 100%. This is the check that the game grades correct answers as correct. Match buttons by exact text: a bot that looks for "Finish" will happily click "Finish B".

Then look at each kind of screen once. A stray `false` or `undefined` on the page means a conditional child was passed to `replaceChildren` directly.

For a 3D world add a fourth: a scripted player (`world/playtest.js`) that finishes every zone and uses every terminal, portal and collectible. Let it take a list of zone ids, so a new zone can be tested alone in seconds. Give the engine one `G.step(dt)` function and have the script call it directly. A preview pane that is not on screen runs animation frames about once a second, so a script that waits for real frames looks like a hung game, and frame-rate numbers measured there mean nothing. The script must read the game's state after stepping, not a HUD that is one frame stale. Then take one screenshot per world and per zone: overlapping labels and a scene hidden behind another object only show up in a picture.

## 8. Hand over

Say what the content is based on and how old that source is, what you did not check, and that the field missions are honour-system.
