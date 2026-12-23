// Act III: the internet. Routing, congestion and flow control, DNS, and the socket API the course projects use.

chapter({
  id: 'routing', act: 'Act III: The internet', title: 'Find the path', topic: 'Network layer, shortest paths, Dijkstra, distance vector',
  story: 'Your network has outgrown one room. There are routers now, and more than one way to get anywhere. Each router must pick a next hop.',
  brief: `
    <p>The network layer does two jobs. <b>Forwarding</b>: a packet arrives, look up its destination in a table, send it out the right port. <b>Routing</b>: work out what goes in that table.</p>
    <p>The <b>optimality principle</b>: if router J is on the best path from I to K, then the best path from J to K follows the same route. So the best routes from everywhere to one destination form a tree, the <b>sink tree</b>.</p>
    <p><b>Dijkstra's algorithm</b> (used by <b>link-state</b> routing, where every router knows the whole map):</p>
    <ol>
      <li>The source is finished, at distance 0.</li>
      <li>Look at every node one hop outside the finished set. Its tentative distance is the cheapest "finished node's distance + link cost" you can find.</li>
      <li>The node with the <b>smallest</b> tentative distance is now finished. That distance is final.</li>
      <li>Repeat until every node is finished.</li>
    </ol>
    <p><b>Distance-vector</b> routing (Bellman-Ford) needs no map. Each router only hears its neighbours say "I can reach D at cost d", and keeps the best offer:</p>
    <pre>my cost to D = min over neighbours V of ( link cost to V + V's cost to D )</pre>
    <p>Good news spreads fast. Bad news does not: when a link dies, neighbours keep offering stale routes through each other and the cost creeps up one step per round. This is the <b>count-to-infinity</b> problem.</p>`,
  goal: 'Run Dijkstra from A. Each turn, click the node that gets finished next. Then answer three distance-vector updates.',
  game(el, win) {
    const pos = { A: [40, 110], B: [150, 35], C: [150, 185], D: [290, 35], E: [290, 185], F: [400, 110] };
    const g = ['AB', 'AC', 'BC', 'BD', 'CD', 'CE', 'DE', 'DF', 'EF'].map(l => [l[0], l[1], 1 + L.rnd(9)]);
    const done = { A: 0 }; let clean = 0, firstTry = true;
    const log = h('p', { class: 'log', role: 'status' }, 'A is finished at distance 0. Which node is next?');
    const dijkstra = (el, cb) => {
      const click = v => {
        if (v in done) return;
        const f = L.frontier(g, done), min = Math.min(...Object.values(f));
        if (f[v] !== min) { firstTry = false; log.textContent = `Not ${v}. ${v in f ? `The cheapest way to ${v} right now costs ${f[v]}` : `${v} is not next to any finished node yet`}, but some node is reachable for ${min}.`; return; }
        done[v] = min; if (firstTry) clean++; firstTry = true;
        log.textContent = `${v} is finished at distance ${min}.`;
        draw();
      };
      const draw = () => {
        const left = Object.keys(pos).filter(v => !(v in done));
        el.replaceChildren(
          s('svg', { viewBox: '0 0 440 220', role: 'img', 'aria-label': 'Network: ' + g.map(([a, b, w]) => `${a}-${b} costs ${w}`).join(', ') },
            g.map(([a, b]) => s('line', { x1: pos[a][0], y1: pos[a][1], x2: pos[b][0], y2: pos[b][1] })),
            g.map(([a, b, w]) => s('text', { class: 'w', x: (pos[a][0] + pos[b][0]) / 2 + 9, y: (pos[a][1] + pos[b][1]) / 2 - 5 }, w)),
            Object.entries(pos).flatMap(([v, [x, y]]) => [
              s('circle', { cx: x, cy: y, r: 17, class: v in done ? 'done' : '', onclick: () => click(v) }),
              s('text', { x, y: y + 5 }, v),
              v in done && s('text', { class: 'd', x, y: y + 33 }, `dist ${done[v]}`),
            ])),
          log,
          left.length ? h('div', { class: 'opts' }, left.map(v => h('button', { onclick: () => click(v) }, `Finish ${v}`)))
            : h('button', { class: 'primary', onclick: () => cb(clean / 5) }, 'Continue'));
      };
      draw();
    };
    stages(el, [dijkstra, (el, cb) => rounds(el, 3, (box, answer) => {
      const c = 1 + L.rnd(5), d = 1 + L.rnd(8), cur = 3 + L.rnd(10);
      typed(box, `Distance vector. Your router reaches network D at cost <b>${cur}</b> through neighbour U. Another neighbour V, on a link of cost <b>${c}</b>, announces "I reach D at cost <b>${d}</b>". What is your cost to D after this update?`,
        Math.min(cur, c + d), `Bellman-Ford: min(${cur}, ${c} + ${d} = ${c + d}). ${c + d < cur ? 'V is the new next hop.' : 'You keep the route through U.'}`, answer);
    }, cb)], win);
  },
  quiz: [
    { q: 'Which routing approach requires every router to know the whole network map?', a: ['Link state', 'Distance vector', 'Flooding', 'Static routing'], why: 'Link-state routers flood link costs to everyone, then each runs Dijkstra on the full map. Distance vector only talks to neighbours.' },
    { q: 'Router X has neighbours Y (link cost 2) and Z (link cost 7). Y says it reaches W at cost 5. Z says it reaches W at cost 1. What is X\'s cost to W, and through whom?', a: ['7, through Y', '8, through Z', '5, through Y', '6, through Z'], why: 'min(2 + 5, 7 + 1) = min(7, 8) = 7 through Y.' },
    { q: 'Which problem is distance-vector routing known for?', a: ['Count to infinity after a link fails', 'It needs the full topology', 'It cannot handle more than 15 routers', 'Routers must share one clock'], why: 'Routers keep believing stale routes through each other, and the cost climbs one step per exchange.' },
    { q: 'The best routes from every router to one destination form what shape?', a: ['A tree (the sink tree)', 'A ring', 'A full mesh', 'A single chain'], why: 'The optimality principle means best paths never split and rejoin, so together they form a tree rooted at the destination.' },
    { q: 'In Dijkstra\'s algorithm, which node is finished next?', a: ['The unfinished node with the smallest tentative distance', 'The neighbour over the cheapest single link', 'The node with the most links', 'The node furthest from the source'], why: 'It is the total distance from the source that counts, not the cost of the last link.' },
    { q: 'What is the difference between forwarding and routing?', a: ['Forwarding moves one packet using the table. Routing builds the table.', 'Forwarding is for TCP, routing is for UDP', 'Forwarding happens in hosts, routing in switches', 'They are two names for the same thing'], why: 'Forwarding is a per-packet lookup done in nanoseconds. Routing is the slower background computation.' },
    { q: 'How does a datagram network differ from a virtual-circuit network at the network layer?', a: ['No setup: each packet is routed on its own by destination address', 'Packets always arrive in order', 'Routers keep state for every connection', 'It guarantees bandwidth'], why: 'Virtual circuits set up a path and keep per-connection state in routers. Datagram routers keep none.' },
  ],
  field: {
    intro: 'Read a real forwarding table and watch a real path.',
    steps: [
      ['netstat -rn -f inet | head -15', 'Your Mac\'s forwarding table. <code>default</code> is where everything else goes: your home router. The <code>100.x</code> lines pointing at <code>utun</code> send Tailscale traffic into the tunnel.'],
      ['traceroute -m 15 example.com', 'One line per router on the path. Each one made its own next-hop decision. <code>* * *</code> is a router that will not answer, not a failure.'],
      ['tailscale status', 'For each device: <code>direct</code> means packets go straight there, <code>relay</code> means they detour through a Tailscale relay because no direct path could be opened. (If the command is not found, it lives inside the Tailscale app bundle.)'],
    ],
  },
});

chapter({
  id: 'congestion', act: 'Act III: The internet', title: "Don't flood it", topic: 'Flow control, congestion control, windows, AIMD',
  story: 'The paths work, so everyone uses them at once. Queues fill, packets drop, and resending the drops makes it worse.',
  brief: `
    <p>Two different problems, one tool. Both are solved by limiting how much unacknowledged data the sender may have outstanding: a <b>window</b>.</p>
    <ul>
      <li><b>Flow control</b> protects the <b>receiver</b>. It advertises how much buffer it has free (the receive window, <b>rwnd</b>). A slow app means a small window.</li>
      <li><b>Congestion control</b> protects the <b>network</b>. Nobody tells the sender how much the path can carry. It has to guess, and it treats a lost packet as the sign it guessed too high. Its guess is the congestion window, <b>cwnd</b>.</li>
    </ul>
    <p>The sender may have at most <b>min(cwnd, rwnd)</b> outstanding.</p>
    <p><b>How TCP guesses</b>, counted in segments per round trip (RTT):</p>
    <ul>
      <li><b>Slow start</b>: begin at 1 and <b>double</b> every RTT until the first loss (or a threshold).</li>
      <li><b>Additive increase</b>: after that, add <b>1</b> per RTT, probing gently for spare capacity.</li>
      <li><b>Multiplicative decrease</b>: on a loss, <b>halve</b>.</li>
    </ul>
    <p>Add-one, halve-on-loss is <b>AIMD</b>. It gives TCP its sawtooth, and it is why many connections sharing a link drift towards equal shares.</p>`,
  goal: 'Forty round trips on a link whose capacity you cannot see, and which changes. Each turn, set your window. Stay under capacity and everything arrives. Go over and the whole round is lost. Deliver at least 70% of what a TCP sender gets on the same link.',
  game(el, win) {
    const T = 40, cap = []; let c = 12 + L.rnd(12);
    for (let t = 0; t < T; t++) { if (t && t % 10 === 0) c = 8 + L.rnd(22); cap.push(c); }
    let bot = 0; // TCP-style sender on the same link: slow start, then +1 per turn, halve on loss
    for (let t = 0, w = 1, ss = Infinity; t < T; t++) { if (w > cap[t]) ss = w = Math.max(1, w >> 1); else { bot += w; w = w < ss ? w * 2 : w + 1; } }
    let w = 1, got = 0; const hist = [];
    (function draw(msg) {
      const t = hist.length, bars = arr => h('div', { class: 'bars' }, arr);
      if (t === T) return el.replaceChildren(
        h('p', { class: 'q' }, `You delivered ${got} segments. TCP delivered ${bot} on the same link.`),
        bars(hist.map(x => h('i', { class: x.lost ? 'bad' : '', style: `height:${x.w * 3}%` }))),
        h('p', { class: 'legend' }, 'Your window each turn. Red turns were lost.'),
        bars(cap.map(x => h('i', { class: 'cap', style: `height:${x * 3}%` }))),
        h('p', { class: 'legend' }, 'What the link could actually carry. Notice TCP never learns this number either: it only finds the edge by falling off it.'),
        h('button', { class: 'primary', onclick: () => win(Math.min(1, got / bot)) }, 'Continue'));
      const play = nw => { w = Math.max(1, Math.min(32, nw)); const lost = w > cap[t]; if (!lost) got += w; hist.push({ w, lost }); draw(lost ? `LOSS. A window of ${w} was too much. Nothing arrived this turn.` : `All ${w} arrived.`); };
      el.replaceChildren(
        h('p', { class: 'count' }, `Turn ${t + 1} / ${T}   delivered ${got}`),
        bars(hist.map(x => h('i', { class: x.lost ? 'bad' : '', style: `height:${x.w * 3}%` }))),
        h('p', { class: 'log', role: 'status' }, msg || 'Your window is 1 segment. The link can carry more. How fast do you find out how much?'),
        h('p', { class: 'q' }, `Last window: ${w}. Choose the next one.`),
        h('div', { class: 'opts' }, [['Double', w * 2], ['Add 1', w + 1], ['Hold', w], ['Halve', w >> 1]].map(([name, nw]) => h('button', { onclick: () => play(nw) }, `${name} (${Math.max(1, Math.min(32, nw))})`))));
      el.querySelector('.opts button:nth-child(2)').focus();
    })();
  },
  quiz: [
    { q: 'What is the difference between flow control and congestion control?', a: ['Flow control protects the receiver, congestion control protects the network', 'Flow control is for UDP, congestion control for TCP', 'Flow control is done by routers, congestion control by hosts', 'They are the same mechanism under two names'], why: 'A fast sender can overrun a slow receiver on an empty network, and a crowded network can drop packets bound for an idle receiver.' },
    { q: 'A receiver has a 4000-byte buffer. 1500 bytes are waiting for the application to read. What window does it advertise?', a: ['2500 bytes', '4000 bytes', '1500 bytes', '5500 bytes'], why: 'The window is the free space: 4000 − 1500.' },
    { q: 'cwnd is 8000 bytes and rwnd is 3000 bytes. How much unacknowledged data may the sender have outstanding?', a: ['3000 bytes', '8000 bytes', '11000 bytes', '5000 bytes'], why: 'The smaller of the two limits: min(cwnd, rwnd).' },
    { q: 'TCP is in additive increase with a window of 20 segments when a loss is detected. What is the window four loss-free RTTs later?', a: ['14', '24', '10', '80'], why: 'Halve to 10, then add 1 per RTT: 11, 12, 13, 14.' },
    { q: 'Slow start begins with a window of 1 segment. What is the window after four loss-free RTTs?', a: ['16', '5', '8', '4'], why: 'It doubles each RTT: 2, 4, 8, 16. "Slow" only compared to starting at full speed.' },
    { q: 'How does a TCP sender find out the network is congested?', a: ['It infers it from lost packets', 'Routers send it the queue length', 'The receiver advertises it in rwnd', 'It measures the link speed at connection start'], why: 'Classic TCP gets no explicit signal. Loss, seen as a timeout or duplicate ACKs, is the signal.' },
    { q: 'Why does resending lost packets aggressively make congestion worse?', a: ['The retransmissions add load to queues that are already full', 'Retransmitted packets are larger', 'Routers drop retransmissions first', 'It uses up sequence numbers'], why: 'More traffic into a full queue means more drops, which means more resends: congestion collapse. Backing off breaks the loop.' },
  ],
  field: {
    intro: 'Measure the capacity your own TCP connections are probing for.',
    steps: [
      ['networkQuality -v', 'Built into macOS. It opens many TCP connections, lets each ramp up, and reports the upload and download capacity they found, plus how responsive the link stays while loaded.'],
      ['nettop -m tcp -l 1 | head -20', 'A snapshot of live TCP connections with bytes in and out and retransmitted bytes (<code>rx_dupe</code>, <code>re-tx</code>).'],
    ],
  },
});

chapter({
  id: 'dns', act: 'Act III: The internet', title: 'Who is homelab?', topic: 'DNS: hierarchy, iterative lookups, caching, record types',
  story: 'Nobody wants to type 100.101.102.103. You type homelab, and something turns that name into an address.',
  brief: `
    <p><b>DNS</b> turns names into addresses. No single server knows every name. The names form a tree, and each level only knows who is in charge one level down.</p>
    <ul>
      <li><b>Root servers</b> know who runs each top-level domain: .com, .edu, .net.</li>
      <li><b>TLD servers</b> know which name servers are in charge of each domain under them.</li>
      <li><b>Authoritative servers</b> hold the actual records for their own domain.</li>
    </ul>
    <p>Your Mac does none of this itself. It sends one <b>recursive</b> query to a <b>resolver</b> (your router, 1.1.1.1, or Tailscale's 100.100.100.100). The resolver then does the legwork with <b>iterative</b> queries: ask the root, get referred to the TLD, get referred to the authoritative server, get the answer.</p>
    <p>Every answer carries a <b>TTL</b>, how many seconds it may be <b>cached</b>. A resolver that already knows the .edu servers skips the root. One that still has the final answer asks nobody.</p>
    <table>
      <tr><th>Record</th><th>Holds</th></tr>
      <tr><td>A</td><td>IPv4 address for a name</td></tr>
      <tr><td>AAAA</td><td>IPv6 address for a name</td></tr>
      <tr><td>CNAME</td><td>"This name is an alias for that name"</td></tr>
      <tr><td>NS</td><td>The authoritative name server for a zone</td></tr>
      <tr><td>MX</td><td>The mail server for a domain</td></tr>
    </table>
    <p>DNS normally runs over <b>UDP port 53</b>: one small question, one small answer, no connection to set up.</p>`,
  goal: 'You are the resolver. Chase three names through the hierarchy, asking only servers you have an address for. Then name three record types.',
  game(el, win) {
    const sites = L.shuffle([['www', 'auburn', 'edu'], ['api', 'github', 'com'], ['docs', 'python', 'org'], ['login', 'tailscale', 'com'], ['en', 'wikipedia', 'org']]);
    const recs = L.shuffle([['A', 'maps a name to an IPv4 address'], ['AAAA', 'maps a name to an IPv6 address'], ['CNAME', 'says a name is an alias for another name'], ['NS', 'names the authoritative server for a zone'], ['MX', 'names the mail server for a domain']]);
    rounds(el, 6, (box, answer, i) => {
      if (i >= 3) return mcq(box, `Which record type ${recs[i - 3][1]}?`, ['A', 'AAAA', 'CNAME', 'NS', 'MX'], ['A', 'AAAA', 'CNAME', 'NS', 'MX'].indexOf(recs[i - 3][0]), `${recs[i - 3][0]} ${recs[i - 3][1]}.`, answer);
      const [host, dom, tld] = sites[i], name = `${host}.${dom}.${tld}`, other = sites[i + 1], ip = `203.0.113.${10 + L.rnd(200)}`;
      const root = 'Root server', tldS = `.${tld} TLD server`, auth = `${dom}.${tld} name server`, client = 'Answer the client';
      const path = [[root, tldS, auth, client], [tldS, auth, client], [client]][i];
      const cache = ['Your cache is empty. You only know the root servers.', `Your cache still holds the address of the .${tld} TLD servers.`, `You resolved this same name 40 seconds ago. The answer had a TTL of 300.`][i];
      const says = { [root]: `Root: "I do not know ${name}. The .${tld} servers will. Here are their addresses."`, [tldS]: `.${tld}: "Not mine either. ${dom}.${tld} has its own name servers. Here they are."`, [auth]: `${dom}.${tld}: "${name} is ${ip}. You may cache that for 300 seconds."` };
      let step = 0, clean = true;
      const log = h('p', { class: 'log', role: 'status' }, cache);
      const btn = label => h('button', {
        onclick: () => {
          if (label !== path[step]) { clean = false; log.textContent = 'That is not the next step. Ask the server closest to the answer that you already have an address for, and never ask for something you have cached.'; return; }
          step++;
          if (label === client) return answer(clean, `Path: ${path.join(' → ')}.`);
          log.textContent = says[label];
        },
      }, label);
      box.append(h('p', { class: 'q', html: `A client asks you for <code>${name}</code>. ${cache} Who do you contact next?` }),
        h('div', { class: 'opts' }, L.shuffle([root, '.com TLD server', '.edu TLD server', '.org TLD server', auth, `${other[1]}.${other[2]} name server`]).map(btn), btn(client)), log);
    }, win);
  },
  quiz: [
    { q: 'A resolver with an empty cache looks up <code>www.example.com</code>. How many servers does it query?', a: ['3: root, .com, then example.com', '1: the root knows everything', '2: .com, then example.com', '4: one per label plus the root'], why: 'Each one refers it a level down. The www label is answered by example.com\'s own server.' },
    { q: 'What is the TTL on a DNS answer for?', a: ['It says how long the answer may be cached', 'It limits how many routers the query may cross', 'It is the server\'s response time', 'It sets how long the name stays registered'], why: 'A long TTL means fewer lookups but slower changes. (IP has its own, unrelated TTL: a hop limit.)' },
    { q: 'Your Mac asks its resolver for a name and waits for the final answer. What kind of query is that?', a: ['Recursive', 'Iterative', 'Authoritative', 'Reverse'], why: 'Recursive: "you do the work and bring me the answer". The resolver\'s own queries to root, TLD and authoritative servers are iterative.' },
    { q: 'Why does DNS normally use UDP and not TCP?', a: ['One small request and reply: setting up a connection would cost more than the lookup', 'UDP is more reliable', 'TCP cannot carry names', 'UDP is encrypted'], why: 'A TCP handshake would triple the packets. If a UDP query is lost, the client just asks again.' },
    { q: 'Which record says "this name is just another name for that one"?', a: ['CNAME', 'NS', 'A', 'MX'], why: 'CNAME, canonical name. The resolver then looks up the name it points to.' },
    { q: 'What does a root server return when asked for <code>www.auburn.edu</code>?', a: ['A referral to the .edu servers', 'The address of www.auburn.edu', 'An error, it is not a root name', 'The address of auburn.edu\'s web server'], why: 'Root servers only know who runs each top-level domain.' },
  ],
  field: {
    intro: 'Watch the chase you just played, for real.',
    steps: [
      ['dig +trace example.com', 'Read it in blocks: the root servers (<code>.</code>), then the <code>com.</code> servers, then example.com\'s own servers, then the A record. Each block is one referral.'],
      ['dig example.com | grep -A1 "ANSWER SECTION"', 'Run it twice, a few seconds apart. The number after the name is the TTL. It counts down: the second answer came from a cache.'],
      ['scutil --dns | grep -B2 -A6 "ts.net"', 'Your Mac sends names ending in your tailnet\'s <code>ts.net</code> domain to 100.100.100.100, Tailscale\'s own resolver. That is how <code>homelab</code> gets an address without any public DNS record.'],
    ],
  },
});

chapter({
  id: 'sockets', act: 'Act III: The internet', title: 'Open a socket', topic: 'Socket programming, TCP vs UDP, ports',
  story: 'Everything below is built. Time to write programs that use it. This is what the course projects are: a client and a server, first over UDP, then over TCP.',
  brief: `
    <p>A <b>socket</b> is a program's handle on the network. It is named by an IP address and a <b>port</b>.</p>
    <table>
      <tr><th></th><th>TCP</th><th>UDP</th></tr>
      <tr><td>Model</td><td>A connection carrying a stream of bytes</td><td>Separate datagrams, no connection</td></tr>
      <tr><td>Promises</td><td>Everything arrives, once, in order</td><td>None: may be lost, duplicated or reordered</td></tr>
      <tr><td>Message boundaries</td><td>None. One <code>send</code> may arrive as several <code>recv</code>s</td><td>Kept. One <code>sendto</code> is one <code>recvfrom</code></td></tr>
      <tr><td>Good for</td><td>Web, SSH, databases, files</td><td>DNS, games, voice and video, anything where late is worse than lost</td></tr>
    </table>
    <p>The UNIX calls, and the Java classes that wrap them:</p>
    <table>
      <tr><th>Call</th><th>Does</th><th>Java</th></tr>
      <tr><td><code>socket()</code></td><td>Create the endpoint</td><td rowspan="3"><code>new ServerSocket(8787)</code> does all three</td></tr>
      <tr><td><code>bind()</code></td><td>Claim a port</td></tr>
      <tr><td><code>listen()</code></td><td>Start queueing connection requests (TCP servers only)</td></tr>
      <tr><td><code>accept()</code></td><td>Block until a client connects, return a <b>new</b> socket for that one client</td><td><code>server.accept()</code></td></tr>
      <tr><td><code>connect()</code></td><td>Client side: open a connection to a server</td><td><code>new Socket(host, port)</code></td></tr>
      <tr><td><code>sendto()</code> / <code>recvfrom()</code></td><td>UDP: send or receive one datagram, with the other side's address</td><td><code>DatagramSocket.send / receive</code></td></tr>
    </table>
    <p>Multi-byte numbers go on the wire in <b>network byte order</b>, big-endian: most significant byte first.</p>`,
  goal: 'Put the calls in order for a TCP server, a TCP client and a UDP server. Then pick TCP or UDP for four jobs.',
  game(el, win) {
    const jobs = L.shuffle([
      ['The flight tracker web page', 0, 'HTTP needs every byte, in order.'],
      ['SSH into the homelab', 0, 'One dropped or reordered keystroke would be a disaster.'],
      ['A DNS lookup', 1, 'One small question, one small answer. A handshake would cost more than the lookup.'],
      ['Live position updates in a multiplayer game', 1, 'A late position is useless. Skip it and send the next one.'],
      ['A voice call', 1, 'Waiting for a resend would be heard as a freeze. A tiny gap is better.'],
      ['The nightly Postgres backup copied off the homelab', 0, 'A backup with a missing chunk is not a backup.'],
    ]).slice(0, 4);
    stages(el, [
      (el, cb) => order(el, '<b>TCP server.</b> Click the calls in the order the server makes them.', ['socket()  create the endpoint', 'bind()  claim port 8787', 'listen()  start queueing connection requests', 'accept()  wait for a client, get a new socket for it', 'recv()  read the request', 'send()  write the reply', 'close()  hang up'], cb),
      (el, cb) => order(el, '<b>TCP client.</b> Click the calls in order.', ['socket()  create the endpoint', 'connect()  three-way handshake with the server', 'send()  write the request', 'recv()  read the reply', 'close()  hang up'], cb,
        [['bind()  claim port 8787', 'A client does not pick its port. The operating system assigns a free one during connect().'], ['listen()  start queueing connection requests', 'Only servers listen.']]),
      (el, cb) => order(el, '<b>UDP server.</b> Click the calls in order. Some of these never happen.', ['socket()  create the endpoint', 'bind()  claim port 8787', 'recvfrom()  wait for a datagram, learn who sent it', 'sendto()  reply to that address'], cb,
        [['listen()  start queueing connection requests', 'UDP has no connections, so there is nothing to listen for.'], ['accept()  wait for a client, get a new socket for it', 'accept() hands back a connected socket. UDP never connects: one socket talks to everyone.']]),
      (el, cb) => rounds(el, jobs.length, (box, answer, i) => mcq(box, `TCP or UDP?<br><b>${jobs[i][0]}</b>`, ['TCP', 'UDP'], jobs[i][1], jobs[i][2], answer), cb),
    ], win);
  },
  quiz: [
    { q: 'A TCP server on port 8443 has three clients connected. How many sockets does the server process have open?', a: ['4', '3', '1', '6'], why: 'One listening socket, plus one connected socket returned by each accept().' },
    { q: 'Three clients are connected to the same server port. How does the operating system tell their segments apart?', a: ['By the full four-tuple: source IP, source port, destination IP, destination port', 'By destination port alone', 'By arrival order', 'Each client gets a different server port'], why: 'All three share the destination IP and port. The source IP and port differ. A UDP socket, by contrast, is picked by destination IP and port only.' },
    { q: 'Your client sends 1000 bytes with one <code>send()</code> on a TCP socket. The server\'s first <code>recv()</code> returns 400. What happened?', a: ['Nothing is wrong: TCP is a byte stream, so keep reading until you have it all', '600 bytes were lost', 'The server\'s buffer is corrupt', 'The client must resend'], why: 'TCP keeps no message boundaries. Loop on recv() until you have the number of bytes your protocol says to expect.' },
    { q: 'Which call blocks a TCP server until a client shows up?', a: ['accept()', 'listen()', 'bind()', 'socket()'], why: 'listen() only tells the system to start queueing. accept() takes the next connection off the queue, waiting if it is empty.' },
    { q: 'You <code>sendto()</code> a UDP datagram to a port where nothing is listening. What does the sender see?', a: ['The call succeeds, and the datagram is silently discarded at the far end', 'The call blocks for ever', 'An immediate "connection refused" from sendto()', 'The datagram is queued until a server starts'], why: 'UDP has no handshake, so the send cannot know. The far host may send back an ICMP "port unreachable", which most programs never see.' },
    { q: 'What is network byte order?', a: ['Big-endian: most significant byte first', 'Little-endian: least significant byte first', 'Whatever the sender\'s CPU uses', 'ASCII digits'], why: 'Your Mac is little-endian, so C programs convert with htons() and htonl(). Java\'s DataOutputStream already writes big-endian.' },
    { q: 'A server fails with "address already in use". Which call failed, and why?', a: ['bind(): another process already holds that port', 'connect(): the server is busy', 'accept(): too many clients', 'listen(): the queue is full'], why: 'Only one socket may be bound to a given address and port at a time.' },
  ],
  field: {
    intro: 'Build a TCP chat and a UDP chat with no code, then look at the real sockets on your homelab.',
    steps: [
      ['nc -l 9000', 'Terminal tab 1: a TCP server. This did socket, bind, listen and is now stuck in accept.'],
      ['nc localhost 9000', 'Tab 2: a TCP client. Type in either tab. Then quit the server with Ctrl-C and watch the client notice at once: a connection has two ends that know about each other.'],
      ['nc -u localhost 9001', 'A UDP client with <b>no server running</b>. It starts without complaint and lets you type. Nothing is there. UDP never checked.'],
      ['ssh homelab ss -tln', 'Every listening TCP socket on the homelab. Find :8787 (the flight tracker) and :8080 (the lift tracker). Postgres is missing on purpose: your compose override removes its published port, so its bind() only exists inside Docker\'s own network.'],
    ],
  },
});
