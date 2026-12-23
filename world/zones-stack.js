// 3D zones for the Stack: what the layers do to one message, addresses, TCP's numbers, and the socket calls.
import * as THREE from 'three';
import { C, hex, glow, box, text, thing, zone } from './kit.js';

const grid = (size, color) => { const g = new THREE.GridHelper(size, size / 2, color, 0x15212b); g.position.y = 0.01; return g; };
const label = (s, x, y, z, o) => { const t = text(s, { billboard: true, ...o }); t.position.set(x, y, z); return t; };
const shade = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();
const line = (a, b, color) => new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)]), new THREE.LineBasicMaterial({ color }));

// ---- The Descent: encapsulation down one stack, how far each device unwraps, and demultiplexing on the way up ----
export function descent(W, G) {
  const LAY = [['PHYSICAL', C.red], ['LINK', C.gold], ['NETWORK', C.blue], ['TRANSPORT', C.violet], ['APPLICATION', C.teal]], FH = 1.9;
  const DEV = { a: ['YOUR LAPTOP', -9.5, 'host'], sw: ['SWITCH', -3, 'switch'], r: ['ROUTER', 3.5, 'router'], b: ['WEB SERVER', 10, 'host'] };
  const at = (dev, f) => [DEV[dev][1] + 0.6, f * FH + 0.65, 0.8];
  const d = { ask: null, right: 0, prompt: '' };
  const pkt = new THREE.Group(), part = { eth: box(0.5, 0.5, 0.5, glow(C.gold), -1.75), ip: box(0.5, 0.5, 0.5, glow(C.blue), -1.22), tcp: box(0.5, 0.5, 0.5, glow(C.violet), -0.69), data: box(0.8, 0.5, 0.5, glow(C.teal)), crc: box(0.3, 0.5, 0.5, glow(C.gold), 0.6) };
  const unit = label('message', 0, 0.8, 0, { size: 0.34 });
  pkt.add(...Object.values(part), unit); pkt.scale.setScalar(1.5);
  const wrap = (on, ...names) => names.forEach(n => (part[n].visible = on));
  const reset = (dev, f, full, name) => { pkt.position.set(...at(dev, f)); wrap(full, 'eth', 'ip', 'tcp', 'crc'); part.eth.material.color.setHex(C.gold); part.crc.material.color.setHex(C.gold); unit.setText(name); Object.assign(d, { ask: null, prompt: '' }); };
  const go = (dev, f, sec = 0.55) => z.fly(pkt, at(dev, f), sec);
  async function climb(dev, why) { // the player says how high the frame goes in this device
    d.right = S.climb[DEV[dev][2]];
    d.prompt = `The frame has reached <b>${DEV[dev][0]}</b>. How many layers up does it go?<br><kbd>1</kbd> to <kbd>5</kbd>`;
    for (;;) { const n = await new Promise(r => (d.ask = r)); if (n === d.right) break; G.toast(why(n), 'bad'); }
    d.prompt = '';
  }
  const z = zone(W, G, {
    id: 'descent', title: 'The Descent', label: 'THE DESCENT\nwhat the layers do', color: C.teal, at: [-1.5, 0, -5.5], origin: [700, 0, 0],
    view: () => G.frame(-18.5, 13.6, 0, 10.9),
    hud: () => d.prompt || 'Watch the message.',
    stages: [
      { name: 'DOWN THE STACK', setup: () => reset('a', 4, false, 'message'),
        intro: '<p>Your browser wants a web page. It writes a short message, <b>GET /index.html</b>, and hands it down.</p><p>Each floor of your laptop is one layer. Each layer adds something of its own to the front and passes the result down. You say what.</p>',
        run: async z => {
          const steps = [
            ['The message reaches the transport layer. What does TCP put in front of it?', ['A header with the source and destination port numbers, and a sequence number', 'The IP address of the web server', 'The MAC address of the next device', 'Nothing. It only cuts the message into pieces'], 'Ports name the two <b>programs</b>. Data with a TCP header in front is called a <b>segment</b>.', ['tcp'], 'segment'],
            ['The segment reaches the network layer. What does IP add?', ['A header with the source and destination IP addresses', 'The port numbers', 'A checksum at the very end', 'The name www.auburn.edu'], 'IP addresses name the two <b>hosts</b>, from end to end. A segment with an IP header in front is a <b>packet</b>.', ['ip'], 'packet'],
            ['The packet reaches the link layer. What does Ethernet add?', ['A header with source and destination MAC addresses, and a CRC at the end', 'Only a start flag', 'The IP address of the next router', 'A sequence number for the whole message'], 'MAC addresses name the two ends of <b>this one hop</b>: your laptop and the next device. The CRC at the end lets the receiver detect bit errors. The result is a <b>frame</b>.', ['eth', 'crc'], 'frame'],
          ];
          for (const [i, [q, opts, why, add, name]] of steps.entries()) { await go('a', 3 - i); await z.quiz(q, opts, why); wrap(true, ...add); unit.setText(name); await z.wait(0.5); }
          await go('a', 0); unit.setText('bits');
          await z.quiz('The physical layer adds nothing. It sends the frame as bits. Which header goes onto the wire first, and is read first at the other end?', ['The Ethernet header: the last one added is on the outside', 'The TCP header: it was added first', 'The data itself', 'They are sent mixed together'], 'Each layer wraps what it was given and never looks inside. That is <b>encapsulation</b>. The receiver unwraps from the outside in.');
          z.win('<table><tr><th>Layer</th><th>Adds</th><th>The result is called</th></tr><tr><td>Application</td><td>the message itself</td><td>message</td></tr><tr><td>Transport</td><td>ports, sequence number</td><td>segment</td></tr><tr><td>Network</td><td>IP addresses</td><td>packet (datagram)</td></tr><tr><td>Link</td><td>MAC addresses, CRC</td><td>frame</td></tr><tr><td>Physical</td><td>nothing</td><td>bits</td></tr></table>');
        } },
      { name: 'ACROSS THE NETWORK', setup: () => reset('a', 0, true, 'frame'),
        intro: '<p>The frame leaves your laptop. On the way to the web server it passes through a <b>switch</b> and then a <b>router</b>.</p><p>Each device only unwraps as far as it needs to. When the frame arrives somewhere, press <kbd>1</kbd> to <kbd>5</kbd> to say how many layers up it goes.</p>',
        run: async z => {
          await go('sw', 0, 0.9);
          await climb('sw', n => n < 2 ? 'Layer 1 only would be a hub or a repeater: it copies bits without reading them. A switch reads something.' : 'Too high. A switch never opens the frame to look at the IP header inside.');
          await go('sw', 1); G.toast('The switch reads the destination MAC address, finds it in its table, and sends the same frame out of one port. Nothing in the frame changes.');
          await z.wait(2.4); await go('sw', 0); await go('r', 0, 0.9);
          await climb('r', n => n < 3 ? 'Not high enough. A router must read the IP header to choose where the packet goes next.' : 'Too high. A router does not read TCP ports or the data.');
          await go('r', 1); wrap(false, 'eth', 'crc'); unit.setText('packet'); await go('r', 2);
          G.toast('The router throws the old frame away, reads the destination IP address, picks the next hop from its routing table, and takes 1 off the TTL.');
          await z.wait(2.8); await go('r', 1);
          part.eth.material.color.setHex(C.green); part.crc.material.color.setHex(C.green); wrap(true, 'eth', 'crc'); unit.setText('new frame'); await go('r', 0);
          await z.quiz('The router sent the packet on inside a new frame. Compared with the frame that left your laptop, which addresses are different?', ['The MAC addresses. The IP addresses are the same from end to end', 'The IP addresses. The MAC addresses are the same from end to end', 'Both have changed', 'Neither has changed'], 'MAC addresses are for one hop: now they say router to server. IP addresses are end to end: still laptop to server. (NAT is the exception, and it happens in your home router.)');
          await go('b', 0, 0.9);
          await climb('b', () => 'This is the destination. The message has to reach the program it was sent to, at the top.');
          z.win('<p>How far each device unwraps:</p><ul><li><b>Hub, repeater</b>: layer 1. Copies bits.</li><li><b>Switch, bridge</b>: layer 2. Reads MAC addresses.</li><li><b>Router</b>: layer 3. Reads IP addresses, builds a new frame for the next hop.</li><li><b>Host</b>: all five.</li></ul>');
        } },
      { name: 'UP THE STACK', setup: () => reset('b', 0, true, 'frame'),
        intro: '<p>The frame is at the web server. Going up, each layer strips its own header and hands the rest to the layer above.</p><p>But this machine runs more than one thing at each layer. Every header carries a field that says <b>who gets the contents</b>.</p>',
        run: async z => {
          await go('b', 1);
          await z.quiz('The link layer checks the CRC and strips its header. How does it know the contents go to IP, and not to something else such as ARP?', ['A type field in the frame header says what is inside', 'It reads the first bytes of the contents and guesses', 'Everything goes to IP', 'The switch told it'], 'The Ethernet <b>type</b> field: 0x0800 means IPv4, 0x0806 means ARP, 0x86DD means IPv6.');
          wrap(false, 'eth', 'crc'); unit.setText('packet'); await go('b', 2);
          await z.quiz('IP strips its header. TCP and UDP both sit above it. How does IP choose?', ['A protocol field in the IP header', 'The port number', 'The size of the packet', 'It hands a copy to both'], 'The IP <b>protocol</b> field: 6 means TCP, 17 means UDP, 1 means ICMP (ping).');
          wrap(false, 'ip'); unit.setText('segment'); await go('b', 3);
          await z.quiz('This machine runs a web server, an SSH server and a database. TCP has the segment. Which program gets the data?', ['The one bound to the destination port in the TCP header', 'The one that started first', 'All three, and two ignore it', 'The one named in the IP header'], 'The destination <b>port</b>: 80 is the web server, 22 is SSH. Handing data to the right one is called <b>demultiplexing</b>.');
          wrap(false, 'tcp'); unit.setText('message'); await go('b', 4);
          await z.quiz('The server\'s TCP read exactly one header on the way up. Who wrote that header?', ['Your laptop\'s TCP. Each layer talks to the same layer on the other machine', 'The router', 'The server\'s own IP layer', 'The switch'], 'Each layer talks to its <b>peer</b>. Everything underneath is just the delivery service it uses.');
          z.win();
        } },
    ],
    outro: '<p>What to remember:</p><ul><li>Going down, every layer adds a header (the link layer also adds a trailer). Going up, every layer strips its own.</li><li>Units: message, segment, packet, frame, bits.</li><li>Addresses: port (which program), IP (which host, end to end), MAC (which device on this hop).</li><li>Switches work at layer 2, routers at layer 3.</li><li>The type field, the protocol field and the port number each say who gets the contents.</li></ul><p>In the OSI model there are two more layers between transport and application: session and presentation. The Internet leaves both to the application.</p>',
    key(code) { if (d.ask && /^Digit[1-5]$/.test(code)) { const r = d.ask; d.ask = null; r(+code[5]); } },
    auto: () => { if (d.ask) W.key('Digit' + d.right); },
  });
  z.arena.add(grid(60, 0x1d5a55), pkt, box(20, 0.08, 0.3, glow(0x35506b), 0.25, 0.3, 0));
  for (const [name, x, kind] of Object.values(DEV)) {
    for (let f = 0; f < S.climb[kind]; f++) z.arena.add(box(4.6, 0.3, 2.4, glow(shade(LAY[f][1], 0.4)), x, f * FH, 0));
    z.arena.add(label(name, x, S.climb[kind] * FH + 0.6, 0, { size: 0.6 }));
  }
  LAY.forEach(([name, col], f) => z.arena.add(label(`${f + 1} ${name}`, -15.6, f * FH + 0.5, 0, { size: 0.5, color: hex(col) })));
}

// ---- The Block: one /24 as a wall of 256 addresses. Size a subnet, find one, carve several ---------------
export function blocks(W, G) {
  const NEEDS = [50, 12, 2], PLAN = [['Dorm Wi-Fi', 100], ['Lab', 50], ['Office', 20], ['Router link', 2]], TINT = [C.teal, C.violet, C.gold, C.green], DARK = [0x18222e, 0x223041];
  const b = { p: 24, i: 0, alloc: [], next: 0, host: -1, show: false, k: '' };
  const size = p => 2 ** (32 - p), need = () => (z.n === 0 ? NEEDS[b.i] : PLAN[b.i]?.[1]);
  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(0.86, 0.86, 0.3), glow(0xffffff), 256), col = new THREE.Color(), mat = new THREE.Matrix4();
  for (let i = 0; i < 256; i++) tiles.setMatrixAt(i, mat.makeTranslation((i % 16) - 7.5, 16.5 - (i >> 4), 0)); // address 0 top left, reading order
  tiles.frustumCulled = false;
  const colour = i => {
    const s = size(b.p), start = i - i % s, edge = i === start || i === start + s - 1;
    if (z.n === 0) return start === 0 ? (edge ? C.gold : C.teal) : DARK[(i / s | 0) % 2];
    if (z.n === 1) return i === b.host ? 0xffffff : !b.show ? 0x223041 : start === b.host - b.host % s ? (edge ? C.gold : C.teal) : DARK[(i / s | 0) % 2];
    const a = b.alloc.findIndex(a => i >= a.start && i < a.start + a.size);
    if (a >= 0) return shade(TINT[a], i === b.alloc[a].start || i === b.alloc[a].start + b.alloc[a].size - 1 ? 0.45 : 1);
    return i >= b.next && i < b.next + s && b.i < PLAN.length ? 0x8a97a6 : 0x18222e; // the block you are about to place
  };
  const bin = p => { const m = (256 - size(p)).toString(2).padStart(8, '0'); return `255.255.255.${256 - size(p)} · last byte <b>${m.slice(0, p - 24)}</b>|${m.slice(p - 24)}`; };
  const z = zone(W, G, {
    id: 'blocks', title: 'The Block', label: 'THE BLOCK\nsubnets', color: C.blue, at: [4, 18, 3.5], origin: [700, 0, 200],
    view: () => G.frame(-10.2, 8.1, 0.9, 18.3),
    hud: () => z.n === 1 ? (b.host < 0 ? '' : `Host: <b>192.168.10.${b.host} /${b.p}</b><br>Mask ${bin(b.p)}`)
      : (z.n === 0 ? `Needed: room for <b>${need()}</b> hosts` : b.alloc.map(a => `${a.name}: 192.168.10.${a.start}/${a.p}`).join('<br>') + (need() ? `${b.alloc.length ? '<br>' : ''}Now placing: <b>${PLAN[b.i][0]}</b>, ${need()} hosts, starting at .${b.next}` : ''))
        + `<br>Your block: <b>/${b.p}</b> = ${size(b.p)} addresses, ${size(b.p) - 2} for hosts<br>Mask ${bin(b.p)}<br><kbd>W</kbd> bigger block · <kbd>S</kbd> smaller block · <kbd>F</kbd> confirm`,
    stages: [
      { name: 'SIZE THE BLOCK', setup: () => Object.assign(b, { p: 24, i: 0 }),
        intro: '<p>The wall is <b>192.168.10.0/24</b>: 256 addresses, one tile each, .0 at the top left and .255 at the bottom right.</p><p>The <b>/24</b> is the prefix length: the first 24 bits name the network, and the 8 bits left over number the hosts. Make the prefix longer and the block halves.</p><p>In every block, the first address (the network address) and the last (the broadcast address) cannot be given to a host. They are gold.</p><p>Press <kbd>W</kbd> and <kbd>S</kbd> to resize the block. Find the <b>smallest</b> block that fits what is needed, then press <kbd>F</kbd>.</p>' },
      { name: 'FIND THE SUBNET', setup: () => Object.assign(b, { host: -1, show: false }),
        intro: '<p>Now the other direction. You are given one host address and its prefix length. Work out which block it falls in.</p><p>The white tile is the host. The blocks are hidden until you answer.</p>',
        run: async z => {
          const ask = async (host, p, q, right, wrong, why) => { Object.assign(b, { host, p, show: false }); await z.wait(0.8); await z.quiz(q, [right, ...wrong], why); b.show = true; await z.wait(3); };
          await ask(77, 26, 'Host 192.168.10.77 with a /26 prefix. Blocks are 64 addresses long. What is the network address of its subnet?', '192.168.10.64', ['192.168.10.0', '192.168.10.76', '192.168.10.128'], 'A /26 cuts the last byte into blocks that start at 0, 64, 128 and 192. 77 is in the block 64 to 127. The <b>network address</b> is the first address of the block: every host bit 0.');
          await ask(200, 27, 'Host 192.168.10.200 with a /27 prefix. Blocks are 32 long. What is the broadcast address of its subnet?', '192.168.10.223', ['192.168.10.255', '192.168.10.207', '192.168.10.231'], '200 is in the block 192 to 223. The <b>broadcast address</b> is the last address of the block: every host bit 1.');
          await ask(13, 30, 'Host 192.168.10.13 with a /30 prefix. Blocks are 4 long. Which addresses in its subnet can be given to hosts?', '.13 and .14', ['.12 to .15', '.12 and .13', 'Only .13'], 'The block is 12 to 15. .12 is the network address and .15 is the broadcast address. That leaves two, which is exactly what a link between two routers needs.');
          z.win('<p>The method, every time:</p><ol><li>Block size = 2 to the power of (32 minus the prefix length).</li><li>Network address = the host address rounded down to a multiple of the block size.</li><li>Broadcast address = network address + block size − 1.</li><li>Hosts are everything in between.</li></ol>');
        } },
      { name: 'CARVE IT UP', setup: () => Object.assign(b, { p: 24, i: 0, alloc: [], next: 0 }),
        intro: '<p>You own 192.168.10.0/24 and need four subnets of different sizes: 100 hosts, 50 hosts, 20 hosts, and a router link with 2.</p><p>Giving every subnet the same size would not fit. Giving each one the smallest block that fits is called <b>variable-length subnet masking</b> (VLSM).</p><p>Size each block with <kbd>W</kbd> and <kbd>S</kbd>, and press <kbd>F</kbd> to place it. The grey tiles show where it would go.</p>' },
    ],
    outro: '<p>What to remember:</p><ul><li><b>/n</b> means the first n bits are the network. Block size is 2^(32−n). Usable hosts: block size minus 2.</li><li>The mask is n ones followed by zeros: /26 is 255.255.255.192.</li><li>Network address: host bits all 0. Broadcast: host bits all 1.</li><li>VLSM: biggest subnet first, each block starting on a multiple of its own size.</li><li>When several routes match, a router uses the <b>longest prefix</b>: the most specific one.</li></ul><p>Your homelab: 192.168.x.x, 10.x.x.x and 172.16 to 172.31 are private ranges, reused in every home, and NAT hides them behind one public address. Tailscale gives each device an address out of 100.64.0.0/10.</p>',
    key(code) {
      if (z.n === 1 || !need()) return;
      b.p = Math.max(24, Math.min(30, b.p - (code === 'KeyW') + (code === 'KeyS')));
      if (code !== 'KeyF') return;
      const fit = S.fit(need()), s = size(b.p);
      if (b.p > fit) return G.toast(`A /${b.p} is ${s} addresses, and only ${s - 2} can go to hosts. Not enough for ${need()}.`, 'bad');
      if (b.p < fit) return G.toast(`That fits, with ${s - 2 - need()} to spare. A smaller block would fit too. Use the smallest one that does.`, 'bad');
      G.toast(`/${b.p}: ${s} addresses, minus the network and broadcast addresses, leaves ${s - 2} for hosts.`, 'good');
      if (z.n === 0) { if (++b.i < NEEDS.length) return void (b.p = 24); return void z.win('<table><tr><th>Prefix</th><th>Addresses</th><th>Hosts</th></tr><tr><td>/24</td><td>256</td><td>254</td></tr><tr><td>/25</td><td>128</td><td>126</td></tr><tr><td>/26</td><td>64</td><td>62</td></tr><tr><td>/27</td><td>32</td><td>30</td></tr><tr><td>/28</td><td>16</td><td>14</td></tr><tr><td>/29</td><td>8</td><td>6</td></tr><tr><td>/30</td><td>4</td><td>2</td></tr></table><p>Each extra bit of prefix halves the block. Hosts = 2^(32 − prefix) − 2.</p>'); }
      b.alloc.push({ name: PLAN[b.i][0], start: b.next, size: s, p: b.p }); b.next += s; b.i++;
      if (b.i === PLAN.length) z.wait(1.5).then(async () => {
        await z.quiz('You were handed the biggest subnet first. Why does the order matter?', ['A block must start on a multiple of its own size. Biggest first leaves no holes', 'Bigger subnets need lower addresses to work', 'Routers read the table from the top', 'It does not matter at all'], 'A /25 can only start at .0 or .128. Had you placed the /30 at .0 first, the /25 would have had to start at .128, and the space from .4 to .127 would be left in awkward pieces.');
        await z.quiz('Addresses .228 to .255 are still free. A router somewhere else needs to reach all four of your subnets. What is the least it has to store?', ['One route: 192.168.10.0/24', 'Four routes, one for each subnet', 'A route for every host', 'Nothing: subnets find each other'], 'From outside, the four subnets look like one block. Summing them up as one prefix is <b>route aggregation</b>, and it is what keeps Internet routing tables small. Inside, your own router uses the longer, more specific prefixes.');
        z.win();
      });
    },
    tick() { const k = [z.n, b.p, b.i, b.host, b.show].join(); if (k !== b.k) { b.k = k; for (let i = 0; i < 256; i++) tiles.setColorAt(i, col.setHex(colour(i))); tiles.instanceColor.needsUpdate = true; } },
    auto: () => { if (z.n !== 1 && need()) W.key(b.p < S.fit(need()) ? 'KeyS' : b.p > S.fit(need()) ? 'KeyW' : 'KeyF'); },
  });
  console.assert(L.subnet('192.168.10.200', 27).broadcast === '192.168.10.223' && L.subnet('192.168.10.77', 26).network === '192.168.10.64', 'the Block: quiz answers disagree with L.subnet');
  z.arena.add(grid(60, 0x1d3a66), tiles, label('192.168.10.0 /24', -1, 17.9, 0, { size: 0.7, color: hex(C.blue) }));
  for (let r = 0; r < 16; r += 2) z.arena.add(label('.' + r * 16, -9.4, 16.5 - r, 0, { size: 0.5 }));
}

// ---- The Handshake: TCP's numbers, drawn as the ladder diagram the exam will ask for ---------------------
export function handshake(W, G) {
  const CX = -7, SX = 7, TOP = 12.6, h = { y: TOP, gap: 1.3 };
  const cTag = label('', CX, TOP + 1.7, 0, { size: 0.44, color: hex(C.teal) }), sTag = label('', SX, TOP + 1.7, 0, { size: 0.44, color: hex(C.gold) });
  const state = (c, s) => { if (c) cTag.setText('YOU, the client\n' + c); if (s) sTag.setText('SERVER\n' + s); };
  const fresh = (c, s, gap = 1.3) => { h.y = TOP; h.gap = gap; state(c, s); };
  async function seg(dir, str, lost) { // dir 1: you to the server. Leaves its arrow behind, so the ladder builds up
    const x0 = dir > 0 ? CX : SX, x1 = lost ? x0 + (dir > 0 ? 1 : -1) * 8.5 : dir > 0 ? SX : CX, y0 = h.y, y1 = h.y - (lost ? 0.5 : 0.8), colour = lost ? C.red : dir > 0 ? C.teal : C.gold;
    const m = z.temp(box(0.45, 0.45, 0.45, glow(colour), x0, y0, 0));
    z.temp(label(str + (lost ? '   LOST' : ''), 0, y0 + 0.05, 0.4, { size: 0.42, color: hex(colour) }));
    h.y -= h.gap;
    await z.fly(m, [x1, y1, 0], 0.75);
    z.temp(line([x0, y0, 0], [x1, y1, 0], colour));
    if (!lost) m.removeFromParent();
  }
  const N = S.tcpNext;
  const z = zone(W, G, {
    id: 'handshake', title: 'The Handshake', label: 'THE HANDSHAKE\nTCP numbers', color: C.violet, at: [-4, 27, 3.5], origin: [700, 0, 400],
    view: () => G.frame(-10, 9.6, 0.3, 15.2),
    hud: () => 'Time runs downward. Your segments are teal, the server\'s are gold.',
    stages: [
      { name: 'OPEN', setup: () => fresh('CLOSED', 'LISTEN'),
        intro: '<p>You are a TCP client. Before any data moves, both sides must agree on where their byte counts start.</p><p>Each side picks an <b>initial sequence number</b>. Yours is <b>100</b>. The server will pick <b>300</b>.</p><p>Two rules run through everything here:</p><ul><li><b>seq</b> is the number of the first byte in this segment.</li><li><b>ack</b> is the number of the <b>next byte I expect from you</b>.</li></ul>',
        run: async z => {
          await z.quiz('You want to open a connection. What is your first segment?', ['SYN, seq=100', 'ACK, ack=100', 'Data, seq=100: GET /index.html', 'SYN, seq=0'], 'A <b>SYN</b> says "I want to synchronise, and my numbering starts at 100". The starting number is chosen unpredictably, never 0, so that segments from an old connection are not mistaken for this one.');
          await seg(1, 'SYN  seq=100'); state('SYN_SENT');
          await z.quiz('The server answers with its own SYN, seq=300, and acknowledges yours in the same segment. What ack number does it send?', [`ack=${N(100, 0, 1)}`, 'ack=100', 'ack=301', 'ack=1'], 'ack is the next number expected. A SYN carries no data, but it <b>uses up one sequence number</b>. So 100 + 1.');
          await seg(-1, 'SYN+ACK  seq=300 ack=101'); state(null, 'SYN_RCVD');
          await z.quiz('Your turn. Finish the handshake.', [`ACK, seq=101, ack=${N(300, 0, 1)}`, 'ACK, seq=100, ack=300', 'SYN, seq=101, ack=301', 'ACK, seq=301, ack=101'], 'Your next byte will be 101, and you expect the server\'s byte 301 next. This third segment may already carry data.');
          await seg(1, 'ACK  seq=101 ack=301'); state('ESTABLISHED', 'ESTABLISHED');
          await z.quiz('Why three segments and not two?', ['Each side needs to hear its own starting number acknowledged', 'The third one carries the checksum', 'Two would work, three is a tradition', 'The server needs the client\'s port a second time'], 'After two segments you know the server heard you. The server does not yet know that <b>you heard it</b>. Without the third, a delayed old SYN could make a server open a connection that nobody wants.');
          z.win('<p>The <b>three-way handshake</b>: SYN, SYN+ACK, ACK. Both sides now know both starting numbers.</p>');
        } },
      { name: 'DATA AND LOSS', setup: () => fresh('ESTABLISHED', 'ESTABLISHED', 1.04),
        intro: '<p>The connection is open. Your next byte is number <b>101</b>.</p><p>TCP numbers <b>bytes</b>, not segments. Every segment here carries 100 bytes.</p>',
        run: async z => {
          await seg(1, 'seq=101  100 bytes');
          await z.quiz('The server received bytes 101 to 200. What ack number does it send?', [`ack=${N(101, 100)}`, 'ack=200', 'ack=101', 'ack=102'], 'The next byte it expects is 201. An ACK in TCP always means "I have everything before this number".');
          await seg(-1, 'ACK  ack=201');
          G.toast('You send four more segments, one after another.'); await z.wait(1.2);
          await seg(1, 'seq=201  100 bytes', true); await seg(1, 'seq=301  100 bytes');
          await z.quiz('Segment 201 was lost. Segment 301 arrived. What does the server acknowledge?', ['ack=201 again: it still needs byte 201', 'ack=401: it has bytes 301 to 400', 'ack=301', 'It sends nothing'], 'TCP ACKs are <b>cumulative</b>. The server keeps 301 to 400 in its buffer, but it can only say "the next byte I need is 201". This repeat is a <b>duplicate ACK</b>.');
          await seg(-1, 'ACK  ack=201  duplicate'); await seg(1, 'seq=401  100 bytes'); await seg(-1, 'ACK  ack=201  duplicate'); await seg(1, 'seq=501  100 bytes'); await seg(-1, 'ACK  ack=201  duplicate');
          await z.quiz('You have now seen three duplicate ACKs for 201. Your timer has not run out yet. What do you do?', ['Resend segment 201 now', 'Wait for the timer', 'Resend everything from 201 to 600', 'Close the connection'], '<b>Fast retransmit</b>. Three duplicates mean later segments are arriving, so the network works and one segment is missing. No need to wait for the timeout.');
          await seg(1, 'seq=201  resent');
          await z.quiz('The server had 301 to 600 waiting in its buffer. Now 201 to 300 arrives. What does it acknowledge?', ['ack=601', 'ack=301', 'ack=401', 'ack=201'], 'The hole is filled, so one ACK covers everything: "I have all bytes before 601". TCP keeps out-of-order data like Selective Repeat, and acknowledges like Go-Back-N.');
          await seg(-1, 'ACK  ack=601');
          z.win('<p>Sequence numbers count bytes. ACKs are cumulative. Three duplicate ACKs trigger a fast retransmit, and Rush Hour in the City shows what that does to the window.</p>');
        } },
      { name: 'CLOSE', setup: () => fresh('ESTABLISHED', 'ESTABLISHED'),
        intro: '<p>You have sent everything, up to byte 600. The server has sent nothing since the handshake, so its next byte is still 301.</p><p>Each direction of a TCP connection is closed on its own.</p>',
        run: async z => {
          await z.quiz('How do you tell the server you have no more data to send?', ['FIN, seq=601', 'RST', 'SYN, seq=601', 'Just stop sending'], '<b>FIN</b> means "I am finished sending". RST is an abort: it throws the connection away without an orderly close.');
          await seg(1, 'FIN  seq=601'); state('FIN_WAIT_1');
          await z.quiz('The server acknowledges your FIN. What ack number?', [`ack=${N(601, 0, 1)}`, 'ack=601', 'ack=301', 'ack=600'], 'Like a SYN, a FIN uses up one sequence number.');
          await seg(-1, 'ACK  ack=602'); state('FIN_WAIT_2', 'CLOSE_WAIT');
          G.toast('The connection is half closed. The server may still send data, and you would still acknowledge it.'); await z.wait(2.6);
          await seg(-1, 'FIN  seq=301'); state(null, 'LAST_ACK');
          await z.quiz('The server has finished too. What do you send?', ['ACK, ack=302', 'ACK, ack=301', 'FIN, seq=602', 'Nothing: it is already closed'], 'Its FIN used up number 301, so you expect 302 next.');
          await seg(1, 'ACK  ack=302'); state('TIME_WAIT', 'CLOSED');
          await z.quiz('You sent the last ACK, but you do not forget the connection yet. You wait, typically a minute or so. Why?', ['Your last ACK might be lost. The server would resend its FIN, and you must still be there to answer', 'To let the server finish sending data', 'To keep the port reserved for the same server', 'TCP always waits before every state change'], 'This is the <b>TIME_WAIT</b> state. It also lets stray old segments die out before the same pair of ports is used again.');
          state('CLOSED');
          z.win();
        } },
    ],
    outro: '<p>What to remember:</p><ul><li>Open: <b>SYN</b>, <b>SYN+ACK</b>, <b>ACK</b>. Three segments.</li><li>Close: <b>FIN</b>, <b>ACK</b>, <b>FIN</b>, <b>ACK</b>. Four segments, because each direction closes on its own.</li><li>seq = number of the first byte in the segment. ack = next byte expected.</li><li>SYN and FIN each use up one sequence number. A plain ACK uses none.</li><li>ACKs are cumulative. Three duplicates trigger a fast retransmit.</li></ul><p>To draw one of these on an exam: two vertical lines, time going down, one slanted arrow per segment, each labelled with its flags, seq and ack.</p>',
  });
  z.arena.add(grid(60, 0x3d2a66), cTag, sTag, box(0.12, TOP + 0.6, 0.12, glow(0x35506b), CX, TOP / 2 + 0.3, 0), box(0.12, TOP + 0.6, 0.12, glow(0x35506b), SX, TOP / 2 + 0.3, 0));
}

// ---- The Socket Room: the calls a Java client and server make, in an order that works --------------------
export function sockets(W, G) {
  const BTN = { // call: [side, row, the Java]
    sListen: [1, 0, 'new ServerSocket(8080)'], sAccept: [1, 1, 'server.accept()'], sRead: [1, 2, 'in.read()'], sWrite: [1, 3, 'out.write(reply)'], sClose: [1, 4, 'conn.close()'],
    cConnect: [-1, 0, 'new Socket(host, 8080)'], cWrite: [-1, 1, 'out.write(request)'], cRead: [-1, 2, 'in.read()'], cClose: [-1, 3, 'socket.close()'],
    uBind: [1, 0, 'new DatagramSocket(9090)'], uRecv: [1, 1, 'socket.receive(packet)'], uReply: [1, 2, 'socket.send(reply)'],
    uSock: [-1, 0, 'new DatagramSocket()'], uSend: [-1, 1, 'socket.send(packet)'], uGet: [-1, 2, 'socket.receive(reply)'],
  };
  const TCP = ['sListen', 'cConnect', 'sAccept', 'cWrite', 'sRead', 'sWrite', 'cRead', 'cClose', 'sClose'], UDP = ['uBind', 'uSock', 'uSend', 'uRecv', 'uReply', 'uGet'];
  const MSG = {
    listen: 'The server owns port 8080. In Java, new ServerSocket(8080) does socket(), bind() and listen() in one line.',
    queued: 'Connected. The two operating systems did the three-way handshake themselves. The connection now waits in a queue until the server calls accept().',
    woke: 'Connected. The server\'s accept() woke up and returned a NEW socket for this one client.',
    accept: 'accept() took the waiting connection and returned a NEW socket for this one client. The ServerSocket goes on listening.',
    req: 'The request bytes are in the server\'s receive buffer, waiting for a read().', read: 'The server has the request.',
    rep: 'The reply travels back along the same connection.', got: 'The client has the reply.',
    cclose: 'The client closed its end. TCP sends a FIN.', sclose: 'The server closed this client\'s socket. The ServerSocket is still open for the next client.',
    bind: 'The server owns UDP port 9090. There is no listen() and no accept(): UDP has no connections.',
    sock: 'The client has a socket. The operating system gave it any free port.',
    send: 'The datagram is in the server socket\'s buffer. It carries the client\'s address and port with it.',
    recv: 'The server has the datagram, and with it the sender\'s address and port.', reply: 'The reply is addressed to whoever sent the datagram.', get: 'The client has the reply.',
  };
  const CL = [-4.5, 3.2], SV = [4.5, 3.2], LISTEN = [4.5, 8.2], k = { st: {}, m: {} };
  const fresh = () => { Object.assign(k, { st: {}, m: {}, over: false }); for (const id in BTN) btn[id].visible = z.n !== 1 && (z.n === 2) === (id[0] === 'u'); };
  const sock = (name, str, x, y, color) => { const m = k.m[name] = z.temp(box(0.8, 0.8, 0.8, glow(color), x, y, 0)); m.add(label(str, 0, 1.15, 0, { size: 0.4, color: hex(color) })); return m; };
  const packet = (name, color, from, to) => { const m = k.m[name] = z.temp(box(0.45, 0.45, 0.45, glow(color), from[0], from[1], 0.6)); z.fly(m, [to[0], to[1], 0.6], 0.6, 0.6); return m; };
  const pipe = (a, b) => z.temp(line([a[0], a[1], 0], [b[0], b[1], 0], C.teal));
  const FX = {
    listen: () => sock('listen', 'ServerSocket\nlistening on :8080', ...LISTEN, C.gold),
    queued: () => { sock('client', 'Socket\nlocal port 51000', ...CL, C.teal); packet('wait', C.teal, CL, [LISTEN[0] - 1.6, LISTEN[1]]); },
    woke: () => { sock('client', 'Socket\nlocal port 51000', ...CL, C.teal); FX.accept(); },
    accept: () => { k.m.wait?.removeFromParent(); const m = sock('conn', 'Socket\nfor this client', ...LISTEN, C.teal); z.fly(m, [...SV, 0], 0.6); pipe(CL, SV); },
    req: () => packet('req', C.gold, CL, [SV[0] - 1, SV[1]]), read: () => z.fly(k.m.req, [4.5, 1.2, 0.6], 0.5).then(() => k.m.req.removeFromParent()),
    rep: () => packet('rep', C.green, SV, [CL[0] + 1, CL[1]]), got: () => z.fly(k.m.rep, [-4.5, 1.2, 0.6], 0.5).then(() => k.m.rep.removeFromParent()),
    cclose: () => k.m.client.material.color.setHex(0x2a3644), sclose: () => k.m.conn.material.color.setHex(0x2a3644),
    bind: () => sock('usrv', 'DatagramSocket\nport 9090', ...SV, C.gold), sock: () => sock('ucl', 'DatagramSocket\nlocal port 51000', ...CL, C.teal),
    send: () => packet('req', C.gold, CL, [SV[0] - 1, SV[1]]), recv: () => FX.read(), reply: () => packet('rep', C.green, SV, [CL[0] + 1, CL[1]]), get: () => FX.got(),
  };
  function call(id) {
    if (!z.on || z.busy || z.n === 1 || k.over) return;
    const r = (z.n === 2 ? S.udp : S.sock)(k.st, id);
    if (r.err) return G.toast(r.err, 'bad');
    if (r.block) return G.toast(r.block);
    if (r.lost) {
      const m = packet('gone', C.red, CL, SV); z.wait(0.7).then(() => z.fly(m, [SV[0], -3, 0.6], 0.6)).then(() => m.removeFromParent());
      return G.toast('The datagram went out and nobody owned port 9090. It is gone. send() returned normally: UDP reports nothing.', 'bad');
    }
    FX[r.ok](); G.toast(MSG[r.ok], 'good');
    if (z.n === 0 && k.st.cClosed && k.st.sClosed) { k.over = true; z.wait(1.6).then(async () => {
      await z.quiz('accept() handed the server a second socket. Why not simply talk to the client on the ServerSocket?', ['The ServerSocket only takes in new connections. Each client gets its own socket, so the server can keep listening', 'The ServerSocket is read-only', 'A socket can only be used for one write', 'To use a different port for each client'], 'One listening socket, plus one connected socket per client. All of them use the server\'s port 8080.');
      z.win('<p>The order that works:</p><table><tr><th>Server</th><th>Client</th></tr><tr><td>new ServerSocket(port)</td><td></td></tr><tr><td>accept() … waits</td><td>new Socket(host, port)</td></tr><tr><td>read the request</td><td>write the request</td></tr><tr><td>write the reply</td><td>read the reply</td></tr><tr><td>close()</td><td>close()</td></tr></table><p>In C the same steps are spelled out: socket(), bind(), listen(), accept() on the server, and socket(), connect() on the client.</p>');
    }); }
    if (z.n === 2 && k.st.rep === 2) { k.over = true; z.wait(1.6).then(async () => {
      await z.quiz('Suppose your datagram is lost on the way. What does send() tell you?', ['Nothing. It returns normally either way', 'It throws an IOException', 'It returns false', 'It blocks until the datagram is delivered'], 'UDP is <b>best effort</b>: no ACKs, no retries, no ordering. If you need reliability over UDP you build it yourself, with sequence numbers, ACKs and timers. That is very likely your first project.');
      await z.quiz('The server never accepted a connection. How did it know where to send the reply?', ['Every datagram carries its sender\'s address and port: packet.getAddress() and packet.getPort()', 'The client told it in a handshake', 'UDP replies go to everyone on the network', 'The server remembered it from the last run'], 'Each datagram stands alone and is addressed individually. One UDP socket can talk to any number of clients.');
      z.win();
    }); }
  }
  const z = zone(W, G, {
    id: 'sockets', title: 'The Socket Room', label: 'THE SOCKET ROOM\nJava sockets', color: C.teal, at: [4, 36, 3.5], origin: [700, 0, 600],
    view: () => G.frame(-14, 14, -1, 10.9),
    keys: '<kbd>click</kbd> a call to run it',
    hud: () => { const s = k.st; return z.n === 1 ? 'One server, two clients.' : z.n === 0
      ? `Goal: send a request, get the reply, close both ends.<br>Server: ${s.listening ? 'listening on 8080' : 'no socket'}${s.waiting ? ', asleep in accept()' : ''}${s.conn ? ', 1 connection' : s.queued ? ', 1 connection waiting in the queue' : ''}<br>Client: ${s.cClosed ? 'closed' : s.cOpen ? 'connected' : 'no socket'}`
      : `Goal: send a datagram and get a reply.<br>Server: ${s.bound ? 'bound to port 9090' : 'no socket'}<br>Client: ${s.cSock ? 'has a socket' : 'no socket'}`; },
    stages: [
      { name: 'ONE CLIENT, TCP', setup: fresh,
        intro: '<p>Your course projects are socket programs in Java. This room has the calls. Nothing happens until you make it happen.</p><p>The client\'s calls are on the left, the server\'s on the right. Aim at one and click to run it. Get a request from the client to the server and a reply back, then close both ends.</p><p>If you run a call too early, you get exactly what Java would give you.</p>' },
      { name: 'TWO CLIENTS', setup: () => { fresh(); FX.listen(); FX.queued(); FX.accept(); },
        intro: '<p>The server is listening and one client is connected.</p><p>Now a second client arrives.</p>',
        run: async z => {
          const C2 = [-4.5, 5.7], S2 = [4.5, 5.7];
          await z.wait(1.2);
          sock('client2', 'Socket\nlocal port 51001', ...C2, C.violet); const w = packet('wait2', C.violet, C2, [LISTEN[0] - 1.6, LISTEN[1]]);
          await z.wait(1.2);
          await z.quiz('Your server is busy in a loop with client 1 and never gets back to accept(). What happens to client 2?', ['Its connect succeeds, and then it waits in the queue for as long as the server stays away', 'Connection refused', 'It takes over client 1\'s socket', 'The server crashes'], 'The operating system completes the handshake and queues the connection. This is why real servers hand each accepted socket to its own <b>thread</b> and go straight back to accept().');
          w.removeFromParent(); const m = sock('conn2', 'Socket\nfor client 2', ...LISTEN, C.violet); z.fly(m, [...S2, 0], 0.6); z.temp(line([C2[0], C2[1], 0], [S2[0], S2[1], 0], C.violet));
          await z.wait(1.2);
          await z.quiz('Both connections arrive at the server\'s port 8080. How does the server\'s TCP know which socket a segment belongs to?', ['By four values together: source IP, source port, destination IP, destination port', 'By the destination port alone', 'By the order the segments arrive in', 'Each connection secretly gets its own server port'], 'The clients\' source ports differ (51000 and 51001), so the four values differ. That is how one web server holds thousands of connections on port 80.');
          await z.quiz('Client 1 calls write() twice, 100 bytes each time. The server calls read() once, with a large buffer. What can it get back?', ['Anything from 1 to 200 bytes', 'Exactly 100 bytes: the first message', 'Exactly 200 bytes', 'Two separate messages'], 'TCP is a <b>byte stream</b>. It does not keep the edges of your writes. If your protocol has messages, you must mark where each one ends: a length in front, or a line ending. This catches almost everyone once.');
          z.win('<p>One ServerSocket, one Socket per client, a thread for each. And TCP delivers bytes, not messages.</p>');
        } },
      { name: 'UDP', setup: fresh,
        intro: '<p>The same job with <b>UDP</b>. The calls are different: there is no connection to set up.</p><p>In Java both sides use a <b>DatagramSocket</b>, and every message is a <b>DatagramPacket</b> with an address and port written on it.</p><p>Send a datagram from the client to the server and get a reply back. Try doing things in the wrong order.</p>' },
    ],
    outro: '<table><tr><th></th><th>TCP</th><th>UDP</th></tr><tr><td>Java classes</td><td>ServerSocket, Socket</td><td>DatagramSocket, DatagramPacket</td></tr><tr><td>Setup</td><td>connect and accept</td><td>none</td></tr><tr><td>You get</td><td>a reliable, ordered byte stream</td><td>separate messages, each may be lost</td></tr><tr><td>Message edges</td><td>not kept</td><td>kept: one send, one receive</td></tr><tr><td>Sent to nobody</td><td>Connection refused</td><td>silence</td></tr></table><p>The Sockets terminal on this floor has the same calls as a quiz. The README lists commands to try on your homelab, such as <b>nc -l 8080</b> on one machine and <b>nc host 8080</b> on another.</p>',
    auto: () => { const next = (z.n === 2 ? UDP : TCP).find(c => (z.n === 2 ? S.udp : S.sock)({ ...k.st }, c).ok); if (next && z.n !== 1 && !z.flights.length) call(next); },
  });
  const btn = {};
  for (const [id, [side, row, java]] of Object.entries(BTN)) {
    const m = btn[id] = box(6.6, 0.95, 0.3, glow(side > 0 ? 0x2b2616 : 0x14282b), side * 10.6, 9 - row * 1.5, 0), t = text(java, { size: 0.42, color: hex(side > 0 ? C.gold : C.teal), bg: 'rgba(0,0,0,0)' });
    t.position.z = 0.17; m.add(t); z.arena.add(m);
    thing(W, m, `click   ${java}`, () => call(id), 80);
  }
  z.arena.add(grid(60, 0x1d5a55), box(2.4, 1.4, 1.4, glow(0x14282b), -4.5, 0.7, 0), box(2.4, 1.4, 1.4, glow(0x2b2616), 4.5, 0.7, 0),
    label('CLIENT', -10.6, 10.3, 0, { size: 0.5, color: hex(C.teal) }), label('SERVER', 10.6, 10.3, 0, { size: 0.5, color: hex(C.gold) }), label('client program', -4.5, -0.5, 0.8, { size: 0.4 }), label('server program', 4.5, -0.5, 0.8, { size: 0.4 }));
}
