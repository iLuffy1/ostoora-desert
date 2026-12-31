// The four ways to play. Places are found on the map itself, so they stay right if the desert changes. No three.js here: tested in node.
import { SIZE, wadiZ, wadiD, wadiW, roadZ, roadS, ROAD } from './world.js';
export const NAMES = { free: 'جولة حرة', climb: 'طلعة الطعس', race: 'سباق النقاط', mud: 'تغريزة الطين', road: 'الشارع' };
const half = d => ((d + SIZE / 2) % SIZE + SIZE) % SIZE - SIZE / 2;

// A tall dune with a long run-up on the wind side
export function findClimb(W) {
  let best = null;
  for (let j = 0; j < SIZE; j += 16) for (let i = -512; i < 512; i += 16) { let x = i, z = j - 1024, h = W.height(x, z); if (h < 19 || Math.abs(wadiD(x, z)) < 150) continue;
    for (let k = 0; k < 40; k++) { const s = W.sample(x, z), m = Math.hypot(s.dx, s.dz); if (m < .02) break; x += s.dx / m * 1.5; z += s.dz / m * 1.5; } h = W.height(x, z); if (h < 24) continue;
    for (let a = 0; a < 24; a++) { const cx = Math.cos(a * Math.PI / 12), cz = Math.sin(a * Math.PI / 12), L = 150; let mx = 0, dip = 0, side = 0, pk = 0; for (let d = 4; d <= L; d += 3) { const s = W.sample(x + cx * d, z + cz * d), g = -(s.dx * cx + s.dz * cz); mx = Math.max(mx, g); dip = Math.max(dip, -g); side = Math.max(side, Math.abs(s.dx * cz - s.dz * cx)); pk = Math.max(pk, s.h); }
      const b = W.sample(x + cx * L, z + cz * L), rise = h - b.h, flat = Math.hypot(b.dx, b.dz); if (mx > .42 || dip > .10 || side > .20 || flat > .12 || pk > h + .3 || rise < 14) continue; const score = rise - 12 * Math.max(0, mx - .34) - side * 14; if (!best || score > best.score) best = { score, top: [x, h, z], start: [x + cx * L, z + cz * L], yaw: Math.atan2(cz, -cx), rise, steep: Math.atan(mx) * 57.3 }; } }
  return best;
}
// Ten gates: out through the dunes, across the ford twice, back to camp
export function findRace(W) {
  const cz = wadiZ(0) + 42, want = [[70, 95], [190, 150], [330, 120], [420, 10], [330, -95], [205, -150], [62, -88], [62, -12], [-60, 10], [-28, 28]], out = [];
  for (const [x, z] of want) { let b = null; for (let i = -26; i <= 26; i += 2) for (let j = -26; j <= 26; j += 2) { const X = x + i, Z = (Math.abs(z) < 60 && x < 100 ? wadiZ(x) + (x === 62 ? (z === -12 ? 18 : -30) : 40) : cz + z) + j, s = W.sample(X, Z), sl = Math.hypot(s.dx, s.dz), d = Math.abs(wadiD(X, Z)); if (d < wadiW(X) + 5) continue; const c = sl * 40 + Math.hypot(i, j) * .12 + W.mud(X, Z) * 30; if (!b || c < b.c) b = { c, p: [X, s.h, Z] }; } out.push(b ? b.p : [x, W.height(x, cz + z), cz + z]); }
  return out;
}
export const mudStart = W => { const x = 138, z = wadiZ(138) - 28; return [x, z]; };

export function createMode(kind, W, v) {
  const m = { kind, t: 0, on: false, done: false, target: null, i: 0, n: 0, text: '', split: 0 }, dist = p => Math.hypot(half(p[0] - v.p[0]), half(p[2] - v.p[2]));
  const near = p => [v.p[0] + half(p[0] - v.p[0]), p[1], v.p[2] + half(p[2] - v.p[2])];
  if (kind === 'climb') { const c = findClimb(W); v.place(...c.start, c.yaw); v.safe = [...c.start]; m.c = c; m.target = c.top; m.start = [...c.start, c.yaw]; m.text = `طلّع الطعس لين العلم فوق. ارتفاعه ${Math.round(c.rise)} متر.`; }
  else if (kind === 'race') { const g = findRace(W), z = wadiZ(0) + 42; v.place(6, z + 4, -.7); m.gates = g; m.n = g.length; m.target = g[0]; m.start = [6, z + 4, -.7]; m.text = `مر على ${g.length} أعلام بأسرع وقت.`; }
  else if (kind === 'mud') { const [x, z] = mudStart(W); v.place(x, z, 1.57); for (const w of v.wheels) w.sink = .33; v.p[1] -= .3; m.start = [x, z, 1.57]; m.text = 'السيارة غرزانة. طلّعها من الطين لين الأرض الناشفة.'; }
  else if (kind === 'road') { const s = roadS(-60), l = Math.hypot(1, s), z = roadZ(-60), o = ROAD.half / 2; m.start = [-60 - s / l * o, z + o / l, -Math.atan(s)]; v.place(...m.start); v.safe = [m.start[0], m.start[1]]; }
  else { v.place(3, wadiZ(0) + 44, -.35); m.start = [3, wadiZ(0) + 44, -.35]; }
  m.restart = () => { v.place(...m.start); v.input.gas = 0; if (kind === 'mud') { for (const w of v.wheels) w.sink = .33; v.p[1] -= .3; } m.t = 0; m.on = m.done = false; m.i = 0; if (m.gates) m.target = m.gates[0]; };
  m.update = dt => { let ev = null; if (kind === 'free' || kind === 'road' || m.done) return ev; if (!m.on && (v.input.gas > .1 || v.input.brake > .3 || v.winch || v.digging)) { m.on = true; ev = 'go'; } if (m.on) m.t += dt;
    if (kind === 'climb' && dist(m.target) < 7 && v.p[1] > m.target[1] - 1.5) { m.done = true; ev = 'win'; }
    else if (kind === 'race' && dist(m.target) < 7.5) { m.i++; if (m.i >= m.n) { m.done = true; ev = 'win'; } else { m.target = m.gates[m.i]; ev = 'gate'; } }
    else if (kind === 'mud') { let dry = true; for (const w of v.wheels) if (w.mud > .15 || w.sink > .16) dry = false; if (dry && Math.hypot(v.p[0] - m.start[0], v.p[2] - m.start[1]) > 12) { m.done = true; ev = 'win'; } }
    return ev; };
  m.dist = () => m.target ? dist(m.target) : 0; m.near = near; return m;
}
