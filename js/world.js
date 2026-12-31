// The desert as data: heights, slopes, mud and softness. No three.js here, so it can be tested in node.
export const SIZE = 2048, N = 1024, CELL = SIZE / N, WATER = 0;

const hash = (x, z, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// Smooth noise that repeats after `per` cells across the tile. Returns 0..1
export function noise(x, z, per, s = 1) {
  const u = x / SIZE * per, v = z / SIZE * per, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j;
  const m = a => ((a % per) + per) % per, a = f * f * f * (f * (f * 6 - 15) + 10), b = g * g * g * (g * (g * 6 - 15) + 10);
  const p = hash(m(i), m(j), s), q = hash(m(i + 1), m(j), s), r = hash(m(i), m(j + 1), s), t = hash(m(i + 1), m(j + 1), s);
  return p + (q - p) * a + (r - p) * b + (p - q - r + t) * a * b;
}
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const wrapHalf = d => ((d + SIZE / 2) % SIZE + SIZE) % SIZE - SIZE / 2;
const W = 2 * Math.PI / SIZE;

// Wadi centre line, and signed distance from it
export const wadiZ = x => 90 * Math.sin(2 * W * x + .6) + 40 * Math.sin(5 * W * x + 2);
const wadiS = x => 180 * W * Math.cos(2 * W * x + .6) + 200 * W * Math.cos(5 * W * x + 2);
export const wadiD = (x, z) => wrapHalf(z - wadiZ(x)) / Math.hypot(1, wadiS(x));
const bump = (x, c, r) => { const d = wrapHalf(x - c) / r; return Math.exp(-d * d); };
// The road: two lanes along the wadi, between it and the high dunes, on a low bank
export const ROAD = { half: 3.75, shoulder: 5.4, a: 84, b: 90, c: 26 };
export const roadZ = x => ROAD.a + ROAD.b * Math.sin(2 * W * x + .6) + ROAD.c * Math.sin(5 * W * x + 2), roadS = x => ROAD.b * 2 * W * Math.cos(2 * W * x + .6) + ROAD.c * 5 * W * Math.cos(5 * W * x + 2);
export const roadD = (x, z) => wrapHalf(z - roadZ(x)) / Math.hypot(1, roadS(x)), roadY = x => 1.7 + 3.4 * noise(x, 0, 12, 71);
// what a wheel feels but the eye does not: long waves and patches in the asphalt, two centimetres at most
// laid asphalt: the longer the wave the higher it is, as on real roads, so a stiff car is shaken more the faster it goes
const rough = (x, z) => .0006 * Math.sin(x * 2.1 + z * 1.1) + .0009 * Math.sin(x * 1.37) + .0013 * Math.sin(x * .97 + z * .31) + .0019 * Math.sin(x * .676 - z * .25 + 1.3) + .0026 * Math.sin(x * .54 + z * .12 + 4.1) + .0035 * Math.sin(x * .449 - z * .09 + 2.2) + .0045 * Math.sin(x * .349 + z * .05);
const LAKE = -190, FORD = 62;
export const wadiW = x => 7 + 6 * noise(x, 0, 24, 5) + 30 * bump(x, LAKE, 75);

function dune(t) { t -= Math.floor(t); const c = .77;
  if (t < c) { const u = t / c; return .45 * u + .55 * u * u * (3 - 2 * u); }
  return Math.pow((1 - t) / (1 - c), 1.2); }

function rawAt(x, z) {
  const d = wadiD(x, z), ad = Math.abs(d), w = wadiW(x);
  const wx = noise(x, z, 6, 11) - .5, wz = noise(x, z, 13, 12) - .5, wf = noise(x, z, 34, 13) - .5;
  const big = dune((3 * x + 7 * z) / SIZE + 1.15 * wx + .42 * wz + .06 * wf) * (9 + 27 * noise(x, z, 7, 21));
  const mid = dune((-9 * x + 21 * z) / SIZE + 1.6 * wx + 1.1 * wz + .3 * wf) * (1 + 6.5 * noise(x, z, 15, 22));
  const small = dune((38 * x + 44 * z) / SIZE + 3 * wz + 1.6 * wf) * 1.1 * noise(x, z, 40, 23);
  const rd = Math.abs(roadD(x, z)), far = smooth(48, 210, ad) * smooth(14, 120, rd);
  let h;
  if (ad < w) { const deep = (.42 + .45 * noise(x, z, 60, 31)) * (1 - .35 * bump(x, FORD, 16)) + 1.35 * bump(x, LAKE, 50); const q = ad / w; h = -deep * (1 - q * q * q); }
  else h = 1.5 * smooth(w, w + 16, ad) * (.7 + .5 * noise(x, z, 50, 32));
  h += far * (big + mid + small) + smooth(w + 6, 60, ad) * (.9 * noise(x, z, 70, 33) + .25 * noise(x, z, 190, 34));
  // mud: the banks, patches in the bed, and one big mud field on the near side
  let mud = smooth(w - 4, w - 1, ad) * (1 - smooth(w + 3, w + 9 + 8 * noise(x, z, 90, 41), ad)) * smooth(.3, .62, noise(x, z, 64, 42) + .12);
  const field = smooth(96, 112, wrapHalf(x)) * (1 - smooth(168, 184, wrapHalf(x))) * smooth(9, 15, -d) * (1 - smooth(40, 50, -d));
  if (field > 0) { h = h * (1 - field) + field * (.12 + .42 * noise(x, z, 330, 43) - .22 * smooth(.55, .8, noise(x, z, 170, 44))); mud = Math.max(mud, field); }
  // firm terrace where the camp stands
  const camp = 1 - smooth(16, 34, Math.hypot(wrapHalf(x), wrapHalf(z - wadiZ(0) - 42)));
  h = h * (1 - camp) + 1.75 * camp;
  const rs = roadS(x), rb = 1 - smooth(6.4, 24, rd);   // height taken at the nearest point of the centre line
  h = h * (1 - rb) + roadY(x + rs * wrapHalf(z - roadZ(x)) / (1 + rs * rs)) * rb; mud *= 1 - rb;
  const soft = clamp((.3 + .42 * far + .25 * (noise(x, z, 45, 51) - .4)) * (1 - .55 * camp), .12, 1);
  return [h, mud, soft];
}

export function createWorld() {
  const H = new Float32Array(N * N), M = new Float32Array(N * N), S = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const r = rawAt(i * CELL, j * CELL), k = j * N + i; H[k] = r[0]; M[k] = r[1]; S[k] = r[2]; }
  // Sand cannot stand steeper than about 34 degrees: let it slide
  const talus = CELL * .66, m1 = N - 1; let act = []; for (let k = 0; k < N * N; k++) act.push(k);
  for (let it = 0; it < 26 && act.length; it++) { const next = new Set(); for (const k of act) { const i = k & m1, j = k >> 10; for (const q of [j * N + ((i + 1) & m1), j * N + ((i - 1) & m1), ((j + 1) & m1) * N + i, ((j - 1) & m1) * N + i]) { const d = H[k] - H[q]; if (d > talus) { const t = (d - talus) * .3; H[k] -= t; H[q] += t; next.add(k); next.add(q); } } } act = [...next]; }
  const mask = N - 1, w4 = new Float64Array(8), out = { h: 0, dx: 0, dz: 0 };
  const basis = (f, o, d) => { const g = 1 - f;
    if (d) { w4[o] = -g * g / 2; w4[o + 1] = (3 * f * f - 4 * f) / 2; w4[o + 2] = (-3 * f * f + 2 * f + 1) / 2; w4[o + 3] = f * f / 2; }
    else { w4[o] = g * g * g / 6; w4[o + 1] = (3 * f * f * f - 6 * f * f + 4) / 6; w4[o + 2] = (-3 * f * f * f + 3 * f * f + 3 * f + 1) / 6; w4[o + 3] = f * f * f / 6; } };
  function sum(i, j) { let s = 0; for (let b = 0; b < 4; b++) { const r = ((j + b - 1) & mask) * N; let t = 0; for (let a = 0; a < 4; a++) t += H[r + ((i + a - 1) & mask)] * w4[a]; s += t * w4[4 + b]; } return s; }
  // The same cubic B-spline the terrain vertex shader uses, so wheels touch what is drawn
  function height(x, z) { x /= CELL; z /= CELL; const i = Math.floor(x), j = Math.floor(z); basis(x - i, 0, 0); basis(z - j, 4, 0); return sum(i, j); }
  function sample(x, z) { x /= CELL; z /= CELL; const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j;
    basis(f, 0, 0); basis(g, 4, 0); out.h = sum(i, j); basis(f, 0, 1); out.dx = sum(i, j) / CELL; basis(f, 0, 0); basis(g, 4, 1); out.dz = sum(i, j) / CELL; return out; }
  const bil = A => (x, z) => { x /= CELL; z /= CELL; const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, a = i & mask, b = (i + 1) & mask, r = (j & mask) * N, s = ((j + 1) & mask) * N;
    return (A[r + a] * (1 - f) + A[r + b] * f) * (1 - g) + (A[s + a] * (1 - f) + A[s + b] * f) * g; };
  const mud = bil(M), soft0 = bil(S);
  // Loose sand lies on the steep lee faces
  const road = (x, z) => 1 - smooth(ROAD.half - .15, ROAD.half + .15, Math.abs(roadD(x, z)));
  const soft = (x, z) => { const rd = Math.abs(roadD(x, z)); if (rd < ROAD.half) return .01; const s = sample(x, z), m = Math.hypot(s.dx, s.dz); return Math.min(1, soft0(x, z) + .3 * smooth(.32, .55, m)) * (.35 + .65 * smooth(ROAD.half, 8, rd)); };
  const bumps = (x, z) => Math.abs(roadD(x, z)) < ROAD.half ? rough(x, z) : 0;
  return { H, M, S, height, sample, mud, soft, road, bumps, rain: 0 };
}
