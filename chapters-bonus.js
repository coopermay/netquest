// Bonus: not on Auburn's 2016 topic list, but in nearly every networking course and textbook since.

chapter({
  id: 'subnets', act: 'Bonus: beyond the 2016 syllabus', title: 'Carve the block', topic: 'IPv4 addressing, CIDR, subnets, NAT, longest prefix match',
  story: 'Your homelab answers at 100.101.102.103, your laptop at 192.168.1.20, and the outside world sees neither. Addresses come in blocks, and the blocks have rules.',
  brief: `
    <p>An IPv4 address is 32 bits, written as four bytes: <code>192.168.1.77</code>. <b>CIDR</b> notation <code>192.168.1.77/26</code> says the first 26 bits name the <b>network</b> and the remaining 6 bits name the <b>host</b> on it.</p>
    <table>
      <tr><th>For a /p</th><th>How</th><th>192.168.1.77/26</th></tr>
      <tr><td>Mask</td><td>p ones, then zeros</td><td>255.255.255.192</td></tr>
      <tr><td>Block size</td><td>2<sup>32 − p</sup></td><td>64, so blocks start at .0, .64, .128, .192</td></tr>
      <tr><td>Network address</td><td>host bits all 0</td><td>192.168.1.64</td></tr>
      <tr><td>Broadcast address</td><td>host bits all 1</td><td>192.168.1.127</td></tr>
      <tr><td>Usable hosts</td><td>block size − 2</td><td>62</td></tr>
    </table>
    <p>The shortcut: find the block size, then find which multiple of it the address falls in. For a /20 the interesting byte is the third one, with block size 16: 0, 16, 32, 48...</p>
    <p><b>Private ranges</b> are never routed on the public Internet: 10.0.0.0/8, 172.16.0.0/12 and 192.168.0.0/16. Tailscale hands out addresses from 100.64.0.0/10, a block reserved for carrier NAT, which is why yours start with 100.</p>
    <p><b>NAT</b>: your router rewrites the source address and port of each outgoing packet to its own single public address, and keeps a table so replies find their way back. A whole house shares one public IP.</p>
    <p><b>Longest prefix match</b>: when several routes match a destination, the router uses the most specific one, the one with the longest prefix.</p>`,
  goal: 'Six addressing problems. Work out network addresses, broadcast addresses and host counts, and pick routes.',
  game(el, win) {
    const kinds = L.shuffle(['net', 'bcast', 'hosts', 'same', 'lpm', 'cgnat']);
    rounds(el, kinds.length, (box, answer, i) => {
      const p = [24, 25, 26, 27, 28, 20, 22, 16][L.rnd(8)], oct = [10, L.rnd(256), L.rnd(256), 1 + L.rnd(254)], ip = oct.join('.'), sn = L.subnet(ip, p);
      const kind = kinds[i], block = `Mask ${sn.mask}, block size ${sn.size}.`;
      if (kind === 'net') return typed(box, `What is the network address of <code>${ip}/${p}</code>?`, sn.network, `${block} Set the last ${32 - p} bits to 0.`, answer);
      if (kind === 'bcast') return typed(box, `What is the broadcast address of <code>${ip}/${p}</code>?`, sn.broadcast, `${block} The block starts at ${sn.network}. Set the last ${32 - p} bits to 1.`, answer);
      if (kind === 'hosts') return typed(box, `How many usable host addresses are in a <code>/${p}</code>?`, sn.hosts, `2^${32 - p} = ${sn.size}, minus the network and broadcast addresses.`, answer);
      if (kind === 'cgnat') return typed(box, 'Tailscale addresses such as <code>100.101.102.103</code> come from <code>100.64.0.0/10</code>. What is the last address in that block?', '100.127.255.255', 'A /10 leaves 22 host bits. In the second byte the block size is 64, so it runs from 100.64.0.0 to 100.127.255.255.', answer);
      if (kind === 'same') {
        const inside = L.rnd(2), other = L.int2ip(inside ? sn.net + L.rnd(sn.size) : L.rnd(2) ? sn.net + sn.size + L.rnd(sn.size) : sn.net - 1 - L.rnd(sn.size));
        return mcq(box, `Are <code>${ip}</code> and <code>${other}</code> in the same <code>/${p}</code> subnet?`, ['Yes', 'No'], inside ? 0 : 1, `The subnet runs from ${sn.network} to ${sn.broadcast}.`, answer);
      }
      const hit = L.rnd(2), third = hit ? oct[2] : (oct[2] + 1) % 256;
      pickOne(box, `A packet for <code>${ip}</code> arrives. The router has these four routes. Which one does it use?`,
        [hit ? `10.${oct[1]}.${third}.0/24` : `10.${oct[1]}.0.0/16`, hit ? `10.${oct[1]}.0.0/16` : `10.${oct[1]}.${third}.0/24`, '10.0.0.0/8', '0.0.0.0/0'],
        hit ? 'All four match. The /24 is the longest prefix, so it wins.' : `The /24 does not match: its third byte is ${third}, not ${oct[2]}. Of the three that do match, the /16 is the longest.`, answer);
    }, win);
  },
  quiz: [
    { q: 'How many usable host addresses does a /26 have?', a: ['62', '64', '26', '254'], why: '2^(32 − 26) = 64 addresses, minus the network and broadcast addresses.' },
    { q: 'What is the subnet mask for a /20?', a: ['255.255.240.0', '255.255.255.240', '255.255.224.0', '255.240.0.0'], why: 'Twenty ones: two full bytes, then 11110000 = 240.' },
    { q: 'Which of these is a private address?', a: ['172.20.1.1', '172.32.1.1', '100.20.1.1', '192.169.1.1'], why: '172.16.0.0/12 covers 172.16 to 172.31. The others just miss a private range.' },
    { q: 'A laptop at 192.168.1.20 sends a packet to a web server through a NAT router. What does the router change?', a: ['The source IP address and source port', 'The destination IP address', 'The destination port', 'Only the MAC addresses'], why: 'It swaps in its own public address and a port it picks, and remembers the mapping so the reply can be translated back.' },
    { q: 'A packet for 10.1.2.3 matches 0.0.0.0/0, 10.0.0.0/8, 10.1.0.0/16 and 10.1.2.0/24. Which route is used?', a: ['10.1.2.0/24', '0.0.0.0/0', '10.0.0.0/8', 'The first one in the table'], why: 'Longest prefix match: the most specific route wins, whatever the table order.' },
    { q: 'What is the network address of 192.168.1.77/26?', a: ['192.168.1.64', '192.168.1.0', '192.168.1.76', '192.168.1.128'], why: 'Block size 64. 77 falls in the block that starts at 64.' },
  ],
  field: {
    intro: 'Find your three addresses: local, Tailscale and public.',
    steps: [
      ['ifconfig | grep "inet "', 'Your LAN address (192.168.x or 10.x) with its netmask in hex: <code>0xffffff00</code> is 255.255.255.0, a /24. The 100.x address is Tailscale. 127.0.0.1 is the machine talking to itself.'],
      ['curl -s ifconfig.me', 'The address the rest of the Internet sees. It matches neither of the above: that is your router\'s NAT at work.'],
      ['ssh homelab curl -s ifconfig.me', 'Same public address from a different machine. One public IP, the whole house behind it.'],
    ],
  },
});

chapter({
  id: 'tcp', act: 'Bonus: beyond the 2016 syllabus', title: 'Shake hands', topic: 'TCP handshake, sequence numbers, HTTP, TLS',
  story: 'One last look at the request you started with. Before the first byte of the map crossed the network, three packets set up a connection and a handful more agreed on encryption.',
  brief: `
    <p>TCP numbers every <b>byte</b>. A segment's <b>sequence number</b> is the number of its first byte. Its <b>ACK number</b> is <b>the next byte the sender of the ACK expects</b>, which also confirms everything before it.</p>
    <p><b>Three-way handshake.</b> Each side picks a random starting number, and a SYN uses up one number as if it were a byte:</p>
    <pre>client → server   SYN        seq = x
server → client   SYN + ACK  seq = y, ack = x + 1
client → server   ACK        seq = x + 1, ack = y + 1</pre>
    <p>Then data flows. If the client sends 500 bytes starting at seq 1001, the server answers with ack = 1501. If a segment goes missing, every later segment that arrives triggers the <b>same</b> ACK again, naming the missing byte. Three duplicate ACKs make the sender resend at once (fast retransmit). Closing takes four segments: FIN, ACK, FIN, ACK.</p>
    <p><b>HTTP</b> rides on top: a request line (<code>GET /api/flights HTTP/1.1</code>), headers, and a reply with a status code. HTTP itself remembers nothing between requests. Cookies add memory. HTTP/1.1 keeps the TCP connection open for further requests.</p>
    <table>
      <tr><th>Code</th><th>Meaning</th></tr>
      <tr><td>200</td><td>OK</td></tr><tr><td>301</td><td>Moved permanently</td></tr><tr><td>304</td><td>Not modified, use your cached copy</td></tr>
      <tr><td>403</td><td>Forbidden</td></tr><tr><td>404</td><td>Not found</td></tr><tr><td>500</td><td>Server error</td></tr>
    </table>
    <p><b>TLS</b> sits between TCP and HTTP to make HTTPS. The server presents a <b>certificate</b>, signed by an authority your device trusts, proving it owns the name. The two sides agree on a session key and encrypt everything after. On your homelab, Tailscale Funnel does this part: it terminates TLS on port 8443 and passes plain HTTP to the flight tracker on 8787.</p>`,
  goal: 'Six questions: fill in the sequence and ACK numbers, and read status codes and ports.',
  game(el, win) {
    const kinds = L.shuffle(['syn', 'ack', 'data', 'dup', 'status', 'port']);
    const codes = [[200, 'OK, here is what you asked for'], [301, 'Moved permanently, use this other URL from now on'], [304, 'Not modified, use your cached copy'], [403, 'Forbidden, you are not allowed to see this'], [404, 'Not found'], [500, 'The server itself hit an error']];
    const ports = [['SSH', 22], ['DNS', 53], ['HTTP', 80], ['HTTPS', 443]];
    rounds(el, kinds.length, (box, answer, i) => {
      const x = 1000 * (1 + L.rnd(9)) + L.rnd(1000), n = 100 * (1 + L.rnd(14)), kind = kinds[i];
      if (kind === 'syn') return typed(box, `The client sends SYN with <code>seq = ${x}</code>. What ACK number does the server put in its SYN + ACK?`, x + 1, 'The SYN uses up one sequence number, so the next thing the server expects is x + 1.', answer);
      if (kind === 'ack') return typed(box, `The server's SYN + ACK has <code>seq = ${x}</code>. What ACK number is in the client's final ACK of the handshake?`, x + 1, 'Same rule in the other direction: the server\'s SYN used one number too.', answer);
      if (kind === 'data') return typed(box, `The client sends ${n} bytes starting at <code>seq = ${x}</code>. All of it arrives. What ACK number comes back?`, x + n, `The next byte expected: ${x} + ${n}.`, answer);
      if (kind === 'dup') return typed(box, `Three ${n}-byte segments are sent with seq ${x}, ${x + n} and ${x + 2 * n}. The first is lost, the other two arrive. What ACK number does the receiver send for each of those two?`, x, `It still needs byte ${x}, so it keeps asking for it. These duplicate ACKs are how the sender finds out early.`, answer);
      if (kind === 'status') { const k = L.rnd(codes.length); return mcq(box, `Which HTTP status code means: "${codes[k][1]}"?`, codes.map(c => c[0]), k, '2xx worked, 3xx look elsewhere, 4xx your request is the problem, 5xx the server is the problem.', answer); }
      const k = L.rnd(ports.length);
      mcq(box, `What is the default port for ${ports[k][0]}?`, ports.map(pt => pt[1]), k, 'SSH 22, DNS 53, HTTP 80, HTTPS 443. Ports below 1024 are reserved for well-known services.', answer);
    }, win);
  },
  quiz: [
    { q: 'How many segments does it take to open a TCP connection, and how many to close one normally?', a: ['3 to open, 4 to close', '2 to open, 2 to close', '3 to open, 3 to close', '4 to open, 3 to close'], why: 'SYN, SYN + ACK, ACK. Then each side sends its own FIN and gets its own ACK.' },
    { q: 'A TCP ACK number of 5001 means what?', a: ['Every byte up to 5000 arrived, send 5001 next', 'Segment number 5001 arrived', '5001 bytes are free in the buffer', 'Byte 5001 was lost'], why: 'TCP ACKs are cumulative and name the next byte expected.' },
    { q: 'What does a server\'s TLS certificate prove?', a: ['That this server holds the private key for the name you asked for, as vouched for by an authority you trust', 'That the server has no malware', 'That the connection is fast', 'That the client is who it claims to be'], why: 'It ties a public key to a domain name. Without it, anyone on the path could pose as the server.' },
    { q: 'HTTP is called stateless. What does that mean?', a: ['The server remembers nothing about earlier requests unless something like a cookie carries it', 'It works without TCP', 'It cannot carry binary data', 'Every request needs a new IP address'], why: 'Each request stands alone. Logins and carts are built on top with cookies or tokens.' },
    { q: 'With non-persistent HTTP, roughly how long does it take to fetch one small object from a server one RTT away?', a: ['2 RTTs plus the transfer time', '1 RTT plus the transfer time', '3 RTTs plus the transfer time', 'Just the transfer time'], why: 'One round trip for the TCP handshake, one for the request and the start of the reply. Persistent connections skip the first on later requests.' },
    { q: 'A sender gets three duplicate ACKs in a row. What does it do?', a: ['Resends the missing segment at once, without waiting for the timer', 'Closes the connection', 'Doubles its window', 'Ignores them as noise'], why: 'Fast retransmit. Duplicate ACKs mean later segments are getting through, so the path works and one segment is missing.' },
    { q: 'Where does TLS sit in the stack?', a: ['Between TCP and the application protocol', 'Below IP', 'Inside the link layer', 'Above HTTP'], why: 'It encrypts the application\'s byte stream and hands the result to TCP. In OSI terms it is roughly the presentation layer.' },
  ],
  field: {
    intro: 'Watch a handshake, a TLS setup and an HTTP exchange on your own service.',
    steps: [
      ['nc -vz example.com 443', 'A bare three-way handshake and nothing else. "succeeded" means SYN, SYN + ACK, ACK all happened.'],
      ['curl -sv https://example.com -o /dev/null 2>&1 | grep -E "Connected|SSL|subject|issuer|^[<>] "', 'In order: the TCP connection, the TLS version and cipher, whose certificate it is and who signed it, then the HTTP request (<code>&gt;</code>) and the status line and headers (<code>&lt;</code>).'],
      ['ssh homelab curl -sv http://localhost:8787/ -o /dev/null', 'The flight tracker from inside the homelab: plain HTTP, no TLS lines at all. Funnel adds the encryption on the way out through port 8443.'],
    ],
  },
});
