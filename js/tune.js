// Workshop parts and what they do to the TB48: torque curve, boost, rev limit, and the numbers a chassis dyno would read at the wheels.
// Anchors: stock TB48 autos read about 116-134 kW at the wheels; intake + headers + 3" pipe + tune about +36 kW; a small 0.45 bar turbo about 195 kW; big built turbo engines in the Gulf 450 hp and up.
import { CARS } from './cars.js';
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => x < a ? a : x > b ? b : x, S = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// The engines: crank torque through the measured points, rev limits (stock, chip, built turbo, race cams), idle, dyno run ratio. 4.0 V6: 360 Nm at 3800, 170 kW at 5200.
const curve = CURVE => { const SL = CURVE.map((p, i) => { if (!i || i === CURVE.length - 1) return 0; const a = CURVE[i - 1], c = CURVE[i + 1], u = (p[1] - a[1]) / (p[0] - a[0]), v = (c[1] - p[1]) / (c[0] - p[0]); return u * v <= 0 ? 0 : 2 * u * v / (u + v); });
return n => { for (let i = 1; i < CURVE.length; i++) if (n < CURVE[i][0]) { const a = CURVE[i - 1], b = CURVE[i], h = b[0] - a[0], t = clamp((n - a[0]) / h, 0, 1), q = t * t, c = q * t; return (2 * c - 3 * q + 1) * a[1] + (c - 2 * q + t) * h * SL[i - 1] + (3 * q - 2 * c) * b[1] + (c - q) * h * SL[i]; } return 0; }; };   // smooth through the measured points
const ENG = {
  tb48: { base: curve([[0, 160], [800, 255], [1500, 330], [2500, 378], [3600, 400], [4800, 362], [5500, 305], [6200, 232], [7000, 130], [7600, 0]]), lim: [5700, 6200, 6500, 6600], idle: 780, end: 7600 },
  gr1: { base: curve([[0, 140], [800, 222], [1500, 288], [2500, 336], [3800, 360], [4600, 343], [5200, 312], [5800, 262], [6500, 185], [7200, 95], [7800, 0]]), lim: [5800, 6300, 6600, 6700], idle: 720, end: 7800 },
};
export const STOCK = { exhaust: 'stock', headers: 'stock', intake: 'stock', chip: 'stock', cam: 'stock', turbo: 'none', rim: 'stock', tyre: 'ht', lift: 'stock' };
export const PARTS = {
  exhaust: { ar: 'القزوز', opt: { stock: ['وكالة', 'دبتين، هادي'], half: ['نص كاتم', 'دبة وحدة، صوت ثقيل'], steel: ['ستانلس 3 إنش', 'دبة ستريت، صوت صافي'], open: ['مفتوح', 'بدون دبة، أعلى صوت'] } },
  headers: { ar: 'الهدرز', opt: { stock: ['وكالة', 'زهر'], tube: ['هدرز', '6 مواسير متساوية'] } },
  intake: { ar: 'الفلتر', opt: { stock: ['وكالة', 'علبة مقفلة'], open: ['فلتر مكشوف', 'ينسمع السحب'] } },
  cam: { ar: 'الكامات', opt: { stock: ['وكالة', ''], race: ['كامات', 'أقوى فوق، يرجّ واقف'] } },
  chip: { ar: 'البرمجة', opt: { stock: ['وكالة', 'يفصل 5700'], tune: ['برمجة', 'يفصل 6200'], pop: ['باك فاير', 'يفرقع ويطلع نار'] } },
  turbo: { ar: 'التيربو', opt: { none: ['بدون', ''], small: ['تيربو 8 psi', 'مكينة وكالة'], big: ['تيربو 20 psi', 'مكينة مبنية'] } },
  rim: { ar: 'الرنقات', opt: { stock: ['وكالة', 'سوبر سفاري'], obaid: ['بو عبيد', 'ثلاث أذرع 16'], enkei: ['انكاي', 'RPT1 مقاس 16'], lock: ['بيدلوك', '16 ذراع'], five: ['خمس مشقوقة', 'فضي بحافة مخروطة'], roh: ['ROH', 'ست أذرع'], twin: ['سبع مزدوجة', 'وجه مسطح بمسامير'], seven: ['سبع أذرع', 'ألمنيوم مخروط'], six: ['ست غويطة', 'حافة عميقة'] } },
  tyre: { ar: 'التواير', opt: { ht: ['وكالة', '265 عادي'], sh: ['شاهين 900', 'بالون للرملة'], mt: ['مسنن', '285 للطين'] } },
  lift: { ar: 'الارتفاع', opt: { stock: ['وكالة', ''], up: ['رفعة 2 إنش', 'مساحة للتواير'], low: ['تنزيل', 'نازلة 5 سم'], slam: ['تنزيل كامل', 'نازلة 11 سم وقاسية، تنقز مع السرعة'] } },
};
export const partsOf = car => Object.fromEntries(Object.entries(PARTS).map(([k, p]) => [k, { ar: p.ar, opt: { ...p.opt, ...(car.parts[k] || {}) } }]));
export const clean = m => { const o = { ...STOCK }; for (const k in PARTS) if (m && Object.hasOwn(PARTS[k].opt, m[k])) o[k] = m[k]; return o; };
const TURBO = { none: null, small: { psi: 8, on: 1500, full: 2700, tau: .38, gain: .78 }, big: { psi: 20, on: 2500, full: 4000, tau: .75, gain: .74 } };
// rolling radius, half width of the print, sinking, rolling loss, grip on firm ground / sand / mud, how much the wall gives when aired down
export const TYRES = { ht: { r: .395, w: .125, sink: 1, dig: 1, digMud: 1, hard: 1, sand: 1, mud: 1, squat: .035, wet: 0 }, sh: { r: .430, w: .140, sink: .62, dig: 1.12, digMud: 1.3, hard: .84, sand: 1.02, mud: .66, squat: .052, wet: .16 }, mt: { r: .417, w: .150, sink: .93, dig: 1.18, digMud: .82, hard: .93, sand: .97, mud: 1.34, squat: .034, wet: .05 } };
// height, spring rate, damping, and where the bump stops start. Cut to the stops the car has hardly any travel or damping left, so it hops: v0 + v1 * speed is how fast the springs move before they fight back
export const RIDE = { up: { y: .05, k: 1.12, c: 1.1, stop: .10 }, stock: { y: 0, k: 1, c: 1, stop: .10 }, low: { y: -.05, k: 1.45, c: 1.05, stop: .07 }, slam: { y: -.11, k: 2.2, c: .24, stop: .045, hop: .3, v0: .015, v1: .0125 } };
const RIMKG = { stock: 0, obaid: -.6, enkei: -4, lock: 3, five: -.4, roh: -1.2, twin: .8, seven: -.6, six: .3 }, TYREKG = { ht: 0, sh: 7, mt: 9 };

export function build(mods, car = CARS.patrol) {
  const E = ENG[car.eng], base = E.base, m = clean(mods), t = TURBO[m.turbo], ex = { stock: [0, 0], half: [.018, 0], steel: [.036, 0], open: [.044, -.045] }[m.exhaust], tb = !!t;
  const limit = m.turbo === 'big' ? E.lim[2] : m.cam === 'race' ? E.lim[3] : m.chip === 'stock' ? E.lim[0] : E.lim[1], tuned = m.chip !== 'stock';
  const na = n => { const hi = S(1800, 4600, n), lo = 1 - S(1200, 2700, n); let k = 1 + ex[0] * hi + ex[1] * lo; if (tb) k *= m.exhaust === 'stock' ? .96 : 1; else if (m.headers === 'tube') k *= 1.018 + .032 * hi; if (m.intake === 'open') k *= 1 + .038 * hi; if (tuned) k *= m.turbo === 'none' ? 1.055 + .025 * hi : 1.03;
    if (m.cam === 'race') return base(n * .945) * k * (1 - .085 * lo + .022 * S(3000, 4600, n)); return base(n) * k; };
  const steady = n => t ? S(t.on, t.full, n) : 0, bar = t ? t.psi * .0689 : 0, torque = (n, boost = null) => n > E.end ? 0 : na(n) * (1 + (boost ?? bar * steady(n)) * (t ? t.gain : 0));
  const T = { mods: m, torque, limit, bar, turbo: t, eng: car.eng, tyre: m.tyre === 'ht' ? { ...TYRES.ht, r: car.R } : TYRES[m.tyre], lift: RIDE[m.lift].y, ride: RIDE[m.lift], IW: 2.4 + (RIMKG[m.rim] * .03 + TYREKG[m.tyre] * .11), man: tb ? 'turbo' : m.headers === 'tube' ? 'tube' : 'cast', pops: m.chip === 'pop' ? 1 : m.exhaust === 'stock' ? 0 : tuned ? .22 : .12, idle: E.idle + (m.cam === 'race' ? 100 : 0), steady };
  let p = [0, 0], q = [0, 0]; for (let n = 1000; n <= limit; n += 25) { const w = torque(n), kw = w * n * Math.PI / 30000; if (kw > p[0]) p = [kw, n]; if (w > q[0]) q = [w, n]; } T.peakKW = p; T.peakNm = q; return T;
}
// drivetrain: gears, fan, two axles and tyres on rollers eat a share plus a fixed drag
export const wheelKW = (kw, n, box) => Math.max(0, kw * (box === 'manual' ? .855 : .80) - (4 + n * .0026));
export const HP = 1.35962;      // metric horsepower, as Gulf dynos print
export function readout(T, box) { let hp = [0, 0], nm = [0, 0]; for (let n = 1500; n <= T.limit; n += 25) { const k = wheelKW(T.torque(n) * n * Math.PI / 30000, n, box), w = k * 30000 / Math.PI / n; if (k * HP > hp[0]) hp = [k * HP, n]; if (w > nm[0]) nm = [w, n]; } return { hp, nm }; }
