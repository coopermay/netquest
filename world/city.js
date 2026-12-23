// World 2: the City. Routers are plazas, links are roads. Flagship zone: Courier (link state, distance vector, count to infinity).
import * as THREE from 'three';
import { C, hex, glow, solid, lit, box, text, world, thing, terminal, portal, shard, kiosk, ask } from './kit.js';
import { trunk, rush, directory } from './zones-city.js';

const P = { A: [-60, 0], B: [-20, -40], C: [-20, 40], D: [30, -40], E: [30, 40], F: [70, 0] }; // [x, z]
const EDGES = ['AB', 'AC', 'BC', 'BD', 'CD', 'CE', 'DE', 'DF', 'EF'], DEST = 'F';
const SHARDS = [['dijkstra', 100, -78], ['packets', -92, 76], ['collapse', 75, 0], ['ipv4', 5, -74]];
const INTRO = [null,
  ['Courier 1/3 · LINK STATE', '<p>You are a packet at router A. Deliver yourself to router <b>F</b> for the lowest total cost.</p><p>This time you have what a <b>link-state</b> router has: the whole map, top right, with every link cost. Plan the full path before you move.</p><p>Walk up to an arch and press <kbd>E</kbd> to take that road.</p>'],
  ['Courier 2/3 · DISTANCE VECTOR', '<p>New costs, and <b>no map</b>. A distance-vector router never sees the network. It only hears each neighbour say "I can reach F at cost d".</p><p>Each arch shows the link cost to that neighbour and what the neighbour claims. Add them. Take the smallest. Do that again at every router.</p>'],
  ['Courier 3/3 · BAD NEWS', '<p>You are at router D with a packet for F. Both roads into F have just <b>collapsed</b>.</p><p>The routers have not all found out. D knows its own link is down, but its neighbours are still advertising routes to F. Do what a router does: follow the cheapest advertised route.</p><p>Your packet survives <b>5 hops</b>. That limit is its TTL.</p>'],
];
const LESSON = [null,
  'You had the whole map, like a link-state router, and compared total path costs. That is what Dijkstra\'s algorithm does. The cheapest first hop is often not on the cheapest path.',
  'You never saw the map. At each router you added the link cost to what the neighbour claimed and took the minimum. That is the Bellman-Ford equation, and it is all a distance-vector router ever does.'];

export function build(G) {
  const W = world('THE CITY', 'many routers: finding a path', { spawn: [-76, 0, 0, -Math.PI / 2], bounds: [-100, 110, -85, 85], fog: 0.0075, speed: 9 });
  const add = (...o) => W.group.add(...o);
  const g = EDGES.map(e => [e[0], e[1], 1 + L.rnd(9)]);
  const cost = (a, b) => g.find(e => (e[0] === a && e[1] === b) || (e[0] === b && e[1] === a))[2];
  const nbrs = a => EDGES.filter(e => e.includes(a)).map(e => (e[0] === a ? e[1] : e[0]));
  const job = { stage: 0, at: 'A', cost: 0, path: [], ttl: 0, claim: 0 };

  // ---- ground, roads, plazas ----
  add(box(230, 0.2, 190, solid(0x070b10), 5, -0.1, 0));
  const grid = new THREE.GridHelper(240, 48, 0x163049, 0x0e1a26);
  grid.position.set(5, 0.01, 0); add(grid);
  const roadTag = {}, arch = {};
  EDGES.forEach(e => {
    const [ax, az] = P[e[0]], [bx, bz] = P[e[1]], len = Math.hypot(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2;
    for (const [w, y, mat] of [[3.4, 0.03, glow(0x10263c)], [0.22, 0.05, glow(C.blue)]]) { const r = box(len, 0.04, w, mat, mx, y, mz); r.rotation.y = -Math.atan2(bz - az, bx - ax); add(r); }
    roadTag[e] = text('', { size: 1.5, color: hex(C.gold), billboard: true });
    roadTag[e].position.set(mx, 3.4, mz); add(roadTag[e]);
  });
  for (const [id, [x, z]] of Object.entries(P)) {
    const col = id === DEST ? C.gold : C.blue;
    const disc = new THREE.Mesh(lit(new THREE.CylinderGeometry(8, 8, 0.1, 48)), solid(0x121a24)); disc.position.set(x, 0.05, z);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(8, 0.09, 8, 64), glow(col)); ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.14, z);
    const tag = text(id, { size: 2.4, color: hex(col), billboard: true }); tag.position.set(x, 19.5, z);
    add(disc, ring, box(1.6, 16, 1.6, solid(0x18212c), x, 8, z), box(1.9, 0.35, 1.9, glow(col), x, 16.2, z), tag);
    W.colliders.push([x - 0.8, x + 0.8, z - 0.8, z + 0.8]);
    for (const b of nbrs(id)) { // one arch per road out of this plaza
      const d = Math.hypot(P[b][0] - x, P[b][1] - z), ux = (P[b][0] - x) / d, uz = (P[b][1] - z) / d, gr = new THREE.Group();
      gr.position.set(x + ux * 7, 0, z + uz * 7); gr.rotation.y = Math.atan2(ux, uz);
      const sign = text('', { size: 0.44, color: '#dbe4ee', billboard: true }); sign.position.y = 5.3;
      const film = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 4), glow(col, { transparent: true, opacity: 0.1, side: THREE.DoubleSide })); film.position.y = 2;
      gr.add(box(0.25, 4, 0.25, solid(0x2a3644), -1.65, 2, 0), box(0.25, 4, 0.25, solid(0x2a3644), 1.65, 2, 0), box(3.55, 0.22, 0.25, glow(col), 0, 4.1, 0), film, sign);
      arch[id + b] = { sign };
      thing(W, gr, () => `E   take the road to ${b}`, () => take(id, b), 7.5);
    }
  }

  // buildings, kept clear of roads, plazas, the spawn and the shards
  const cv = document.createElement('canvas'), cx = cv.getContext('2d');
  cv.width = 64; cv.height = 128; cx.fillStyle = '#070b11'; cx.fillRect(0, 0, 64, 128);
  for (let y = 4; y < 128; y += 8) for (let x = 4; x < 64; x += 8) if (Math.random() < 0.35) { cx.fillStyle = Math.random() < 0.8 ? '#254a63' : '#7d6226'; cx.fillRect(x, y, 4, 5); }
  const win = new THREE.CanvasTexture(cv); win.colorSpace = THREE.SRGBColorSpace; win.magFilter = THREE.NearestFilter;
  const bmat = new THREE.MeshBasicMaterial({ map: win });
  const toSeg = (px, pz, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, u = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(px - ax - u * dx, pz - az - u * dz); };
  const towers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bmat, 95), mat4 = new THREE.Matrix4(); // one draw call for the whole skyline
  let n = 0;
  for (let i = 0; i < 600 && n < 95; i++) {
    const x = -96 + Math.random() * 202, z = -81 + Math.random() * 162, w = 8 + Math.random() * 9, d = 8 + Math.random() * 9, hgt = 10 + Math.random() ** 2 * 40, r = Math.max(w, d) * 0.75;
    if (EDGES.some(e => toSeg(x, z, P[e[0]], P[e[1]]) < r + 4) || Object.values(P).some(([px, pz]) => Math.hypot(x - px, z - pz) < r + 11)
      || (x < -64 && Math.abs(z) < 16) || SHARDS.some(([, sx, sz]) => Math.hypot(x - sx, z - sz) < r + 3)) continue;
    towers.setMatrixAt(n++, mat4.makeScale(w, hgt, d).setPosition(x, hgt / 2, z)); W.colliders.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]);
  }
  towers.count = n; towers.frustumCulled = false; add(towers);

  terminal(W, G, 'switching', -65.5, 0, -3.2, -Math.PI / 2);
  terminal(W, G, 'routing', -20, 0, -45.6, 0);
  terminal(W, G, 'congestion', 30, 0, -45.6, 0);
  portal(W, G, 'homelab', 'THE HOMELAB\nlayers 1 and 2: one wire', C.teal, -86, 0, -6, Math.PI / 2);
  portal(W, G, 'tower', 'THE STACK\nall five layers', C.violet, -86, 0, 6, Math.PI / 2);
  SHARDS.forEach(([id, x, z]) => shard(W, G, id, x, 1, z));

  // ---- Courier ----
  function signs() {
    const D = L.dijkstra(g, DEST);
    for (const a of Object.keys(P)) for (const b of nbrs(a)) {
      const w = cost(a, b), s = arch[a + b].sign;
      if (job.stage === 0) s.setText(`to ${b}`);
      else if (job.stage === 1) s.setText(`to ${b}\ncost ${w}`);
      else if (job.stage === 2) s.setText(`via ${b}\nlink ${w} + ${b} says ${D[b]}`);
      else if (b === DEST) s.setText('to F\nLINK DOWN');
      else if (a + b === 'DE' || a + b === 'ED') s.setText(`via ${b}\nlink 1 + ${b} says ${job.claim}`);
      else s.setText(`via ${b}\nlink ${w} + ${b} says ${11 + b.charCodeAt(0) % 4}`); // stale and expensive, never the minimum
    }
    EDGES.forEach((e, i) => { roadTag[e].setText(String(g[i][2])); roadTag[e].visible = job.stage < 2; });
  }
  async function stage(n) {
    Object.assign(job, { stage: n, cost: 0, at: n === 3 ? 'D' : 'A', ttl: 5, claim: 2 });
    if (n === 3) g.forEach(e => { e[2] = ['DE', 'DF'].includes(e[0] + e[1]) ? 1 : Math.max(3, e[2]); }); // E reached F through D at 1 + 1, which is why it still says 2
    else g.forEach(e => { e[2] = 1 + L.rnd(9); });
    job.path = [job.at];
    Object.assign(G.p, n === 3 ? { x: 30, y: 0, z: -36, yaw: Math.PI, pitch: 0 } : { x: -64, y: 0, z: 0, yaw: -Math.PI / 2, pitch: 0 });
    signs();
    document.getElementById('mini').hidden = n !== 1;
    await G.card(...INTRO[n], 'Start');
  }
  function quit() { job.stage = 0; signs(); G.zone(null); document.getElementById('mini').hidden = true; }
  W.leave = quit;
  W.key = code => { if (code === 'KeyQ' && job.stage) { quit(); G.toast('Job abandoned.'); } };
  W.after = p => { // on a job you are a packet: you only leave a router by one of its links
    if (!job.stage) return;
    const [x, z] = P[job.at], d = Math.hypot(p.x - x, p.z - z);
    if (d > 8.6) { p.x = x + (p.x - x) / d * 8.6; p.z = z + (p.z - z) / d * 8.6; }
  };
  kiosk(W, G, 'COURIER JOB\nrouting', C.gold, -65.5, 0, 3.2, 'E   start the courier job', () => stage(1));

  function take(a, b) {
    if (job.stage && a !== job.at) return; // a packet can only leave from the router it is at
    if (job.stage === 3) {
      if (b === DEST) return G.toast('That link is down.', 'bad');
      if (a !== job.at || b !== (job.at === 'D' ? 'E' : 'D')) return G.toast('A router always forwards along the cheapest route it has heard of. Read the signs: which total is smallest?', 'bad');
    }
    const w = cost(a, b), d = Math.hypot(P[b][0] - P[a][0], P[b][1] - P[a][1]), ux = (P[b][0] - P[a][0]) / d, uz = (P[b][1] - P[a][1]) / d;
    G.p.yaw = Math.atan2(-ux, -uz); G.p.pitch = 0;
    G.ride(P[b][0] - ux * 5, 0, P[b][1] - uz * 5, job.stage === 3 ? 1.6 : job.stage ? 0.8 + 0.28 * w : 1.8, () => arrive(a, b, w));
  }
  async function arrive(a, b, w) {
    if (!job.stage) return;
    job.at = b; job.path.push(b);
    if (job.stage < 3) { job.cost += w; if (b === DEST) await delivered(); return; }
    job.ttl--; job.claim++; signs();
    G.toast(`${a} told ${b}: "I reach F at cost ${job.claim}." ${b} believes it, adds its own link, and points you straight back.`);
    if (job.ttl > 0) return;
    const body = h('div', {},
      h('p', {}, 'Your packet bounced between D and E until its TTL ran out, and was thrown away. With every bounce one router raised its cost by one, because each believed the other still had a way through.'),
      h('p', { html: 'This is <b>count to infinity</b>. The routers keep counting up, one exchange at a time, until they reach whatever number the protocol treats as infinity (16 in RIP) and finally give up on F. Good news crosses a distance-vector network in one round. Bad news takes that long.' }),
      ask('What would have stopped this loop?', ['Split horizon with poison reverse: never offer a route back to the neighbour you learned it from', 'A larger TTL on the packet', 'Lower link costs', 'Sending the updates more often'], 0,
        'E\'s route to F went through D, so E should have told D "infinity". D would have known at once that F was gone. The TTL does not fix the loop. It only stops a looping packet from circling for ever.'));
    await G.card('TTL expired: packet dropped', body);
    G.done('courier'); quit();
    G.toast('Courier complete. The Routing terminal at plaza B has the algorithms.', 'good');
  }
  async function delivered() {
    const D = L.dijkstra(g, DEST), best = D.A, ok = job.cost === best, n = job.stage, bp = ['A'];
    while (bp.at(-1) !== DEST) { const at = bp.at(-1); bp.push(nbrs(at).find(x => cost(at, x) + D[x] === D[at])); }
    await G.card(ok ? 'Delivered by the cheapest path' : 'Delivered, but there was a cheaper path',
      `<p>Your path ${job.path.join(' → ')} cost <b>${job.cost}</b>. The cheapest is ${bp.join(' → ')} at <b>${best}</b>.</p><p>${ok ? LESSON[n] : 'A new set of costs is waiting. Same rules, try again.'}</p>`);
    stage(ok ? n + 1 : n);
  }

  // the map a link-state router has
  const mini = document.getElementById('mini'), m2 = mini.getContext('2d'), mx = x => 25 + (x + 60) * 1.38, mz = z => 95 + z * 1.75;
  W.ticks.push(() => {
    if (!job.stage) return;
    G.zone(`<b>COURIER ${job.stage}/3</b><br><span class="big">${['', 'LINK STATE', 'DISTANCE VECTOR', 'BAD NEWS'][job.stage]}</span><br>At router ${job.at}. Deliver to F.<br>${job.stage === 3 ? `TTL: <b>${job.ttl}</b> hops left` : `Cost so far: <b>${job.cost}</b>`}<br>Path: ${job.path.join(' → ')}<br><kbd>E</kbd> at an arch to take that road · <kbd>Q</kbd> quit the job`);
    if (job.stage !== 1) return;
    m2.clearRect(0, 0, 230, 190); m2.font = '600 13px ui-monospace, Menlo, monospace'; m2.textAlign = 'center'; m2.textBaseline = 'middle';
    g.forEach(([a, b, w]) => {
      m2.strokeStyle = '#3b6ea5'; m2.lineWidth = 2; m2.beginPath(); m2.moveTo(mx(P[a][0]), mz(P[a][1])); m2.lineTo(mx(P[b][0]), mz(P[b][1])); m2.stroke();
      m2.fillStyle = '#f2c14e'; m2.fillText(w, mx((P[a][0] + P[b][0]) / 2) + 8, mz((P[a][1] + P[b][1]) / 2) - 8);
    });
    for (const [id, [x, z]] of Object.entries(P)) {
      m2.fillStyle = id === job.at ? '#4fd1c5' : id === DEST ? '#f2c14e' : '#0b1016'; m2.strokeStyle = '#dbe4ee'; m2.lineWidth = 1.5;
      m2.beginPath(); m2.arc(mx(x), mz(z), 10, 0, 7); m2.fill(); m2.stroke();
      m2.fillStyle = id === job.at || id === DEST ? '#04211e' : '#dbe4ee'; m2.fillText(id, mx(x), mz(z) + 1);
    }
  });

  signs();
  trunk(W, G); rush(W, G); directory(W, G);
  return W;
}
