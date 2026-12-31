// The parts shelf: pick a category, pick a part, see the power at the wheels, and hold the button to hear it.
import { partsOf, build, clean, readout } from './tune.js';
export const LOOK = { exhaust: 'tail', headers: 'hood', intake: 'hood', cam: 'hood', chip: 'tail', turbo: 'hood', rim: 'wheel', tyre: 'wheel', lift: 'side' };
const ORDER = ['exhaust', 'rim', 'tyre', 'lift', 'chip', 'turbo', 'headers', 'intake', 'cam'];
export function createWorkshop($, S) { // S: car, mods(), box(), set(mods), look(name)
  let cat = 'exhaust'; const PARTS = partsOf(S.car), w = { rev: 0 }, base = {};
  const el = (t, x, c) => { const e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; return e; };
  const cats = ORDER.map(k => { const b = el('button', PARTS[k].ar); b.dataset.v = k; b.onclick = () => w.open(k); $('shCat').append(b); return b; });
  function opts() { const m = S.mods(); $('shOpt').replaceChildren(...Object.entries(PARTS[cat].opt).map(([v, [n, d]]) => { const b = el('button'), on = m[cat] === v; b.append(el('b', n)); if (d) b.append(el('span', d)); b.dataset.v = v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.onclick = () => { S.set(clean({ ...S.mods(), [cat]: v })); for (const q of $('shOpt').children) { const y = q.dataset.v === v; q.classList.toggle('on', y); q.setAttribute('aria-pressed', y); } power(); }; return b; })); $('shOpt').querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }
  function power() { const bx = S.box(), hp = Math.round(readout(build(S.mods(), S.car), bx).hp[0]), st = base[bx] ??= Math.round(readout(build({}, S.car), bx).hp[0]); $('shHp').textContent = hp; $('shUp').textContent = hp - st > 0 ? `+${hp - st} عن الوكالة` : hp < st ? `${st - hp} أقل من الوكالة` : 'قوة الوكالة'; }
  w.open = (k = cat) => { cat = k; for (const b of cats) { const on = b.dataset.v === k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); if (on) b.scrollIntoView({ block: 'nearest', inline: 'center' }); } opts(); power(); S.look(LOOK[k]); };
  const r = $('shRev'), up = on => { w.rev = on ? 1 : 0; r.classList.toggle('on', on); }; r.addEventListener('pointerdown', e => { e.preventDefault(); try { r.setPointerCapture(e.pointerId); } catch {} up(true); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) r.addEventListener(n, () => up(false)); r.addEventListener('keydown', e => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); up(true); } }); r.addEventListener('keyup', () => up(false)); r.addEventListener('contextmenu', e => e.preventDefault());
  return w;
}
