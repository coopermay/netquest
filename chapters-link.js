// Acts I and II: the wire and the link. Topic order and weighting follow Auburn's COMP 4320 syllabus
// (Tanenbaum, bottom-up): layers, switching, framing, error codes, ARQ, medium access.
const COURSE = {
  intro: 'COMP 4320 as a campaign. Your network starts as one cable and ends as an internet. Every chapter has a briefing, a game, a boss quiz of exam-style questions, and a field mission to run on your own Mac and homelab.',
};
const LAYERS = ['Application', 'Transport', 'Network', 'Link', 'Physical'];
const pressed = (set, k, btn) => { set.has(k) ? set.delete(k) : set.add(k); btn.setAttribute('aria-pressed', set.has(k)); };
const sameSet = (set, want) => set.size === want.length && want.every(k => set.has(k));

chapter({
  id: 'layers', act: 'Act I: One wire', title: 'Wrap it', topic: 'Layers, OSI vs TCP/IP, encapsulation',
  story: 'You open the flight tracker on your phone and a map loads. Between your thumb and the homelab on the shelf, that request was wrapped and unwrapped five times. Start there.',
  brief: `
    <p>Networks are built in <b>layers</b>. Each layer does one job and only talks to the layer directly above and below it. Going down the stack, each layer wraps the data in its own header (<b>encapsulation</b>). Going up at the other end, each layer strips its header off.</p>
    <table>
      <tr><th>Layer</th><th>Job</th><th>Unit</th><th>Address</th><th>On your homelab</th></tr>
      <tr><td>Application</td><td>What the programs say to each other</td><td>message</td><td>name / URL</td><td>HTTP to the flight tracker, DNS, SSH</td></tr>
      <tr><td>Transport</td><td>Program-to-program delivery</td><td>segment</td><td>port</td><td>TCP port 8787, 8443, 22</td></tr>
      <tr><td>Network</td><td>Host-to-host delivery across many networks</td><td>packet</td><td>IP address</td><td>100.x Tailscale address</td></tr>
      <tr><td>Link</td><td>One hop across one wire or radio</td><td>frame</td><td>MAC address</td><td>Ethernet, Wi-Fi</td></tr>
      <tr><td>Physical</td><td>Turning bits into signals</td><td>bit</td><td>none</td><td>Voltage, light, radio</td></tr>
    </table>
    <p>That five-layer stack is the <b>TCP/IP model</b>. The <b>OSI model</b> has seven: it adds <b>Presentation</b> (encoding, encryption) and <b>Session</b> (keeping a conversation open) between Application and Transport. Top to bottom: Application, Presentation, Session, Transport, Network, Data Link, Physical.</p>
    <p>Who works where: a <b>switch</b> looks no higher than the link layer, a <b>router</b> no higher than the network layer. Only the two end hosts run transport and application.</p>`,
  goal: 'Wrap one request for the trip down the stack, then sort six jobs into the right layer.',
  game(el, win) {
    const facts = L.shuffle([
      ['Port 8443', 1, 'Ports name a program on a host. That is transport.'],
      ['The address 100.101.102.103', 2, 'IP addresses name a host. That is the network layer.'],
      ['The MAC address a4:83:e7:1c:22:0f', 3, 'MAC addresses only matter on one hop. That is the link layer.'],
      ['GET /api/flights HTTP/1.1', 0, 'HTTP is the language the browser and server speak: application.'],
      ['Radio waves at 5 GHz', 4, 'Signals are the physical layer.'],
      ['Resending a segment the far end never got', 1, 'End-to-end reliability is TCP, at transport.'],
      ['Picking the next router on the way', 2, 'Routing is the network layer.'],
      ['A CRC on the end of a frame', 3, 'Frames and their checksums are the link layer.'],
      ['Turning the name homelab into an address', 0, 'DNS is an application-layer protocol.'],
    ]).slice(0, 6);
    stages(el, [
      (el, cb) => order(el, 'Your phone asks the homelab for the flight map. Click what happens, in order, going <b>down</b> the stack.', [
        'Browser writes the HTTP request',
        'TCP adds a header with source and destination ports',
        'IP adds a header with source and destination addresses',
        'Wi-Fi adds a frame header with MAC addresses, and a checksum',
        'The radio sends the bits',
      ], cb),
      (el, cb) => rounds(el, facts.length, (box, answer, i) => mcq(box, `Which layer deals with this?<br><b>${facts[i][0]}</b>`, LAYERS, facts[i][1], facts[i][2], answer), cb),
    ], win);
  },
  quiz: [
    { q: 'Which two OSI layers have no layer of their own in the TCP/IP model?', a: ['Presentation and Session', 'Session and Transport', 'Network and Data Link', 'Presentation and Physical'], why: 'TCP/IP folds Presentation and Session into the application.' },
    { q: 'What is the highest layer a router looks at when forwarding a packet?', a: ['Network', 'Link', 'Transport', 'Application'], why: 'Routers forward on the IP header. Switches stop one layer lower, at the link layer.' },
    { q: 'A frame arrives at your homelab. In which order are the headers removed?', a: ['Link, then network, then transport', 'Transport, then network, then link', 'Network, then link, then transport', 'Application, then transport, then network'], why: 'The last header put on is the first one taken off.' },
    { q: 'What is the transport layer\'s unit of data called?', a: ['Segment', 'Frame', 'Packet', 'Message'], why: 'Message, segment, packet, frame, bit: application down to physical.' },
    { q: 'Which layer delivers data between two programs, not just two machines?', a: ['Transport', 'Network', 'Link', 'Physical'], why: 'IP gets you to the host. The port number in the transport header picks the program.' },
  ],
  field: {
    intro: 'See three layers of addressing on your own Mac. Run these in Terminal.',
    steps: [
      ['ifconfig en0 | grep -E "ether|inet "', '<code>ether</code> is your link-layer MAC address. <code>inet</code> is your network-layer IP address. Same machine, two addresses, two layers.'],
      ['curl -sv https://example.com -o /dev/null', 'Read it top to bottom: a name lookup, then "Connected to ... port 443" (network and transport), then the TLS lines, then the lines starting with <code>&gt;</code> (the HTTP request, application).'],
    ],
  },
});

chapter({
  id: 'switching', act: 'Act I: One wire', title: 'Share the wire', topic: 'Circuit vs packet switching, FDM, TDM, virtual circuits',
  story: 'The homelab has one uplink and everything in the house wants it. You have to decide how a single link gets shared.',
  brief: `
    <p><b>Circuit switching</b> (the old phone network) reserves a share of every link on the path before any data moves. The share is yours whether you use it or not.</p>
    <ul>
      <li><b>FDM</b>, frequency-division multiplexing: each circuit gets its own frequency band, all the time.</li>
      <li><b>TDM</b>, time-division multiplexing: time is cut into frames of fixed slots, and each circuit gets the same slot in every frame. A circuit's rate = frame rate × bits per slot.</li>
    </ul>
    <p><b>Packet switching</b> (the Internet) reserves nothing. You send a packet when you have one, and it queues at each router. Because most users are idle most of the time, far more users fit on the same link. This is <b>statistical multiplexing</b>. The price: when too many talk at once, queues grow, packets are delayed, and some are dropped.</p>
    <p>Two flavours of packet switching: a <b>virtual circuit</b> network sets up a path first, and every packet carries a short circuit number and follows that path in order. A <b>datagram</b> network (IP) sets up nothing: every packet carries the full destination address, is routed on its own, and may arrive out of order.</p>`,
  goal: 'A 1 Mbps link. Each user needs 100 kbps but is only active 10% of the time. Circuit switching fits exactly 10. Find the most users packet switching can take while the link is overloaded less than 1% of the time.',
  game(el, win) {
    let best = 10; while (L.overload(best + 1, 0.1, 10) <= 0.01) best++;
    let n = 10;
    const out = h('div', { class: 'sim' }), label = h('output', {}, '10');
    const run = () => {
      const T = 600, cells = []; let over = 0;
      for (let t = 0; t < T; t++) {
        let a = 0; for (let u = 0; u < n; u++) if (Math.random() < 0.1) a++;
        if (a > 10) over++;
        if (t < 150) cells.push(h('i', { class: a > 10 ? 'bad' : '', style: `height:${Math.min(a, 20) * 5}%` }));
      }
      out.replaceChildren(h('div', { class: 'bars', role: 'img', 'aria-label': 'Active users over time' }, cells),
        h('p', {}, `${n} users: overloaded in ${(over / T * 100).toFixed(1)}% of ${T} moments. Red bars are moments with more than 10 active.`));
    };
    const lock = () => {
      const p = L.overload(n, 0.1, 10), score = p > 0.01 ? 0.3 : n === best ? 1 : n >= best - 3 ? 0.85 : 0.5;
      el.replaceChildren(h('p', { class: 'q' }, `You admitted ${n} users. The exact chance of overload is ${(p * 100).toFixed(2)}%.`),
        h('p', {}, p > 0.01 ? `That is over the 1% limit. The most you can safely take is ${best}.` : n === best ? `That is the maximum. ${best} users on a link that circuit switching fills with 10.` : `Safe, but you could have taken ${best}.`),
        h('p', {}, 'Each run is a random sample, so one clean run proves little. The exact number comes from the binomial distribution: the chance that more than 10 of N independent users are active at once.'),
        h('button', { class: 'primary', onclick: () => win(score) }, 'Continue'));
    };
    el.replaceChildren(
      h('label', {}, 'Users admitted ', h('input', { type: 'range', min: 10, max: 80, value: 10, oninput: e => { n = +e.target.value; label.textContent = n; } }), label),
      h('div', { class: 'opts' }, h('button', { onclick: run }, 'Run the link'), h('button', { class: 'primary', onclick: lock }, 'Lock in this number')), out);
  },
  quiz: [
    { q: 'A TDM link sends 8000 frames per second. Each frame has 24 slots of 8 bits. What rate does one circuit get?', a: ['64 kbps', '8 kbps', '192 kbps', '1.536 Mbps'], why: 'One slot per frame: 8000 × 8 = 64,000 bits per second. All 24 together make 1.536 Mbps.' },
    { q: 'You send a 640,000-bit file over one 64 kbps circuit. Setting up the circuit takes 0.5 s. How long until the file is sent?', a: ['10.5 s', '10 s', '0.9 s', '5.5 s'], why: '640,000 / 64,000 = 10 s of sending, plus 0.5 s of setup.' },
    { q: 'Why can packet switching serve more users than circuit switching on the same link?', a: ['Users are idle most of the time, so they can share capacity', 'Packets travel faster than circuits', 'Packet headers compress the data', 'Circuits lose more data'], why: 'Statistical multiplexing: capacity is used only by whoever is active right now.' },
    { q: 'In which kind of network does every packet carry the full destination address and get routed on its own?', a: ['Datagram network', 'Virtual circuit network', 'Circuit-switched network', 'TDM network'], why: 'IP is a datagram network. Virtual circuits carry a short circuit number and follow a path set up in advance.' },
    { q: 'What is the difference between FDM and TDM?', a: ['FDM gives each circuit a frequency band, TDM gives each a recurring time slot', 'FDM is for packets, TDM is for circuits', 'FDM is digital, TDM is analogue', 'FDM reserves capacity, TDM does not'], why: 'Both reserve capacity. One divides the spectrum, the other divides time.' },
    { q: 'What does packet switching give up compared to a circuit?', a: ['A guaranteed rate: packets can queue and be dropped', 'The ability to carry voice', 'Support for more than one hop', 'Error detection'], why: 'No reservation means no guarantee. Congestion shows up as delay and loss.' },
  ],
  field: {
    intro: 'Watch packet switching wobble. Queues along the path make every packet take a slightly different time.',
    steps: [
      ['ping -c 10 homelab', 'Look at the <code>time=</code> values and the <code>stddev</code> at the end. On a reserved circuit they would all be the same. (Use any Tailscale device name if yours is not called homelab.)'],
      ['ping -c 10 example.com', 'More hops, more queues, more variation. Any line missing is a dropped packet.'],
    ],
  },
});

chapter({
  id: 'framing', act: 'Act I: One wire', title: 'Frame it', topic: 'Framing, flag bytes, bit stuffing',
  story: 'Zoom all the way in: two machines, one cable, a stream of bits with no gaps. The receiver has no idea where one message ends and the next begins.',
  brief: `
    <p>The link layer sends data in <b>frames</b>. The receiver has to find the edges. Three classic ways:</p>
    <ul>
      <li><b>Byte count</b>: a length field at the front. One corrupted length and the receiver is lost for good.</li>
      <li><b>Flag bytes with byte stuffing</b>: a special FLAG byte marks each end. If FLAG shows up inside the data, the sender puts an ESC byte in front of it. A real ESC in the data becomes ESC ESC.</li>
      <li><b>Flag bits with bit stuffing</b> (HDLC): the flag is <code>01111110</code>, six 1s in a row.</li>
    </ul>
    <p><b>The bit-stuffing rule.</b> Sender: whenever you have just sent <b>five 1s in a row</b>, insert a <b>0</b>, no matter what comes next. Receiver: after five 1s in a row, if the next bit is 0, delete it. If it is 1, that is a flag.</p>
    <pre>data     0 1 1 1 1 1 1 0
stuffed  0 1 1 1 1 1 [0] 1 0</pre>
    <p>After a stuffed 0 the count starts again from zero. So ten 1s in a row get two stuffed bits. The result: six 1s in a row can never appear inside a frame, so the flag is unmistakable.</p>`,
  goal: 'Six frames. As the sender, click each gap where a 0 must be stuffed. As the receiver, click each stuffed 0 that must be deleted.',
  game(el, win) {
    rounds(el, 6, (box, answer, i) => {
      let data; do data = Array.from({ length: 18 }, () => (Math.random() < 0.78 ? 1 : 0)).join(''); while (!L.stuffPoints(data).length);
      const pts = L.stuffPoints(data), sent = L.stuff(data), picked = new Set(), strip = h('div', { class: 'bits' }), cells = [];
      const sender = i % 2 === 0, want = sender ? pts : pts.map((p, k) => p + k + 1); // k earlier stuffed bits shift each later one right
      if (sender) [...data].forEach((b, k) => strip.append(h('span', { class: 'bit' }, b),
        (cells[k] = h('button', { class: 'gap', 'aria-label': `gap after bit ${k + 1}`, 'aria-pressed': 'false', onclick: e => pressed(picked, k, e.currentTarget) }, '+'))));
      else [...sent].forEach((b, k) => strip.append((cells[k] = h('button', { class: 'bit', 'aria-label': `bit ${k + 1}: ${b}`, 'aria-pressed': 'false', onclick: e => pressed(picked, k, e.currentTarget) }, b))));
      box.append(h('p', { class: 'q' }, sender ? 'Sender. Click every gap where a 0 gets stuffed.' : 'Receiver. Click every stuffed 0 to delete it.'), strip,
        h('button', { class: 'primary', onclick: () => { want.forEach(k => cells[k].classList.add('right')); answer(sameSet(picked, want), sender ? `On the wire: ${sent}` : `Original data: ${data}`); } }, 'Check'));
    }, win);
  },
  quiz: [
    { q: 'Bit-stuff the data <code>01111110</code>.', a: ['011111010', '0111111010', '01111110', '010111110'], why: 'After the fifth 1 in a row, insert a 0. The sixth 1 and the final 0 follow.' },
    { q: 'A receiver has just seen five 1s in a row. The next bit is 0. What does it do?', a: ['Deletes the 0 and carries on', 'Ends the frame', 'Reports an error', 'Keeps the 0 as data'], why: 'A 0 after five 1s is always a stuffed bit. A 1 there would mean a flag.' },
    { q: 'Why is stuffing needed at all?', a: ['So the flag pattern can never appear inside the data', 'To detect flipped bits', 'To make frames the same length', 'To compress runs of 1s'], why: 'The data must be able to contain any bit pattern without faking a frame boundary.' },
    { q: 'With byte stuffing, the data contains a FLAG byte. What does the sender transmit?', a: ['ESC then FLAG', 'FLAG then FLAG', 'Just FLAG', 'ESC then ESC'], why: 'ESC means "the next byte is data, not a control byte". A real ESC is sent as ESC ESC.' },
    { q: 'What is the worst-case overhead of bit stuffing?', a: ['One extra bit per five data bits', 'One extra bit per byte', 'It doubles the frame', 'One extra bit per frame'], why: 'Data that is all 1s gets a stuffed 0 after every five bits: 20%.' },
    { q: 'What is the weakness of framing with a byte count alone?', a: ['One corrupted count and the receiver loses every later frame boundary', 'It cannot carry binary data', 'It needs two flags per frame', 'Frames must all be the same size'], why: 'With no marker to resynchronise on, one bad length field derails everything after it.' },
  ],
  field: {
    intro: 'Frames have a maximum size, the MTU. Find yours, then hit it.',
    steps: [
      ['ifconfig | grep mtu', 'Wi-Fi and Ethernet show 1500. The <code>utun</code> interface with 1280 is Tailscale: it wraps each of your packets inside another packet, so there is less room. That is encapsulation costing real bytes.'],
      ['ping -D -s 1472 -c 2 example.com', '1472 bytes of data + 8 bytes of ping header + 20 bytes of IP header = 1500. It fits in one frame. <code>-D</code> forbids splitting it.'],
      ['ping -D -s 1473 -c 2 example.com', 'One byte more. "Message too long": it no longer fits in a frame.'],
    ],
  },
});

chapter({
  id: 'errors', act: 'Act I: One wire', title: 'Spot the flip', topic: 'Parity, Hamming codes, CRC',
  story: 'The cable runs past the microwave. Now and then a 1 arrives as a 0. You need to notice, and ideally fix it without asking again.',
  brief: `
    <p><b>Parity.</b> Add one bit so the number of 1s is even. Any odd number of flipped bits is caught. Two flips cancel out and slip through. It detects, it cannot correct.</p>
    <p><b>Hamming distance</b> is the number of bit positions in which two codewords differ. If every pair of valid codewords is at least <b>d</b> apart, the code <b>detects d − 1</b> errors and <b>corrects ⌊(d − 1) / 2⌋</b>.</p>
    <p><b>Hamming(7,4)</b> corrects any single flipped bit. Parity bits sit at positions 1, 2 and 4, data in the rest:</p>
    <pre>position   1   2   3   4   5   6   7
holds      p1  p2  d1  p4  d2  d3  d4

check 1 covers positions 1 3 5 7
check 2 covers positions 2 3 6 7
check 4 covers positions 4 5 6 7</pre>
    <p>Each check must have an even number of 1s. At the receiver, redo the three checks. <b>Add up the numbers of the checks that fail</b>: that sum is the position of the bad bit. Checks 1 and 4 fail? Bit 5 is wrong. None fail? No error. To correct single errors in m data bits you need r check bits with m + r + 1 ≤ 2<sup>r</sup>.</p>
    <p><b>CRC.</b> Sender and receiver agree on a generator G with r + 1 bits. Append r zeros to the message, divide by G using XOR instead of subtraction, and send the message followed by the r-bit remainder. The receiver divides the whole frame by G: a non-zero remainder means an error. A CRC catches every burst of r bits or fewer.</p>
    <pre>1101000   message 1101 + 3 zeros, G = 1011
1011      XOR under the leftmost 1
0110000
 1011
0011100
  1011
0001010
   1011
0000001   remainder = 001, send 1101001</pre>`,
  goal: 'Six frames off a noisy wire. For Hamming codewords, click the flipped bit. For CRC, work out the remainder.',
  game(el, win) {
    const names = ['p1', 'p2', 'd1', 'p4', 'd2', 'd3', 'd4'];
    rounds(el, 6, (box, answer, i) => {
      if (i % 2) {
        const gen = ['1011', '1101', '10011'][L.rnd(3)], msg = '1' + L.bits(4 + L.rnd(2));
        return typed(box, `Message <code>${msg}</code>, generator <code>${gen}</code>. Type the ${gen.length - 1}-bit CRC remainder.`, L.crc(msg, gen), h('pre', {}, L.crcSteps(msg, gen).join('\n')), answer);
      }
      const flip = L.rnd(8), got = [...L.hamEncode(L.bits(4))].map((b, k) => (k + 1 === flip ? 1 - b : b)).join(''), syn = L.hamSyndrome(got);
      const why = `Check 1 ${syn & 1 ? 'fails' : 'passes'}, check 2 ${syn & 2 ? 'fails' : 'passes'}, check 4 ${syn & 4 ? 'fails' : 'passes'}. ${syn ? `The failed checks add up to ${syn}, the bad position.` : 'Nothing fails, so there is no error.'}`;
      const row = h('div', { class: 'bits' });
      [...got].forEach((b, k) => row.append(h('button', { class: 'bit', 'aria-label': `position ${k + 1}, ${names[k]}, value ${b}`, onclick: () => answer(flip === k + 1, why) }, b, h('small', {}, `${k + 1} ${names[k]}`))));
      box.append(h('p', { class: 'q' }, 'A Hamming(7,4) codeword arrived with at most one flipped bit. Click the bad bit.'), row,
        h('button', { onclick: () => answer(flip === 0, why) }, 'No error'));
    }, win);
  },
  quiz: [
    { q: 'With even parity, what parity bit goes with the data <code>1011001</code>?', a: ['0', '1', 'Either works', 'It needs two parity bits'], why: 'The data already has four 1s, an even number, so the parity bit is 0.' },
    { q: 'A code has Hamming distance 5. How many errors can it detect, and how many can it correct?', a: ['Detect 4, correct 2', 'Detect 5, correct 2', 'Detect 4, correct 4', 'Detect 2, correct 1'], why: 'Detect d − 1 = 4. Correct ⌊(d − 1) / 2⌋ = 2.' },
    { q: 'Which error does a single parity bit miss?', a: ['Two flipped bits', 'One flipped bit', 'Three flipped bits', 'A flipped parity bit'], why: 'An even number of flips leaves the parity unchanged.' },
    { q: 'The CRC generator is <code>10011</code>. How many check bits are added to each frame?', a: ['4', '5', '3', '16'], why: 'A generator of r + 1 bits gives an r-bit remainder. Five bits, so r = 4.' },
    { q: 'How many check bits does a Hamming code need to correct single errors in 8 data bits?', a: ['4', '3', '8', '2'], why: 'Need m + r + 1 ≤ 2^r. With m = 8: r = 3 gives 12 > 8, r = 4 gives 13 ≤ 16.' },
    { q: 'In Hamming(7,4), checks 2 and 4 fail and check 1 passes. Which bit is wrong?', a: ['Bit 6', 'Bit 2', 'Bit 4', 'Bit 3'], why: 'Add the failed checks: 2 + 4 = 6.' },
    { q: 'The receiver divides a received frame by the CRC generator and gets a non-zero remainder. What does that mean?', a: ['The frame was damaged', 'The frame is fine', 'The generator is wrong', 'One bit can now be corrected'], why: 'A correct frame divides evenly. CRC detects errors, it does not locate them.' },
  ],
  field: {
    intro: 'Your Mac checks a checksum on every packet it receives. See how often it has caught a bad one.',
    steps: [
      ['netstat -s -p tcp | grep -i checksum', 'The count of TCP segments thrown away for a bad checksum since boot. Usually zero or tiny, because the link-layer CRC catches nearly everything first.'],
      ['netstat -s -p ip | grep -i checksum', 'Same idea one layer down, on the IP header.'],
    ],
  },
});

chapter({
  id: 'arq', act: 'Act II: The link', title: 'Lossy link', topic: 'ARQ: stop-and-wait, Go-Back-N, Selective Repeat',
  story: 'Some frames are damaged beyond repair and some never arrive at all. The link needs a way to try again without sending everything twice.',
  brief: `
    <p><b>ARQ</b> (automatic repeat request) is three ideas: the receiver sends an <b>ACK</b> for what it got, the sender starts a <b>timer</b>, and a frame whose timer runs out is <b>sent again</b>.</p>
    <p><b>Stop-and-wait</b>: send one frame, wait for its ACK. If an ACK is lost, the sender resends and the receiver gets a duplicate, so frames need a sequence number. One bit is enough (the <b>alternating bit protocol</b>). It is slow: on a link where the frame takes time T to send and the one-way delay is a × T, the link is busy only 1 / (1 + 2a) of the time.</p>
    <p><b>Sliding window</b> protocols send several frames before the first ACK comes back. The sender may have up to N unacknowledged frames outstanding: the <b>window</b>.</p>
    <table>
      <tr><th></th><th>Go-Back-N</th><th>Selective Repeat</th></tr>
      <tr><td>Receiver gets a frame out of order</td><td>Throws it away, repeats the ACK for the last in-order frame</td><td>Keeps it in a buffer, ACKs that frame</td></tr>
      <tr><td>ACKs</td><td>Cumulative: ACK n covers everything up to n</td><td>One per frame</td></tr>
      <tr><td>On timeout, sender resends</td><td>Every outstanding frame</td><td>Only the frame that timed out</td></tr>
      <tr><td>Largest window with k-bit sequence numbers</td><td>2<sup>k</sup> − 1</td><td>2<sup>k − 1</sup> (half the space)</td></tr>
    </table>
    <p>In this chapter <b>ACK n means "frame n and everything before it arrived"</b>. TCP words it differently (bonus chapter 12): its ACK number is the next byte it wants.</p>`,
  goal: 'Eight moments on a lossy link with a window of 4. Decide what the sender or receiver does next.',
  game(el, win) {
    const N = 4, kinds = L.shuffle(['gbnT', 'srT', 'gbnR', 'srR', 'ack', 'size', 'gbnT', 'ack']);
    rounds(el, kinds.length, (box, answer, i) => {
      const kind = kinds[i], base = 2 + L.rnd(3), next = base + 2 + L.rnd(3); // frames base..next-1 are sent and unacked
      const range = (a, b) => Array.from({ length: b - a }, (_, k) => a + k);
      const pickFrames = (prompt, want, why) => {
        const picked = new Set(), cells = range(0, 12).map(k => h('button', {
          class: 'bit ' + (k < base ? 'acked' : k < next ? 'sent' : k < base + N ? 'usable' : 'later'), 'aria-pressed': 'false',
          'aria-label': `frame ${k}, ${k < base ? 'acknowledged' : k < next ? 'sent, not acknowledged' : k < base + N ? 'in window, not sent' : 'outside window'}`,
          onclick: e => pressed(picked, k, e.currentTarget),
        }, k));
        box.append(h('p', { class: 'q', html: prompt }), h('div', { class: 'bits' }, cells),
          h('p', { class: 'legend' }, h('b', {}, `0 to ${base - 1}: acknowledged`), h('b', {}, `${base} to ${next - 1}: sent, waiting for ACK`), h('b', {}, `window size ${N}`)),
          h('button', { class: 'primary', onclick: () => { want.forEach(k => cells[k].classList.add('right')); answer(sameSet(picked, want), why); } }, 'Check'));
      };
      if (kind === 'gbnT') return pickFrames(`<b>Go-Back-N.</b> The timer for frame ${base} runs out. Click every frame the sender transmits again.`, range(base, next),
        `The Go-Back-N receiver threw away everything after the gap, so the sender goes back and resends all outstanding frames: ${range(base, next).join(', ')}.`);
      if (kind === 'srT') { const t = base + L.rnd(next - base); return pickFrames(`<b>Selective Repeat.</b> The timer for frame ${t} runs out. Click every frame the sender transmits again.`, [t], `Selective Repeat times each frame separately and the receiver has buffered the others. Only frame ${t} goes again.`); }
      if (kind === 'ack') { const a = base + 1 + L.rnd(next - base - 1); return pickFrames(`<b>Go-Back-N.</b> ACK ${a} arrives (cumulative). Click the frame that is now the start of the window.`, [a + 1], `ACK ${a} covers everything up to ${a}. The window slides to start at ${a + 1}, the oldest frame still unacknowledged.`); }
      if (kind === 'size') {
        const k = 2 + L.rnd(3), gbn = L.rnd(2), o = [2 ** k - 1, 2 ** (k - 1), 2 ** k, 2 ** (k - 1) - 1];
        return pickOne(box, `Sequence numbers are ${k} bits, 0 to ${2 ** k - 1}. What is the largest safe window for <b>${gbn ? 'Go-Back-N' : 'Selective Repeat'}</b>?`, gbn ? o : [o[1], o[0], o[2], o[3]],
          gbn ? `2^k − 1 = ${o[0]}. With a window of ${o[2]}, losing every ACK looks exactly like a fresh window of new frames.` : `Half the sequence space, 2^(k−1) = ${o[1]}. Any larger and the receiver's new window overlaps the old one, so a resent old frame is mistaken for a new one.`, answer);
      }
      const e = base, sit = `The receiver has delivered frames up to ${e - 1}. Frame ${e} is lost. Frame ${e + 1} arrives. What does the receiver do?`;
      if (kind === 'gbnR') return pickOne(box, `<b>Go-Back-N.</b> ${sit}`, [`Discards it and sends ACK ${e - 1} again`, `Buffers it and sends ACK ${e + 1}`, `Delivers it and sends ACK ${e + 1}`, 'Buffers it and sends nothing'],
        `A Go-Back-N receiver has a window of one. It only accepts frame ${e}, and repeats its last cumulative ACK.`, answer);
      pickOne(box, `<b>Selective Repeat.</b> ${sit}`, [`Buffers it and sends ACK ${e + 1}`, `Discards it and sends ACK ${e - 1} again`, 'Delivers it to the application right away', 'Discards it and sends nothing'],
        `It keeps frame ${e + 1} until frame ${e} fills the gap, then delivers both in order. Each frame gets its own ACK.`, answer);
    }, win);
  },
  quiz: [
    { q: 'Why does stop-and-wait need sequence numbers at all?', a: ['If an ACK is lost, the receiver must recognise the resent frame as a duplicate', 'To keep frames in order on the wire', 'To measure the round-trip time', 'So frames can be different sizes'], why: 'The sender cannot tell a lost frame from a lost ACK, so it resends. One bit tells the receiver "I already have this one".' },
    { q: 'Stop-and-wait: a frame takes 1 ms to send and the one-way propagation delay is 10 ms. What fraction of the time is the sender sending?', a: ['About 4.8%', 'About 9.1%', 'About 50%', 'About 91%'], why: 'Utilisation = 1 / (1 + 2a) with a = 10, so 1 / 21.' },
    { q: 'Go-Back-N. Frames 0 to 5 are sent, frame 2 is lost, the rest arrive. How many frames does the sender end up sending again?', a: ['4', '1', '6', '3'], why: 'The receiver discards 3, 4 and 5 as out of order. The sender resends 2, 3, 4 and 5.' },
    { q: 'Same situation. What ACKs does the Go-Back-N receiver send, in order?', a: ['ACK 0, ACK 1, ACK 1, ACK 1, ACK 1', 'ACK 0, ACK 1, ACK 3, ACK 4, ACK 5', 'ACK 0, ACK 1, then nothing', 'ACK 5 only'], why: 'Every out-of-order frame triggers a repeat of the last in-order ACK.' },
    { q: 'With 3-bit sequence numbers, what is the largest window Selective Repeat can use?', a: ['4', '7', '8', '3'], why: 'Half the sequence space: 2^3 / 2 = 4.' },
    { q: 'What does Selective Repeat cost compared to Go-Back-N?', a: ['The receiver needs buffers and the sender a timer per frame', 'It resends more frames', 'It needs larger frames', 'It cannot use sequence numbers'], why: 'It saves retransmissions at the price of more bookkeeping at both ends.' },
    { q: 'In the alternating bit protocol, the receiver is waiting for frame 1 and frame 0 arrives again. What does it do?', a: ['Discards the duplicate and ACKs frame 0 again', 'Delivers it again', 'Ignores it silently', 'Asks for frame 0'], why: 'Its earlier ACK must have been lost. Re-ACKing stops the sender resending for ever.' },
  ],
  field: {
    intro: 'TCP is a sliding-window ARQ protocol running on your Mac right now.',
    steps: [
      ['netstat -s -p tcp | grep -i -E "retransmi|duplicate ack"', 'How many segments your Mac has sent again after a timeout, and how many duplicate ACKs it has seen, since boot.'],
      ['netstat -s -p tcp | grep -i "out-of-order"', 'Segments that arrived out of order and were kept. TCP buffers them, like Selective Repeat, but ACKs cumulatively, like Go-Back-N.'],
    ],
  },
});

chapter({
  id: 'mac', act: 'Act II: The link', title: 'Party line', topic: 'Medium access: ALOHA, CSMA/CD, Ethernet, token ring, wireless',
  story: 'Ten devices now share one channel. If two talk at once, both frames are lost. Nobody is in charge.',
  brief: `
    <p>When many stations share one channel, a <b>medium access control (MAC)</b> protocol decides who talks when.</p>
    <ul>
      <li><b>Pure ALOHA</b>: send whenever you have a frame. A frame is ruined by any other frame that starts within one frame-time before or after it: a <b>vulnerable period of two frame-times</b>. Best case, only <b>1 / 2e ≈ 18%</b> of the channel carries good frames.</li>
      <li><b>Slotted ALOHA</b>: everyone may only start at the tick of a shared clock. Frames either collide completely or not at all, so the vulnerable period halves and the best case doubles to <b>1 / e ≈ 37%</b>.</li>
      <li><b>CSMA</b>: listen first, and wait if someone is talking.</li>
      <li><b>CSMA/CD</b> (classic Ethernet): also listen while you talk. On a collision, stop at once and back off. <b>Binary exponential backoff</b>: after the n-th collision in a row, wait a random number of slot times from 0 to 2<sup>n</sup> − 1.</li>
    </ul>
    <p>For collision detection to work, a sender must still be sending when the collision comes back. A slot is the worst-case round trip, 51.2 µs on 10 Mbps Ethernet, which is 512 bits: the reason Ethernet frames are at least <b>64 bytes</b>.</p>
    <p><b>Token ring</b> avoids collisions altogether: a token circulates and only its holder may send. The wait is bounded, which matters under heavy load.</p>
    <p><b>Wireless</b> cannot use collision detection. A radio cannot hear others while it transmits, and with a <b>hidden terminal</b> two stations that cannot hear each other both reach the same receiver. Wi-Fi uses <b>CSMA/CA</b>: avoid collisions with random backoff, optional RTS/CTS, and an ACK for every frame.</p>`,
  goal: 'Ten stations, one channel. Set how eagerly each one transmits. Get slotted ALOHA above 35% throughput, then pure ALOHA above 16%.',
  game(el, win) {
    const n = 10, goals = [[true, 0.35, 'Slotted ALOHA'], [false, 0.16, 'Pure ALOHA']];
    let phase = 0, runs = 0;
    (function draw() {
      const [slotted, goal, name] = goals[phase]; let p = 0.3;
      const out = h('div', { class: 'sim' }), label = h('output', {}, '0.30');
      const run = () => {
        runs++;
        const r = L.aloha({ n, p, slotted });
        const ok = r.throughput >= goal, last = phase === goals.length - 1;
        out.replaceChildren(
          h('div', { class: 'ticks', role: 'img', 'aria-label': 'Channel over time' }, r.busy.slice(0, 50 * r.K).map(b => h('i', { class: b > 1 ? 'bad' : b ? 'ok' : '' }))),
          h('p', {}, `Throughput ${(r.throughput * 100).toFixed(1)}%. Goal ${goal * 100}%. Green is one station sending, red is a collision, dark is silence.`),
          ...(ok ? [
            h('p', {}, slotted ? 'Best is p = 1/N: on average exactly one station wants each slot. Higher and they collide, lower and slots sit empty.' : 'Pure ALOHA peaks at half the load and half the throughput of slotted, because a frame can be hit by anything starting in a window twice as long.'),
            h('button', { class: 'primary', onclick: () => (last ? win(Math.max(PASS, 1 - 0.04 * Math.max(0, runs - 6))) : (phase++, draw())) }, last ? 'Finish' : 'Next: pure ALOHA'),
          ] : []));
      };
      el.replaceChildren(h('p', { class: 'q' }, `${name}, ${n} stations. p is the chance that an idle station starts a frame in each frame-time.`),
        h('label', {}, 'p ', h('input', { type: 'range', min: 0.01, max: 0.6, step: 0.01, value: p, oninput: e => { p = +e.target.value; label.textContent = p.toFixed(2); } }), label),
        h('div', { class: 'opts' }, h('button', { class: 'primary', onclick: run }, 'Run the channel')), out);
    })();
  },
  quiz: [
    { q: 'What is the best possible throughput of slotted ALOHA?', a: ['About 37%', 'About 18%', 'About 50%', 'About 82%'], why: '1/e, reached when the offered load is one frame per slot.' },
    { q: 'Why is pure ALOHA\'s best throughput only half of slotted ALOHA\'s?', a: ['Its vulnerable period is two frame-times, not one', 'Its frames are twice as long', 'It has no ACKs', 'It uses half the bandwidth'], why: 'Without slots, a frame can collide with one that started earlier or one that starts later.' },
    { q: 'CSMA/CD: a station has just had its third collision in a row. It waits a random number of slot times from what range?', a: ['0 to 7', '0 to 3', '0 to 8', '1 to 3'], why: 'After the n-th collision the range is 0 to 2^n − 1. For n = 3 that is 0 to 7.' },
    { q: 'Why does classic Ethernet have a minimum frame size of 64 bytes?', a: ['So the sender is still sending when a collision from the far end gets back', 'So the CRC has enough bits to work', 'To give slow receivers time to wake', 'To keep the header aligned'], why: '64 bytes = 512 bits = 51.2 µs at 10 Mbps, the worst-case round trip on the cable.' },
    { q: 'A and C both want to send to B. A and C are out of range of each other. What is this called, and what goes wrong?', a: ['Hidden terminal: both sense an idle channel and collide at B', 'Exposed terminal: both wait for ever', 'Capture effect: B hears only A', 'Token loss: neither may send'], why: 'Carrier sensing fails because the carrier you need to sense is out of your range. RTS/CTS lets B announce who may send.' },
    { q: 'What does a token ring guarantee that CSMA/CD cannot?', a: ['A bounded wait before you may send, even under heavy load', 'Higher speed when the network is idle', 'That no station ever fails', 'That frames need no addresses'], why: 'Each station holds the token for a limited time, so the worst-case wait is known. CSMA/CD only gives probabilities.' },
    { q: 'Why does Wi-Fi use CSMA/CA and not CSMA/CD?', a: ['A radio cannot hear a collision while it is transmitting', 'Wireless frames are too short', 'Collisions cannot happen on radio', 'CSMA/CD is patented'], why: 'Its own signal drowns out everything else, so it avoids collisions and relies on ACKs to find out.' },
  ],
  field: {
    intro: 'Meet the other stations on your own shared medium.',
    steps: [
      ['arp -a', 'Every device your Mac has talked to on the local network, with its MAC address. These are your link-layer neighbours. Spot your router.'],
      ['Hold Option and click the Wi-Fi icon in the menu bar', 'Channel, transmit rate, signal (RSSI) and noise. A crowded channel means more backoff and a lower real rate than the number shown.'],
    ],
  },
});
