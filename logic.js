// Pure networking maths used by the games and checked by test.js. No DOM in here:
// every generated problem gets its answer from these functions, never from a hand-typed key.
const L = {
  rnd: n => Math.floor(Math.random() * n),
  bits: n => Array.from({ length: n }, () => L.rnd(2)).join(''),
  shuffle(a) {
    a = [...a];
    for (let i = a.length - 1; i > 0; i--) { const j = L.rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  },

  // P(more than cap of n users are active at once), each active with probability p
  overload(n, p, cap) {
    let pmf = (1 - p) ** n, sum = 0;
    for (let k = 0; k <= cap && k <= n; k++) { sum += pmf; pmf *= (n - k) / (k + 1) * p / (1 - p); }
    return Math.max(0, 1 - sum);
  },

  // HDLC bit stuffing: a 0 goes in after every run of five 1s
  stuffPoints(s) { // indexes i where a 0 is stuffed right after s[i]
    const pts = []; let run = 0;
    [...s].forEach((b, i) => { run = b === '1' ? run + 1 : 0; if (run === 5) { pts.push(i); run = 0; } });
    return pts;
  },
  stuff(s) { const pts = new Set(L.stuffPoints(s)); return [...s].map((b, i) => pts.has(i) ? b + '0' : b).join(''); },

  // Hamming(7,4), even parity, layout p1 p2 d1 p4 d2 d3 d4 (positions 1..7)
  hamEncode(d) {
    const c = [0, 0, 0, +d[0], 0, +d[1], +d[2], +d[3]];
    c[1] = c[3] ^ c[5] ^ c[7]; c[2] = c[3] ^ c[6] ^ c[7]; c[4] = c[5] ^ c[6] ^ c[7];
    return c.slice(1).join('');
  },
  hamSyndrome(c) { // position of the flipped bit, 0 if none
    const b = [0, ...c].map(Number);
    return (b[1] ^ b[3] ^ b[5] ^ b[7]) + 2 * (b[2] ^ b[3] ^ b[6] ^ b[7]) + 4 * (b[4] ^ b[5] ^ b[6] ^ b[7]);
  },

  // CRC: remainder of (msg followed by r zeros) divided by gen, XOR arithmetic
  crcSteps(msg, gen) {
    const r = gen.length - 1, a = [...msg + '0'.repeat(r)].map(Number);
    const out = [`${a.join('')}   message + ${r} zeros`];
    for (let i = 0; i < msg.length; i++) if (a[i]) {
      for (let j = 0; j < gen.length; j++) a[i + j] ^= +gen[j];
      out.push(' '.repeat(i) + gen + '   XOR under the leftmost 1', a.join(''));
    }
    out.push(`remainder = ${a.slice(-r).join('')}`);
    return out;
  },
  crc: (msg, gen) => L.crcSteps(msg, gen).pop().slice(-(gen.length - 1)),

  // ALOHA with n stations. p = chance an idle station starts a frame per frame-time.
  // Time is cut into K ticks per frame; slotted stations may only start on a slot edge.
  aloha({ n, p, slotted, slots = 2000, K = 8 }) {
    const T = slots * K, busy = new Array(T).fill(0), until = new Array(n).fill(0), frames = [];
    for (let t = 0; t + K <= T; t++) for (let st = 0; st < n; st++) {
      if (until[st] > t) continue;
      if (slotted ? t % K === 0 && Math.random() < p : Math.random() < p / K) {
        until[st] = t + K; frames.push(t);
        for (let k = t; k < t + K; k++) busy[k]++;
      }
    }
    const ok = frames.filter(t => busy.slice(t, t + K).every(b => b === 1)).length;
    return { throughput: ok / slots, busy, K };
  },

  // Dijkstra on an edge list [[a, b, cost], ...]. done = {node: final distance}
  frontier(g, done) { // best known cost to each node one hop outside the finished set
    const f = {};
    for (const [a, b, w] of g) for (const [u, v] of [[a, b], [b, a]])
      if (u in done && !(v in done)) f[v] = Math.min(f[v] ?? Infinity, done[u] + w);
    return f;
  },
  dijkstra(g, src) {
    const done = { [src]: 0 };
    for (;;) {
      const f = L.frontier(g, done), v = Object.keys(f).sort((x, y) => f[x] - f[y])[0];
      if (!v) return done;
      done[v] = f[v];
    }
  },

  ip2int: ip => ip.split('.').reduce((a, o) => a * 256 + +o, 0),
  int2ip: n => [24, 16, 8, 0].map(sh => Math.floor(n / 2 ** sh) % 256).join('.'),
  subnet(ip, prefix) {
    const size = 2 ** (32 - prefix), n = L.ip2int(ip), net = n - n % size;
    return { net, size, network: L.int2ip(net), broadcast: L.int2ip(net + size - 1), hosts: size - 2, mask: L.int2ip(2 ** 32 - size) };
  },
};
if (typeof module !== 'undefined') module.exports = L;
