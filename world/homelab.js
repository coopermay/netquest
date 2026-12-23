// World 1: the Homelab. One room, one wire. Flagship zone: The Cable (ALOHA, CSMA, CSMA/CD, minimum frame size).
import * as THREE from 'three';
import { C, hex, glow, solid, lit, box, text, world, terminal, portal, shard, kiosk, ask } from './kit.js';
import { scope, framer, rings, divider, tokenRing, airspace } from './zones-link.js';

const X = 9, LEN = 28, V = 14, TAU = LEN / V, SEG = 56;           // cable along z from 0 to 28; a signal takes 2 s end to end
const ST = [['A', 0, C.teal], ['B', 9, C.blue], ['C', 19, C.violet], ['D', 28, C.gold]].map(([id, z, color]) => ({ id, z, color }));
const STAGES = [
  { name: 'PURE ALOHA', need: 2, gap: 42, intro: '<p>Four stations share this cable. A signal takes <b>2 seconds</b> to cross it, so you can watch frames travel.</p><p>In ALOHA nobody listens before talking. You can see the whole cable, which no real network card can. Use that: press <kbd>F</kbd> to send a frame when you think it will get through. A frame is ruined if it overlaps another anywhere.</p><p>Deliver 2 frames.</p>' },
  { name: 'CSMA: LISTEN FIRST', need: 2, gap: 44, sense: true, blind: true, force: ['C', 0.9], intro: '<p>Now everyone listens before sending, and the cable goes <b>dark</b>. Like a real network card, you only know what is passing <b>your own station</b>: the lamp on A.</p><p>Press <kbd>F</kbd> when your lamp says idle. The cable lights up once you have committed.</p><p>Deliver 2 frames.</p>' },
  { name: 'CSMA/CD: STOP ON COLLISION', need: 3, gap: 38, sense: true, cd: true, force: ['D', 1.5], forceN: 2, intro: '<p>Collision detection: every station keeps listening <b>while</b> it sends. The moment it hears someone else, it stops, so a collision wastes a fraction of a second, not a whole frame.</p><p>After a collision you must back off for a random time. You will be asked for the range.</p><p>Deliver 3 frames.</p>' },
  { name: 'THE RUNT FRAME', need: 1, gap: 1e9, sense: true, cd: true, frame: 1, force: ['D', 1.8], intro: '<p>One last experiment. Your frames are now <b>very short</b>: 1 second, on a cable that takes 2 seconds to cross.</p><p>Wait for an idle lamp and send one. Watch what your card reports, and what really happens.</p>' },
];

export function build(G) {
  const W = world('THE HOMELAB', 'one wire: framing, errors, medium access', { spawn: [-2, 0, 26, 0], bounds: [-13.4, 13.4, -9.4, 31.4], fog: 0.011 });
  const add = (...o) => W.group.add(...o);

  // ---- the room ----
  add(box(29, 0.2, 43, solid(0x111923), 0, -0.1, 11), box(29, 0.2, 43, solid(0x0a0f15), 0, 7.1, 11));
  const grid = new THREE.GridHelper(42, 42, 0x1f6f69, 0x15212b);
  grid.position.set(0, 0.01, 11);
  add(grid);
  for (const [w, d, x, z] of [[0.4, 43, -14.2, 11], [0.4, 43, 14.2, 11], [29, 0.4, 0, -10.2], [29, 0.4, 0, 32.2]])
    add(box(w, 7, d, solid(0x141d28), x, 3.5, z), box(w + 0.05, 0.08, d + 0.05, glow(C.teal), x, 0.06, z));
  for (let z = -4; z <= 28; z += 8) add(box(8, 0.06, 0.25, glow(0xbfe8ff), 0, 6.95, z));

  // server rack with blinking lights, and the sign
  add(box(2.4, 5, 1.6, solid(0x10161f), -9, 2.5, -8.6));
  const leds = [];
  for (let r = 0; r < 9; r++) for (let c = 0; c < 4; c++) { const m = box(0.12, 0.08, 0.05, glow(C.green), -9.6 + c * 0.4, 0.7 + r * 0.45, -7.78); leds.push(m); add(m); }
  W.ticks.push(() => { if (Math.random() < 0.3) { const m = leds[L.rnd(leds.length)]; m.material.color.setHex(Math.random() < 0.2 ? C.gold : Math.random() < 0.7 ? C.green : 0x123322); } });
  W.colliders.push([-10.3, -7.7, -9.6, -7.7]);
  const sign = text('YOUR HOMELAB\nlayers 1 and 2: one wire, one hop', { size: 0.5, color: hex(C.teal) });
  sign.position.set(8, 5.2, -9.95); add(sign); // to the right of the portals, above the desk
  add(box(3.2, 0.1, 1.4, solid(0x18212c), 5, 1, -8.6), box(0.1, 1, 0.1, solid(0x18212c), 3.6, 0.5, -8.6), box(0.1, 1, 0.1, solid(0x18212c), 6.4, 0.5, -8.6));
  W.colliders.push([3.4, 6.6, -9.4, -7.9]);

  terminal(W, G, 'framing', -13.5, 0, -2, Math.PI / 2);
  terminal(W, G, 'errors', -13.5, 0, 4, Math.PI / 2);
  terminal(W, G, 'mac', -13.5, 0, 24, Math.PI / 2);
  portal(W, G, 'city', 'THE CITY\nlayer 3: routing', C.blue, -4, 0, -9.3);
  portal(W, G, 'tower', 'THE STACK\nall five layers', C.violet, 1, 0, -9.3);
  shard(W, G, 'hamming', -12.6, 0.9, -9);  // tucked behind the rack
  shard(W, G, 'ether', 12.7, 0.6, 30.8);   // past the far end of the cable
  shard(W, G, 'aloha', -9, 0.5, 17.2);     // behind the observation deck
  shard(W, G, 'crc', 12.8, 0.7, -9);

  // ---- The Cable ----
  const cable = new THREE.Mesh(lit(new THREE.CylinderGeometry(0.07, 0.07, LEN + 1, 10)), solid(0x2a3644));
  cable.rotation.x = Math.PI / 2; cable.position.set(X, 1, LEN / 2); add(cable);
  const segs = Array.from({ length: SEG }, (_, i) => { const m = box(0.4, 0.4, LEN / SEG * 0.96, glow(C.teal), X, 1, (i + 0.5) * LEN / SEG); m.visible = false; add(m); return m; });
  for (const s of ST) {
    s.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), glow(C.dim));
    s.lamp.position.set(X + 1.1, 2.05, s.z);
    const tag = text(s.id === 'A' ? 'A  you' : s.id, { size: 0.7, color: hex(s.color), billboard: true });
    tag.position.set(X + 1.1, 3.3, s.z);
    add(box(0.6, 1.8, 0.6, solid(0x18212c), X + 1.1, 0.9, s.z), box(0.9, 0.08, 0.08, glow(s.color), X + 0.5, 1, s.z), s.lamp, tag);
    W.colliders.push([X + 0.7, X + 1.5, s.z - 0.4, s.z + 0.4]);
  }
  W.colliders.push([X - 0.3, X + 0.3, -0.5, LEN + 0.5]);
  const deck = box(4, 1.3, 4, solid(0x121a24), -6, 0.65, 14), rim = new THREE.LineSegments(new THREE.EdgesGeometry(deck.geometry), new THREE.LineBasicMaterial({ color: C.gold }));
  rim.position.copy(deck.position); add(deck, rim); // observation deck
  W.colliders.push([-8, -4, 12, 16]);

  const cb = { on: false, stage: 0, t: 0, txs: [], mine: null, ok: 0, streak: 0, forced: 0, hold: 0, cards: 0 };
  const bots = ST.slice(1).map(s => ({ ...s, at: 0, must: false }));
  const expo = mean => -Math.log(1 - Math.random()) * mean;
  const stg = () => STAGES[cb.stage];
  const send = (s, T) => { const tx = { st: s.id, x: s.z, t0: cb.t, t1: cb.t + T }; cb.txs.push(tx); return tx; };
  const heard = (s, t = cb.t) => cb.txs.some(o => o.st !== s.id && S.present(o, s.z, t, V)); // what station s's card senses

  async function begin(n) {
    Object.assign(cb, { stage: n, txs: [], mine: null, ok: 0, streak: 0, forced: 0, hold: 0, cards: 0 });
    bots.forEach(b => { b.at = cb.t + 2 + expo(stg().gap / 3); b.must = false; });
    await G.card(`The Cable ${n + 1}/4 · ${stg().name}`, stg().intro, 'Start');
  }
  function start() {
    cb.on = true; cb.t = 0; G.lock = true;
    // stand far enough back that the whole cable fits, whatever shape the window is
    const half = Math.atan(Math.tan(36 * Math.PI / 180) * G.camera.aspect);
    Object.assign(G.p, { x: Math.min(-6, Math.max(-12.8, X - 15.4 / Math.tan(half))), y: 1.3, z: 14, yaw: -Math.PI / 2, pitch: -0.13 });
    begin(0);
  }
  function leave() {
    if (!cb.on) return;
    cb.on = false; cb.txs = []; G.lock = false; G.zone(null);
    segs.forEach(m => (m.visible = false));
    Object.assign(G.p, { x: -2.5, y: 0, z: 14, pitch: 0 });
  }
  W.leave = leave;
  kiosk(W, G, 'THE CABLE\nCSMA/CD', C.gold, -6, 0, 10.4, 'E   take the observation deck: The Cable', start);

  W.key = code => {
    if (!cb.on) return;
    if (code === 'KeyQ') return leave();
    if (code !== 'KeyF') return;
    if (cb.mine) return G.toast('Your frame is still on the wire.');
    if (cb.t < cb.hold) return G.toast(`Backing off: ${(cb.hold - cb.t).toFixed(1)} s to go.`);
    const s = stg();
    const rude = heard(ST[0]);
    cb.mine = send(ST[0], s.frame || 5);
    cb.mine.rude = rude;
    // the teaching moment: once per stage, one far station starts just before your signal can reach it
    if (s.force && cb.forced < (s.forceN || 1) && !rude && !cb.txs.some(o => o.st === s.force[0] && cb.t < o.t1 + TAU)) {
      cb.forced++;
      bots.forEach(b => { if (b.id === s.force[0]) { b.at = cb.t + s.force[1]; b.must = true; } else b.at = Math.max(b.at, cb.t + 9); });
    }
  };

  async function outcome(tx) {
    const s = stg(), other = cb.txs.find(o => o !== tx && ST.some(q => S.clash(tx, o, q.z, V)));
    cb.mine = null;
    if (!tx.bad) {
      cb.ok++; cb.streak = 0;
      G.toast(`Frame delivered. ${cb.ok} of ${s.need}.`, 'good');
    } else if (s.frame) {
      await G.card('Your card said "sent OK"', `<p>Your card finished sending after <b>1.0 s</b> and never heard anything wrong. It reported success.</p><p>But station ${other.st} started ${(other.t0 - tx.t0).toFixed(1)} s after you, just before your signal arrived. The two frames collided at the far end. The wreckage reached you ${(other.t0 - tx.t0 + TAU).toFixed(1)} s after you started, long after you had stopped listening. <b>The frame was destroyed and nobody at your end knows.</b></p><p>The fix is a rule: a frame must last at least one full round trip of the cable (here 4 s), so the sender is still listening when bad news gets back. On 10 Mbps Ethernet the round trip is 51.2 µs, which is 512 bits: the reason every Ethernet frame is at least <b>64 bytes</b>.</p>`);
      cb.ok++;
    } else {
      cb.streak++;
      const lag = Math.abs(other.t0 - tx.t0).toFixed(1), d = (Math.abs(other.x - tx.x) / V).toFixed(1);
      const why = tx.rude && s.sense ? `Your lamp said BUSY and you sent anyway. Station ${other.st}'s frame was already passing you.` : !s.sense ? `Station ${other.st} sent without listening. In ALOHA a frame is at risk from anything that starts within one frame-time before or after it: a vulnerable period of two frame-times.`
        : other.t0 >= tx.t0 ? `Station ${other.st} started ${lag} s after you. Your signal needed ${d} s to get there, so ${other.st} still heard silence and sent.`
        : `Station ${other.st} had already started ${lag} s before you, but its signal needed ${d} s to reach you. Your lamp still said idle.`;
      const body = h('div', {}, h('p', {}, why), s.sense && h('p', {}, 'Listening first cannot prevent this. It only tells you about the past at your own position. The longer the cable, the bigger the blind spot.'));
      if (s.cd) {
        const n = Math.min(cb.streak, 4), opts = ['0 to 1', '0 to 3', '0 to 7', '0 to 15'];
        body.append(ask(`That is collision number ${cb.streak} in a row for this frame. You must wait a random number of slot times before retrying. From what range?`, opts, n - 1, `Binary exponential backoff: after the n-th collision the range is 0 to 2^n − 1. Doubling it each time spreads the retries out as the cable gets busier.`));
        cb.hold = cb.t + L.rnd(2 ** n) * 0.8;
        if (cb.cards >= 2) { body.lastChild.remove(); body.append(h('p', {}, ` Collision ${cb.streak} in a row: backing off 0 to ${2 ** n - 1} slots.`)); }
      }
      // full explanation the first time (twice with the backoff question), a quick note after that
      if (cb.cards++ < (s.cd ? 2 : 1)) await G.card(s.cd ? 'Collision detected' : 'Collision', body);
      else G.toast('Collision. ' + body.textContent.replace('Listening first cannot prevent this. It only tells you about the past at your own position. The longer the cable, the bigger the blind spot.', ''), 'bad');
    }
    if (cb.ok < s.need) return;
    if (cb.stage < STAGES.length - 1) return begin(cb.stage + 1);
    G.done('cable');
    await G.card('The Cable: complete', '<p>What you saw, in exam terms:</p><ul><li><b>ALOHA</b>: no listening, vulnerable period of two frame-times.</li><li><b>CSMA</b>: listening helps, but propagation delay leaves a blind spot.</li><li><b>CSMA/CD</b>: stop as soon as you hear a collision, then back off 0 to 2<sup>n</sup> − 1 slots.</li><li><b>Minimum frame size</b>: a frame must outlast the round trip, or collisions go unnoticed.</li></ul><p>The MAC terminal on the wall has the throughput numbers.</p>');
    leave();
  }

  W.ticks.push(dt => {
    if (!cb.on) return;
    cb.t += dt;
    const s = stg(), T = s.frame || 5;
    for (const b of bots) if (cb.t >= b.at) {
      const sending = cb.txs.some(o => o.st === b.id && cb.t < o.t1);
      // outside the scripted collisions, bots stay out of the blind spot right after you start, so the zone stays playable
      const shy = !b.must && s.sense && cb.mine && cb.t - cb.mine.t0 < TAU + 0.3;
      if (sending || shy || (!b.must && s.sense && heard(b))) b.at = cb.t + 1.5 + Math.random() * 6; // busy: come back later (non-persistent CSMA)
      else { send(b, b.must ? 5 : T); b.must = false; b.at = cb.t + 5 + expo(s.gap); }
    }
    for (const tx of cb.txs) {
      const src = ST.find(q => q.id === tx.st);
      if (s.cd && !tx.cut && cb.t < tx.t1 && heard(src)) { // collision detected: jam briefly and stop
        tx.cut = true; tx.t1 = cb.t + 0.35;
        const b = bots.find(q => q.id === tx.st); if (b) b.at = cb.t + 1 + L.rnd(4) * 1.5;
      }
      if (!tx.done && cb.t > tx.t1 + TAU) { // the signal has left the cable: was it hit?
        tx.done = true; tx.bad = tx.cut || S.collided(tx, cb.txs, ST.map(q => q.z), V);
        if (tx === cb.mine) outcome(tx);
      }
    }
    cb.txs = cb.txs.filter(tx => cb.t < tx.t1 + 14);

    const dark = s.blind && !cb.mine;
    segs.forEach((m, i) => {
      const z = (i + 0.5) * LEN / SEG, here = cb.txs.filter(tx => S.present(tx, z, cb.t, V));
      m.visible = here.length > 0 && (!dark || z < 1.2);
      if (m.visible) { m.material.color.setHex(here.length > 1 ? C.red : ST.find(q => q.id === here[0].st).color); m.scale.y = m.scale.x = here.length > 1 ? 1.7 : 1; }
    });
    for (const q of ST) q.lamp.material.color.setHex(dark && q.id !== 'A' ? C.dim : heard(q) ? C.gold : cb.txs.some(o => o.st === q.id && cb.t < o.t1) ? q.color : C.dim);
    const busy = heard(ST[0]);
    G.zone(`<b>THE CABLE ${cb.stage + 1}/4</b><br><span class="big">${s.name}</span><br>Delivered ${cb.ok} / ${s.need}<br>Lamp at A: <b>${busy ? 'BUSY' : 'idle'}</b>${cb.mine ? '<br>Your frame is on the wire' : cb.t < cb.hold ? `<br>Backing off ${(cb.hold - cb.t).toFixed(1)} s` : ''}<br><kbd>F</kbd> send a frame · <kbd>Q</kbd> leave`);
  });
  scope(W, G); framer(W, G); rings(W, G); divider(W, G); tokenRing(W, G); airspace(W, G);
  return W;
}
