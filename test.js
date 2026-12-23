// node test.js  -- checks the maths every generated problem is graded against
const assert = require('assert'), L = require('./logic.js');

// bit stuffing
assert.equal(L.stuff('01111110'), '011111010');
assert.equal(L.stuff('1111111111'), '111110111110');
for (let i = 0; i < 500; i++) {
  const s = L.bits(24).replace(/0/g, () => (Math.random() < 0.6 ? '1' : '0')), sent = L.stuff(s);
  assert(!sent.includes('111111'), 'flag pattern leaked into stuffed data');
  const stuffedAt = new Set(L.stuffPoints(s).map((p, k) => p + k + 1)); // same index maths the receiver round uses
  assert.equal([...sent].filter((_, k) => !stuffedAt.has(k)).join(''), s);
}

// Hamming(7,4): every single-bit flip of every codeword is located
for (let d = 0; d < 16; d++) {
  const code = L.hamEncode(d.toString(2).padStart(4, '0'));
  for (let flip = 0; flip <= 7; flip++)
    assert.equal(L.hamSyndrome([...code].map((b, k) => (k + 1 === flip ? 1 - b : b)).join('')), flip);
}

// CRC: Tanenbaum's worked example, and "frame + CRC divides evenly"
assert.equal(L.crc('1101011011', '10011'), '1110');
for (let i = 0; i < 200; i++) {
  const gen = ['1011', '1101', '10011'][L.rnd(3)], msg = '1' + L.bits(7);
  assert.match(L.crc(msg + L.crc(msg, gen), gen), /^0+$/);
}

// statistical multiplexing: Kurose's 35-user example
assert(Math.abs(L.overload(35, 0.1, 10) - 0.0004) < 0.0003);

// ALOHA: slotted peaks near 1/e, pure near half of that
const slotted = L.aloha({ n: 10, p: 0.1, slotted: true, slots: 20000 }).throughput;
const pure = Math.max(...[0.03, 0.05, 0.07, 0.09].map(p => L.aloha({ n: 10, p, slotted: false, slots: 20000 }).throughput));
assert(Math.abs(slotted - 0.387) < 0.03, `slotted ${slotted}`);
assert(pure > 0.16 && pure < 0.23, `pure ${pure}`);

// Dijkstra
assert.deepEqual(L.dijkstra([['A', 'B', 1], ['B', 'C', 2], ['A', 'C', 5], ['C', 'D', 1]], 'A'), { A: 0, B: 1, C: 3, D: 4 });

// subnetting
const s = L.subnet('192.168.1.77', 26);
assert.deepEqual([s.network, s.broadcast, s.hosts, s.mask], ['192.168.1.64', '192.168.1.127', 62, '255.255.255.192']);
assert.equal(L.subnet('100.101.102.103', 10).broadcast, '100.127.255.255');
assert.equal(L.subnet('10.9.8.7', 20).mask, '255.255.240.0');

// ---- zone simulations (sims.js) ----
const S = require('./sims.js');

// The Cable: stations 40 apart, signal speed 20, so 2 s end to end
const v = 20, xs = [0, 40];
let a = { x: 0, t0: 0, t1: 5 }, b = { x: 40, t0: 1.5, t1: 6.5 }; // b starts before a's signal reaches it at t = 2
assert(!S.present(a, 40, 1.9, v) && S.present(a, 40, 2.1, v), 'b cannot hear a until t = 2');
assert(S.collided(a, [a, b], xs, v) && S.collided(b, [a, b], xs, v));
assert.equal(S.hears(a, b, v), 3.5); // long frame: a is still sending when b's signal arrives, so it detects the collision
a = { x: 0, t0: 0, t1: 1 };          // runt frame, shorter than the 4 s round trip
assert.equal(S.hears(a, b, v), null, 'a runt frame ends before the collision gets back');
assert(S.collided(a, [a, b], xs, v), 'but it was destroyed all the same');
assert(!S.collided(a, [a, { x: 40, t0: 10, t1: 15 }], xs, v));

// The Gap: instant channel, the first copy of each frame in `lose` is dropped
function runArq(mode, N, total, lose) {
  const q = S.arq(mode, N, total), lost = new Set(lose), order = [];
  for (let guard = 0; q.base < total && guard < 100; guard++) {
    const batch = []; for (let k = 0; k < total; k++) if (S.arqSend(q, k)) batch.push(k);
    const acks = [];
    for (const k of batch) { if (lost.delete(k)) continue; const before = q.next, r = S.arqArrive(q, k); for (let i = before; i < q.next; i++) order.push(i); acks.push(r.ack); }
    acks.forEach(x => S.arqAck(q, x));
    if (q.st[q.base] === 'flying') S.arqTimeout(q, q.base);
  }
  assert.deepEqual(order, Array.from({ length: total }, (_, i) => i), `${mode} delivered out of order`);
  return q.launches;
}
assert.equal(runArq('saw', 1, 5, [2]), 6);
assert.equal(runArq('gbn', 4, 10, [2, 6]), 16); // each loss costs a whole window
assert.equal(runArq('sr', 4, 10, [2, 6]), 12);  // each loss costs one frame

// The Scope: line coding
assert.deepEqual(S.nrz('101'), [1, 1, 0, 0, 1, 1]);
assert.deepEqual(S.manchester('10'), [1, 0, 0, 1]);                       // every bit has a mid-cell transition
assert.ok(S.manchester('0000000011111111').every((v, i, a) => i % 2 || v !== a[i + 1]));
assert.equal(S.drift(14, -0.07), 13);                                      // a slow clock loses a bit in a long run
// The Framer: unstuffing undoes stuffing, and stuffed data never contains the flag
for (let i = 0; i < 300; i++) { const d = L.bits(24); assert.equal(S.unstuff(L.stuff(d)), d); assert.ok(!L.stuff(d).includes('111111')); }

// Rush Hour: the textbook Reno trace. Slow start to ssthresh, then +1, halve on triple duplicate ACK, back to 1 on timeout
{
  let s = { cwnd: 1, ssthresh: 8 }; const seen = [];
  for (let i = 0; i < 7; i++) { seen.push(s.cwnd); s = S.reno(s, 'ack'); }
  assert.deepEqual(seen, [1, 2, 4, 8, 9, 10, 11]);
  assert.deepEqual(S.reno({ cwnd: 12, ssthresh: 8 }, 'dup'), { ssthresh: 6, cwnd: 6 });
  assert.deepEqual(S.reno({ cwnd: 8, ssthresh: 8 }, 'timeout'), { ssthresh: 4, cwnd: 1 });
}
// The Directory: a resolver starts at the closest zone it already knows, and each server refers one label down
assert.deepEqual(S.dnsZones('www.auburn.edu'), ['', 'edu', 'auburn.edu']);
assert.equal(S.dnsNext('www.auburn.edu', new Set()), '');
assert.equal(S.dnsNext('www.mit.edu', new Set(['edu', 'auburn.edu'])), 'edu');
assert.equal(S.dnsNext('mail.auburn.edu', new Set(['edu', 'auburn.edu'])), 'auburn.edu');
assert.deepEqual(S.dnsAsk('', 'www.auburn.edu'), { refer: 'edu' });
assert.deepEqual(S.dnsAsk('edu', 'www.auburn.edu'), { refer: 'auburn.edu' });
assert.deepEqual(S.dnsAsk('auburn.edu', 'www.auburn.edu'), { answer: true });

// The Block: smallest block that fits, counting the network and broadcast addresses
assert.deepEqual([100, 50, 20, 12, 2, 62, 63, 254].map(S.fit), [25, 26, 27, 28, 30, 26, 25, 24]);
// The Handshake: SYN and FIN use up a sequence number, data uses one per byte
assert.deepEqual([S.tcpNext(100, 0, 1), S.tcpNext(101, 100), S.tcpNext(601, 0, 1)], [101, 201, 602]);
// The Socket Room: both legal orders of connect and accept finish; the illegal ones raise what Java raises
{
  const play = (calls, f = S.sock) => { const st = {}; return [calls.map(c => { const r = f(st, c); return r.ok ? 'ok' : r.err ? 'err' : r.lost ? 'lost' : 'block'; }).join(' '), st]; };
  const rest = ['cWrite', 'sRead', 'sWrite', 'cRead', 'cClose', 'sClose'];
  for (const start of [['sListen', 'cConnect', 'sAccept'], ['sListen', 'sAccept', 'cConnect']]) {
    const [log, st] = play([...start, ...rest]);
    assert.equal(log.replace('block ', ''), 'ok ok ok ok ok ok ok ok ok'.slice(start[1] === 'sAccept' ? 3 : 0));
    assert.ok(st.conn && st.cClosed && st.sClosed);
  }
  assert.equal(play(['cConnect'])[0], 'err');                            // connection refused
  assert.equal(play(['sListen', 'sListen'])[0], 'ok err');               // address already in use
  assert.equal(play(['sListen', 'cConnect', 'sRead'])[0], 'ok ok err');  // read before accept
  assert.equal(play(['sListen', 'cConnect', 'sAccept', 'sRead', 'cRead'])[0], 'ok ok ok block block'); // both waiting: deadlock
  assert.equal(play(['uSock', 'uSend', 'uBind', 'uSend', 'uRecv', 'uReply', 'uGet'], S.udp)[0], 'ok lost ok ok ok ok ok'); // UDP: sent to nobody, silently
  assert.equal(play(['uBind', 'uRecv', 'uReply'], S.udp)[0], 'ok block block');
}

// The Divider: dividing a whole frame leaves 0 only if it is clean, or damaged by a multiple of the generator
{
  const whole = f => L.crc(f.slice(0, -3), '1011') === f.slice(-3), hit = (f, ks) => [...f].map((b, k) => (ks.includes(k) ? b ^ 1 : b)).join('');
  for (let i = 0; i < 32; i++) {
    const m = '1' + i.toString(2).padStart(5, '0'), f = m + L.crc(m, '1011');
    assert.ok(whole(f));
    assert.ok(!whole(hit(f, [2, 4])));    // the two flips the zone makes are always caught
    assert.ok(whole(hit(f, [3, 5, 6])));  // 1011 laid over positions 3 to 6 is never caught
  }
}
console.log(`ok  (slotted ALOHA ${slotted.toFixed(3)}, pure ALOHA ${pure.toFixed(3)})`);
