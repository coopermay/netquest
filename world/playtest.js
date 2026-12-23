// Play-test for the 3D world: a scripted player finishes every zone and tries every terminal, portal, lift and shard.
// Run it from the browser console on index.html:   (await import('./world/playtest.js')).run().then(console.table)
// It drives G.step() directly, so it works without rendering and does not touch your saved progress (it restores it at the end).
const $ = id => document.getElementById(id), tick = () => new Promise(r => setTimeout(r, 0));
const ZONES = { homelab: ['scope', 'framer', 'rings', 'divider', 'ring', 'air'], city: ['trunk', 'rush', 'directory'], tower: ['descent', 'blocks', 'handshake', 'sockets'] }; // zones made with zone(), by world
const P = { A: [-60, 0], B: [-20, -40], C: [-20, 40], D: [30, -40], E: [30, 40], F: [70, 0] };

export async function run(only) { // only: a list of zone ids, to test just those
  const G = window.G, out = [], keep = JSON.stringify(save), note = (name, ok, detail = '') => out.push({ name, ok: !!ok, detail });
  const things = re => G.W.things.filter(t => re.test(typeof t.prompt === 'function' ? t.prompt() : t.prompt));
  const titles = [];
  const closeCard = pick => { // answers a question on the card if there is one, then presses its button
    const c = $('card'), q = c.querySelector('.q');
    titles.push(c.querySelector('h2').textContent);
    if (q) { const b = [...c.querySelectorAll('.opts button')]; if (!b[0].disabled) { b[pick ? pick(q.textContent) : 0].click(); if (!/^Correct/.test(c.querySelector('.fb').textContent)) note('question answered wrong', false, q.textContent.slice(0, 60)); } }
    c.querySelector('.primary').click();
  };
  // steps the world until done() is true; act() plays one move whenever no card is up
  const play = async (done, act, pick, max = 6000) => {
    for (let i = 0; i < max && !done(); i++) {
      if (!$('card').hidden) { closeCard(pick); await tick(); continue; }
      if (G.choosing && G.choosing.right != null) { const c = G.choosing; c(c.right); c('go'); await tick(); continue; } // a question on the HUD
      if (G.modal) { await tick(); continue; }
      act(); G.step(0.1);
      if (i % 5 === 0) await tick();
    }
    const ok = done();
    for (let i = 0; i < 5; i++) { if (!$('card').hidden && !/Protocol/.test($('card').querySelector('th')?.textContent)) closeCard(pick); await tick(); } // closing card, if any
    return ok;
  };
  $('title').hidden = true; G.modal = null;
  save._zones = {}; save._shards = [];

  if (!only) {
  note('warm-up: every world drawn once behind the title', G.warmed > 0 && G.scene.children.length === 1, `${G.warmed} ms`);
  // --- homelab: the Cable ---
  G.go('homelab'); await tick();
  let sends = 0;
  things(/observation deck/)[0].use();
  note('cable: all 4 stages', await play(() => save._zones.cable, () => { const z = $('zone').innerText; if (/idle/.test(z) && !/on the wire|Backing off/.test(z)) { G.W.key('KeyF'); sends++; } },
    q => Math.min(+q.match(/collision number (\d+)/)[1], 4) - 1), `${sends} sends, ${G.t.toFixed(0)} s of game time`);
  note('cable: player released', !G.lock);
  note('homelab terminals', things(/open terminal/).length === 3, things(/open terminal/).map(t => t.prompt).join(' | '));

  // --- city: Courier ---
  G.go('city'); await tick();
  const arches = things(/take the road/).map(t => { const p = t.obj.position; return { t, a: Object.keys(P).sort((u, v) => Math.hypot(p.x - P[u][0], p.z - P[u][1]) - Math.hypot(p.x - P[v][0], p.z - P[v][1]))[0], b: t.prompt().slice(-1), sign: t.obj.children.find(c => c.setText) }; });
  const num = (x, re) => { const m = x.sign.str.match(re); return m ? m.slice(1).reduce((s, v) => s + +v, 0) : 1e9; };
  let hops = 0;
  things(/courier job/)[0].use();
  note('courier: all 3 stages', await play(() => save._zones.courier, () => {
    if (G.riding) return;
    const z = $('zone').innerText, at = (z.match(/At router (\w)/) || [])[1], st = +(z.match(/COURIER (\d)/) || [])[1];
    if (!at) return;
    const here = arches.filter(x => x.a === at);
    let cost = x => num(x, /link (\d+) \+ \w says (\d+)/); // what a distance-vector router adds up
    if (st === 1) { const D = L.dijkstra(arches.map(x => [x.a, x.b, num(x, /cost (\d+)/)]), 'F'); cost = x => num(x, /cost (\d+)/) + D[x.b]; }
    here.sort((x, y) => cost(x) - cost(y))[0].t.use(); hops++;
  }, () => 0), `${hops} hops`);
  note('courier: cheapest path first time on both stages', titles.filter(t => /cheapest path/.test(t)).length === 2 && !titles.some(t => /cheaper path/.test(t)));
  note('courier: TTL ran out in the loop', titles.includes('TTL expired: packet dropped'));
  note('courier: minimap hidden afterwards', $('mini').hidden);

  // --- tower: the Gap ---
  G.go('tower'); await tick();
  let table = '';
  things(/launcher/)[0].use();
  note('gap: all 3 protocols', await play(() => save._zones.gap, () => things(/launch frame/).forEach(c => { if (!c.off) c.use(); }), () => 0, 12000), '');
  await tick(); table = $('card').querySelector('table')?.innerText.replace(/\s+/g, ' ') || ''; if (!$('card').hidden) closeCard();
  note('gap: comparison table', /STOP AND WAIT.*GO-BACK-N.*SELECTIVE REPEAT/.test(table), table);
  const row = n => +(table.match(new RegExp(n + '[^/]*? (\\d+) for')) || [])[1];
  note('gap: stop-and-wait 6 launches, selective repeat 12, Go-Back-N more than that', row('STOP AND WAIT') === 6 && row('GO-BACK-N · WINDOW 4') > 12 && row('SELECTIVE REPEAT · WINDOW 4') === 12, [row('STOP AND WAIT'), row('GO-BACK-N · WINDOW 4'), row('SELECTIVE REPEAT · WINDOW 4')].join(', '));

  }
  // --- every zone built with zone(): its own auto() plays the right move ---
  for (const [w, ids] of Object.entries(ZONES)) {
    G.go(w); await tick();
    for (const id of ids) {
      if (only && !only.includes(id)) continue;
      const z = (G.W.zones || []).find(q => q.id === id);
      if (!z) { note(`${id}: exists`, false); continue; }
      z.stand.use(); await play(() => false, () => z.auto(), null, 40); G.W.key('KeyQ'); await tick(); // walk out part-way, then come back and finish
      note(`${id}: Q leaves part-way`, !G.lock && !z.on && $('card').hidden && !G.choosing && !save._zones[id]);
      const t0 = G.t; z.stand.use();
      note(`${id}: all stages`, await play(() => save._zones[id], () => z.auto(), null, 30000), `${(G.t - t0).toFixed(0)} s of game time`);
      note(`${id}: player released, world back`, !G.lock && !z.on && G.W.group.children.some(c => c.visible && c !== z.arena));
    }
  }

  if (!only) {
  // --- lifts, terminals, shards, portals, codex ---
  await tick(); G.p.y = 0; G.lock = false;
  things(/lift up to LINK/)[0].use(); await play(() => !G.riding, () => {}, null, 100);
  note('lift: arrives on the Link floor', Math.abs(G.p.y - 9) < 0.01, `y = ${G.p.y}`);
  const opened = [];
  for (const w of ['homelab', 'city', 'tower']) {
    G.go(w); await tick();
    for (const t of things(/open terminal/)) { t.use(); if (!$('panel').hidden && $('app').children.length) opened.push(t.prompt.slice(20)); $('closePanel').click(); if (G.modal) note('terminal did not close', false, t.prompt); }
    for (const s of things(/data shard/)) { s.use(); await tick(); closeCard(); await tick(); }
    note(`${w}: 4 shards`, things(/data shard/).length === 4);
    note(`${w}: 2 portals`, things(/travel to/).length === 2, things(/travel to/).map(t => t.prompt.slice(4)).join(' | '));
  }
  note('all 12 chapters open from a terminal', new Set(opened).size === 12, `${opened.length} terminals: ${opened.join(', ')}`);
  note('all 12 shards collected', new Set(save._shards).size === 12, save._shards.join(' '));
  things(/travel to THE CITY/)[0].use(); await tick();
  note('portal travels', G.W.name === 'THE CITY', G.W.name);
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC' })); await tick();
  note('codex opens', !$('card').hidden && /shard/i.test($('card').innerText), $('card').innerText.slice(0, 80).replace(/\n/g, ' '));
  note('status line', /zones (\d+)\/\d+/.exec($('where').innerText)?.[1] == 3 + Object.values(ZONES).flat().length && /12\/12/.test($('where').innerText), $('where').innerText.replace(/\n/g, ' · '));
  $('card').querySelector('.primary')?.click();

  }
  Object.keys(save).forEach(k => delete save[k]); Object.assign(save, JSON.parse(keep)); persist(); // put the real progress back
  G.go(save._world || 'homelab'); G.status();
  return out; // reload the page afterwards: shards picked up by the test stay hidden until you do
}
