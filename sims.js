// Pure simulations behind the 3D zones. No DOM and no three.js in here; checked by test.js.
const S = {
  // ---- The Cable: stations on one wire, signals travel at speed v ----------------
  // A transmission is { x, t0, t1 }: sent from position x, starting at t0, ending at t1.
  present: (tx, x, t, v) => { const d = Math.abs(x - tx.x) / v; return t >= tx.t0 + d && t <= tx.t1 + d; },
  // do two transmissions overlap in time at point x?
  clash: (a, b, x, v) => { const da = Math.abs(x - a.x) / v, db = Math.abs(x - b.x) / v; return a.t0 + da < b.t1 + db && b.t0 + db < a.t1 + da; },
  // a frame is ruined if it overlaps another one at any station
  collided: (tx, all, xs, v) => all.some(o => o !== tx && xs.some(x => S.clash(tx, o, x, v))),
  // when does sender a first hear b at its own position while still sending? null = never (collision goes undetected)
  hears: (a, b, v) => { const d = Math.abs(a.x - b.x) / v, t = Math.max(a.t0, b.t0 + d); return t <= Math.min(a.t1, b.t1 + d) ? t : null; },

  // ---- The Gap: sliding-window ARQ. mode is 'saw', 'gbn' or 'sr' -------------------
  arq: (mode, N, total) => ({ mode, N: mode === 'saw' ? 1 : N, total, base: 0, st: new Array(total).fill('ready'), next: 0, buf: new Set(), launches: 0 }),
  arqCanSend: (q, k) => k >= q.base && k < Math.min(q.total, q.base + q.N) && q.st[k] === 'ready',
  arqSend(q, k) { if (!S.arqCanSend(q, k)) return false; q.st[k] = 'flying'; q.launches++; return true; },
  arqArrive(q, k) { // frame k reaches the receiver. Returns what it does and which ACK it sends (-1 = none yet).
    if (q.mode === 'sr') {
      if (k < q.next || q.buf.has(k)) return { ack: k, what: 'duplicate' };
      q.buf.add(k);
      const was = q.next;
      while (q.buf.has(q.next)) q.buf.delete(q.next++);
      return { ack: k, what: q.next > was ? 'delivered' : 'buffered' };
    }
    if (k === q.next) { q.next++; return { ack: k, what: 'delivered' }; }
    return { ack: q.next - 1, what: k < q.next ? 'duplicate' : 'discarded' };
  },
  arqAck(q, a) { // ACK a reaches the sender
    if (a < 0) return;
    if (q.mode === 'sr') { q.st[a] = 'acked'; while (q.st[q.base] === 'acked') q.base++; }
    else { for (let i = q.base; i <= a; i++) q.st[i] = 'acked'; q.base = Math.max(q.base, a + 1); }
  },
  arqTimeout(q, k) { // the timer for frame k ran out. Returns the frames that must be launched again.
    const back = q.mode === 'sr' ? [k] : Array.from({ length: q.N }, (_, i) => q.base + i);
    return back.filter(i => i < q.total && q.st[i] === 'flying').map(i => ((q.st[i] = 'ready'), i));
  },

  // ---- The Scope: line coding as two half-cells per bit, 1 = high -----------------------
  nrz: bits => [...bits].flatMap(b => [+b, +b]),
  manchester: bits => [...bits].flatMap(b => (b === '1' ? [1, 0] : [0, 1])), // Tanenbaum: 1 is high then low. IEEE 802.3 draws it the other way up.
  // bits a receiver counts in a run of n identical bits when its clock is off by `drift` (-0.07 = 7% slow)
  drift: (n, drift) => Math.round(n * (1 + drift)),

  // ---- The Framer: the receiver's side of bit stuffing --------------------------------
  unstuff: s => s.replace(/111110/g, '11111'),

  // ---- Rush Hour: TCP Reno's window, one step per round trip. ev is 'ack' (a clean round), 'dup' (triple duplicate ACK) or 'timeout'
  reno(s, ev) {
    const half = Math.max(2, Math.floor(s.cwnd / 2));
    if (ev === 'ack') return { ...s, cwnd: s.cwnd < s.ssthresh ? Math.min(s.cwnd * 2, s.ssthresh) : s.cwnd + 1 }; // slow start doubles, then +1
    return { ssthresh: half, cwnd: ev === 'dup' ? half : 1 };
  },

  // ---- The Directory: iterative DNS. Zones are '' (root), 'edu', 'auburn.edu' ...
  dnsZones: name => name.split('.').map((_, i, a) => a.slice(i + 1).join('.')).reverse(), // 'www.auburn.edu' -> ['', 'edu', 'auburn.edu']
  dnsNext: (name, known) => S.dnsZones(name).reverse().find(z => z === '' || known.has(z)),   // the closest zone whose server you know
  dnsAsk(zone, name) { const zs = S.dnsZones(name), i = zs.indexOf(zone); return i === zs.length - 1 ? { answer: true } : { refer: zs[i + 1] }; },

  // ---- The Descent: how many layers each device unwraps
  climb: { hub: 1, switch: 2, router: 3, host: 5 },
  // ---- The Block: the longest prefix whose block still holds that many hosts, plus the network and broadcast addresses
  fit: hosts => 32 - Math.ceil(Math.log2(hosts + 2)),
  // ---- The Handshake: the sequence number after a segment. SYN and FIN each use up one number
  tcpNext: (seq, len, flag) => seq + len + (flag ? 1 : 0),

  // ---- The Socket Room: what one call does, given what has happened so far.
  // Returns { err } (an exception), { block } (the call would wait, nothing changes) or { ok: code }. st starts as {}
  sock(st, call) {
    const noConn = !st.conn && { err: 'The server has no connection socket yet. It must accept() first: nobody reads or writes on the listening socket.' };
    const noSock = !st.cOpen && { err: 'The client has no socket yet.' };
    const step = (bad, set, ok) => bad || (Object.assign(st, set), { ok });
    switch (call) {
      case 'sListen': return step(st.listening && { err: 'BindException: Address already in use. Port 8080 already has a listener.' }, { listening: true }, 'listen');
      case 'cConnect':
        if (st.cOpen) return { err: 'This client already has its connection.' };
        if (!st.listening) return { err: 'ConnectException: Connection refused. Nothing is listening on port 8080.' };
        return st.waiting ? step(null, { cOpen: true, waiting: false, conn: true }, 'woke') : step(null, { cOpen: true, queued: true }, 'queued');
      case 'sAccept':
        if (!st.listening) return { err: 'There is no ServerSocket to accept on yet.' };
        if (st.conn) return { block: 'accept() would block: no second client is waiting.' };
        if (!st.queued) { st.waiting = true; return { block: 'accept() blocks. The server sleeps on this line until a client connects.' }; }
        return step(null, { queued: false, conn: true }, 'accept');
      case 'cWrite': return step(noSock || (st.req && { block: 'The request has already been sent.' }), { req: 1 }, 'req');
      case 'sRead': return step(noConn || (!st.req && { block: 'read() blocks: no bytes have arrived yet.' }) || (st.req > 1 && { block: 'read() blocks: the request has been read and nothing more has arrived.' }), { req: 2 }, 'read');
      case 'sWrite': return step(noConn || (!(st.req > 1) && { block: 'The server has not read the request yet, so it has nothing to answer.' }) || (st.rep && { block: 'The reply has already been sent.' }), { rep: 1 }, 'rep');
      case 'cRead': return step(noSock || (!st.rep && { block: 'read() blocks: the reply has not been sent yet. If the server is also waiting in read(), that is a deadlock.' }) || (st.rep > 1 && { block: 'read() blocks: nothing more is coming.' }), { rep: 2 }, 'got');
      case 'cClose': return step(noSock || (!(st.rep > 1) && { block: 'Closing now would throw the reply away. Read it first.' }) || (st.cClosed && { block: 'Already closed.' }), { cClosed: true }, 'cclose');
      case 'sClose': return step(noConn || (!st.rep && { block: 'The client is still waiting for its reply.' }) || (st.sClosed && { block: 'Already closed.' }), { sClosed: true }, 'sclose');
    }
  },
  // the same for UDP: no connection, no accept, and a datagram sent to a port nobody owns is lost without a word
  udp(st, call) {
    const step = (bad, set, ok) => bad || (Object.assign(st, set), { ok });
    switch (call) {
      case 'uBind': return step(st.bound && { err: 'BindException: Address already in use.' }, { bound: true }, 'bind');
      case 'uSock': return step(st.cSock && { err: 'The client already has a socket.' }, { cSock: true }, 'sock');
      case 'uSend': return !st.cSock ? { err: 'The client has no socket to send from.' } : !st.bound ? { lost: true } : step(st.sent && { block: 'The datagram has already been sent.' }, { sent: true }, 'send');
      case 'uRecv': return step((!st.bound && { err: 'The server has no socket yet.' }) || (!st.sent && { block: 'receive() blocks until a datagram arrives.' }) || (st.got && { block: 'receive() blocks: nothing more has arrived.' }), { got: true }, 'recv');
      case 'uReply': return step((!st.got && { block: 'Reply to whom? The server learns the client\'s address and port from the datagram it receives.' }) || (st.rep && { block: 'The reply has already been sent.' }), { rep: 1 }, 'reply');
      case 'uGet': return step((!st.cSock && { err: 'The client has no socket yet.' }) || (!st.rep && { block: 'receive() blocks until the reply arrives.' }) || (st.rep > 1 && { block: 'receive() blocks: nothing more is coming.' }), { rep: 2 }, 'get');
    }
  },
};
if (typeof module !== 'undefined') module.exports = S;
