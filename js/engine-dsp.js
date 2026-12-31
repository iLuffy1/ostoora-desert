// Two six-cylinder engines as a sound source (the TB48 straight six and the 4.0 V6), sample by sample: blow-down pulses in firing order run through manifold runners, pipe, muffler and tailpipe.
// The same file is the AudioWorklet module, the fallback for browsers without worklets, and what the tests listen to.
// Outputs: 0 tailpipe, 1 intake, 2 engine block (valve train, combustion knock, fan, turbo).
// len: pipe to muffler and muffler to tip in metres; pass/lp: what the muffler lets through; back: what it throws back; rasp: wave steepening; hiss: turbulence; gain
export const PIPES = {
  stock: { len: [2.5, 1.5], pass: .42, lp: 430, lp2: 900, back: .16, box: .30, rasp: .25, hiss: .16, tip: 1500, boom: .07, gain: 1.45 },
  half: { len: [2.4, 1.5], pass: .62, lp: 820, lp2: 2100, back: .22, box: .34, rasp: .7, hiss: .22, tip: 2600, boom: .20, gain: 1.35 },
  steel: { len: [2.6, 1.6], pass: .84, lp: 1700, lp2: 4200, back: .12, box: .20, rasp: 1.0, hiss: .20, tip: 4200, boom: .34, gain: 1.15 },
  open: { len: [2.2, .9], pass: 1, lp: 5200, lp2: 9000, back: .0, box: 0, rasp: 1.5, hiss: .16, tip: 6500, boom: .52, gain: 1.35 },
};
// runner lengths in firing order. The cast manifold is uneven, front three against rear three, which is where the growl comes from; tubular headers are equal and sing
// in the V6 the banks take turns and the left one has the longer way to the join, so every second pulse comes late and softer: a harder, drier note
const ENG = {
  tb48: { run: { cast: [.72, .30, .50, .44, .60, .37], tube: [.82, .80, .81, .80, .82, .81], turbo: [.44, .22, .30, .30, .36, .26] }, uneven: { cast: [1.10, .89, 1.06, .93, 1.12, .90], tube: [1.02, .985, 1.03, .99, 1.01, .975], turbo: [1.07, .93, 1.05, .95, 1.06, .94] }, blow: 1, gain: 1, tick: 1, block: [[142, .018, .9], [318, .010, .9], [760, .0055, .8], [1420, .0032, .7], [2650, .0018, .55], [4300, .0011, .35]] },
  gr1: { run: { cast: [.34, .86, .40, .98, .30, .91], tube: [.70, .98, .71, .99, .70, .97], turbo: [.26, .74, .30, .80, .24, .77] }, uneven: { cast: [1.13, .86, 1.10, .84, 1.15, .88], tube: [1.07, .93, 1.05, .92, 1.08, .94], turbo: [1.09, .90, 1.07, .91, 1.08, .89] }, blow: .84, gain: 1.10, tick: 1.25, block: [[176, .015, .9], [402, .0085, .9], [910, .0048, .8], [1730, .0028, .75], [3150, .0016, .6], [5100, .0010, .4]] },
};
const TAU = Math.PI * 2, clamp = (x, a, b) => x < a ? a : x > b ? b : x;

class Modes { // a few ringing resonances
  constructor(sr, list) { this.n = list.length; this.a = new Float64Array(this.n); this.b = new Float64Array(this.n); this.g = new Float64Array(this.n); this.x = new Float64Array(this.n); this.y = new Float64Array(this.n); list.forEach(([f, t, g], i) => { const r = Math.exp(-1 / (t * sr)); this.a[i] = 2 * r * Math.cos(TAU * f / sr); this.b[i] = -r * r; this.g[i] = g * Math.sin(TAU * f / sr); }); }
  run(s) { let o = 0; for (let i = 0; i < this.n; i++) { const v = this.a[i] * this.x[i] + this.b[i] * this.y[i] + s * this.g[i]; this.y[i] = this.x[i]; this.x[i] = v; o += v; } return o; }
}

export class EngineDSP {
  constructor(sr, seed = 7) {
    this.sr = sr; this.s = seed; this.P = { rpm: 750, load: 0, fire: 1, burble: 0, shaft: 0, boost: 0, on: 1, open: 0, cam: 0 }; this.rpm = 750; this.load = 0; this.th = 0; this.fire = 1;
    this.env = new Float64Array(6); this.sm = new Float64Array(6); this.amp = new Float64Array(6); this.last = new Float64Array(6); this.str = new Float64Array(6);
    const N = 8192; this.N = N - 1; this.run = new Float64Array(N); this.f1 = new Float64Array(N); this.b1 = new Float64Array(N); this.f2 = new Float64Array(N); this.b2 = new Float64Array(N); this.bx = new Float64Array(N); this.w = 0;
    this.z = new Float64Array(24); this.pops = []; this.pe = 0; this.pd = .99; this.pn = 0; this.bov = 0; this.wph = 0; this.wph2 = 0; this.dr = 0; this.fan = 0; this.fanp = 0; this.cp = 0;
    this.inM = new Modes(sr, [[88, .030, 1], [172, .020, .8], [318, .010, .55], [610, .005, .30]]); this.inO = new Modes(sr, [[96, .022, .9], [205, .016, 1], [430, .009, .9], [980, .0035, .7], [1900, .0016, .45]]);
    this.setup('stock', 'cast'); }
  rnd() { this.s = (this.s * 1664525 + 1013904223) >>> 0; return this.s / 2147483648 - 1; }
  setup(pipe, man, eng = 'tb48') { const p = this.p = PIPES[pipe] || PIPES.stock, sr = this.sr, e = ENG[eng] || ENG.tb48; if (this.e !== e) { this.e = e; this.bl = new Modes(sr, e.block); } this.man = man; this.str.set(e.uneven[man]); const c1 = 520, c2 = 450; this.d = e.run[man].map(l => l / 560 * sr + 2); this.n1 = Math.round(p.len[0] / c1 * sr); this.n2 = Math.round(p.len[1] / c2 * sr); this.nb = Math.round(.52 / 400 * sr);
    const k = f => 1 - Math.exp(-TAU * f / sr); this.k = { wind: k(p.tip * .55), m1: k(p.lp), m2: k(p.lp2), tip: k(p.tip), eng: k(man === 'turbo' ? 700 : 1500), hp: k(24), n1: k(2600), n2: k(420), pop: k(3200), man: k(man === 'turbo' ? 520 : man === 'tube' ? 3600 : 1900), i: k(5200), nb: k(1800), bov: k(5200), bov2: k(900), fan: k(900), fan2: k(160) }; }
  pop(s) { this.pops.push(s); }
  // one block; each output may be null
  process(E, I, B, n) {
    const { sr, P, p, k, N, z, env, sm, amp, last, str, d } = this, kr = 1 - Math.exp(-1 / (.018 * sr)), kl = 1 - Math.exp(-1 / (.012 * sr)), tm = this.man === 'turbo', gE = p.gain * (tm ? .85 : 1) * this.e.gain, blow = this.e.blow, tkg = this.e.tick;
    for (let i = 0; i < n; i++) {
      const w1 = this.rnd(), w2 = this.rnd(); this.dr += (w1 - this.dr) * .00004;       // slow wander: no engine idles perfectly even
      this.rpm += (P.rpm * (1 + this.dr * 1.6 * (P.rpm < 1100 ? 1.5 : .35)) - this.rpm) * kr; this.load += (P.load - this.load) * kl; this.fire += (P.fire - this.fire) * .01; const rpm = Math.max(this.rpm, 30), L = this.load, on = P.on && rpm > 150 ? 1 : 0;
      this.th += rpm / 120 / sr; if (this.th >= 1) this.th -= 1; const w = this.w = (this.w + 1) & N;
      // exhaust valves: a sharp blow-down when the valve cracks open, then the piston pushing the rest out
      const tb = Math.exp(-1 / ((.00125 + 1.9 / rpm) * blow * sr)), rise = 1 - Math.exp(-1 / ((.00009 + .16 / rpm) * sr)); let flow = 0, comb = 0, suck = 0;
      for (let c = 0; c < 6; c++) { let q = this.th - c / 6; if (q < 0) q += 1; const x = q * 720 - 132 + (P.cam ? 14 : 0);
        if (x >= 0 && last[c] < 0) { const rough = rpm < 1100 ? (P.cam ? .34 : .13) : .055, cut = this.fire > .5 ? 1 : this.rnd() * .5 + .5 < this.fire ? 1 : 0; let a = (.10 + .90 * Math.pow(L, .82) * (1 + P.boost * .75)) * cut + (1 - cut) * .05; a *= str[c] * (1 + rough * this.rnd());
          if (P.burble > 0 && L < .12 && rpm > 1500 && this.rnd() * .5 + .5 < P.burble * .34) { a += .35 + .9 * Math.abs(this.rnd()) * P.burble; this.pn = Math.max(this.pn, .5 * P.burble); } amp[c] = a * on; env[c] = amp[c]; }
        last[c] = x; env[c] *= tb; sm[c] += (env[c] - sm[c]) * rise; let f = sm[c]; if (x > 30 && x < 236) f += Math.sin((x - 30) / 206 * Math.PI) * (.085 + .13 * L * (1 + P.boost * .5)) * on;
        if (f > 1e-5) { const t = d[c], j = t | 0, r = t - j; this.run[(w + j) & N] += f * (1 - r); this.run[(w + j + 1) & N] += f * r; } flow += f;
        const y = q * 720; if (y < 26) comb += Math.sin(y / 26 * Math.PI) * (.25 + .75 * L) * str[c]; if (y > 368 && y < 580) suck += Math.sin((y - 368) / 212 * Math.PI); }
      let s = this.run[w]; this.run[w] = 0; z[0] += (s - z[0]) * k.man; s = z[0];
      // afterfire: a charge going off inside the pipe
      if (this.pops.length && this.pe < .25) { const q = this.pops.shift(); this.pe += q * 2.6; this.pd = Math.exp(-1 / ((.0022 + .0035 * q) * sr)); this.pn = Math.max(this.pn, q); } this.pe *= this.pd; this.pn *= 1 - 1 / (.011 * sr); z[1] += (this.pe - z[1]) * .16; z[2] += (w2 - z[2]) * k.pop; const boom = z[1] * (1 + .55 * z[2]) + this.pn * z[2] * .9;
      // pipe one: valves to muffler. Reflections at both ends give it its own note
      const back1 = this.b1[(w - this.n1) & N]; z[3] += (back1 - z[3]) * k.eng; const go = s + z[3] * (tm ? .30 : .52) + boom * p.boom * .4; this.f1[w] = go;
      const a0 = this.f1[(w - this.n1) & N]; let sh = clamp(a0 * p.rasp * 5.5, -9, 11), j = sh | 0, r = sh - j; if (r < 0) { r += 1; j--; } const u = w - this.n1 + j; const arr = this.f1[u & N] * (1 - r) + this.f1[(u + 1) & N] * r;   // loud parts of the wave travel faster and stack up into a crack
      // muffler: absorbs the top, throws some back, its chamber rings
      const back2 = this.b2[(w - this.n2) & N], bx = this.bx[(w - this.nb) & N], mi = arr + bx * p.box; this.bx[w] = mi * -.62; z[4] += (mi - z[4]) * k.m1; z[5] += (z[4] - z[5]) * k.m2; const tr = p.lp > 3000 ? z[5] : z[4] * .45 + z[5] * .55;
      z[6] += (w1 - z[6]) * k.n1; z[7] += (z[6] - z[7]) * k.n2; z[17] += (z[6] - z[7] - z[17]) * k.wind; const wind = z[17] * p.hiss * Math.pow(Math.abs(arr) + .015, 1.35); this.b1[w] = -arr * p.back + back2 * (1 - p.back) * .8;
      this.f2[w] = tr * p.pass + wind + boom * p.boom; const e2 = this.f2[(w - this.n2) & N]; z[8] += (e2 - z[8]) * k.tip; this.b2[w] = -z[8] * .74;
      // what leaves the tip: pressure follows the change of flow
      const df = e2 - z[9]; z[9] = e2; z[10] += (e2 - z[10]) * k.hp; let o = (e2 - z[10]) * .42 + df * (sr / 48000) * 3.1; if (E) E[i] = Math.tanh(o * gE * 1.9) * .92;
      // intake: the pistons pulling through the throttle, plus rush of air
      if (I) { z[11] += (w2 - z[11]) * k.i; const thr = .12 + .88 * L, pull = -suck * thr * on, dp = pull - z[12]; z[12] = pull; const air = z[11] * thr * L * (.05 + rpm / 6200 * .16) * (.4 + suck); let x = P.open ? this.inO.run(pull * .10 + dp * 4 + air * .55) * .55 + air * .5 : this.inM.run(pull * .07 + dp * 3 + air * .10) * .30; 
        if (tm) { const f = 900 + 7400 * P.shaft; this.wph += f / sr; this.wph -= this.wph | 0; this.wph2 += f * 1.502 / sr; this.wph2 -= this.wph2 | 0; const g = Math.pow(P.shaft, 1.7); x += (Math.sin(TAU * this.wph) * .022 + Math.sin(TAU * this.wph2) * .007 + z[11] * .055) * g * (.25 + L); } 
        if (this.bov > .002) { this.bov *= 1 - 1 / (.13 * sr); z[13] += (w1 - z[13]) * k.bov; z[14] += (z[13] - z[14]) * k.bov2; x += (z[13] - z[14]) * this.bov * (1 + .5 * Math.sin(this.bov * 60)) * .75; } I[i] = Math.tanh(x * .055 * (P.open ? 2.2 : 1)); }
      // block: combustion knock, valve train, fan
      if (B) { const cp = this.cp; this.cp = comb; const tk = this.th * 24 % 1, tick = tk < rpm / 120 * 24 / sr ? (.5 + .5 * w1) * (.35 + rpm / 5200) : 0; const m = this.bl.run((comb - cp) * 9 * (.5 + L * .8) * on + tick * 1.1 * tkg * on); this.fan += rpm * 1.05 / 60 * 9 / sr; this.fan -= this.fan | 0; const fv = Math.min(1, rpm / 5600); z[15] += (w2 - z[15]) * k.fan; z[16] += (z[15] - z[16]) * k.fan2; const fn = (z[15] - z[16]) * fv * fv * (.55 + .45 * Math.sin(TAU * this.fan)) * .55 + Math.sin(TAU * this.fan) * fv * fv * .02; B[i] = Math.tanh(m * .012 + fn * .55); }
    }
    for (let i = 0; i < 24; i++) if (Math.abs(z[i]) < 1e-20) z[i] = 0;
  }
  message(m) { if (m.p) Object.assign(this.P, m.p); if (m.pipe) this.setup(m.pipe, m.man, m.eng); if (m.pop) this.pop(m.pop); if (m.bov) this.bov = m.bov; }
}

if (typeof AudioWorkletProcessor !== 'undefined' && typeof registerProcessor === 'function') {
  registerProcessor('tb48', class extends AudioWorkletProcessor {
    constructor() { super(); this.d = new EngineDSP(sampleRate); this.port.onmessage = e => { if (e.data.stop) this.end = true; else this.d.message(e.data); }; }
    process(_, out) { this.d.process(out[0][0], out[1][0], out[2][0], out[0][0].length); return !this.end; }
  });
}
