// One dyno run, no graphics: the rollers' inertia sets how fast the revs climb, a turbo needs time to spool, and the reading is what reaches the rollers.
import { wheelKW, HP } from './tune.js'; import { createBackfire } from './backfire.js';
const RATIO = 4.1;       // fourth gear is one to one, so only the final drive counts
export function createRun(T, box, rnd = Math.random) {
  const e = { rpm: T.idle, throttle: 0, boost: 0, shaft: 0, fire: 1, engineOn: true, bov: 0, cutT: 0 }, r = { e, phase: 'warm', t: 0, pts: [], hp: 0, nm: 0, done: false, peak: { hp: [0, 0], nm: [0, 0] }, pops: [] }, bang = createBackfire(rnd); let hold = 0, fh = 0, fn = 0, last = 0, wob = 0;
  r.update = dt => { r.t += dt; let gas = 0; const n0 = e.rpm;
    if (r.phase === 'warm') { gas = .22; e.rpm += (1650 - e.rpm) * Math.min(1, dt * 1.5); if (r.t > 2.6) r.phase = 'pull'; } else if (r.phase === 'pull' || r.phase === 'limit') gas = 1;
    e.throttle += (gas - e.throttle) * Math.min(1, dt * (gas > e.throttle ? 14 : 22));
    if (T.turbo) { const g = T.steady(e.rpm) * e.throttle; e.shaft += (g - e.shaft) * dt / (g > e.shaft ? T.turbo.tau * .6 : .45); if (e.throttle < .3 && e.boost > T.bar * .4 && gas < .1) e.bov = e.boost / T.bar; e.boost = T.bar * e.shaft * (e.throttle < .3 ? e.throttle / .3 : 1); }
    if (e.cutT > 0) e.cutT -= dt; else if (e.rpm > T.limit) e.cutT = .055; e.fire = e.cutT > 0 ? 0 : 1;
    const Nm = T.torque(e.rpm, e.boost) * e.throttle * e.fire, kw = wheelKW(Nm * e.rpm * Math.PI / 30000, e.rpm, box), wn = kw * 30000 / Math.PI / Math.max(600, e.rpm); wob += (rnd() - .5 - wob) * Math.min(1, dt * 14);
    if (r.phase === 'pull' || r.phase === 'limit') { e.rpm += (e.fire ? wn * 1.42 : -900) * dt; fh += (kw * HP - fh) * Math.min(1, dt * 16); fn += (wn - fn) * Math.min(1, dt * 16); }
    if (r.phase === 'pull') { r.hp = fh * (1 + wob * .012); r.nm = fn * (1 + wob * .012); if (e.throttle > .97 && e.rpm > 1900 && e.rpm > last + 22) { last = e.rpm; r.pts.push([e.rpm, r.hp, r.nm]); if (r.hp > r.peak.hp[0]) r.peak.hp = [r.hp, e.rpm]; if (r.nm > r.peak.nm[0]) r.peak.nm = [r.nm, e.rpm]; } if (e.cutT > 0) { r.phase = 'limit'; hold = .75; } }
    else if (r.phase === 'limit') { if ((hold -= dt) < 0) r.phase = 'coast'; }
    else if (r.phase === 'coast') { r.hp *= Math.exp(-dt * 6); r.nm *= Math.exp(-dt * 6); e.rpm -= (380 + e.rpm * .13) * dt; if (e.rpm < 1500) { r.phase = 'idle'; r.done = true; } } else if (r.phase === 'idle') { r.hp = r.nm = 0; e.rpm += (T.idle - e.rpm) * Math.min(1, dt * 2.5); }
    bang.update(dt, { rpm: e.rpm, throttle: e.throttle, cut: e.cutT > 0, shift: false }, T.pops, k => r.pops.push(k)); r.accel = (e.rpm - n0) / Math.max(dt, 1e-4); return r; };
  r.wheel = () => r.phase === 'idle' ? 0 : e.rpm * Math.PI / 30 / RATIO; return r;
}
