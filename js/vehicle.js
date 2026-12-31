// Car physics: rigid body on four sprung wheels, each with its own sinkage. Local axes: x forward, y up, z right.
import { WATER } from './world.js'; import { build } from './tune.js'; import { createBackfire } from './backfire.js'; import { CARS } from './cars.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
const G = 9.81, DROOP = .13;

export function createVehicle(world, car = CARS.patrol) {
  const { mass: MASS, R, com: COM, I, gears: GEARS, rev: REV, mgears: MGEARS, mrev: MREV, final: FINAL, low: LOW, body: BODY, box: BX } = car, K = MASS * G / 4 / DROOP, C = 4300 * MASS / 2500, ARB = car.arb;
  const HUBS = [[car.ax, R, -car.half[0]], [car.ax, R, car.half[0]], [-car.ax, R, -car.half[1]], [-car.ax, R, car.half[1]]], stick = !car.boxes.includes('auto');   // stick: only sold with a manual box; on 'auto' it changes gear for you
  let clk = 0, upT = -9, hold = 0;
  const v = { car,
    p: [0, 0, 0], q: [0, 0, 0, 1], v: [0, 0, 0], w: [0, 0, 0], m: new Float64Array(9),
    box: 'auto', want: 1, clutch: 1, steer: 0, gear: 1, rpm: 750, throttle: 0, mode: '4H', lock: false, psi: 35, psiTarget: 35, reverse: false, shiftT: 0, engineOn: true, flood: 0, belly: 0, waterDepth: 0, impact: 0, load: 0,
    input: { steer: 0, gas: 0, brake: 0, hand: 0 }, winch: null, digging: false, colliders: [], tune: build({}, car), R, lift: 0, boost: 0, shaft: 0, cutT: 0, bov: 0, pops: [],
    wheels: HUBS.map((h, i) => ({ h: [...h], i, om: 0, spin: 0, comp: 0, sink: 0, N: 0, slip: 0, slipV: 0, ground: false, mud: 0, soft: 0, wet: 0, road: 0, c: [0, 0, 0], st: 0, A: 0, B: 1, g: 0, vl: 0 })),
  };
  const F = [0, 0, 0], T = [0, 0, 0], m = v.m, body = BODY.map(b => [...b]);
  function rot() { const [x, y, z, w] = v.q;
    m[0] = 1 - 2 * (y * y + z * z); m[1] = 2 * (x * y - w * z); m[2] = 2 * (x * z + w * y);
    m[3] = 2 * (x * y + w * z); m[4] = 1 - 2 * (x * x + z * z); m[5] = 2 * (y * z - w * x);
    m[6] = 2 * (x * z - w * y); m[7] = 2 * (y * z + w * x); m[8] = 1 - 2 * (x * x + y * y); }
  const toWorld = (l, o) => { const a = l[0] - COM[0], b = l[1] - COM[1], c = l[2] - COM[2];
    o[0] = v.p[0] + m[0] * a + m[1] * b + m[2] * c; o[1] = v.p[1] + m[3] * a + m[4] * b + m[5] * c; o[2] = v.p[2] + m[6] * a + m[7] * b + m[8] * c; return o; };
  function push(f0, f1, f2, x, y, z) { F[0] += f0; F[1] += f1; F[2] += f2; const a = x - v.p[0], b = y - v.p[1], c = z - v.p[2];
    T[0] += b * f2 - c * f1; T[1] += c * f0 - a * f2; T[2] += a * f1 - b * f0; }
  const velAt = (x, y, z, o) => { const a = x - v.p[0], b = y - v.p[1], c = z - v.p[2], w = v.w;
    o[0] = v.v[0] + w[1] * c - w[2] * b; o[1] = v.v[1] + w[2] * a - w[0] * c; o[2] = v.v[2] + w[0] * b - w[1] * a; return o; };
  v.toWorld = toWorld; const bang = createBackfire(), emit = k => { if (v.pops.length < 8) v.pops.push(k); };
  v.setTune = T => { v.tune = T; v.R = T.tyre.r; v.lift = T.lift; for (const w of v.wheels) w.h[1] = R - T.lift; body[6][1] = body[7][1] = BODY[6][1] - T.lift; v.boost = v.shaft = 0; };

  v.place = (x, z, yaw = 0) => { const s = world.sample(x, z); let n = [-s.dx, 1, -s.dz]; const l = Math.hypot(...n); n = n.map(a => a / l);
    let f = [Math.cos(yaw), 0, -Math.sin(yaw)]; const d = f[0] * n[0] + f[2] * n[2]; f = [f[0] - n[0] * d, -n[1] * d, f[2] - n[2] * d]; const fl = Math.hypot(...f); f = f.map(a => a / fl);
    const r = [f[1] * n[2] - f[2] * n[1], f[2] * n[0] - f[0] * n[2], f[0] * n[1] - f[1] * n[0]];
    // columns f, n, r -> quaternion
    const a = [f[0], n[0], r[0], f[1], n[1], r[1], f[2], n[2], r[2]], t = a[0] + a[4] + a[8]; let q;
    if (t > 0) { const k = .5 / Math.sqrt(t + 1); q = [(a[7] - a[5]) * k, (a[2] - a[6]) * k, (a[3] - a[1]) * k, .25 / k]; }
    else if (a[0] > a[4] && a[0] > a[8]) { const k = 2 * Math.sqrt(1 + a[0] - a[4] - a[8]); q = [.25 * k, (a[1] + a[3]) / k, (a[2] + a[6]) / k, (a[7] - a[5]) / k]; }
    else if (a[4] > a[8]) { const k = 2 * Math.sqrt(1 + a[4] - a[0] - a[8]); q = [(a[1] + a[3]) / k, .25 * k, (a[5] + a[7]) / k, (a[2] - a[6]) / k]; }
    else { const k = 2 * Math.sqrt(1 + a[8] - a[0] - a[4]); q = [(a[2] + a[6]) / k, (a[5] + a[7]) / k, .25 * k, (a[3] - a[1]) / k]; }
    v.q = q; const up = COM[1] + .02 + v.R - R + v.lift; v.p = [x + n[0] * up, s.h + n[1] * up, z + n[2] * up]; v.v = [0, 0, 0]; v.w = [0, 0, 0]; v.winch = null; v.engineOn = true; v.flood = 0; v.gear = 1; v.want = 1; v.rpm = v.tune.idle; v.reverse = false; v.steer = 0;
    for (const w of v.wheels) { w.om = 0; w.comp = 0; w.sink = .03; } rot(); };
  // manual box: -1 is reverse, 0 neutral, 1..5. The clutch works itself.
  v.shift = d => { if (v.box !== 'manual') return false; const g = Math.max(-1, Math.min(5, v.want + d)); if (g === v.want) return false; if (g === -1 && v.speed() > 1.5 || g > 0 && v.want <= 0 && v.speed() < -1.5) return false;
    if (g > 0 && d < 0 && Math.abs(v.speed()) / v.R * MGEARS[g - 1] * FINAL * (v.mode === '4L' ? LOW : 1) * 30 / Math.PI > v.tune.limit + 300) return false; v.want = g; v.gear = Math.max(1, g); v.reverse = g === -1; v.shiftT = .32; return true; };
  v.yaw = () => Math.atan2(-m[6], m[0]);
  v.speed = () => v.v[0] * m[0] + v.v[1] * m[3] + v.v[2] * m[6];
  v.up = () => m[4];

  const H0 = [0, 0, 0], vc = [0, 0, 0], P = [0, 0, 0];
  v.step = dt => { const R = v.R, T_ = v.tune, ty = T_.tyre, rd = T_.ride, K0 = K * rd.k, DR = DROOP / rd.k, C0 = C * rd.c, rain = world.rain || 0, IW = T_.IW, cap = Math.max(560, T_.peakNm[0] * 1.35);
    // cut to the stops: what the springs pass on is small when crawling and grows with road speed
    const gsp = Math.hypot(v.v[0], v.v[2]), hopV = rd.v0 + rd.v1 * gsp;
    rot(); F[0] = 0; F[1] = -MASS * G; F[2] = 0; T[0] = T[1] = T[2] = 0;
    const sp = v.speed(), asp = Math.abs(sp), inp = v.input;
    // pedals: holding the brake at a standstill selects reverse
    let gas = inp.gas, brake = inp.brake;
    const man = v.box === 'manual' || stick, self = man && v.box !== 'manual'; if (man && !self) v.reverse = v.want === -1;
    else if (v.reverse) { [gas, brake] = [inp.brake, inp.gas]; if (inp.gas > .05 && sp > -.6) v.reverse = false; }
    else if (inp.brake > .05 && inp.gas < .05 && sp < .5) v.reverse = true;
    if (self) { const w = v.reverse ? -1 : Math.max(1, v.gear); if (w !== v.want) { v.want = w; v.gear = Math.max(1, w); v.shiftT = .3; } }
    if (!v.engineOn) gas = 0;
    if (gas < .03 && brake < .03 && asp < .7) brake = .55; // hold when parked
    v.throttle += (gas - v.throttle) * Math.min(1, dt * 9);
    const lim = lerp(.62, .09, clamp((asp - 4) / 28, 0, 1)) * car.lock / .62, tgt = inp.steer * lim;
    v.steer += clamp(tgt - v.steer, -dt * 1.7, dt * 1.7);
    v.psi += clamp(v.psiTarget - v.psi, -dt * 5, dt * 4); const pn = clamp((v.psi - 12) / 23, 0, 1);

    // engine, torque converter, automatic box
    const low = v.mode === '4L', four = v.mode !== '2H', ratio = (man ? (v.reverse ? -MREV : MGEARS[v.gear - 1]) : v.reverse ? -REV : GEARS[v.gear - 1]) * FINAL * (low ? LOW : 1);
    let om = 0; for (const w of v.wheels) om += (four || w.i > 1) ? w.om : 0; om /= four ? 4 : 2;
    const oe = v.rpm * Math.PI / 30, ot = om * ratio, sr = ot / Math.max(oe, 40);
    let pump, turb;
    if (man) { const grip = v.want === 0 || v.shiftT > 0 ? 0 : clamp(Math.max((v.rpm - 800) / 800, (ot - 95) / 40), 0, 1); v.clutch = grip; pump = turb = clamp((oe - ot) * 7, -560 * grip, cap * grip); if (v.shiftT > 0) v.shiftT -= dt; }
    else if (sr < 1) { pump = .0062 * oe * oe * (sr < .85 ? 1 : Math.max(0, 1 - sr) / .15); turb = pump * (1.9 - .95 * clamp(sr / .85, 0, 1)); }
    else { pump = -clamp((ot - oe) * 1.6, 0, 170); turb = pump; }
    if (!man && v.shiftT > 0) { v.shiftT -= dt; turb *= .35; }
    const idle = v.engineOn ? clamp((T_.idle - v.rpm) * .8, 0, 120) : 0, cut = v.cutT > 0 || man && v.shiftT > 0, eng = v.engineOn && !cut ? T_.torque(v.rpm, v.boost) * v.throttle : 0; if (v.cutT > 0) v.cutT -= dt; else if (v.rpm > T_.limit) v.cutT = .055;
    if (T_.turbo) { const g = v.engineOn ? T_.steady(v.rpm) * v.throttle : 0; v.shaft += (g - v.shaft) * dt / (g > v.shaft ? T_.turbo.tau : .45); if (v.throttle < .25 && v.boost > T_.bar * .4 && gas < .1) v.bov = v.boost / T_.bar; v.boost = T_.bar * v.shaft * (v.throttle < .3 ? v.throttle / .3 : 1); }
    bang.update(dt, { rpm: v.engineOn ? v.rpm : 0, throttle: v.throttle, cut: v.cutT > 0, shift: v.shiftT > .1 }, T_.pops, emit); v.fire = cut ? 0 : 1;
    v.load = v.throttle;
    v.rpm = clamp(v.rpm + (eng + idle - 18 - v.rpm * .011 - pump) / .42 * dt * 30 / Math.PI, 0, T_.limit + 260);
    clk += dt;   // an upshift that has to be taken back (soft sand, a climb) holds the lower gear for a while
    if ((!man || self) && !v.reverse && v.shiftT <= 0) { const upAt = lerp(2300, T_.limit - 300, v.throttle ** 1.3), dn = lerp(1150, 3000, v.throttle ** 1.5), tr = Math.abs(ot) * 30 / Math.PI;
      // shift on road speed, not on wheelspin
      const road = asp / R * Math.abs(ratio) * 30 / Math.PI;
      if (tr > upAt && road > upAt * .55 && v.gear < 5 && road * 1.6 * GEARS[v.gear] / GEARS[v.gear - 1] > dn * 1.05 && clk > hold) { v.gear++; v.shiftT = .28; upT = clk; if (self) v.want = v.gear; } else if (Math.min(tr, road * 1.6) < dn && v.gear > 1) { const nr = Math.max(tr, road) * GEARS[v.gear - 2] / GEARS[v.gear - 1]; if (nr < upAt * .8) { v.gear--; v.shiftT = .22; if (clk - upT < 3) hold = clk + 6; if (self) v.want = v.gear; } } }
    const drive = turb * ratio * .9 / (four ? 4 : 2);

    let maxSink = 0, wetMax = 0;
    for (const w of v.wheels) {
      toWorld(w.h, H0); const s = world.sample(H0[0], H0[2]), il = 1 / Math.hypot(s.dx, 1, s.dz), nx = -s.dx * il, ny = il, nz = -s.dz * il, gh = s.h + (world.bumps?.(H0[0], H0[2]) || 0);
      const un = m[1] * nx + m[4] * ny + m[7] * nz, rt = R - ty.squat * (1 - pn);
      const old = w.comp; let comp = un > .25 ? -((H0[1] - gh + w.sink * .92) * ny - rt) / un : -DR;
      w.ground = comp > -DR; comp = clamp(comp, -DR, .3); w.comp += clamp(comp - w.comp, -dt * 3, dt * 12);
      const steer = w.i < 2 ? v.steer / (1 + (w.i === 0 ? 1 : -1) * Math.tan(v.steer) * car.ack) : 0; w.st = steer;
      w.g = 0; w.vl = 0; w.N = 0; w.slipV = 0; w.B = IW;
      const brk = (brake * (w.i < 2 ? 3400 : 2100) + (w.i > 1 ? inp.hand * 3600 : 0)); w.brk = brk;
      const td = (four || w.i > 1) ? drive : 0; w.A = IW * w.om + dt * td;
      if (!w.ground) { w.sink = Math.max(.0, w.sink - dt * .5); continue; }
      const x = H0[0], z = H0[2], mud = world.mud(x, z), road = world.road?.(x, z) || 0, wet = Math.max(0, WATER - gh); wetMax = Math.max(wetMax, wet);
      const soft = lerp(world.soft(x, z) * (1 - .35 * rain), 1.05, mud) * (wet > .05 ? lerp(.7, 1, mud) : 1); w.road = road; w.mud = mud; w.soft = soft; w.wet = wet;
      const mate = v.wheels[w.i ^ 1], ax_ = w.i >> 1, KS = K0 * car.load[ax_], CS = C0 * car.damp[ax_]; let Nf = KS * (comp + DR) + clamp((CS + (rd.hop ? C * (rd.hop * (Math.min(9, ((comp - old) / dt / hopV) ** 2) - Math.min(1, gsp / 12)) + .75 * Math.max(0, 1 - gsp / 26)) : 0)) * (comp - old) / dt, -5000, 9000) + ARB[ax_] * (comp - mate.comp) + (comp > rd.stop ? (comp - rd.stop) * 260000 : 0);
      Nf = clamp(Nf, 0, 42000); if (comp - old > .012) v.impact = Math.max(v.impact, (comp - old) / dt);
      w.N = Nf; const cx = H0[0] - nx * rt, cy = gh - w.sink * .5, cz = H0[2] - nz * rt; w.c[0] = H0[0]; w.c[1] = gh; w.c[2] = H0[2];
      // directions on the ground
      const ca = Math.cos(steer), sa = Math.sin(steer); let fx = m[0] * ca + m[2] * sa, fy = m[3] * ca + m[5] * sa, fz = m[6] * ca + m[8] * sa;
      let sx = fy * nz - fz * ny, sy = fz * nx - fx * nz, sz = fx * ny - fy * nx; const sl = 1 / Math.hypot(sx, sy, sz); sx *= sl; sy *= sl; sz *= sl;
      fx = ny * sz - nz * sy; fy = nz * sx - nx * sz; fz = nx * sy - ny * sx;
      velAt(cx, cy, cz, vc); const vl = vc[0] * fx + vc[1] * fy + vc[2] * fz, vs = vc[0] * sx + vc[1] * sy + vc[2] * sz; w.vl = vl; w.vs = vs;
      // sinkage: static part from load and pressure, digging part from wheelspin; rolling forward climbs out
      const zs = soft * .105 * lerp(ty.sink, 1, mud) * Math.min(1.8, Nf / 6100) * lerp(.42, 1, pn) * lerp(1, 1.25, mud);
      const sv = Math.abs(w.om * R - vl), av = Math.abs(vl), dig = lerp(ty.dig, ty.digMud, mud) * soft * Math.max(0, sv - .7) * Math.min(1.3, Nf / 6100) * lerp(.034, .026, mud) * lerp(.55, 1, pn);
      if (v.digging) w.sink += (.02 - w.sink) * Math.min(1, dt * .8);
      else w.sink += dt * (dig + (zs - w.sink) * (w.sink < zs ? 6 : av / .95));
      w.sink = clamp(w.sink, 0, .44); maxSink = Math.max(maxSink, w.sink);
      const deep = clamp((w.sink - .1) / .26, 0, 1);
      const mu0 = lerp(lerp(lerp(.66, .92 * (1 - (.24 + ty.wet) * rain), road) * ty.hard, (.45 + .19 * (1 - pn)) * ty.sand, clamp(soft * 1.7, 0, 1)), (.33 + .1 * (1 - pn)) * ty.mud, mud) * (1 - .5 * deep) * (low ? 1.04 : 1), kk = lerp(9, 5, Math.min(1, soft * 1.3));
      const den = Math.max(av, Math.abs(w.om * R) * .5, 1.6), ax = (w.om * R - vl) / den, ay = -vs / den, sg = Math.hypot(ax, ay) + 1e-5, mu = mu0 * (1 - Math.exp(-sg * kk));
      w.g = mu * Nf / (sg * den); w.slip = sg; w.slipV = sv;
      w.A += dt * R * w.g * vl; w.B = IW + dt * w.g * R * R;
      const crr = (.018 + lerp(1.5, 1.35, mud) * w.sink) * Nf + wet * 900 * av, rr = -crr * Math.tanh(vl / .12), lat = -w.g * vs - w.sink * 7000 * clamp(vs, -1.5, 1.5);
      push(nx * Nf + fx * rr + sx * lat, ny * Nf + fy * rr + sy * lat, nz * Nf + fz * rr + sz * lat, cx, cy + .06, cz);
      w.f = [fx, fy, fz]; w.cc = [cx, cy, cz];
    }
    // wheel speeds, solved with the tyre force; then axle and centre locks
    const W = v.wheels; for (const w of W) w.om = w.A / w.B;
    const tie = (a, b, k) => { const s = (a.om * a.B + b.om * b.B) / (a.B + b.B); a.om += (s - a.om) * k; b.om += (s - b.om) * k; };
    for (let it = 0; it < 3; it++) {
      if (four) { const e = (W[0].om + W[1].om - W[2].om - W[3].om) / 2, l = e / ((1 / W[0].B + 1 / W[1].B + 1 / W[2].B + 1 / W[3].B) / 4) / 2; W[0].om -= l / W[0].B; W[1].om -= l / W[1].B; W[2].om += l / W[2].B; W[3].om += l / W[3].B; }
      tie(W[2], W[3], v.lock ? 1 : .12); tie(W[0], W[1], v.lock && low ? .5 : .06); }
    for (const w of W) { const cut = w.brk * dt / w.B; w.om = Math.abs(w.om) <= cut ? 0 : w.om - Math.sign(w.om) * cut; w.om *= 1 - dt * .15; w.spin += w.om * dt;
      if (w.N > 0) { const fl = w.g * (w.om * R - w.vl); w.fl = fl; push(w.f[0] * fl, w.f[1] * fl, w.f[2] * fl, w.cc[0], w.cc[1] + .05, w.cc[2]); } }

    // body against ground
    let belly = 0;
    for (let i = 0; i < body.length; i++) { toWorld(body[i], P); if (P[1] > world.H.max) continue; const s = world.sample(P[0], P[2]), pen = s.h - P[1]; if (pen <= 0) continue;
      const il = 1 / Math.hypot(s.dx, 1, s.dz), nx = -s.dx * il, ny = il, nz = -s.dz * il; velAt(P[0], P[1], P[2], vc); const vn = vc[0] * nx + vc[1] * ny + vc[2] * nz;
      const f = clamp(pen * ny * (i < 8 ? 52000 : 85000) - vn * 5200, 0, 90000), tx = vc[0] - vn * nx, ty = vc[1] - vn * ny, tz = vc[2] - vn * nz, tl = Math.hypot(tx, ty, tz) + 1e-6, fr = f * .5 * Math.tanh(tl / .15) / tl;
      push(nx * f - tx * fr, ny * f - ty * fr, nz * f - tz * fr, P[0], P[1], P[2]); if (i < 8) belly += f; if (vn < -1.2) v.impact = Math.max(v.impact, -vn * 1.4); }
    v.belly = belly / (MASS * G);

    // trees and rocks: round posts against the car's box
    for (const c of v.colliders) { const dx = c.x - v.p[0], dz = c.z - v.p[2]; if (dx * dx + dz * dz > 16) continue;
      const lx = dx * m[0] + dz * m[6], lz = dx * m[2] + dz * m[8], qx = clamp(lx, BX[0], BX[1]), qz = clamp(lz, -BX[2], BX[2]); let ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez);
      if (d >= c.r) continue; if (d < 1e-4) { ex = Math.sign(lx) || 1; ez = 0; d = 1; }
      const px = v.p[0] + m[0] * qx + m[2] * qz, pz = v.p[2] + m[6] * qx + m[8] * qz, wx = m[0] * ex / d + m[2] * ez / d, wz = m[6] * ex / d + m[8] * ez / d; velAt(px, v.p[1] - .1, pz, vc); const vn = vc[0] * wx + vc[2] * wz;
      const f = clamp((c.r - Math.min(d, c.r)) * 260000 + vn * 14000, 0, 220000); push(-wx * f, 0, -wz * f, px, v.p[1] - .1, pz); if (vn > 1) v.impact = Math.max(v.impact, vn * 2); }

    // water: drag, some lift, and an engine that drowns
    const wd = clamp(WATER - (v.p[1] - .42), 0, 1.3) * (wetMax > 0 ? 1 : 0); v.waterDepth = wd;
    if (wd > 0) { const s = Math.hypot(v.v[0], v.v[2]), k = 900 * wd * s + 1300 * wd; push(-v.v[0] * k, 4.2 * 1.6 * wd * 1000 * G * .26 - v.v[1] * 5000 * wd, -v.v[2] * k, v.p[0], v.p[1] - .1, v.p[2]); T[0] -= v.w[0] * 2500 * wd; T[1] -= v.w[1] * 3500 * wd; T[2] -= v.w[2] * 2500 * wd; }
    v.flood = clamp(v.flood + dt * (wd > .92 ? .3 : -.35), 0, 1); if (v.flood >= 1) v.engineOn = false; if (!v.engineOn && v.flood <= 0) v.engineOn = true;

    if (v.winch) { toWorld(car.winch, P); const a = v.winch, dx = a[0] - P[0], dy = a[1] - P[1], dz = a[2] - P[2], l = Math.hypot(dx, dy, dz); if (l < 2.6) v.winch = null; else { velAt(P[0], P[1], P[2], vc); const va = (vc[0] * dx + vc[1] * dy + vc[2] * dz) / l, f = clamp((.9 - va) * 40000, 0, 27000) / l; push(dx * f, dy * f, dz * f, P[0], P[1], P[2]); } }

    // air, then integrate
    const s = Math.hypot(...v.v); for (let i = 0; i < 3; i++) F[i] -= v.v[i] * s * .75;
    for (let i = 0; i < 3; i++) v.v[i] += F[i] / MASS * dt;
    const lx = (T[0] * m[0] + T[1] * m[3] + T[2] * m[6]) / I[0] * dt, ly = (T[0] * m[1] + T[1] * m[4] + T[2] * m[7]) / I[1] * dt, lz = (T[0] * m[2] + T[1] * m[5] + T[2] * m[8]) / I[2] * dt;
    v.w[0] += m[0] * lx + m[1] * ly + m[2] * lz; v.w[1] += m[3] * lx + m[4] * ly + m[5] * lz; v.w[2] += m[6] * lx + m[7] * ly + m[8] * lz;
    const wl = Math.hypot(...v.w), wk = (wl > 9 ? 9 / wl : 1) * (1 - dt * .12); for (let i = 0; i < 3; i++) { v.w[i] *= wk; v.p[i] += v.v[i] * dt; }
    const [x, y, z, q] = v.q, [a, b, c] = v.w, h = dt / 2, n = [x + h * (a * q + b * z - c * y), y + h * (b * q + c * x - a * z), z + h * (c * q + a * y - b * x), q - h * (a * x + b * y + c * z)], nl = Math.hypot(...n);
    v.q = n.map(e => e / nl);
    if (!(Math.abs(v.p[1]) < 1e4)) v.place(v.safe?.[0] ?? 0, v.safe?.[1] ?? 0);
    const spinning = W.some(w => w.slipV > 1.5 && w.N > 300), slow = Math.hypot(v.v[0], v.v[2]) < .45;
    v.stuckT = slow && (inp.gas > .3 || ((!man || self) && inp.brake > .3)) && !(man && !self && v.want === 0) && (spinning || v.belly > .15) && maxSink > .12 ? (v.stuckT || 0) + dt : Math.max(0, (v.stuckT || 0) - dt * (slow ? .15 : 3)); v.stuckT = Math.min(v.stuckT, 3);
    v.maxSink = maxSink;
  };
  rot(); return v;
}
