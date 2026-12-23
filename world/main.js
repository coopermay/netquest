// The 3D shell: renderer, first-person movement, looking at things and using them, HUD, cards, world switching.
// Worlds live in homelab.js, city.js and tower.js; each exports build(G) and returns a world object (see kit.js).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { LORE } from './lore.js';
import * as homelab from './homelab.js';
import * as city from './city.js';
import * as tower from './tower.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const builders = { homelab, city, tower }, built = {};
const ZONES = { // id: [name, world], in course order
  scope: ['The Scope', 'homelab'], framer: ['The Framer', 'homelab'], rings: ['The Parity Rings', 'homelab'], divider: ['The Divider', 'homelab'], cable: ['The Cable', 'homelab'], ring: ['The Token Ring', 'homelab'], air: ['The Airspace', 'homelab'],
  trunk: ['The Trunk', 'city'], courier: ['Courier', 'city'], rush: ['Rush Hour', 'city'], directory: ['The Directory', 'city'],
  descent: ['The Descent', 'tower'], blocks: ['The Block', 'tower'], gap: ['The Gap', 'tower'], handshake: ['The Handshake', 'tower'], sockets: ['The Socket Room', 'tower'],
};
save._shards ||= []; save._zones ||= {};

const canvas = $('gl');
// Graphics budget, measured on Intel UHD 630: no anti-aliasing (the glow pass discarded it anyway), unlit materials
// (see kit.js), glow at half size, and a resolution that follows the frame rate (see the loop at the bottom).
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const MAXR = Math.min(devicePixelRatio, 1.5), gfx = (save._gfx ||= { ratio: 1, bloom: true });
let ratio = Math.min(gfx.ratio, MAXR), cap = MAXR;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x04070b);
scene.fog = new THREE.FogExp2(0x04070b, 0.02);
const camera = new THREE.PerspectiveCamera(72, 1, 0.1, 500);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.45, 0.45, 0.62);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());
let still = 0; // frames drawn since a card or panel opened
function resize() {
  still = 0;
  renderer.setPixelRatio(ratio); composer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, innerHeight, false); composer.setSize(innerWidth, innerHeight);
  bloomPass.setSize(innerWidth * ratio / 2, innerHeight * ratio / 2); // blur a quarter of the pixels: looks the same, costs far less
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

const G = (window.G = {
  p: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, // feet position and view angles. yaw 0 looks down -z.
  keys: {}, t: 0, W: null, focus: null, lock: false, modal: 'title', riding: null, camera, scene, renderer, composer, bloom: gfx.bloom,
});

const lockMouse = () => { try { canvas.requestPointerLock()?.catch?.(() => {}); } catch {} };
const freeMouse = () => document.pointerLockElement && document.exitPointerLock();

// ---- HUD -----------------------------------------------------------------------
let toastTimer;
G.toast = (msg, kind = '') => { const el = $('toast'); el.textContent = msg; el.className = 'on ' + kind; clearTimeout(toastTimer); toastTimer = setTimeout(() => (el.className = ''), 5200); };
let zoneHtml = null;
G.zone = html => { if (html === zoneHtml) return; zoneHtml = html; $('zone').hidden = !html; if (html) $('zone').innerHTML = html; };
G.status = () => {
  const stars = chapters.reduce((n, c) => n + KINDS.filter(k => prog(c.id)[k] >= PASS).length, 0), zones = Object.keys(ZONES).filter(z => save._zones[z]).length;
  $('where').innerHTML = `${G.W.name}<small>${G.W.sub}</small><small>zones ${zones}/${Object.keys(ZONES).length} · ★ ${stars}/${chapters.length * 3} · ◆ ${save._shards.length}/${Object.keys(LORE).length}</small>`;
};
// A modal card. body is an html string or a DOM node. Resolves when closed. The world is paused while it is up.
G.card = (title, body, btn = 'Continue') => new Promise(res => {
  freeMouse(); G.modal = 'card'; G.keys = {}; still = 0;
  const ok = h('button', { class: 'primary', onclick: () => { $('card').hidden = true; G.modal = null; lockMouse(); res(); } }, btn);
  $('card').firstElementChild.replaceChildren(h('h2', {}, title), typeof body === 'string' ? h('div', { html: body }) : body, h('div', {}, ok));
  $('card').hidden = false; ok.focus();
});
// A question answered without leaving the world: options on the HUD, picked with the number keys.
// With right and why given it marks the answer, explains it and waits for Space. Resolves to the index picked.
G.choose = (q, opts, right, why) => new Promise(res => {
  const el = $('choice'), btns = opts.map((o, i) => h('button', { onclick: () => pick(i) }, h('kbd', {}, String(i + 1)), ' ', String(o)));
  let picked = -1;
  const pick = i => {
    if (picked >= 0) { if (i === 'go') { G.unchoose(); res(picked); } return; }
    if (opts[i] == null) return;
    picked = i;
    if (why == null) { G.unchoose(); return res(i); }
    btns[right].classList.add('right'); if (i !== right) btns[i].classList.add('wrong');
    el.append(h('p', { class: 'fb ' + (i === right ? 'good' : 'bad') }, h('strong', {}, i === right ? 'Correct. ' : 'Not quite. '), h('span', { html: why })),
      h('button', { class: 'primary', onclick: () => pick('go') }, 'Continue (Space)'));
  };
  pick.right = right;
  el.replaceChildren(h('p', { class: 'q', html: q }), h('div', { class: 'opts' }, btns));
  el.hidden = false; G.choosing = pick; $('toast').className = ''; // the question sits where toasts go
});
G.unchoose = () => { $('choice').hidden = true; G.choosing = null; };
G.fit = w => w / 2 / (Math.tan(36 * Math.PI / 180) * camera.aspect); // how far back to stand for a scene w wide to fit the window
// Camera for a flat scene that faces the player: x0..x1 wide, y0..y1 tall, at the arena's z = 0. The scene lands in the
// part of the window the HUD leaves free: above the question box, and either beside the lesson panel or under it,
// whichever lets the scene be bigger.
G.frame = (x0, x1, y0, y1) => {
  const t = Math.tan(36 * Math.PI / 180), a = camera.aspect, R = 0.97, B = -0.36; // screen units run from -1 to 1
  const fitIn = (L, T) => { const d = Math.max((x1 - x0) / ((R - L) * t * a), (y1 - y0) / ((T - B) * t)); return [(x0 + x1) / 2 - (L + R) / 2 * d * t * a, Math.max(0.5, (y0 + y1) / 2 - (T + B) / 2 * d * t) - 1.7, d, 0, 0]; };
  const beside = fitIn(800 / innerWidth - 1, 0.94), under = fitIn(-0.97, 1 - 500 / innerHeight);
  return beside[2] < under[2] ? beside : under;
};
G.done = zone => { save._zones[zone] = 1; persist(); G.status(); };
G.collect = id => { save._shards.push(id); persist(); G.status(); G.card('◆ ' + LORE[id][0], `<p>${LORE[id][1]}</p><p class="small">Data shard ${save._shards.length} of ${Object.keys(LORE).length}.</p>`); };

// ---- chapter terminals: the flat games run in a panel over the world ----------------
G.chapter = id => { freeMouse(); G.modal = 'panel'; G.keys = {}; still = 0; $('panel').hidden = false; openChapter(chapters.find(c => c.id === id)); };
function closePanel() { $('panel').hidden = true; G.modal = null; G.W.refresh.forEach(f => f()); G.status(); lockMouse(); }
window.showMap = closePanel; // the flat engine calls showMap() when a chapter is finished
$('closePanel').onclick = closePanel;

function codex() {
  const li = (ok, s) => h('li', { class: ok ? '' : 'no' }, ok ? s : '???');
  const body = h('div', { class: 'codex' },
    h('h3', {}, 'Travel'), h('div', { class: 'opts' }, Object.keys(builders).map(w => h('button', { onclick: () => { $('card').querySelector('.primary').click(); G.go(w); } }, w[0].toUpperCase() + w.slice(1)))),
    h('h3', {}, 'Zones'), h('ul', {}, Object.entries(ZONES).map(([k, [n, w]]) => h('li', { class: save._zones[k] ? '' : 'no' }, `${n} (${w}): ${save._zones[k] ? 'complete' : 'not finished'}`))),
    h('h3', {}, `Data shards ${save._shards.length}/${Object.keys(LORE).length}`),
    h('ul', {}, Object.entries(LORE).map(([k, v]) => li(save._shards.includes(k), h('details', {}, h('summary', {}, v[0]), v[1])))),
    h('h3', {}, 'Graphics'), h('div', { class: 'opts' }, h('button', { onclick: e => { G.gfx(ratio, !G.bloom); e.currentTarget.textContent = `Glow: ${G.bloom ? 'on' : 'off'}`; } }, `Glow: ${G.bloom ? 'on' : 'off'}`)),
    h('p', { class: 'small' }, 'Resolution adjusts itself to hold the frame rate. The counter is bottom right.'),
    h('h3', {}, 'More'), h('p', {}, h('a', { href: 'classic.html' }, 'Flat version with the chapter map and final exam')));
  G.card('Codex', body, 'Close');
}

// ---- worlds --------------------------------------------------------------------
G.go = name => {
  if (G.W) { G.W.leave?.(); scene.remove(G.W.group); }
  const W = (G.W = built[name] ||= builders[name].build(G));
  scene.add(W.group);
  [G.p.x, G.p.y, G.p.z, G.p.yaw] = W.spawn; G.p.pitch = 0; G.lock = false; G.riding = null;
  scene.fog.density = W.fog; cap = MAXR; seen = -30; // a new scene may afford more pixels, and its first frames compile shaders
  W.refresh.forEach(f => f());
  $('mini').hidden = true; G.zone(null); G.unchoose();
  save._world = name; persist(); G.status();
  G.toast(`${W.name}: ${W.sub}`);
};
// glide to a spot over dur seconds, then call done. Used for elevators and roads.
G.ride = (x, y, z, dur, done) => { G.riding = { x0: G.p.x, y0: G.p.y, z0: G.p.z, x, y, z, dur, t: 0, done }; };

// ---- input ---------------------------------------------------------------------
const use = () => { if (!G.modal && G.focus && !G.focus.off) G.focus.use(); };
addEventListener('keydown', e => {
  if (G.modal) { if (e.code === 'Escape' && G.modal === 'panel') closePanel(); return; }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (G.choosing) { const m = /^(?:Digit|Numpad)(\d)$/.exec(e.code); if (m) return G.choosing(+m[1] - 1); if (e.code === 'Space' || e.code === 'Enter') return G.choosing('go'); }
  G.keys[e.code] = true;
  if (e.code === 'KeyE') use();
  else if (e.code === 'KeyC') codex();
  else G.W.key?.(e.code);
});
addEventListener('keyup', e => { G.keys[e.code] = false; });
addEventListener('blur', () => { G.keys = {}; });
let drag = false;
canvas.addEventListener('mousedown', () => { if (document.pointerLockElement === canvas) use(); else { drag = true; lockMouse(); } });
addEventListener('mouseup', () => { drag = false; });
addEventListener('mousemove', e => {
  if (G.modal || !(document.pointerLockElement === canvas || drag)) return;
  G.p.yaw -= e.movementX * 0.0023;
  G.p.pitch = clamp(G.p.pitch - e.movementY * 0.0023, -1.4, 1.4);
});
$('enter').onclick = () => { $('title').hidden = true; G.modal = null; lockMouse(); };

// ---- per-frame -----------------------------------------------------------------
function move(dt) {
  const p = G.p, k = G.keys, r = G.riding;
  p.yaw += ((k.ArrowLeft ? 1 : 0) - (k.ArrowRight ? 1 : 0)) * 1.9 * dt;
  p.pitch = clamp(p.pitch + ((k.ArrowUp ? 1 : 0) - (k.ArrowDown ? 1 : 0)) * 1.3 * dt, -1.4, 1.4);
  if (r) {
    r.t += dt;
    const u = Math.min(1, r.t / r.dur), s = u * u * (3 - 2 * u);
    p.x = r.x0 + (r.x - r.x0) * s; p.y = r.y0 + (r.y - r.y0) * s; p.z = r.z0 + (r.z - r.z0) * s;
    if (u === 1) { G.riding = null; r.done?.(); }
  } else if (!G.lock) {
    const f = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0), s = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0);
    if (f || s) {
      const sp = G.W.speed * (k.ShiftLeft || k.ShiftRight ? 1.9 : 1) * dt / Math.hypot(f, s);
      p.x += (-Math.sin(p.yaw) * f + Math.cos(p.yaw) * s) * sp;
      p.z += (-Math.cos(p.yaw) * f - Math.sin(p.yaw) * s) * sp;
    }
    for (const c of G.W.colliders) { // [minX, maxX, minZ, maxZ, y0, y1]: push a 0.45-radius player out of each box
      if (c[4] != null && (p.y < c[4] || p.y > c[5])) continue;
      const cx = clamp(p.x, c[0], c[1]), cz = clamp(p.z, c[2], c[3]), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz), R = 0.45;
      if (d >= R) continue;
      if (d > 1e-6) { p.x = cx + dx / d * R; p.z = cz + dz / d * R; continue; }
      const m = [p.x - c[0], c[1] - p.x, p.z - c[2], c[3] - p.z], i = m.indexOf(Math.min(...m)); // centre is inside: leave by the nearest side
      if (i === 0) p.x = c[0] - R; else if (i === 1) p.x = c[1] + R; else if (i === 2) p.z = c[2] - R; else p.z = c[3] + R;
    }
    const b = G.W.bounds;
    p.x = clamp(p.x, b[0], b[1]); p.z = clamp(p.z, b[2], b[3]);
    G.W.after?.(p);
  }
  aim();
}
function aim() { const p = G.p; camera.position.set(p.x, p.y + 1.7, p.z); camera.rotation.set(p.pitch, p.yaw, 0, 'YXZ'); }

const ray = new THREE.Raycaster(), centre = new THREE.Vector2(0, 0), at = new THREE.Vector3();
const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; }; // a ray test ignores visibility, so check it here
let looks = 0;
function look() {
  if (looks++ % 3) return; // 20 times a second is plenty for a prompt, and the ray test was most of a tick's cost
  G.focus = null;
  if (!G.modal && !G.riding) {
    camera.updateMatrixWorld(); ray.setFromCamera(centre, camera);
    const near = G.W.things.filter(t => !t.off && shown(t.obj) && t.obj.getWorldPosition(at).distanceTo(camera.position) < t.range + 6).map(t => t.obj);
    for (const hit of ray.intersectObjects(near, true)) {
      let o = hit.object;
      while (o && !o.userData.thing) o = o.parent;
      if (o && hit.distance <= o.userData.thing.range) { G.focus = o.userData.thing; break; }
    }
  }
  const f = G.focus, s = f ? (typeof f.prompt === 'function' ? f.prompt() : f.prompt) : '';
  if ($('prompt').textContent !== s) $('prompt').textContent = s;
}

G.step = dt => { G.t += dt; move(dt); for (const f of G.W.ticks) f(dt, G.t); look(); }; // one tick of the world; play-tests call it directly
let last = performance.now(), slow = 0, seen = 0, stamp = 0, frames = 0, probe = null;
G.gfx = (r, bloom = G.bloom) => { ratio = clamp(r, 0.625, MAXR); G.bloom = bloom; resize(); seen = -30; Object.assign(gfx, { ratio, bloom }); persist(); };
renderer.setAnimationLoop(now => {
  const raw = (now - last) / 1000, dt = Math.min(0.1, raw) * (G.warp || 1); // G.warp: fast-forward, for testing from the console
  last = now;
  // Resolution follows the frame rate. Below about 48 fps: fewer pixels, and at the floor, no glow. Holding the
  // display's rate: more pixels, up to the last size that was too much (cap), so it settles instead of hunting.
  // If a cut buys nothing, pixels are not what sets the pace (the app's Browser pane repaints at 30 fps whatever
  // the page does), so the cut is undone and the scaler stands down.
  if (!G.modal && document.hasFocus() && raw < 0.25 && !G.gfxLock) {
    if (++seen > 0) slow += raw;
    if (seen === 45) {
      const avg = slow / seen; slow = seen = 0;
      if (probe) { if (avg > probe.avg * 0.92) { G.gfxLock = true; G.gfx(probe.ratio, probe.bloom); } probe = null; }
      else if (avg > 1 / 48 && (ratio > 0.625 || G.bloom)) { probe = { avg, ratio, bloom: G.bloom }; if (ratio > 0.625) { cap = ratio - 0.125; G.gfx(cap); } else G.gfx(ratio, false); }
      else if (avg < 1 / 57 && ratio < cap) G.gfx(ratio + 0.125);
    }
  }
  frames++;
  if (now - stamp > 1000) { $('fps').textContent = `${Math.round(frames * 1000 / (now - stamp))} fps · ${Math.round(innerWidth * ratio)}×${Math.round(innerHeight * ratio)}${G.bloom ? '' : ' · no glow'}`; stamp = now; frames = 0; }
  if (!G.modal) { still = 0; G.step(dt); }
  else if (++still > 2) return; // nothing moves behind a card or a terminal, so stop drawing and leave the GPU to the page
  else aim();                   // but draw what the card opened on: a zone has just placed you, and no step runs until it closes
  G.bloom ? composer.render() : renderer.render(scene, camera);
});

G.go(builders[save._world] ? save._world : 'homelab');
// Warm-up, behind the title screen: build every world and draw each once into a tiny off-screen target with everything
// visible, so its geometry, textures and shaders are on the GPU before you walk in. Measured: the first frame of a
// new world took 110 to 220 ms, and every zone's first frame hitched too. After this they cost the same as any frame.
// One world per turn of the event loop, the one you are standing in first, so the Enter button never waits long.
const queue = Object.keys(builders).sort((a, b) => (b === save._world) - (a === save._world)), rt = new THREE.WebGLRenderTarget(8, 8);
G.warmed = 0; // ms spent so far; the play-test checks that it ran
setTimeout(function warm() {
  const t0 = performance.now(), name = queue.shift(), here = G.W.group;
  const g = (built[name] ||= builders[name].build(G)).group, hidden = [], culled = [];
  g.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
  scene.remove(here); scene.add(g); renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); scene.remove(g); scene.add(here);
  hidden.forEach(o => (o.visible = false)); culled.forEach(o => (o.frustumCulled = true));
  still = 0; G.warmed += Math.round(performance.now() - t0);
  if (queue.length) setTimeout(warm, 40); else rt.dispose();
}, 60);
