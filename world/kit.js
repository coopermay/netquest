// Shared 3D building blocks. A world is a plain object (see world()); the kit adds things to it.
import * as THREE from 'three';

export const C = { teal: 0x4fd1c5, green: 0x5bd68a, red: 0xff5d52, gold: 0xf2c14e, blue: 0x5aa9ff, violet: 0xb48cff, dim: 0x24303d, dark: 0x0d131b };
export const hex = c => '#' + c.toString(16).padStart(6, '0');
export const glow = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });
// Solid surfaces are unlit, with the light baked into vertex colours by lit(). A lit shader on every pixel
// was the biggest single cost on integrated graphics (about 8 ms of a 19 ms frame in the Homelab).
export const solid = (color, o = {}) => new THREE.MeshBasicMaterial({ color, vertexColors: true, ...o });
const SKY = new THREE.Color(0xa8c8ff).multiplyScalar(0.45), GROUND = new THREE.Color(0x0c1118).multiplyScalar(0.45), tmp = new THREE.Color();
// sky above, dark below: the same look a hemisphere light gave, worked out once per vertex from its normal
export function lit(geo) {
  const n = geo.attributes.normal, c = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) tmp.lerpColors(GROUND, SKY, n.getY(i) * 0.5 + 0.5).toArray(c, i * 3);
  return geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
}
export function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(lit(new THREE.BoxGeometry(w, h, d)), mat);
  m.position.set(x, y, z);
  return m;
}

// Text on a plane (or a sprite that always faces you). size = world height of one line. Call .setText to change it.
export function text(str, { size = 0.4, color = '#dbe4ee', bg = 'rgba(5,8,12,.82)', billboard = false } = {}) {
  const cv = document.createElement('canvas'), ctx = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv), F = 44, LH = F * 1.25, pad = 14;
  tex.colorSpace = THREE.SRGBColorSpace;
  const obj = billboard ? new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }))
    : new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }));
  const font = `600 ${F}px ui-monospace, Menlo, monospace`;
  obj.setText = s => {
    if (s === obj.str) return;
    obj.str = s;
    const lines = String(s).split('\n');
    ctx.font = font;
    cv.width = Math.ceil(Math.max(...lines.map(l => ctx.measureText(l).width))) + pad * 2;
    cv.height = Math.ceil(lines.length * LH) + pad * 2;
    ctx.font = font; ctx.textBaseline = 'top'; // resizing a canvas resets its state
    ctx.fillStyle = bg; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = color;
    lines.forEach((l, i) => ctx.fillText(l, pad, pad + i * LH + 4));
    tex.dispose(); tex.needsUpdate = true; // the canvas changed size, so the GPU copy must be rebuilt
    obj.scale.set(size * cv.width / LH, size * cv.height / LH, 1);
  };
  obj.setText(str);
  return obj;
}

export const world = (name, sub, o) => ({ name, sub, group: new THREE.Group(), things: [], colliders: [], ticks: [], refresh: [], speed: 5, fog: 0.02, ...o });

// Something you can look at and use. prompt may be a string or a function returning one.
export function thing(W, obj, prompt, use, range = 5) {
  const t = { obj, prompt, use, range };
  obj.userData.thing = t;
  W.things.push(t);
  if (!obj.parent) W.group.add(obj);
  return t;
}

// A screen that opens one of the chapter games
export function terminal(W, G, id, x, y, z, ry = 0) {
  const c = chapters.find(c => c.id === id), n = String(chapters.indexOf(c) + 1).padStart(2, '0'), g = new THREE.Group();
  g.position.set(x, y, z); g.rotation.y = ry;
  const scr = text('', { size: 0.19, color: hex(C.teal) });
  scr.position.set(0, 1.75, 0.08);
  g.add(box(2.1, 1.3, 0.12, solid(0x121a24), 0, 1.75, 0), box(0.16, 1.1, 0.16, solid(0x1c2633), 0, 0.55, 0), box(0.9, 0.08, 0.6, solid(0x1c2633), 0, 0.04, 0), scr);
  const draw = () => { const st = KINDS.filter(k => prog(id)[k] >= PASS).length; scr.setText(`${n}  ${c.title.toUpperCase()}\n${'★'.repeat(st)}${'☆'.repeat(3 - st)}`); };
  draw(); W.refresh.push(draw);
  W.colliders.push([x - 0.7, x + 0.7, z - 0.7, z + 0.7, y - 1, y + 3]);
  thing(W, g, `E   open terminal: ${c.title}`, () => G.chapter(id));
}

export function portal(W, G, to, label, color, x, y, z, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, y + 2.3, z); g.rotation.y = ry;
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.8, 40), glow(color, { transparent: true, opacity: 0.18, side: THREE.DoubleSide }));
  const tag = text(label, { size: 0.32, color: hex(color), billboard: true });
  tag.position.y = 2.9;
  g.add(new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.1, 12, 48), glow(color)), disc, tag);
  W.ticks.push((dt, t) => { disc.material.opacity = 0.16 + 0.08 * Math.sin(t * 2); });
  thing(W, g, `E   travel to ${label.split('\n')[0]}`, () => G.go(to), 6);
}

// A hidden collectible that unlocks a history card
export function shard(W, G, id, x, y, z) {
  if (save._shards.includes(id)) return;
  const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.26), glow(C.gold));
  m.position.set(x, y, z);
  W.ticks.push((dt, t) => { m.rotation.y = t * 2; m.position.y = y + Math.sin(t * 2 + x) * 0.08; });
  const th = thing(W, m, 'E   pick up data shard', () => { th.off = true; m.visible = false; G.collect(id); }, 4.5);
}

// A pedestal that starts a zone
export function kiosk(W, G, label, color, x, y, z, prompt, use) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const tag = text(label, { size: 0.3, color: hex(color), billboard: true });
  tag.position.y = 2.5;
  g.add(box(0.8, 1.1, 0.8, solid(0x18212c), 0, 0.55, 0), box(0.9, 0.08, 0.9, glow(color), 0, 1.14, 0), tag);
  W.colliders.push([x - 0.6, x + 0.6, z - 0.6, z + 0.6, y - 1, y + 3]);
  W.ticks.push(() => { g.visible = !G.lock; }); // pedestals step out of the way while a zone has you
  return thing(W, g, prompt, use);
}

// A multiple-choice question as a DOM node, for use inside a card
export function ask(prompt, opts, correct, why) {
  const boxEl = h('div', {}), fb = h('p', { class: 'fb', role: 'status' });
  mcq(boxEl, prompt, opts, correct, why, (ok, w) => {
    boxEl.querySelectorAll('button').forEach(b => (b.disabled = true));
    fb.className = 'fb ' + (ok ? 'good' : 'bad');
    fb.append(h('strong', {}, ok ? 'Correct. ' : 'Not quite. '), w);
  });
  boxEl.append(fb);
  return boxEl;
}

// A staged lesson in its own arena, out in the dark beyond the world. o = {
//   id, title, label, color, at: [x, y, z] of its pedestal, origin: [x, y, z] of the arena,
//   view: [x, y, z, yaw, pitch] inside the arena (or a function of the stage number),
//   stages: [{ name, intro, setup(z), run(z) }], tick(dt, z), key(code, z), hud(z), keys: html, outro: html,
//   auto(z): plays one correct move, for the scripted play-test }
// Leave view out for a zone that happens in the world itself.
// setup builds the stage; run is an optional async script for it. Everything is paused while a card or question is up.
// z.arena: the group to build in. z.n: stage. z.t: seconds into it. z.temp(obj): add something that goes when the stage does (or on z.wipe()).
// z.fly(obj, [x, y, z], seconds, arc) and z.wait(seconds) return promises. z.quiz(question, [right, ...wrong], why) asks on the HUD.
// z.win(html) ends the stage. After the player leaves, promises from that visit never resolve, so a script simply stops.
export function zone(W, G, o) {
  const z = { on: false, busy: false, n: 0, t: 0, arena: new THREE.Group(), flights: [], waits: [], temps: [], id: o.id, auto: () => { if (z.on && !z.busy) o.auto?.(z); } };
  z.arena.position.set(...o.origin); z.arena.visible = false; W.group.add(z.arena); (W.zones ||= []).push(z);
  // one-off objects give their GPU memory back, or every replay of a zone would leak its labels and lines
  z.wipe = () => { z.temps.forEach(m => { m.removeFromParent(); m.traverse(o => { if (!o.isSprite) o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); }); z.temps = []; };
  const clear = () => { z.wipe(); z.flights = []; z.waits = []; G.unchoose(); };
  z.temp = m => { z.arena.add(m); z.temps.push(m); return m; };
  z.fly = (m, to, dur, arc = 0) => new Promise(done => z.flights.push({ m, from: m.position.toArray(), to, dur, arc, done, t: 0 }));
  z.wait = s => new Promise(done => z.waits.push({ s, done }));
  z.quiz = async (q, [right, ...wrong], why) => {
    const opts = L.shuffle([right, ...wrong]);
    z.busy = true;
    const ok = opts[await G.choose(q, opts, opts.indexOf(right), why)] === right;
    z.busy = false;
    return ok;
  };
  z.pick = async (q, opts) => { z.busy = true; const i = await G.choose(q, opts); z.busy = false; return i; };
  z.begin = async n => {
    clear(); Object.assign(z, { n, t: 0, busy: true, won: false });
    const v = typeof o.view === 'function' ? o.view(n, z) : o.view;
    if (v) Object.assign(G.p, { x: o.origin[0] + v[0], y: o.origin[1] + v[1], z: o.origin[2] + v[2], yaw: v[3], pitch: v[4] || 0 });
    // a scene seen from above has empty sky at the top of the window: slide the picture up, clear of the question box
    if (v) G.camera.setViewOffset(innerWidth, innerHeight, 0, v[4] < -0.1 ? innerHeight * 0.1 : 0, innerWidth, innerHeight);
    o.stages[n].setup?.(z);
    await G.card(`${o.title} ${n + 1}/${o.stages.length} · ${o.stages[n].name}`, o.stages[n].intro, 'Start');
    z.busy = false; o.stages[n].run?.(z);
  };
  z.win = async html => {
    if (!z.on || z.won) return;
    z.won = z.busy = true;
    if (z.n < o.stages.length - 1) { if (html) await G.card(`${o.stages[z.n].name}: done`, html); return z.begin(z.n + 1); }
    G.done(o.id); mark();
    await G.card(`${o.title}: complete`, (html || '') + o.outro);
    z.leave();
  };
  z.leave = () => {
    if (!z.on) return;
    clear(); z.on = z.busy = false; G.lock = false; G.zone(null);
    z.arena.visible = false; z.rest.forEach(c => (c.visible = true)); G.camera.clearViewOffset();
    Object.assign(G.p, z.back);
  };
  z.stand = kiosk(W, G, o.label, o.color || C.gold, ...o.at, `E   start: ${o.title}`, () => {
    z.back = { ...G.p }; z.on = true; G.lock = true;
    z.rest = o.view ? W.group.children.filter(c => c.visible) : []; // in an arena, the rest of the world is not drawn at all
    z.rest.forEach(c => (c.visible = false)); z.arena.visible = true;
    z.begin(0);
  });
  const mark = () => z.stand.obj.children[2].setText((save._zones[o.id] ? '✓ ' : '') + o.label); // a finished zone's pedestal says so
  mark(); W.refresh.push(mark);
  const key = W.key, leave = W.leave;
  W.key = c => { key?.(c); if (!z.on) return; if (c === 'KeyQ') z.leave(); else if (!z.busy) o.key?.(c, z); };
  W.leave = () => { leave?.(); z.leave(); };
  W.ticks.push(dt => {
    if (!z.on || z.busy) return;
    z.t += dt;
    for (const f of z.flights) {
      f.t += dt;
      const u = Math.min(1, f.t / f.dur);
      f.m.position.set(f.from[0] + (f.to[0] - f.from[0]) * u, f.from[1] + (f.to[1] - f.from[1]) * u + Math.sin(Math.PI * u) * f.arc, f.from[2] + (f.to[2] - f.from[2]) * u);
    }
    const landed = z.flights.filter(f => f.t >= f.dur), due = z.waits.filter(w => (w.s -= dt) <= 0);
    z.flights = z.flights.filter(f => f.t < f.dur); z.waits = z.waits.filter(w => w.s > 0);
    landed.forEach(f => f.done()); due.forEach(w => w.done());
    o.tick?.(dt, z);
    if (z.on) G.zone(`<b>${o.title.toUpperCase()} ${z.n + 1}/${o.stages.length}</b><br><span class="big">${o.stages[z.n].name}</span><br>${o.hud?.(z) || ''}<br>${o.keys ? o.keys + ' · ' : ''}<kbd>Q</kbd> leave`);
  });
  return z;
}
