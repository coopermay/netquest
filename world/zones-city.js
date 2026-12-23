// 3D zones for the network and transport ideas that are about sharing: started from pedestals in the City.
import * as THREE from 'three';
import { C, hex, glow, box, text, thing, zone } from './kit.js';

const grid = (size, color) => { const g = new THREE.GridHelper(size, size / 2, color, 0x15212b); g.position.y = 0.01; return g; };
const label = (s, x, y, z, o) => { const t = text(s, { billboard: true, ...o }); t.position.set(x, y, z); return t; };

// ---- The Trunk: circuit switching against packet switching, and what statistical multiplexing buys -------
export function trunk(W, G) {
  const LANES = 10, USERS = 35, BURST = 1.4, QMAX = 30;
  const u = { n: 0, p: 0.1, on: [], refused: false, queue: 0, drops: 0, over: 0, time: 0, watch: 0, peak: 0 };
  const reset = (p, n) => Object.assign(u, { n, p, on: new Array(USERS).fill(false), refused: false, queue: 0, drops: 0, over: 0, time: 0, watch: 0, peak: 0 });
  const active = () => u.on.filter((v, i) => v && i < u.n).length;
  const z = zone(W, G, {
    id: 'trunk', title: 'The Trunk', label: 'THE TRUNK\ncircuits vs packets', color: C.teal, at: [-70.5, 0, -5], origin: [700, 0, 0],
    view: () => [0, 10, 21, 0, -0.5],
    keys: '<kbd>F</kbd> connect more users',
    hud: () => { const a = active(); return z.n === 0 ? `Callers connected: ${u.n} · lanes reserved: ${u.n} / ${LANES}<br>Lanes carrying data right now: <b>${a}</b>`
      : z.n === 1 ? `Users connected: ${u.n} / ${USERS}<br>Sending right now: <b>${a}</b> (the trunk carries ${LANES})<br>Busiest moment so far: ${u.peak}`
      : `Sending right now: <b>${a}</b> (the trunk carries ${LANES})<br>Waiting in the queue: <b>${u.queue.toFixed(0)}</b> · dropped: ${u.drops.toFixed(0)}`; },
    stages: [
      { name: 'CIRCUIT SWITCHING', setup: () => reset(0.1, 0),
        intro: '<p>This trunk line has <b>10 lanes</b>. In a circuit-switched network, like the old telephone system, every call gets a lane of its own from end to end, for as long as the call lasts.</p><p>The posts in front of you are users. Each one only has something to send about <b>10% of the time</b>. Bright means sending.</p><p>Press <kbd>F</kbd> to connect callers one at a time. Keep going until something stops you.</p>' },
      { name: 'PACKET SWITCHING', setup: () => reset(0.1, 0),
        intro: '<p>Same trunk, same users. Now nobody reserves anything. Whoever has data sends it as <b>packets</b>, and each packet takes any lane that is free at that moment.</p><p>Press <kbd>F</kbd> to connect users, 5 at a time, and watch how many lanes are actually in use.</p>' },
      { name: 'OVERLOAD', setup: () => reset(0.45, USERS),
        intro: '<p>All 35 users are still connected. But now they are on video calls: each one is sending <b>45% of the time</b>, not 10%.</p><p>Watch what collects in front of the trunk.</p>',
        run: async z => {
          await z.wait(9);
          await z.quiz('About 16 users want to send at once, on a trunk that carries 10. What did a circuit give you that packets do not?', ['A guarantee: here the extra packets queue up, arrive late, and get dropped when the queue is full', 'More speed when the trunk is idle', 'A shorter path', 'Privacy from the other users'],
            'Packet switching is <b>best effort</b>. It shares capacity brilliantly while demand is bursty, and it has nothing to promise when demand stays above capacity. That is where congestion control comes in.');
          z.win();
        } },
    ],
    outro: '<p>What to remember:</p><table><tr><th></th><th>Circuit switching</th><th>Packet switching</th></tr><tr><td>Before sending</td><td>Set up a path</td><td>Nothing</td></tr><tr><td>Capacity</td><td>Reserved per call</td><td>Shared on demand</td></tr><tr><td>When you are silent</td><td>Your share is wasted</td><td>Others use it</td></tr><tr><td>When it is busy</td><td>New calls are refused</td><td>Everyone slows down</td></tr></table><ul><li>Circuits divide a link by frequency (<b>FDM</b>) or by time slot (<b>TDM</b>).</li><li>A <b>virtual circuit</b> network is packet switching with a call setup: packets carry a short circuit number and all follow the path chosen at setup.</li><li>A <b>datagram</b> network, like the Internet, has no setup: every packet carries the full destination address and is routed on its own.</li></ul>',
    key(code) {
      if (code !== 'KeyF') return;
      if (z.n === 0) {
        if (u.n < LANES) return void u.n++;
        if (u.refused) return;
        u.refused = true; G.toast('Caller 11: busy signal. All 10 lanes are reserved.', 'bad');
        z.wait(2).then(async () => {
          await z.quiz('Caller 11 was refused. Yet most lanes are dark. Why is there no room?', ['Every lane is reserved for one call, whether or not that call is sending', 'The trunk is carrying as much data as it can', 'Reserved lanes need a spare lane beside them', 'Caller 11 asked for too much capacity'],
            'A circuit holds its share of the link for the whole call. That buys a guaranteed rate, and it wastes everything the caller does not use. These callers are silent 90% of the time.');
          z.win('<p>Circuit switching: set up a path first, reserve capacity on every link along it, keep it until you hang up. Ten lanes, ten calls, and mostly empty road.</p>');
        });
      } else if (z.n === 1 && u.n < USERS) { u.n = Math.min(USERS, u.n + 5); if (u.n === USERS) { u.watch = z.t + 8; G.toast('All 35 users are connected. Watch the lanes for a few seconds.'); } }
    },
    tick(dt, z) {
      for (let i = 0; i < u.n; i++) if (Math.random() < dt / BURST * (u.on[i] ? 1 : u.p / (1 - u.p))) u.on[i] = !u.on[i]; // bursty: on about p of the time
      const a = active(), lit = i => (z.n === 0 ? i < u.n && u.on[i] : i < Math.min(a, LANES));
      u.peak = Math.max(u.peak, a);
      if (z.n === 2) { u.queue = Math.max(0, u.queue + (a - LANES) * 3 * dt); if (u.queue > QMAX) { u.drops += u.queue - QMAX; u.queue = QMAX; } }
      lanes.forEach((m, i) => m.material.color.setHex(lit(i) ? 0x1d6660 : z.n === 0 && i < u.n ? 0x4a3d14 : 0x10202c));
      dots.forEach((m, j) => { const i = j >> 1; m.visible = lit(i); m.position.z = 6 - ((z.t * 10 + (j & 1) * 14 + i * 3.7) % 28); });
      posts.forEach((m, i) => { const on = i < u.n && u.on[i]; m.material.color.setHex(i >= u.n ? 0x1a2430 : on ? C.teal : 0x35506b); m.scale.y = on ? 2.2 : 1; m.position.y = 0.3 * m.scale.y; });
      pile.visible = z.n === 2; pile.scale.y = Math.max(0.02, u.queue / 5); pile.position.y = pile.scale.y / 2; pile.material.color.setHex(u.queue >= QMAX ? C.red : C.gold);
      if (z.n === 1 && u.watch && z.t > u.watch) {
        u.watch = 0;
        z.quiz('35 users share a trunk that carries 10 at once. Each sends 10% of the time. How often do more than 10 want to send at the same moment?', [`About ${(L.overload(USERS, 0.1, LANES) * 100).toFixed(2)}% of the time`, 'About 10% of the time', 'About a quarter of the time', 'Never: it cannot happen'],
          'On average only 3.5 of them are sending. More than 10 at once is possible, and very rare. This is <b>statistical multiplexing</b>: the same trunk serves 35 users, where circuits served 10.').then(() => z.win('<p>Packet switching: no setup, no reservation. Capacity goes to whoever is sending right now.</p><p>That works because traffic is <b>bursty</b>. Next: what happens when it is not.</p>'));
      }
    },
    auto: () => { if (z.n < 2) W.key('KeyF'); },
  });
  const lanes = Array.from({ length: LANES }, (_, i) => box(0.86, 0.08, 28, glow(0x10202c), i - 4.5, 0.05, -8));
  const dots = Array.from({ length: LANES * 2 }, (_, j) => box(0.5, 0.3, 1.2, glow(C.teal), (j >> 1) - 4.5, 0.3, 0));
  const posts = Array.from({ length: USERS }, (_, i) => box(0.34, 0.6, 0.34, glow(0x1a2430), (i - 17) * 0.52, 0.3, 9));
  const pile = box(8, 1, 1.4, glow(C.gold), 0, 0.5, 7.2);
  z.arena.add(grid(60, 0x1d5a55), ...lanes, ...dots, ...posts, pile, label('USERS', -11, 0.9, 9, { size: 0.36, color: hex(C.teal) }));
}

// ---- Rush Hour: the congestion window. Find the limit by hand, then watch AIMD and slow start do it ----------
export function rush(W, G) {
  const B = 4, HIST = 26;
  const r = { w: 2, C: 12, s: { cwnd: 1, ssthresh: 8 }, hist: [], delivered: 0, losses: 0, rounds: 0, clock: 0, queue: 0, note: '' };
  function round(z, w, tag) { // one round trip: w packets leave. Returns true if the router dropped any.
    const lost = w > r.C + B;
    r.queue = Math.min(B, Math.max(0, w - r.C)); r.delivered += Math.min(w, r.C); r.rounds++;
    r.hist.push({ w, lost, tag }); if (r.hist.length > HIST) r.hist.shift();
    for (let k = 0; k < w; k++) {
      const over = k >= r.C + B, m = z.temp(box(0.36, 0.36, 0.36, glow(over ? C.red : tag === 'ss' ? C.violet : C.teal), -6 + (k % 4 - 1.5) * 0.5, 0.5 + (k >> 2) * 0.5, 8));
      z.fly(m, [-6, 1, -3.2], 0.4).then(() => z.fly(m, over ? [-9 - Math.random() * 2, -3, -2] : [-6, 1, -18], over ? 0.5 : 0.45)).then(() => m.removeFromParent());
    }
    return lost;
  }
  const start = (C, s) => Object.assign(r, { w: 2, C, s, hist: [], delivered: 0, losses: 0, rounds: 0, clock: 0, queue: 0, note: '' });
  const z = zone(W, G, {
    id: 'rush', title: 'Rush Hour', label: 'RUSH HOUR\ncongestion control', color: C.red, at: [-70.5, 0, 5], origin: [700, 0, 200],
    view: () => [3, 6, 18, 0, -0.33],
    keys: '',
    hud: () => z.n === 0 ? `Window: <b>${r.w}</b> packets per round trip<br>Delivered: ${r.delivered} / 100 · round trips: ${r.rounds} · overflows: ${r.losses}<br>Router queue: ${r.queue} / ${B}<br><kbd>W</kbd> send more · <kbd>S</kbd> send fewer`
      : `Window (cwnd): <b>${r.s.cwnd}</b> · threshold (ssthresh): ${r.s.ssthresh}<br>${r.note}`,
    stages: [
      { name: 'FIND THE LIMIT', setup: () => { start(12, null); cap.visible = false; },
        intro: '<p>You are a sender. Your packets cross one router on the way to the receiver. Each round trip you send a <b>window</b> of packets and get their ACKs back.</p><p>Nobody tells you how much the path can carry. Press <kbd>W</kbd> to send more per round trip and <kbd>S</kbd> to send fewer. The chart on the right records your window.</p><p>Deliver 100 packets. Watch the router\'s queue.</p>' },
      { name: 'THE SAWTOOTH', setup: () => { start(12, { cwnd: 10, ssthresh: 2 }); cap.visible = true; },
        intro: '<p>Now TCP drives. Its rule while things are going well: <b>add 1 packet to the window every round trip</b>. That is how it probes for spare capacity.</p><p>The gold line on the chart is what the path can actually carry. TCP cannot see it. Watch what happens when the window passes it.</p>',
        run: async z => {
          let losses = 0, asked = false;
          for (;;) {
            cap.position.y = (r.C + B) * 0.28; r.note = 'Congestion avoidance: +1 per round trip';
            const lost = round(z, r.s.cwnd, 'ca');
            await z.wait(0.85);
            if (!lost) { r.s = S.reno(r.s, 'ack'); continue; }
            losses++;
            if (losses === 1) await z.quiz('The router dropped a packet. Three duplicate ACKs told the sender. What does TCP Reno do to its window?', ['Cuts it in half', 'Cuts it to 1 packet', 'Keeps it and resends', 'Stops until the router recovers'],
              '<b>Multiplicative decrease</b>: halve on loss. Then back to adding 1 per round trip. Additive increase, multiplicative decrease: <b>AIMD</b>, the sawtooth on the chart.');
            if (losses === 3 && !asked) { asked = true; await z.quiz('The path\'s capacity changed and nobody told the sender. How did it find out?', ['By losing a packet: loss is the only signal it gets', 'The router sent it the new capacity', 'The receiver measured the link', 'It timed how long the handshake took'],
              'Classic TCP treats every loss as a sign of congestion, and has no other source of information. It keeps probing upward so that it also notices when capacity comes <b>back</b>.'); }
            r.s = S.reno(r.s, 'dup');
            if (losses === 2) { r.C = 6; G.toast('Another sender has joined. Your share of the path just shrank, and nobody tells you.', 'bad'); }
            if (losses === 4) return z.win('<p>AIMD never settles. It climbs until it loses a packet, halves, and climbs again, tracking a limit it cannot see.</p><p>Because everyone halves on loss, senders sharing a bottleneck drift toward <b>equal shares</b>.</p>');
          }
        } },
      { name: 'SLOW START AND TIMEOUT', setup: () => { start(12, { cwnd: 1, ssthresh: 8 }); cap.visible = true; cap.position.y = (12 + B) * 0.28; },
        intro: '<p>Adding 1 per round trip is far too slow for a brand-new connection. So TCP starts differently.</p><p><b>Slow start</b>: begin with a window of 1 and <b>double it every round trip</b> until it reaches a threshold called <b>ssthresh</b>. After that, add 1 per round trip as before.</p><p>The purple bars are slow start.</p>',
        run: async z => {
          const go = async (until, ev = 'ack') => { while (r.s.cwnd !== until) { r.note = r.s.cwnd < r.s.ssthresh ? 'Slow start: doubling every round trip' : 'Congestion avoidance: +1 per round trip'; round(z, r.s.cwnd, r.s.cwnd < r.s.ssthresh ? 'ss' : 'ca'); await z.wait(0.85); r.s = S.reno(r.s, ev); } };
          await go(4);
          await z.quiz('The window is 4 and still below ssthresh, which is 8. After the next round trip it will be…', ['8', '5', '6', '16'], 'Below ssthresh the window doubles every round trip: 1, 2, 4, 8. "Slow" start is exponential. It is only slow compared with sending everything at once.');
          await go(12);
          round(z, 12, 'ca'); r.hist.at(-1).lost = true; r.note = '<b>Timeout</b>: no ACKs came back at all'; G.toast('Every ACK stopped. The retransmission timer ran out.', 'bad');
          await z.wait(1.2);
          await z.quiz('A timeout is worse news than duplicate ACKs: nothing is getting through. What does TCP do to its window?', ['Drops it to 1, and sets ssthresh to half the old window', 'Cuts it in half', 'Sets it to ssthresh', 'Leaves it and resends everything'],
            'After a timeout TCP starts again from 1 with slow start, but only up to half of where it was (the new ssthresh). From there it creeps up by 1.');
          r.s = S.reno(r.s, 'timeout');
          await go(9);
          z.win();
        } },
    ],
    outro: '<p>What to remember, for a window measured in packets:</p><ul><li><b>Slow start</b>: start at 1, double every round trip, until ssthresh.</li><li><b>Congestion avoidance</b>: then add 1 every round trip.</li><li><b>Three duplicate ACKs</b>: ssthresh = half the window, window = that half (Reno).</li><li><b>Timeout</b>: ssthresh = half the window, window = 1, slow start again.</li></ul><p><b>Flow control</b> is a different thing: the receiver advertises how much buffer it has left (rwnd) so the sender does not overrun <b>the receiver</b>. Congestion control protects <b>the network</b>. The sender may have at most min(cwnd, rwnd) unacknowledged.</p><p>The Don\'t flood it terminal at plaza D lets you race a TCP sender.</p>',
    key(code) { if (z.n === 0) r.w = Math.max(1, Math.min(24, r.w + (code === 'KeyW') - (code === 'KeyS'))); },
    tick(dt, z) {
      if (z.n === 0 && (r.clock += dt) >= 1.1) {
        r.clock = 0;
        if (round(z, r.w, 'ca')) { r.losses++; G.toast(`The router's queue overflowed: ${r.w - r.C - B} packet${r.w - r.C - B > 1 ? 's' : ''} dropped.`, 'bad'); }
        if (r.delivered >= 100) z.win(`<p>You delivered 100 packets in ${r.rounds} round trips, with ${r.losses} overflow${r.losses === 1 ? '' : 's'}.</p><p>The path could carry <b>12</b> per round trip, plus 4 waiting in the router's queue. Sending more than that delivered nothing extra. It only filled the queue and then lost packets.</p><p>You could see the queue. A real sender cannot. All it ever learns is whether ACKs come back.</p>`);
      }
      bars.forEach((m, i) => { const hh = r.hist[i]; m.visible = !!hh; if (hh) { m.scale.y = hh.w * 0.28; m.position.y = m.scale.y / 2; m.material.color.setHex(hh.lost ? C.red : hh.tag === 'ss' ? C.violet : C.teal); } });
      slots.forEach((m, i) => m.material.color.setHex(i < r.queue ? (r.queue >= B ? C.red : C.gold) : C.dim));
    },
    auto: () => { if (z.n === 0 && r.w < 12) W.key('KeyW'); },
  });
  const bars = Array.from({ length: HIST }, (_, i) => { const m = box(0.42, 1, 0.42, glow(C.teal), 1 + i * 0.55, 0.5, -4); m.visible = false; return m; });
  const slots = Array.from({ length: B }, (_, i) => box(0.5, 0.4, 0.5, glow(C.dim), -6, 2.4 + i * 0.5, -4));
  const cap = box(HIST * 0.55 + 0.4, 0.05, 0.05, glow(C.gold), 1 + (HIST - 1) * 0.275, 4.5, -4);
  z.arena.add(grid(60, 0x662222), ...bars, ...slots, cap, box(1.6, 1.6, 1.6, glow(0x2a3644), -6, 0.8, -4), box(0.5, 0.05, 26, glow(0x10202c), -6, 0.03, -5),
    label('ROUTER\nqueue above', -9.4, 2.6, -4, { size: 0.6 }), label('YOU', -6, 1.6, 8, { size: 0.6, color: hex(C.teal) }), label('RECEIVER', -6, 2, -19, { size: 0.9, color: hex(C.green) }), label('WINDOW, ROUND BY ROUND', 8, 0.5, -2.4, { size: 0.6 }));
}

// ---- The Directory: iterative DNS resolution, and what a cache saves -----------------------------------
export function directory(W, G) {
  const NODE = { '': ['ROOT', 0, 7.5, -13, C.gold], edu: ['.edu', -9, 3.6, -7, C.blue], com: ['.com', 0, 3.6, -7, C.blue], org: ['.org', 9, 3.6, -7, C.blue],
    'auburn.edu': ['auburn.edu', -12, 0.9, -1, C.teal], 'mit.edu': ['mit.edu', -6, 0.9, -1, C.teal], 'example.com': ['example.com', 3, 0.9, -1, C.teal], 'wikipedia.org': ['wikipedia.org', 10, 0.9, -1, C.teal] };
  const HOME = [0, 0.9, 7];
  const d = { name: '', jobs: [], known: new Set(), busy: false, hops: 0, last: '' };
  const next = () => { d.name = d.jobs.shift() || ''; d.hops = 0; if (d.name) G.toast(`The laptop asks: what is the address of ${d.name}?`); return d.name; };
  async function click(id) {
    if (!z.on || z.busy || d.busy || !d.name) return;
    if (id && !d.known.has(id)) return G.toast('You have no address for that server yet. A resolver starts out knowing only the root servers.', 'bad');
    if (id !== S.dnsNext(d.name, d.known)) return G.toast(S.dnsZones(d.name).includes(id) ? 'That would work, but your cache already holds the address of a server further down the tree. Start as close to the answer as your cache allows.' : `That server knows nothing about ${d.name}.`, 'bad');
    d.busy = true; d.hops++;
    const [nm, x, y, zz] = NODE[id], m = z.temp(box(0.5, 0.5, 0.5, glow(C.gold), ...HOME)), res = S.dnsAsk(id, d.name);
    await z.fly(m, [x, y, zz + 1.2], 0.6, 1);
    m.material.color.setHex(res.answer ? C.green : C.violet);
    await z.fly(m, HOME, 0.6, 1);
    m.removeFromParent();
    if (res.refer) { d.busy = false; d.known.add(res.refer); d.last = `${nm}: "Not mine. Ask the ${NODE[res.refer][0]} servers, here is their address."`; return G.toast(d.last); }
    d.last = `${nm}: "${d.name} is at 192.0.2.${10 + d.name.length}. Good for one hour."`; G.toast(d.last, 'good');
    const hops = d.hops;
    await z.wait(1.6); // still busy: a second click must not ask again
    d.busy = false;
    if (next()) return;
    if (z.n === 0) return z.win(`<p>Three queries for one name: <b>root</b>, then the <b>.edu</b> servers, then <b>auburn.edu</b>'s own server. Each one knew only who to ask next, until the last.</p><p>Your cache now holds the addresses of the .edu and auburn.edu servers. See what that is worth.</p>`);
    if (z.n === 1) return z.win('<p><b>mail.auburn.edu</b> took one query: you already knew auburn.edu\'s server. <b>www.mit.edu</b> took two: you knew .edu, but not mit.edu.</p><p>A resolver always starts at the <b>closest server it has cached</b>. Root servers hear from it far less often than you would think.</p>');
    await z.quiz(`That lookup took ${hops} queries, starting from the root again. Why did the .edu servers in your cache not help?`, ['They only know about names ending in .edu', 'Their cache entry had expired', 'The root must be asked first for every new name', 'example.com blocks cached lookups'], 'Each server is <b>authoritative</b> for its own zone only. For a .com name the closest thing you had cached was the root.');
    await z.quiz('The laptop sent one question and got the final answer. You sent several and followed referrals. Which kind of query did the laptop make?', ['Recursive: "do the whole job for me"', 'Iterative: "tell me who to ask next"', 'Authoritative', 'Reverse'], 'Clients make <b>recursive</b> queries to their resolver. The resolver makes <b>iterative</b> queries to the root, TLD and authoritative servers.');
    await z.quiz('Every answer came with a lifetime ("good for one hour"). What is that TTL for?', ['How long the answer may be cached before it must be looked up again', 'How many routers the reply may cross', 'How long the server will stay online', 'How long the laptop may keep its connection open'], 'A long TTL means fewer lookups and slower changes. A short TTL means the opposite. This is why a DNS change can take hours to reach everyone.');
    z.win();
  }
  const z = zone(W, G, {
    id: 'directory', title: 'The Directory', label: 'THE DIRECTORY\nDNS lookups', color: C.gold, at: [-62.5, 0, -7], origin: [700, 0, 400],
    view: () => [0, 5, Math.max(20, G.fit(30) - 1), 0, -0.15],
    keys: '<kbd>click</kbd> the server to ask next',
    hud: () => `Looking up: <b>${d.name || '(done)'}</b><br>Servers in your cache: ${[...d.known].map(k => NODE[k][0]).join(', ') || 'none, only the root'}<br>Queries sent for this name: ${d.hops}${d.last ? `<br><span class="small">${d.last}</span>` : ''}`,
    stages: [
      { name: 'EMPTY CACHE', setup: () => { d.known.clear(); d.jobs = ['www.auburn.edu']; d.last = ''; d.busy = false; next(); },
        intro: '<p>You are a <b>DNS resolver</b>, the server your laptop asks when it needs an address. In front of you is the name system: the <b>root</b> at the top, the <b>top-level domain</b> servers below it, and each organisation\'s own <b>authoritative</b> server at the bottom.</p><p>You were just switched on. The only addresses you know are the root servers\', which are built in.</p><p>A laptop wants <b>www.auburn.edu</b>. Aim at a server and click to ask it.</p>' },
      { name: 'WARM CACHE', setup: () => { d.jobs = ['mail.auburn.edu', 'www.mit.edu']; d.last = ''; d.busy = false; next(); },
        intro: '<p>Everything you learned is still in your cache, and lit up.</p><p>Two more lookups: <b>mail.auburn.edu</b>, then <b>www.mit.edu</b>. Send as few queries as you can.</p>' },
      { name: 'A NEW DOMAIN', setup: () => { d.jobs = ['www.example.com']; d.last = ''; d.busy = false; next(); },
        intro: '<p>One more: <b>www.example.com</b>. Look at what your cache holds before you choose where to start.</p>' },
    ],
    outro: '<p>What to remember:</p><ul><li>The name is resolved <b>right to left</b>: root, then .edu, then auburn.edu, then the host.</li><li>Root and TLD servers answer with <b>referrals</b>. Only the authoritative server gives the address.</li><li>Client to resolver is <b>recursive</b>. Resolver to everyone else is <b>iterative</b>.</li><li><b>Caching</b>, limited by each record\'s TTL, is what keeps the system fast.</li><li>Record types worth knowing: <b>A</b> (name to IPv4 address), <b>NS</b> (the name servers for a zone), <b>CNAME</b> (an alias), <b>MX</b> (the mail server).</li></ul><p>DNS normally runs over <b>UDP port 53</b>.</p>',
    auto: () => { if (d.name && !d.busy) click(S.dnsNext(d.name, d.known)); },
    tick() { for (const id in NODE) pillars[id].material.color.setHex(id === '' || d.known.has(id) ? NODE[id][4] : 0x2a3644); },
  });
  const pillars = {}, line = (a, b) => new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)]), new THREE.LineBasicMaterial({ color: 0x3a4b5e }));
  for (const id in NODE) {
    const [nm, x, y, zz, col] = NODE[id], m = pillars[id] = box(1.7, 1.7, 1.7, glow(0x2a3644), x, y, zz), parent = id.includes('.') ? id.split('.').slice(1).join('.') : '';
    z.arena.add(m, label(nm, x, y + 1.6, zz, { size: id.includes('.') ? 0.5 : 0.7, color: hex(col) }));
    if (id) { const p = NODE[parent]; z.arena.add(line([x, y, zz], [p[1], p[2], p[3]])); }
    thing(W, m, `click   ask ${nm}`, () => click(id), 80);
  }
  z.arena.add(grid(60, 0x66551d), box(1.4, 1.2, 1.4, glow(C.teal), HOME[0], 0.6, HOME[2]), label('YOU\nthe resolver', 0, 2, 7, { size: 0.36, color: hex(C.teal) }), box(1, 0.5, 0.8, glow(0x35506b), 3.5, 0.25, 8.5), label('laptop', 3.5, 1, 8.5, { size: 0.3 }));
}
