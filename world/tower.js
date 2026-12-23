// World 3: the Stack. Five floors, one per layer, bottom-up like the course. Flagship zone: The Gap (stop-and-wait, Go-Back-N, Selective Repeat).
import * as THREE from 'three';
import { C, hex, glow, solid, box, text, world, thing, terminal, portal, shard, kiosk } from './kit.js';
import { descent, blocks, handshake, sockets } from './zones-stack.js';

const H = 9; // floor spacing
const FLOORS = [
  ['PHYSICAL', 'unit: bit\nvoltage, light, radio', C.red],
  ['LINK', 'unit: frame · address: MAC\none hop: Ethernet, Wi-Fi', C.gold],
  ['NETWORK', 'unit: packet · address: IP\nhost to host across many hops', C.blue],
  ['TRANSPORT', 'unit: segment · address: port\nprogram to program: TCP, UDP', C.violet],
  ['APPLICATION', 'unit: message · address: name\nHTTP, DNS, SSH', C.teal],
];
const Y = 3 * H, RAIL = 11, RCV = 33, RY = 3 * H + 6, FLY = 2.5, RTO = 7; // RY: the receiver's shelf sits higher so you can see it over the rail // The Gap sits on the Transport floor
const STG = [
  { mode: 'saw', N: 1, total: 5, lose: [2], name: 'STOP AND WAIT', intro: '<p>Across the gap is the receiver. A frame takes <b>2.5 s</b> to fly over and its ACK takes 2.5 s to come back. One frame in five is destroyed on the way.</p><p><b>Stop-and-wait</b>: you may have one unacknowledged frame out at a time. Look at a cube and click (or press <kbd>E</kbd>) to launch it. If no ACK is back within 7 s the timer runs out and you launch it again.</p><p>Deliver 5 frames. Notice how much of the time you spend waiting.</p>' },
  { mode: 'gbn', N: 4, total: 10, lose: [2, 6], name: 'GO-BACK-N · WINDOW 4', intro: '<p><b>Sliding window</b>: you may now have up to <b>4</b> unacknowledged frames in flight. The bright bracket on the rail is the window. Each ACK that comes back slides it forward.</p><p>The Go-Back-N receiver is simple: it accepts only the next frame in order and <b>throws everything else into the gap</b>. When the timer on the oldest frame runs out, you go back and relaunch every frame in the window.</p><p>Deliver 10 frames. Watch what one lost frame costs.</p>' },
  { mode: 'sr', N: 4, total: 10, lose: [2, 6], name: 'SELECTIVE REPEAT · WINDOW 4', intro: '<p>Same window of 4, same two lost frames. The <b>Selective Repeat</b> receiver has a shelf: frames that arrive out of order are <b>kept</b> (amber) until the gap before them is filled.</p><p>Every frame gets its own ACK and its own timer. When a timer runs out, only that frame is launched again.</p><p>Deliver 10 frames, then compare.</p>' },
];

export function build(G) {
  const W = world('THE STACK', 'five floors, one per layer', { spawn: [-6, 0, -9, Math.PI + 0.5], bounds: [-12.4, 12.4, -12.4, 12.4], fog: 0.012 });
  const add = (...o) => W.group.add(...o);

  // ---- the tower ----
  add(box(3, H * 5, 3, solid(0x10161f), 0, H * 2.5 - 0.2, 0));
  W.colliders.push([-1.5, 1.5, -1.5, 1.5]);
  FLOORS.forEach(([name, sub, col], i) => {
    const y = i * H, slab = box(26, 0.4, 26, solid(0x0d131b), 0, y - 0.2, 0);
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(26, 0.4, 26)), new THREE.LineBasicMaterial({ color: col }));
    edge.position.copy(slab.position);
    const grid = new THREE.GridHelper(26, 13, col, 0x16222d); grid.position.y = y + 0.01; grid.material.opacity = 0.35; grid.material.transparent = true;
    add(slab, edge, grid);
    for (const [x, z, ry] of [[0, 1.56, 0], [0, -1.56, Math.PI], [1.56, 0, Math.PI / 2], [-1.56, 0, -Math.PI / 2]]) {
      const s = text(`LAYER ${i + 1} · ${name}\n${sub}`, { size: 0.3, color: hex(col) });
      s.position.set(x, y + 3.2, z); s.rotation.y = ry; add(s);
    }
    for (const [dir, x] of [[1, 9], [-1, -9]]) { // lift pads
      const j = i + dir; if (j < 0 || j >= FLOORS.length) continue;
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.12, 32), glow(FLOORS[j][2])); pad.position.set(x, y + 0.06, -9);
      const tag = text(`${dir > 0 ? '▲' : '▼'} ${FLOORS[j][0]}`, { size: 0.3, color: hex(FLOORS[j][2]), billboard: true }); tag.position.y = 2.4; pad.add(tag);
      thing(W, pad, `E   lift ${dir > 0 ? 'up' : 'down'} to ${FLOORS[j][0]}`, () => { Object.assign(G.p, { x, z: -9 }); G.ride(x, j * H, -9, 1.4, () => G.toast(`Layer ${j + 1}: ${FLOORS[j][0]}`)); }, 6);
    }
  });
  const board = (s, x, y, z, ry, col) => { const t = text(s, { size: 0.3, color: hex(col) }); t.position.set(x, y + 2.2, z); t.rotation.y = ry; add(t); };
  terminal(W, G, 'layers', -9, 0, 6, Math.PI / 2);
  portal(W, G, 'homelab', 'THE HOMELAB\nlayers 1 and 2: one wire', C.teal, -5, 0, 11.6, Math.PI);
  portal(W, G, 'city', 'THE CITY\nlayer 3: routing', C.blue, 5, 0, 11.6, Math.PI);
  terminal(W, G, 'arq', 9, H, 6, -Math.PI / 2);
  board('Framing, error codes and medium access\nare in THE HOMELAB.', -12.2, H, 4, Math.PI / 2, C.gold);
  terminal(W, G, 'subnets', 9, 2 * H, 6, -Math.PI / 2);
  board('Routing is in THE CITY.', -12.2, 2 * H, 4, Math.PI / 2, C.blue);
  terminal(W, G, 'tcp', -9, Y, -3, Math.PI / 2);
  terminal(W, G, 'dns', -9, 4 * H, 6, Math.PI / 2);
  terminal(W, G, 'sockets', 9, 4 * H, 6, -Math.PI / 2);
  shard(W, G, 'lo', 11.6, 0.8, 11.6);
  shard(W, G, 'flagday', -11.6, 2 * H + 0.8, 11.6);
  shard(W, G, 'hosts', 0, 4 * H + 0.8, 2.4);      // behind the central column
  shard(W, G, 'sockets', 11.6, 4 * H + 0.8, -11.6);

  // ---- The Gap ----
  add(box(26, 0.4, 24, solid(0x0d131b), 0, RY - 1.35, RCV + 11), box(3, H * 5, 3, solid(0x10161f), 0, H * 2.5 - 0.2, RCV + 14));
  const rcvEdge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(26, 0.4, 24)), new THREE.LineBasicMaterial({ color: C.green }));
  rcvEdge.position.set(0, RY - 1.35, RCV + 11); add(rcvEdge);
  const rcvSign = text('RECEIVER', { size: 0.7, color: hex(C.green), billboard: true }); rcvSign.position.set(0, RY + 2.6, RCV + 1); add(rcvSign);
  const slotX = (k, total) => ((total - 1) / 2 - k) * 1.5; // you face +z, so +x is on your left
  const cubes = Array.from({ length: 10 }, (_, k) => {
    const m = box(0.95, 0.95, 0.95, glow(C.dim), 0, Y + 1.15, RAIL), tag = text(String(k), { size: 0.5, color: '#dbe4ee', bg: 'rgba(0,0,0,0)', billboard: true });
    tag.position.y = 1.05; m.add(tag);
    const bar = box(1.2, 0.1, 0.1, glow(C.gold), 0, Y + 0.45, RAIL - 0.3), shelf = box(0.95, 0.95, 0.95, glow(C.dim, { transparent: true, opacity: 0.25 }), 0, RY, RCV);
    add(bar, shelf);
    m.visible = bar.visible = shelf.visible = false;
    const th = thing(W, m, () => `click   launch frame ${k}`, () => launch(k), 16);
    th.off = true;
    return { m, bar, shelf, th };
  });
  const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1.7, 1.5)), new THREE.LineBasicMaterial({ color: C.teal }));
  frame.visible = false; add(frame);

  const gp = { on: false, stage: 0, q: null, t: 0, sent: [], lose: null, fly: [], stats: [] };
  const sg = () => STG[gp.stage];
  async function begin(n) {
    const s = STG[n];
    Object.assign(gp, { stage: n, q: S.arq(s.mode, s.N, s.total), t: 0, sent: [], lose: new Set(s.lose) });
    gp.fly.forEach(f => W.group.remove(f.m)); gp.fly = [];
    cubes.forEach((c, k) => { c.m.visible = c.shelf.visible = k < s.total; c.th.off = k >= s.total; c.m.position.x = c.bar.position.x = c.shelf.position.x = slotX(k, s.total); c.shelf.material.color.setHex(C.dim); c.shelf.material.opacity = 0.25; });
    frame.visible = true;
    await G.card(`The Gap ${n + 1}/3 · ${s.name}`, s.intro, 'Start');
  }
  function start() { gp.on = true; gp.stats = []; G.lock = true; Object.assign(G.p, { x: 0, y: Y, z: 2, yaw: Math.PI, pitch: 0.06 }); begin(0); }
  function leave() {
    if (!gp.on) return;
    gp.on = false; G.lock = false; G.zone(null); frame.visible = false;
    gp.fly.forEach(f => W.group.remove(f.m)); gp.fly = [];
    cubes.forEach(c => { c.m.visible = c.bar.visible = c.shelf.visible = false; c.th.off = true; });
  }
  W.leave = leave;
  W.key = code => { if (code === 'KeyQ') leave(); };
  kiosk(W, G, 'THE GAP\nsliding windows', C.gold, 4, Y, 3.5, 'E   take the launcher: The Gap', start);

  // something flying across: a frame one way or an ACK the other
  function fly(color, label, x0, z0, x1, z1, lost, onArrive) {
    const m = box(0.7, 0.7, 0.7, glow(color), x0, 0, z0), tag = text(label, { size: 0.42, color: '#dbe4ee', bg: 'rgba(0,0,0,0)', billboard: true });
    tag.position.y = 0.85; m.add(tag); add(m);
    gp.fly.push({ m, x0, z0, x1, z1, t: 0, lost, onArrive });
  }
  function launch(k) {
    const q = gp.q, s = sg();
    if (!gp.on || !q) return G.toast('Take the launcher at the pedestal first.');
    if (!S.arqSend(q, k)) return G.toast(q.st[k] === 'acked' ? `Frame ${k} is already acknowledged.` : q.st[k] === 'flying' ? `Frame ${k} is in flight. Wait for its ACK or its timer.` : `Frame ${k} is outside the window. You may have ${q.N} unacknowledged frame${q.N > 1 ? 's' : ''} out, starting at ${q.base}.`, 'bad');
    gp.sent[k] = gp.t;
    const x = slotX(k, s.total);
    fly(C.teal, String(k), x, RAIL, x, RCV, gp.lose.delete(k), () => {
      const r = S.arqArrive(q, k);
      if (r.what === 'discarded') { fly(C.red, String(k), x, RCV, x, RCV - 4, true); G.toast(`Receiver threw away frame ${k}: it will only take frame ${q.next}. It repeats ACK ${r.ack}.`, 'bad'); }
      if (r.ack >= 0) fly(C.green, 'ACK ' + r.ack, slotX(r.ack, s.total), RCV, slotX(r.ack, s.total), RAIL, false, () => S.arqAck(q, r.ack));
    });
  }
  async function finished() {
    const s = sg(), q = gp.q;
    gp.stats.push([s.name, gp.t, q.launches, s.total]);
    gp.q = null;
    const rows = gp.stats.map(([n, t, l, tot]) => `<tr><td>${n}</td><td>${(t / tot).toFixed(1)} s</td><td>${l} for ${tot}</td><td>${l - tot}</td></tr>`).join('');
    const table = `<table><tr><th>Protocol</th><th>Time per frame</th><th>Launches</th><th>Wasted</th></tr>${rows}</table>`;
    if (gp.stage < STG.length - 1) { await G.card(`${s.name}: delivered`, table + (gp.stage === 0 ? '<p>Most of that time the link sat idle while you waited for one ACK. Stop-and-wait gets worse the longer the delay is compared to the frame.</p>' : '<p>The window kept the link busy, so each frame took far less time. But each lost frame cost you a whole window of launches, because the receiver threw away good frames that arrived out of order.</p>')); return begin(gp.stage + 1); }
    G.done('gap');
    await G.card('The Gap: complete', table + '<p>Same link, same losses, three protocols:</p><ul><li><b>Stop-and-wait</b> wastes time.</li><li><b>Go-Back-N</b> wastes frames, but the receiver needs no buffer.</li><li><b>Selective Repeat</b> wastes neither, and pays with a buffer at the receiver and a timer per frame.</li></ul><p>HDLC, the link protocol in your textbook, has both: its <b>REJ</b> frame asks for Go-Back-N, and <b>SREJ</b> (selective reject) asks for one frame only.</p><p>The Lossy link terminal on the Link floor has the window-size rules.</p>');
    leave();
  }

  W.ticks.push(dt => {
    if (!gp.on || !gp.q) return;
    gp.t += dt;
    const q = gp.q, s = sg();
    for (const f of gp.fly) {
      f.t += dt;
      const u = f.t / FLY;
      f.m.position.x = f.x0 + (f.x1 - f.x0) * u; f.m.position.z = f.z0 + (f.z1 - f.z0) * u;
      const up = (f.z0 - RAIL) / (RCV - RAIL), up1 = (f.z1 - RAIL) / (RCV - RAIL), v = up + (up1 - up) * Math.min(u, 1); // height follows how far across it is
      f.m.position.y = Y + 1.15 + (RY - Y - 1.15) * v + Math.sin(Math.PI * Math.min(u, 1)) * 2;
      if (f.lost && u > 0.5) { f.m.material.color.setHex(C.red); f.m.position.y -= (u - 0.5) ** 2 * 60; f.m.rotation.x += dt * 5; } // destroyed mid-flight
      if (u >= 1) { f.gone = true; W.group.remove(f.m); if (!f.lost) f.onArrive(); }
    }
    gp.fly = gp.fly.filter(f => !f.gone);
    // timers: one for the oldest frame (stop-and-wait, Go-Back-N), one per frame (Selective Repeat)
    for (const k of s.mode === 'sr' ? cubes.keys() : [q.base]) if (q.st[k] === 'flying' && gp.t - gp.sent[k] > RTO) {
      const back = S.arqTimeout(q, k);
      G.toast(s.mode === 'sr' ? `Timer for frame ${k} ran out. Launch ${k} again.` : back.length > 1 ? `Timer for frame ${k} ran out. Go back: launch ${back.join(', ')} again.` : `Timer for frame ${k} ran out. Launch it again.`, 'bad');
    }
    cubes.forEach((c, k) => {
      if (k >= s.total) return;
      const st = q.st[k], inWin = k >= q.base && k < q.base + q.N;
      c.m.material.color.setHex(st === 'acked' ? C.green : st === 'flying' ? 0x6b5a2a : inWin ? C.teal : C.dim);
      const timed = st === 'flying' && (s.mode === 'sr' || k === q.base);
      c.bar.visible = timed; if (timed) c.bar.scale.x = Math.max(0.02, 1 - (gp.t - gp.sent[k]) / RTO);
      c.shelf.material.color.setHex(k < q.next ? C.green : q.buf.has(k) ? C.gold : C.dim); c.shelf.material.opacity = k < q.next || q.buf.has(k) ? 1 : 0.25;
    });
    const w = Math.min(q.N, s.total - q.base);
    frame.visible = w > 0; frame.scale.x = Math.max(w, 0.01) * 1.5 + 0.2; frame.position.set((slotX(q.base, s.total) + slotX(q.base + w - 1, s.total)) / 2, Y + 1.15, RAIL);
    rcvSign.setText(q.next < s.total ? `RECEIVER\nwaiting for frame ${q.next}` : 'RECEIVER\nall delivered');
    G.zone(`<b>THE GAP ${gp.stage + 1}/3</b><br><span class="big">${s.name}</span><br>Delivered ${q.next} / ${s.total} · acknowledged ${q.base}<br>Launches: <b>${q.launches}</b> · time ${gp.t.toFixed(0)} s<br><kbd>click</kbd> a cube to launch it · <kbd>Q</kbd> leave`);
    if (q.base >= s.total && !gp.fly.length) finished();
  });
  descent(W, G); blocks(W, G); handshake(W, G); sockets(W, G);
  return W;
}
