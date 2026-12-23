// 3D zones for layers 1 and 2, started from pedestals in the Homelab. Each is a staged lesson built with zone() from kit.js.
import * as THREE from 'three';
import { C, hex, glow, box, text, thing, zone } from './kit.js';

const grid = (size, color) => { const g = new THREE.GridHelper(size, size / 2, color, 0x15212b); g.position.y = 0.01; return g; };
const label = (s, x, y, z, o) => { const t = text(s, { billboard: true, ...o }); t.position.set(x, y, z); return t; };

// ---- The Scope: how bits become a signal. NRZ, clock drift, Manchester ---------------------------
export function scope(W, G) {
  const st = { bits: '', i: 0, round: 0, code: 'nrz', cw: 1.6, samples: 0 };
  let cursor;
  const cx = i => (i - (st.bits.length - 1) / 2) * st.cw;
  function draw(z, levels, ticks) {
    const hw = st.cw / 2, n = levels.length, x = j => (j - (n - 1) / 2) * hw;
    levels.forEach((v, j) => {
      z.temp(box(hw + 0.1, 0.1, 0.1, glow(C.teal), x(j), v ? 2.8 : 1.2, 0));
      if (j && v !== levels[j - 1]) z.temp(box(0.1, 1.7, 0.1, glow(C.teal), x(j) - hw / 2, 2, 0));
    });
    if (ticks) for (let i = 0; i <= n / 2; i++) z.temp(box(0.03, 3.4, 0.03, glow(0x3a4b5e), (i - n / 4) * st.cw, 2, 0));
    z.temp(label('HIGH', x(0) - 1.6, 2.8, 0, { size: 0.3, color: hex(C.dim + 0x303030) })); z.temp(label('LOW', x(0) - 1.6, 1.2, 0, { size: 0.3, color: hex(C.dim + 0x303030) }));
  }
  function round(z) {
    z.wipe(); st.i = 0;
    do st.bits = L.bits(8); while (!st.bits.includes('00') || !st.bits.includes('11'));
    draw(z, S[st.code](st.bits), true);
    cursor = z.temp(box(st.cw, 3.6, 0.05, glow(C.gold, { transparent: true, opacity: 0.13 }), cx(0), 2, 0));
  }
  const typed = code => ({ name: code === 'nrz' ? 'NRZ' : 'MANCHESTER', setup: z => { Object.assign(st, { code, cw: 1.6, round: 0 }); round(z); } });
  const z = zone(W, G, {
    id: 'scope', title: 'The Scope', label: 'THE SCOPE\nbits as a signal', color: C.red, at: [-8.72, 0, 19.28], origin: [400, 0, 0],
    view: () => G.frame(-10.5, 8.5, 0, 4.5),
    keys: '<kbd>1</kbd> <kbd>0</kbd> read the bit in the gold cell',
    hud: () => z.n === 1 ? `Receiver has sampled <b>${st.samples}</b> bits` : `Bit ${Math.min(st.i + 1, 8)} of 8 · wave ${st.round + 1} of 2`,
    stages: [
      { ...typed('nrz'), intro: '<p>A wire carries a voltage, not bits. The simplest code is <b>NRZ</b>: hold the line <b>high for a 1</b> and <b>low for a 0</b>, one bit per tick of the clock.</p><p>The grey lines are the clock ticks. Read the signal from left to right: press <kbd>1</kbd> or <kbd>0</kbd> for the bit in the gold cell.</p>' },
      { name: 'THE CLOCK PROBLEM', intro: '<p>The receiver does not get the sender\'s clock. It has its own, and the two never run at exactly the same speed.</p><p>This signal is a 1, then <b>fourteen 0s</b>, then a 1. Watch a receiver whose clock runs 7% slow sample the flat part.</p>',
        setup: z => { Object.assign(st, { cw: 0.8, bits: '1' + '0'.repeat(14) + '1', samples: 0 }); draw(z, S.nrz(st.bits), false); },
        run: async z => {
          await z.wait(0.8);
          const n = S.drift(14, -0.07), x0 = cx(1) - st.cw / 2, w = 14 * st.cw;
          for (let k = 0; k < n; k++) { z.temp(box(0.14, 0.6, 0.14, glow(C.gold), x0 + (k + 0.5) * w / n, 0.6, 0)); st.samples = k + 1; await z.wait(0.28); }
          await z.wait(0.7);
          await z.quiz(`The sender sent <b>14</b> zeros. The receiver counted <b>${n}</b>. What would have kept it in step?`,
            ['Edges in the signal to line its clock up on', 'A higher voltage for a 1', 'A parity bit at the end', 'Sending every bit twice'],
            'A receiver re-aligns its clock on every edge it sees. A long flat run has no edges, so a small difference in clock speed adds up until a bit is lost or gained.');
          z.win('<p>NRZ is cheap, and it breaks on long runs of the same bit. The fix is a code that <b>guarantees edges</b>.</p>');
        } },
      { ...typed('manchester'), intro: '<p><b>Manchester</b> coding puts an edge in the <b>middle of every bit</b>. Each bit is sent as two halves:</p><ul><li><b>1</b> is high, then low.</li><li><b>0</b> is low, then high.</li></ul><p>That is the convention in your textbook (Tanenbaum). IEEE 802.3 draws it the other way up, so always check which one a question uses.</p><p>Read the bit in the gold cell from its two halves.</p>' },
    ],
    outro: '<p>What to remember:</p><ul><li><b>NRZ</b>: level = bit. No edges in a long run, so the receiver\'s clock drifts.</li><li><b>Manchester</b>: an edge in every bit, so the clock travels with the data. Classic 10 Mbps Ethernet used it.</li><li>The price: two signal changes per bit. The <b>baud rate</b> (changes per second) is twice the <b>bit rate</b>, so it needs twice the bandwidth.</li></ul>',
    key(code, z) {
      const b = code === 'Digit1' ? '1' : code === 'Digit0' ? '0' : null;
      if (b == null || z.n === 1 || st.i >= st.bits.length) return;
      if (b !== st.bits[st.i]) return G.toast(st.code === 'nrz' ? 'NRZ: the level is the bit. High is 1, low is 0.' : 'Manchester: read the two halves of the cell. High then low is 1. Low then high is 0.', 'bad');
      z.temp(label(b, cx(st.i), 0.35, 0, { size: 0.6, color: hex(C.green) }));
      if (++st.i < st.bits.length) return void (cursor.position.x = cx(st.i));
      cursor.visible = false;
      if (++st.round < 2) { G.toast('Decoded. One more.', 'good'); return void z.wait(1).then(() => round(z)); }
      st.round = 1;
      if (z.n === 0) return void z.win('<p>With the clock ticks drawn in, NRZ is easy to read. A real receiver does not get those ticks.</p>');
      z.quiz('Classic Ethernet sent <b>10 million bits per second</b> with Manchester coding. How often can the signal change level?', ['Up to 20 million times a second', '10 million times a second', '5 million times a second', 'Once per frame'],
        'Two half-cells per bit means up to two changes per bit: 20 megabaud for 10 Mbps. That is the cost of carrying the clock.').then(() => z.win());
    },
    auto: z => { if (z.n !== 1 && st.i < st.bits.length) W.key('Digit' + st.bits[st.i]); },
  });
  z.arena.add(grid(40, 0x5a2a2a));
}

// ---- The Framer: bit stuffing as the sender, then as the receiver --------------------------------
const FRAMER_FAIL = {
  flag: ['Six 1s went out', 'You let a sixth 1 follow five 1s. <b>01111110</b> is the flag that marks the end of a frame, so the receiver will end the frame right there, in the middle of your data. Six 1s in a row is the one pattern the data must never contain.'],
  zero: ['The receiver will eat a real bit', 'After five 1s the next data bit was already a 0, so you let it through. But the receiver cannot know that. Its rule is fixed: <b>after five 1s, delete the next 0</b>. It will delete your real 0. The sender stuffs after <b>every</b> run of five 1s, whatever comes next.'],
  extra: ['That 0 stays in the data', 'You stuffed a 0 where there was no run of five 1s. The receiver only removes a 0 that follows five 1s. Any other extra bit is delivered as data.'],
  kept: ['A stuffed bit got through', 'Five 1s had just passed and the next bit was a 0. The sender put that 0 there. It is not data: delete it.'],
  isflag: ['That was the flag', 'Five 1s and then a <b>sixth 1</b>: that is not stuffing, it is the flag <b>01111110</b>, and the frame ends here. Only a <b>0</b> after five 1s gets deleted.'],
  rxextra: ['You deleted data', 'Only a 0 that comes straight after five 1s is a stuffed bit. Everything else is data and must be kept.'],
};
export function framer(W, G) {
  const SP = 1.25, T = 0.9, IN = 7, OUT = 9;
  const f = { rx: false, s: '', k: 0, out: [], beat: 0, run: 0, need: false, pressed: false, ph: 0, ok: 0, seen: {} };
  function fresh() {
    let d; do d = Array.from({ length: 16 }, () => +(Math.random() < 0.72)).join(''); while (![2, 3].includes(L.stuffPoints(d).length));
    Object.assign(f, { s: f.rx ? L.stuff(d) + '01111110' : d, k: 0, beat: 0, run: 0, need: false, pressed: false, ph: 0 });
    f.out = f.rx ? [...'01111110'].map((b, i) => ({ b, kind: 'flag', beat: i - 8 })).reverse() : [];
  }
  async function fail(z, kind) {
    const [title, why] = FRAMER_FAIL[kind];
    fresh();
    if (f.seen[kind]) G.toast(`${title}. Frame restarted.`, 'bad'); else { f.seen[kind] = 1; await G.card(title, `<p>${why}</p><p>The frame starts again.</p>`); }
  }
  function good(z) {
    if (++f.ok >= 2) return void z.win(f.rx ? '' : '<p>The sender\'s rule has no exceptions: after five 1s, a 0 goes in. Now take the other end of the wire.</p>');
    G.toast('Clean frame. One more.', 'good'); fresh();
  }
  const emit = (b, kind) => { f.out.unshift({ b, kind, beat: f.beat }); f.out.length = Math.min(f.out.length, OUT); f.run = b === '1' ? f.run + 1 : 0; };
  function beat(z) {
    const pressed = f.pressed;
    f.ph = 0; f.pressed = false; f.beat++;
    if (!f.rx) {
      if (f.need) { if (!pressed) return fail(z, f.s[f.k] === '1' ? 'flag' : 'zero'); emit('0', 'stuff'); f.need = false; }
      else if (pressed) return fail(z, 'extra');
      else { emit(f.s[f.k++]); f.need = f.run === 5; }
      if (f.k >= f.s.length && !f.need) good(z);
      return;
    }
    const b = f.s[f.k++];
    if (f.run < 5) { if (pressed) return fail(z, 'rxextra'); return emit(b, f.k > f.s.length - 8 ? 'flag' : ''); }
    if (b === '1') { if (pressed) return fail(z, 'isflag'); return good(z); } // six 1s: the closing flag
    if (!pressed) return fail(z, 'kept');
    f.run = 0;
    const m = z.temp(box(0.8, 0.55, 0.8, glow(C.gold), 0, 0.9, 0)); z.fly(m, [0, -4, 2.5], 0.7).then(() => m.removeFromParent());
  }
  const z = zone(W, G, {
    id: 'framer', title: 'The Framer', label: 'THE FRAMER\nbit stuffing', at: [-6.31, 0, 17.54], origin: [400, 0, 150],
    view: () => [1.2, 2.4, G.fit(21), 0, -0.2],
    keys: '<kbd>F</kbd> ' + 'stuff or delete a 0',
    hud: () => `Clean frames: ${f.ok} / 2<br>1s in a row: <b>${f.run}</b>${f.run === 5 ? ' · <b>now</b>' : ''}`,
    stages: [
      { name: 'SENDER', setup: () => { f.rx = false; f.ok = 0; fresh(); left.setText('DATA TO SEND'); right.setText('ON THE WIRE'); },
        intro: '<p>A frame on the wire starts and ends with the flag <b>01111110</b>. So the data in between must never contain six 1s in a row.</p><p><b>Bit stuffing</b>: the sender counts 1s. After <b>five 1s in a row</b> it inserts a 0, always.</p><p>Bits flow through the gate from left to right. Tall is 1, short is 0. The five lamps count the run. When all five are lit, press <kbd>F</kbd> before the next bit goes through to stuff a 0.</p><p>Send 2 clean frames.</p>' },
      { name: 'RECEIVER', setup: () => { f.rx = true; f.ok = 0; fresh(); left.setText('OFF THE WIRE'); right.setText('DATA DELIVERED'); },
        intro: '<p>Now you are the receiver, undoing it. Stuffed bits are coming off the wire.</p><p>After <b>five 1s in a row</b>, look at the next bit:</p><ul><li>a <b>0</b> was stuffed: press <kbd>F</kbd> to delete it as it reaches the gate</li><li>a <b>1</b> makes six: that is the flag, the frame is over. Do nothing.</li></ul><p>Receive 2 clean frames.</p>' },
    ],
    outro: '<p>What to remember:</p><ul><li>Flag: <b>01111110</b>. Sender: after five 1s, insert a 0. Receiver: after five 1s, delete a 0, or see a sixth 1 and end the frame.</li><li>The sender stuffs even when the next bit is already a 0. The receiver cannot tell the difference, so the rule cannot have exceptions.</li><li>This is the framing used by <b>HDLC</b>, the link protocol your course covers. Byte-oriented protocols such as PPP do the same trick with a whole escape byte.</li></ul>',
    key(code) { if (code === 'KeyF') f.pressed = true; },
    tick(dt, z) {
      f.ph += dt / T;
      if (f.ph >= 1) beat(z);
      const paused = !f.rx && f.need; // the belt waits while the stuffed bit goes in
      const set = (m, b, kind, x) => { m.visible = true; m.scale.y = b === '1' ? 1.5 : 0.55; m.position.set(x, 0.6 + m.scale.y / 2, 0); m.material.color.setHex(kind === 'stuff' ? C.gold : kind === 'flag' ? C.violet : b === '1' ? C.teal : 0x35506b); };
      inC.forEach((m, j) => { const b = f.s[f.k + j]; if (b == null) m.visible = false; else set(m, b, f.rx && f.k + j >= f.s.length - 8 ? 'flag' : '', -(j + 1 - (paused ? 0 : f.ph)) * SP); });
      outC.forEach((m, i) => { const o = f.out[i]; if (!o) m.visible = false; else set(m, o.b, o.kind, (f.beat - o.beat + f.ph) * SP); });
      lamps.forEach((m, i) => m.material.color.setHex(i < f.run ? (f.run === 5 && Math.sin(z.t * 18) > 0 ? C.red : C.gold) : C.dim));
      gate.material.color.setHex(f.pressed ? C.gold : C.teal);
    },
    auto: () => { if (f.rx ? f.run === 5 && f.s[f.k] === '0' : f.need) f.pressed = true; },
  });
  const pool = n => Array.from({ length: n }, () => { const m = box(0.8, 1, 0.8, glow(C.teal)); m.visible = false; z.arena.add(m); return m; });
  const inC = pool(IN), outC = pool(OUT), gate = box(0.2, 0.2, 1.6, glow(C.teal), 0, 3.2, 0);
  const lamps = Array.from({ length: 5 }, (_, i) => box(0.5, 0.5, 0.5, glow(C.dim), (i - 2) * 0.75, 4.1, 0));
  const left = label('', -5, 3.3, 0, { size: 0.42, color: hex(C.teal) }), right = label('', 6, 3.3, 0, { size: 0.42, color: hex(C.teal) });
  z.arena.add(grid(60, 0x4a3d14), gate, left, right, ...lamps, box(0.15, 3.2, 0.15, glow(0x2a3644), 0, 1.6, -0.8), box(0.15, 3.2, 0.15, glow(0x2a3644), 0, 1.6, 0.8), box(40, 0.06, 1.1, glow(0x10202c), 2, 0.57, 0));
}

// ---- The Parity Rings: one parity bit, then Hamming(7,4) as three overlapping rings -----------------
export function rings(W, G) {
  const POS = [null, [-4.6, -3], [4.6, -3], [0, -2.8], [0, 5.2], [-2.6, 1.4], [2.6, 1.4], [0, 0]]; // floor spot of bit positions 1 to 7
  const RING = { 1: [-2.2, -1.3], 2: [2.2, -1.3], 4: [0, 2.5] }, R = 4, NAME = ['', 'p1', 'p2', 'd1', 'p4', 'd2', 'd3', 'd4'];
  // the layout is only right if every position sits inside exactly the rings whose number is in its binary form
  for (let p = 1; p <= 7; p++) for (const k of [1, 2, 4]) console.assert((Math.hypot(POS[p][0] - RING[k][0], POS[p][1] - RING[k][1]) < R) === !!(p & k), 'ring layout', p, k);
  const r = { code: [0, 0, 0, 0, 0, 0, 0, 0], want: 0, round: 0, wrong: [] };
  const syn = () => L.hamSyndrome(r.code.slice(1).join(''));
  function paint() {
    const one = z.n === 0, s = one ? 0 : syn(), odd = r.code.reduce((a, b) => a ^ b, 0);
    for (let p = 1; p <= 7; p++) {
      const m = pillars[p], b = r.code[p];
      m.scale.y = b ? 2.6 : 0.5; m.position.y = m.scale.y / 2;
      m.material.color.setHex(r.wrong.includes(p) ? C.red : b ? C.teal : 0x35506b);
      tags[p].setText(`${one ? (p === 7 ? 'parity' : 'data') : NAME[p]}\n${b}`); tags[p].position.y = m.scale.y + 0.8;
    }
    big.visible = one; big.material.color.setHex(odd ? C.red : C.green);
    for (const k of [1, 2, 4]) { hoops[k].visible = hoops[k].userData.tag.visible = !one; hoops[k].material.color.setHex(s & k ? C.red : C.green); }
  }
  const zap = p => { const m = z.temp(box(0.08, 14, 0.08, glow(0xffffff), POS[p][0], 7, POS[p][1])); z.wait(0.25).then(() => m.removeFromParent()); };
  const flip = (p, show) => { r.code[p] ^= 1; if (show) zap(p); paint(); };
  function word(flips) {
    r.code = [0, ...L.hamEncode(L.bits(4))].map(Number); r.wrong = [];
    const hit = L.shuffle([1, 2, 3, 4, 5, 6, 7]).slice(0, flips);
    hit.forEach(p => (r.code[p] ^= 1));
    r.hit = hit; r.want = hit.reduce((a, b) => a ^ b, 0); // where the failing checks point
    paint();
  }
  async function click(p) {
    if (!z.on || z.busy || z.n === 0 || !r.want) return;
    const inside = [1, 2, 4].filter(k => p & k).map(k => 'P' + k), failing = [1, 2, 4].filter(k => r.want & k);
    if (p !== r.want) return G.toast(z.n === 1 ? `${NAME[p]} sits inside ${inside.join(' and ')}. A flipped bit turns red every ring it is inside, and no others.` : 'Do what the decoder does: find the one bit that sits inside exactly the red rings.', 'bad');
    r.want = 0; flip(p, true);
    if (z.n === 1) {
      G.toast(`Checks ${failing.map(k => 'P' + k).join(' and ')} failed: ${failing.join(' + ')} = position ${p}. Flipped back.`, 'good');
      if (++r.round < 3) return void z.wait(1.6).then(() => word(1));
      await z.wait(1.2);
      return z.win('<p>The failing checks spell out the position in binary: P1 is worth 1, P2 is worth 2, P4 is worth 4. Add the red ones up and you have the bit to flip.</p><p>That works when <b>one</b> bit is wrong. Now see what two do.</p>');
    }
    await z.wait(1);
    r.wrong = [...r.hit, p]; paint();
    await z.wait(1.4);
    z.win(`<p>Every ring is green. The decoder is satisfied and hands the word up as correct.</p><p>But noise had flipped <b>two</b> bits, ${r.hit.map(q => NAME[q]).join(' and ')}. The rings pointed at ${NAME[p]}, which was fine, and you flipped it. <b>Three bits are now wrong</b>, and nothing shows it.</p>`);
  }
  const z = zone(W, G, {
    id: 'rings', title: 'The Parity Rings', label: 'THE PARITY RINGS\nerror correction', color: C.green, at: [-3.49, 0, 16.62], origin: [400, 0, 300],
    view: () => [0, 16, 13.5, 0, -0.95],
    keys: '<kbd>click</kbd> a pillar to flip that bit',
    hud: () => z.n === 0 ? 'Tall is 1, short is 0. The ring is green while the count of 1s is even.' : z.n === 1 ? `Corrected ${r.round} / 3<br>A ring is red when the 1s inside it do not add up to an even number.` : 'Noise hit this word. Correct it.',
    stages: [
      { name: 'ONE PARITY BIT', setup: () => { r.code = [0, ...L.bits(6)].map(Number); r.code[7] = r.code.reduce((a, b) => a ^ b, 0); r.wrong = []; r.want = 0; paint(); },
        intro: '<p>Seven pillars are seven bits: tall is 1, short is 0. Six are data. The seventh is a <b>parity bit</b>, chosen so the total number of 1s is <b>even</b>.</p><p>The ring around them is the receiver\'s check: green while the count is even, red when it is odd.</p><p>Watch what noise does.</p>',
        run: async z => {
          await z.wait(1.2);
          const [a, b, c] = L.shuffle([1, 2, 3, 4, 5, 6, 7]);
          flip(a, true); await z.wait(1);
          await z.quiz('You saw which bit was hit. The receiver did not: it only sees a red ring. What can it work out?', ['Only that an odd number of bits are wrong', 'Which bit is wrong', 'That the parity bit is wrong', 'Nothing at all'],
            'One parity bit <b>detects</b> an odd number of flipped bits. It says nothing about where they are, so the receiver can only ask for the word again.');
          flip(a); await z.wait(0.9);
          flip(b, true); await z.wait(0.5); flip(c, true); await z.wait(1);
          await z.quiz('Two bits were hit this time, and the ring is green. What does the receiver conclude?', ['That the word is fine', 'That exactly two bits are wrong', 'That it should ask for the word again', 'That the parity bit is broken'],
            'Two flips change the count of 1s by an even number, so the parity still matches. One parity bit catches 1, 3, 5... flips and misses 2, 4, 6...');
          z.win('<p>One parity bit: detects any odd number of flips, locates none, misses every even number.</p><p>Next: three parity bits, each watching a different, overlapping group of bits.</p>');
        } },
      { name: 'HAMMING (7,4)', setup: () => { r.round = 0; word(1); },
        intro: '<p>Same seven bits, but now <b>four data bits</b> (d1 to d4) and <b>three parity bits</b> (p1, p2, p4). Each parity bit keeps the count of 1s inside its own ring even.</p><p>Noise has flipped <b>one</b> bit. A flipped bit turns every ring it sits in red. So the bit to blame is the one inside <b>exactly</b> the red rings.</p><p>Aim at it and click to flip it back. Do 3.</p>' },
      { name: 'TWO FLIPS', setup: () => word(2),
        intro: '<p>Another word, hit by noise. Correct it the same way: find the bit inside exactly the red rings and flip it.</p>' },
    ],
    outro: '<p>What to remember:</p><ul><li>The failing checks give the position in binary: P1 + P2 + P4. That number is the <b>syndrome</b>.</li><li>Hamming(7,4) has <b>distance 3</b>. It can <b>correct 1</b> flipped bit, or <b>detect 2</b>, but not both at once: a double error looks exactly like a single error somewhere else.</li><li>In general, distance d detects d − 1 errors and corrects (d − 1) / 2.</li><li>Real links mostly <b>detect</b> (with a CRC) and <b>retransmit</b>. Correction is for links where asking again is expensive or impossible.</li></ul><p>The Spot the flip terminal has the CRC division.</p>',
    auto: () => { if (r.want) click(r.want); },
  });
  const pillars = [], tags = [], hoops = {};
  for (let p = 1; p <= 7; p++) {
    const m = pillars[p] = box(1.1, 1, 1.1, glow(C.teal), POS[p][0], 0.5, POS[p][1]);
    tags[p] = label('', 0, 1.5, 0, { size: 0.62 }); tags[p].position.set(POS[p][0], 2, POS[p][1]);
    z.arena.add(m, tags[p]);
    thing(W, m, () => (z.n ? `click   flip ${NAME[p]}` : ''), () => click(p), 60);
  }
  const hoop = (x, zz, rad, name) => { const m = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.09, 8, 72), glow(C.green)); m.rotation.x = Math.PI / 2; m.position.set(x, 0.08, zz); if (name) m.add(label(name, 0, 0, 0, { size: 0.4, color: '#dbe4ee' })); return m; };
  for (const k of [1, 2, 4]) { hoops[k] = hoop(RING[k][0], RING[k][1], R); const t = label('P' + k, RING[k][0] * 2.6, 0.5, RING[k][1] * 2.6 + (k === 4 ? 1.5 : -1.6), { size: 0.8, color: hex(C.gold), bg: 'rgba(0,0,0,0)' }); hoops[k].userData.tag = t; z.arena.add(hoops[k], t); }
  const big = hoop(0, 1, 8.6);
  z.arena.add(grid(40, 0x1d5a35), big);
}

// ---- The Token Ring: taking turns instead of colliding. Token loss, a cut cable, and FDDI's second ring ---
export function tokenRing(W, G) {
  const N = 6, R = 7, STEP = Math.PI * 2 / N, OMEGA = 1.1, CUT = STEP * 4.5, NAMES = ['YOU', 'B', 'C', 'D', 'E', 'F'];
  const at = (a, r = R) => [r * Math.sin(a), 0.6, r * Math.cos(a)]; // angle 0 is the station nearest you
  const t = { th: 0.3, dir: 1, inner: false, on: true, holder: -1, fr: 0, q: [0, 0, 0, 0, 0, 0], sent: 0, asked: 0, waits: [], busy: false, cut: false, wrap: false, dead: -1 };
  const reset = more => Object.assign(t, { th: 0.3, dir: 1, inner: false, on: true, holder: -1, q: [0, 0, 0, 0, 0, 0], sent: 0, waits: [], cut: false, wrap: false, dead: -1, ...more });
  const z = zone(W, G, {
    id: 'ring', title: 'The Token Ring', label: 'THE TOKEN RING\ntaking turns', color: C.violet, at: [2.31, 0, 17.54], origin: [400, 0, 450],
    view: () => [0, 9, 16, 0, -0.6],
    keys: '<kbd>F</kbd> queue a frame',
    hud: () => z.n === 2 ? (t.on ? 'The token is circulating.' : '<b>No token on the ring.</b> Nobody may send.') : `Your frames delivered: ${t.sent} / 3 · collisions: 0${t.waits.length ? `<br>Waited for the token: ${t.waits.map(w => w.toFixed(1) + ' s').join(', ')}` : ''}${t.q[0] ? '<br>Frame queued: waiting for the token' : ''}`,
    stages: [
      { name: 'IDLE RING', setup: () => reset({ busy: false }),
        intro: '<p>Six stations on a ring. One small frame, the <b>token</b> (gold), goes round and round. <b>You may only send while you hold the token</b>, so two stations can never talk at once.</p><p>Nobody else has anything to send. Press <kbd>F</kbd> to queue a frame, and watch how long it waits. Your frame goes all the way round the ring and comes back to you, then you pass the token on.</p><p>Send 3 frames.</p>' },
      { name: 'BUSY RING', setup: () => reset({ busy: true }),
        intro: '<p>Now <b>every</b> station has frames waiting, all the time. This is the load that drowned the Cable in collisions.</p><p>Each time the token arrives, a station sends one frame and passes the token on.</p><p>Send 3 frames and watch the turn order.</p>' },
      { name: 'WHEN IT BREAKS', setup: () => reset({ busy: false }),
        intro: '<p>A ring has two weaknesses that a shared cable does not. Watch both.</p>',
        run: async z => {
          await z.wait(2.2);
          t.on = false; t.dead = 3; G.toast('Station D crashed while it was holding the token.', 'bad');
          await z.wait(2.5);
          await z.quiz('The token is gone, and nobody may send without one. Who fixes this?', ['A monitor station notices the silence and issues a new token', 'Every station sends at once to restart the ring', 'The station with the lowest address wins a collision', 'Nobody: the ring must be restarted by hand'],
            'One station acts as the <b>active monitor</b>. If it sees no token for too long it makes a new one. It also removes frames that circle for ever because their sender died.');
          Object.assign(t, { on: true, th: STEP + 0.05, dead: -1 }); G.toast('Station B is the monitor. New token issued.', 'good');
          await z.wait(3.2);
          t.cut = true; G.toast('The cable between E and F has been cut.', 'bad');
          await z.wait(5);
          await z.quiz('One cable is cut. What happens on a single ring?', ['The whole ring stops: every frame has to pass through every link', 'Only E and F are cut off', 'Traffic simply flows the other way round', 'Nothing: the token jumps the gap'],
            'On a ring each station repeats the signal to the next. One dead link, or one dead station, breaks the only path there is.');
          t.wrap = true; t.on = true; t.th = CUT - Math.PI; G.toast('FDDI: a second ring running the other way. The stations next to the break join the two rings into one loop.', 'good');
          await z.wait(9);
          z.win();
        } },
    ],
    outro: '<p>What to remember:</p><ul><li><b>Token passing</b>: no collisions, and a bounded wait. With N stations nobody waits longer than N turns. That made it attractive for factory control.</li><li>The cost: you wait for the token even when the ring is idle, and the token itself needs care (a monitor station to replace a lost one).</li><li><b>Token bus</b> (802.4) passes a token the same way over an ordinary shared cable. The "ring" is just the order of addresses.</li><li><b>FDDI</b>: token ring at 100 Mbps on fibre, with <b>two rings running in opposite directions</b>. After a break the stations on each side wrap the rings together and the network keeps running.</li><li>Ethernet won anyway: it was cheaper, and switches removed its collisions.</li></ul>',
    key(code) {
      if (code !== 'KeyF' || z.n === 2) return;
      if (t.q[0] || t.holder === 0) return G.toast('Your frame is already waiting for the token.');
      t.q[0] = 1; t.asked = z.t;
    },
    tick(dt, z) {
      if (t.busy) for (let i = 1; i < N; i++) t.q[i] = 1;
      if (t.holder >= 0) { // a frame is going once round the ring
        t.fr += dt * 4;
        if (t.fr >= Math.PI * 2) {
          if (t.holder === 0 && ++t.sent >= 3) z.n === 0 ? z.win(`<p>Nobody else wanted the ring, and each frame still waited for the token: ${t.waits.map(w => w.toFixed(1) + ' s').join(', ')}. On an idle Ethernet you would have sent at once.</p><p>That is the price of a token: <b>delay even at light load</b>.</p>`) : busyDone();
          t.th = t.holder * STEP + 0.02; t.holder = -1;
        }
      } else if (t.on) {
        const before = t.th;
        t.th += t.dir * OMEGA * dt;
        if (t.wrap) { // bounce between the two ends of the break: out on one ring, back on the other
          if (t.dir > 0 && t.th >= CUT - 0.25) { t.dir = -1; t.inner = true; } else if (t.dir < 0 && t.th <= CUT - Math.PI * 2 + 0.25) { t.dir = 1; t.inner = false; }
        } else if (t.cut && before % (Math.PI * 2) < CUT && t.th % (Math.PI * 2) >= CUT) t.on = false; // the token falls into the break
        else {
          const k = Math.ceil(before / STEP), i = k % N;
          if (t.th >= k * STEP && t.q[i]) { t.q[i] = 0; t.holder = i; t.fr = 0; if (i === 0) t.waits.push(z.t - t.asked); }
        }
      }
      token.visible = t.on && t.holder < 0; token.position.set(...at(t.th, t.inner ? R - 0.9 : R)); token.position.y = 0.9;
      frame.visible = t.holder >= 0; if (frame.visible) { frame.position.set(...at(t.holder * STEP + t.fr)); frame.position.y = 0.9; frame.material.color.setHex(t.holder ? C.blue : C.teal); }
      posts.forEach((m, i) => m.material.color.setHex(i === t.dead ? C.red : t.holder === i ? (i ? C.blue : C.teal) : t.q[i] ? 0x6b5a2a : 0x2a3644));
      gap.visible = t.cut; second.visible = t.wrap;
    },
    auto: () => { if (z.n < 2 && !t.q[0] && t.holder !== 0 && t.sent < 3) W.key('KeyF'); },
  });
  async function busyDone() {
    await z.quiz('Every station had traffic. On the Cable that load meant collisions and backoff. What did the ring give instead?', ['A guaranteed turn: nobody waits longer than one trip round the ring', 'More speed for whoever sends the most', 'No waiting at all', 'Fewer stations on the network'],
      'Token passing is <b>deterministic</b>: under heavy load every station gets its turn in order and nothing is wasted on collisions. CSMA/CD gets worse as load rises. A token ring gets <b>more</b> efficient.');
    z.win();
  }
  const torus = (r, color) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.06, 8, 96), glow(color)); m.rotation.x = Math.PI / 2; m.position.y = 0.6; return m; };
  const ball = color => new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), glow(color));
  const token = ball(C.gold), frame = ball(C.teal), second = torus(R - 0.9, C.blue), gap = box(1.1, 0.5, 0.5, glow(C.red), ...at(CUT));
  gap.rotation.y = CUT + Math.PI / 2;
  const posts = NAMES.map((n, i) => { const [x, , zz] = at(i * STEP, R + 1.1), m = box(1, 1.2, 1, glow(0x2a3644), x, 0.6, zz); z.arena.add(m, label(n, x, 2, zz, { size: 0.5, color: hex(i ? C.blue : C.teal) })); return m; });
  z.arena.add(grid(40, 0x3d2f66), torus(R, 0x3a4b5e), second, token, frame, gap);
}

// ---- The Airspace: the hidden terminal, and RTS/CTS. Why wireless cannot use CSMA/CD ---------------
export function airspace(W, G) {
  const AX = -7, CX = 7, RANGE = 9, DATA = 3, SHORT = 0.6;
  const a = { mine: null, c: null, ap: null, cts: false, nav: 0, cAt: 0, ok: 0, lost: 0, pulse: 0 };
  const pulses = [];
  const wave = (x, color) => { const m = z.temp(new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48), glow(color, { transparent: true, side: THREE.DoubleSide }))); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.3, 0); pulses.push(m); };
  const z = zone(W, G, {
    id: 'air', title: 'The Airspace', label: 'THE AIRSPACE\nwireless', color: C.blue, at: [4.72, 0, 19.28], origin: [400, 0, 600],
    view: () => [0, 14, 17, 0, -0.75],
    keys: '',
    hud: () => `${z.n ? `Delivered: ${a.ok} / 2` : `Frames lost at the access point: ${a.lost} / 2`}<br>Your lamp (what A can hear): <b>${a.ap ? 'BUSY' : 'idle'}</b><br>C: ${a.c ? '<b>sending</b>' : z.t < a.nav ? 'told to stay quiet' : 'idle'}${a.cts ? '<br><b>CTS received: the air is yours</b>' : ''}<br><kbd>F</kbd> send data${z.n ? ' · <kbd>R</kbd> send RTS' : ''}`,
    stages: [
      { name: 'LISTEN FIRST', setup: () => { Object.assign(a, { mine: null, c: null, ap: null, cts: false, nav: 0, cAt: 1e9, ok: 0, lost: 0 }); pulses.length = 0; },
        intro: '<p>Three radios. You are <b>A</b>. Both you and <b>C</b> want to send to the access point in the middle.</p><p>The rings show how far each radio reaches. Yours reaches the access point. It does <b>not</b> reach C, and C\'s does not reach you.</p><p>Do what worked on the Cable: check your lamp, and when it says idle, press <kbd>F</kbd> to send.</p>' },
      { name: 'RTS / CTS', setup: () => { Object.assign(a, { mine: null, c: null, ap: null, cts: false, nav: 0, cAt: 2.5, ok: 0, lost: 0 }); pulses.length = 0; },
        intro: '<p>You cannot hear C. But <b>the access point can reach both of you</b>, so let it speak for you.</p><ul><li>Press <kbd>R</kbd> to send a short <b>RTS</b> (request to send).</li><li>The access point answers with a <b>CTS</b> (clear to send). C hears that, and stays quiet for as long as your frame needs.</li><li>Then press <kbd>F</kbd> to send your data.</li></ul><p>Deliver 2 frames.</p>' },
    ],
    outro: '<p>What to remember:</p><ul><li><b>Hidden terminal</b>: two senders out of range of each other collide at a receiver that hears both. Carrier sense at the sender says nothing about the receiver.</li><li>Wi-Fi uses <b>CSMA/CA</b>: listen, wait a random backoff, send, and expect an <b>ACK for every frame</b>. No ACK means try again.</li><li><b>RTS/CTS</b> is the optional extra: the CTS tells everyone near the receiver how long to stay quiet (their NAV timer).</li><li><b>Bluetooth</b> avoids the contest completely. One master polls up to seven active slaves in turn, and the whole piconet hops between frequencies 1600 times a second.</li></ul><p>The Party line terminal has the access-method comparison.</p>',
    key(code) {
      if (a.mine) return;
      if (code === 'KeyF') { a.mine = { kind: 'data', t1: z.t + DATA, hit: !!a.c }; if (!a.cts && !a.c) a.cAt = z.t + 0.8; } // C cannot hear you, so nothing stops it
      else if (code === 'KeyR' && z.n === 1) a.mine = { kind: 'rts', t1: z.t + SHORT, hit: !!a.c };
    },
    tick(dt, z) {
      const apBusy = !!a.ap;
      if (!a.c && z.t >= a.cAt && z.t >= a.nav && !apBusy) { a.c = { t1: z.t + DATA }; a.cAt = z.n ? z.t + DATA + 5 + Math.random() * 3 : 1e9; }
      if (a.mine && a.c) a.mine.hit = true;
      if (a.c && z.t >= a.c.t1) a.c = null;
      if (a.ap && z.t >= a.ap.t1) { if (a.ap.kind === 'cts') { a.cts = true; a.nav = z.t + DATA + 2.5; } a.ap = null; }
      if (a.mine && z.t >= a.mine.t1) {
        const m = a.mine; a.mine = null;
        if (m.kind === 'rts') { if (m.hit) G.toast('No CTS came back: your RTS collided with C\'s frame at the access point. An RTS is short, so little was lost. Try again.', 'bad'); else a.ap = { kind: 'cts', t1: z.t + SHORT }; }
        else if (m.hit) {
          a.cts = false; a.lost++;
          if (z.n === 1) G.toast('Lost. C cannot hear you, and nothing had told it to wait. Send an RTS first.', 'bad');
          else if (a.lost < 2) G.toast('No ACK came back. Your frame was destroyed at the access point, and your lamp said idle the whole time.', 'bad');
          else z.win('<p>Your lamp never lied: around <b>you</b> the air was idle. The collision happened at the <b>access point</b>, which hears both you and C.</p><p>This is the <b>hidden terminal problem</b>. Listening before sending tells you about your own position, and on a radio network the receiver\'s position is what matters.</p><p>You also could not detect the collision. A radio cannot hear a faint incoming signal over its own transmission, so <b>CSMA/CD does not work on wireless</b>. The only sign of trouble was the missing ACK.</p>');
        } else { a.cts = false; a.ap = { kind: 'ack', t1: z.t + SHORT }; if (++a.ok >= 2 && z.n === 1) done(); else G.toast('ACK received: delivered.', 'good'); }
      }
      if ((a.pulse -= dt) <= 0) { a.pulse = 0.4; if (a.mine) wave(AX, C.teal); if (a.c) wave(CX, C.violet); if (a.ap) wave(0, C.gold); }
      for (const m of pulses) { const r = m.scale.x + dt * 8; m.scale.set(r, r, 1); m.material.opacity = Math.max(0, 1 - r / RANGE); if (r >= RANGE) m.removeFromParent(); }
      for (let i = pulses.length - 1; i >= 0; i--) if (!pulses[i].parent) pulses.splice(i, 1);
      ap.material.color.setHex(a.mine && a.c ? C.red : a.ap ? C.gold : 0x6b5a2a);
      sc.material.color.setHex(a.c ? C.violet : z.t < a.nav ? 0x3a2a55 : 0x2a3644);
      sa.material.color.setHex(a.mine ? C.teal : 0x2a3644);
    },
    auto: () => { if (!a.mine && !a.ap) W.key(z.n === 0 || a.cts ? 'KeyF' : 'KeyR'); },
  });
  async function done() {
    await z.quiz('Wired Ethernet stops as soon as it hears a collision (CSMA/CD). Why does Wi-Fi not do that?', ['A radio cannot hear a faint incoming signal while it transmits, and the collision is at the receiver anyway', 'Radio waves travel too fast to measure', 'Wi-Fi frames are too short to collide', 'The access point does not allow it'],
      'So Wi-Fi <b>avoids</b> collisions instead of detecting them (CSMA/CA), and relies on an ACK for every frame to find out whether it worked.');
    z.win();
  }
  const reach = (x, color) => { const m = new THREE.Mesh(new THREE.RingGeometry(RANGE - 0.07, RANGE, 96), glow(color, { transparent: true, opacity: 0.55, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.05, 0); return m; };
  const post = (x, name, color) => { const m = box(0.9, 1.6, 0.9, glow(0x2a3644), x, 0.8, 0); z.arena.add(m, label(name, x, 2.6, 0, { size: 0.5, color: hex(color) })); return m; };
  const sa = post(AX, 'A  you', C.teal), ap = post(0, 'ACCESS POINT', C.gold), sc = post(CX, 'C', C.violet);
  z.arena.add(grid(50, 0x1d3f66), reach(AX, C.teal), reach(CX, C.violet), reach(0, 0x6b5a2a));
}

// ---- The Divider: CRC long division, one decision at a time. Then the frame that gets past it --------------
export function divider(W, G) {
  const GEN = '1011', R = GEN.length - 1, MAX = 11, SP = 1.5;
  const c = { bits: [], i: 0, n: 0, live: false, round: 0, msg: '', after: null };
  const x = k => (k - (c.bits.length - 1) / 2) * SP, rem = () => c.bits.slice(-R).join('');
  function paint() {
    cubes.forEach((m, k) => {
      const on = k < c.bits.length, b = c.bits[k];
      m.visible = tags[k].visible = on; if (!on) return;
      m.scale.y = b ? 1.7 : 0.5; m.position.set(x(k), 4 + m.scale.y / 2, 0);
      m.material.color.setHex(k >= c.bits.length - R ? (b ? C.gold : 0x6b5a2a) : k < c.i ? 0x2a3644 : b ? C.teal : 0x35506b); // the check bits are gold
      tags[k].setText(String(b)); tags[k].position.set(x(k), 6.4, 0);
    });
    const show = c.i < c.n;
    div.forEach((m, j) => { m.visible = show; m.position.set(x(c.i + j), 1.3 + m.scale.y / 2, 0); });
    divTag.visible = show; divTag.position.set(x(c.i + 1.5), 0.6, 0);
  }
  const load = (bits, after) => { Object.assign(c, { bits: [...bits].map(Number), i: 0, live: true, after, orig: bits }); c.n = c.bits.length - R; paint(); };
  function step(xor) { // one position of the division: cancel the leading 1, or slide past a 0
    if (xor) for (let j = 0; j <= R; j++) c.bits[c.i + j] ^= +GEN[j];
    c.i++; paint();
    if (c.i === c.n) { c.live = false; c.after?.(rem()); }
  }
  const zap = k => { c.bits[k] ^= 1; c.orig = c.bits.join(''); const m = z.temp(box(0.08, 12, 0.08, glow(0xffffff), x(k), 6, 0)); z.wait(0.3).then(() => m.removeFromParent()); paint(); };
  const sent = r => {
    console.assert(r === L.crc(c.msg, GEN), 'the Divider: remainder disagrees with L.crc');
    G.toast(`Remainder ${r}. The sender transmits ${c.msg} followed by ${r}.`, 'good');
    z.wait(2.8).then(() => { if (c.round++ === 0) { c.msg = '1' + L.bits(7); load(c.msg + '0'.repeat(R), sent); } else z.win('<p>That is the whole method:</p><ol><li>Append as many zeros as the generator has bits, minus one.</li><li>Divide by the generator. Subtraction is XOR: no borrows, no carries.</li><li>Throw the quotient away. The <b>remainder</b> replaces the zeros you appended.</li></ol><p>The frame you send now divides evenly by the generator. That is what the receiver checks.</p>'); });
  };
  const z = zone(W, G, {
    id: 'divider', title: 'The Divider', label: 'THE DIVIDER\nCRC by hand', color: C.teal, at: [-0.51, 0, 16.62], origin: [400, 0, 750],
    view: () => G.frame(-8.6, 8.6, 0, 7.2),
    keys: '<kbd>F</kbd> XOR here · <kbd>D</kbd> slide right',
    hud: () => `${z.n ? 'Frame received' : 'Message + 000'}: <b>${c.orig}</b><br>Generator: <b>${GEN}</b> (x³ + x + 1)<br>${c.i < c.n ? `Step ${c.i + 1} of ${c.n}` : `Remainder: <b>${rem()}</b>`}`,
    stages: [
      { name: 'THE SENDER', setup: () => { c.round = 0; c.msg = '1' + L.bits(5); load(c.msg + '0'.repeat(R), sent); },
        intro: '<p>A <b>CRC</b> is the checksum at the end of every Ethernet and Wi-Fi frame. It is the remainder of a division, and the exam will ask you to work one out by hand.</p><p>The top row is your message with three zeros appended, in gold. The block underneath is the <b>generator</b>, 1011. Tall is 1, short is 0.</p><p>Look at the bit above the <b>front</b> of the generator:</p><ul><li>If it is 1, press <kbd>F</kbd> to XOR the generator into the row. That cancels it.</li><li>If it is 0, press <kbd>D</kbd> to slide on.</li></ul><p>When the generator reaches the end, the three gold bits are the remainder.</p>' },
      { name: 'THE RECEIVER', setup: () => { c.msg = '1' + L.bits(5); load(c.msg + L.crc(c.msg, GEN), async r => {
          await z.quiz(`The remainder is ${r}. What does the receiver conclude?`, ['No error detected. Accept the frame and strip the three check bits', 'The frame is damaged', 'The check bits were all zero', 'It has to divide again to be sure'], 'A frame built by the sender always divides evenly. Remainder zero means the frame passed the check.');
          load(c.msg + L.crc(c.msg, GEN), async r => {
            await z.quiz(`The remainder is ${r}, not 000. What does the receiver do?`, ['Throws the frame away. The sender\'s timer runs out and it sends again', 'Flips the two wrong bits back', 'Accepts the frame and reports a warning', 'Subtracts the remainder and accepts the result'], 'A CRC <b>detects</b> errors. It does not say where they are, so it cannot correct them. Recovery is the job of the ARQ protocol above it.');
            z.win('<p>The receiver runs the same division over the whole frame, check bits included. Zero: accept. Anything else: discard.</p>');
          });
          c.live = false; G.toast('Noise on the line flips two bits on the way.', 'bad');
          await z.wait(1.2); zap(2); await z.wait(0.5); zap(4); await z.wait(0.8); c.live = true;
        }); },
        intro: '<p>Now you are the receiver. A frame arrives: six message bits and the sender\'s three check bits, in gold.</p><p>Divide the <b>whole frame</b> by the same generator, exactly as before, and look at the remainder.</p>' },
      { name: 'WHAT GETS PAST', setup: () => { c.msg = '110101'; load(c.msg + L.crc(c.msg, GEN)); c.live = false; },
        intro: '<p>A CRC is not perfect. Watch what happens to this frame.</p>',
        run: async z => {
          await z.wait(1); G.toast('This time the noise flips three bits, in a very particular pattern.', 'bad');
          for (const k of [3, 5, 6]) { await z.wait(0.6); zap(k); } // 1011 laid over positions 3 to 6
          await z.wait(1.6);
          while (c.i < c.n) { await z.wait(0.45); step(c.bits[c.i]); }
          await z.wait(0.8);
          await z.quiz('The frame was damaged in three places, and the remainder is still 000. How did it get past?', ['The damage was an exact copy of the generator, so the damaged frame still divides evenly', 'Three errors always cancel each other out', 'The check bits were damaged as well', 'A CRC only catches an even number of errors'], 'Flipping bits is XOR-ing an error pattern onto the frame. If that pattern is itself a multiple of the generator, the remainder does not change. Nothing else gets past.');
          await z.quiz('A generator with r check bits is guaranteed to catch which of these?', ['Every burst of errors no longer than r bits', 'Every possible error', 'Only single-bit errors', 'Only errors in the message part, not in the check bits'], 'A burst shorter than the generator can never be a multiple of it. Longer damage slips through about once in 2^r times: for Ethernet\'s 32-bit CRC, roughly one damaged frame in four billion.');
          z.win();
        } },
    ],
    outro: '<p>What to remember:</p><ul><li>The generator is written as bits or as a polynomial: 1011 is x³ + x + 1. A generator of degree r gives r check bits.</li><li>Sender: append r zeros, divide, send the message followed by the remainder.</li><li>Receiver: divide the whole frame. Remainder 0 means accept.</li><li>All the arithmetic is XOR: no carries and no borrows.</li><li>Caught for certain: any single bit, any burst up to r bits, and with a well-chosen generator any odd number of errors.</li><li>A CRC detects and never corrects. Compare the Parity Rings, where the Hamming code corrects one bit.</li></ul><p>Ethernet, Wi-Fi, HDLC and PPP all end their frames with a CRC (the <b>frame check sequence</b>).</p>',
    key(code) {
      if (!c.live || (code !== 'KeyF' && code !== 'KeyD')) return;
      const lead = c.bits[c.i];
      if ((code === 'KeyF') !== !!lead) return G.toast(lead ? 'The bit above the front of the generator is 1. It has to be cancelled: XOR here.' : 'The bit above the front of the generator is 0. An XOR here would turn it into a 1. Slide on.', 'bad');
      step(lead);
    },
    auto: () => { if (c.live) W.key(c.bits[c.i] ? 'KeyF' : 'KeyD'); },
  });
  const cubes = Array.from({ length: MAX }, () => box(1, 1, 1, glow(C.teal))), tags = cubes.map(() => label('0', 0, 0, 0, { size: 0.5, bg: 'rgba(0,0,0,0)' }));
  const div = [...GEN].map(b => { const m = box(1, 1, 1, glow(+b ? C.violet : 0x3d2f66)); m.scale.y = +b ? 1.7 : 0.5; return m; }), divTag = label(`generator ${GEN}`, 0, 0, 0, { size: 0.4, color: hex(C.violet) });
  z.arena.add(grid(60, 0x1d5a55), ...cubes, ...tags, ...div, divTag, box(MAX * SP + 1, 0.1, 1.2, glow(0x1c2836), 0, 3.95, 0));
}
