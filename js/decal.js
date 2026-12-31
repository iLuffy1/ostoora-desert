// The Land Cruiser 79's factory side stripes, drawn from scratch in the pixels of the maker's side drawing (one pixel = 2.798 mm)
// and laid on the paint by the shader, so they keep fine lines and fades at any model quality.
import * as T from '../vendor/three.min.js';
export const AREA = [130, 408, 1820, 546], PXM = 3.180 / 1136.5, PX = (x, y) => [262.5 + (1.590 - x) / PXM, 797.2 - y / PXM];
const DK = '#38141a', DK2 = '#2b1015', BR = '#6a2c2e', RED = '#b41f33', HOT = '#cf2c4c', GD = '#cf9f52', LG = '#dcab78';
const warp = x => x <= 700 || x > 1000 ? x : 700 + (x - 700) * .925;      // the photographed door runs a little longer than the drawn one

export function drawStripes(scale) {
  const c = document.createElement('canvas'); c.width = Math.round((AREA[2] - AREA[0]) * scale); c.height = Math.round((AREA[3] - AREA[1]) * scale); const g = c.getContext('2d'); g.scale(scale, scale); g.translate(-AREA[0], -AREA[1]); g.lineJoin = 'round';
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const path = (p, open) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(warp(x), y) : g.moveTo(warp(x), y)); if (!open) g.closePath(); };
  const fill = (p, col) => { path(p); g.fillStyle = col; g.fill(); }, line = (p, col, w) => { path(p, true); g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'butt'; g.stroke(); };
  const lin = (x0, y0, x1, y1, ...s) => { const q = g.createLinearGradient(warp(x0), y0, warp(x1), y1); s.forEach(([t, col]) => q.addColorStop(t, col)); return q; };
  // broken two-tone pattern inside the red fields
  const camo = (p, base, dark, n, size = 1, a = 1) => { g.save(); path(p); g.clip(); const xs = p.map(q => warp(q[0])), ys = p.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); g.fillStyle = base; g.fillRect(x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2); g.fillStyle = dark; g.globalAlpha = a;
    for (let i = 0; i < n; i++) { const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0), r = (1.2 + rnd() * 2.6) * size, k = 5 + (rnd() * 4 | 0), t = rnd() * 6.3, e = .5 + rnd() * .5; g.beginPath(); for (let j = 0; j < k; j++) { const w = t + j / k * 6.283, q = r * (.45 + rnd() * .85), u = Math.cos(w) * q * 1.6, v = Math.sin(w) * q * e; g.lineTo(x + u, y + v + u * .25); } g.closePath(); g.fill(); } g.restore(); };

  // ---- wing and door: the upper band climbs from the door over the wheel arch and drops to a point at the lamp
  const top = [[924, 456.8], [512, 456.8], [483, 437.5], [460, 420.6], [455, 418.4], [449, 417.8], [400, 418.2], [335, 419.6], [234, 422.6], [172, 427], [166, 429.5], [161, 434], [133, 469.5]];
  const low = [[151, 469.5], [159, 459], [168, 450], [176, 444], [191, 438.4], [209, 435], [248, 432.6], [335, 431], [368, 430.8], [386, 431.4], [398, 433.4], [409, 438], [423, 448], [433, 460], [441, 472.4], [446, 477.6], [841, 477.6], [843, 472.8], [924, 472.8]];
  fill([...top, ...low], DK);
  const inn = [[924, 464], [523, 464], [516, 461.5], [509, 457.6], [480.5, 438.6], [458.5, 422.3], [454, 420.4], [449, 419.8], [400, 420.2], [335, 421.6], [234, 424.6], [173, 429], [168, 431], [163.4, 435.4], [138, 467.6]], inl = [[150, 467.6], [157.5, 457.6], [166.6, 448.6], [175, 442], [190.4, 436.4], [208.6, 433], [248, 430.4], [335, 428.9], [368, 428.7], [388, 429.4], [401, 431.6], [414, 438], [430, 452], [441, 465], [446, 473.2], [924, 473.2]];
  camo([...inn, ...inl], lin(560, 0, 700, 0, [0, HOT], [1, '#d2404a']), '#7d1c30', 620, 1.15, .85);
  line(inn, LG, 1.5); line(inl.slice(0, 9), LG, 1.3);
  fill([[388, 429], [401, 431.4], [413, 437.4], [430, 443], [456.5, 472.6], [449, 472.6], [436, 456], [424, 443.6], [410, 435.4], [399, 431.8]], lin(0, 430, 0, 472, [0, LG], [.45, '#e8c877'], [1, '#d9b25e']));
  // the door line turns from red to gold and folds down into the rear panel
  g.save(); path([[600, 465.2], [924, 465.2], [924, 472.9], [600, 472.9]]); g.clip(); g.fillStyle = lin(640, 0, 780, 0, [0, 'rgba(210,60,74,0)'], [.45, '#d9704c'], [1, '#d8a850']); g.fillRect(560, 460, 400, 20); g.restore(); line([[523, 465.2], [924, 465.2]], '#d9a35c', 1.4);
  // bare paint between the outline and the band
  g.globalCompositeOperation = 'destination-out'; fill([[513.5, 460.2], [924, 460.2], [924, 463.4], [524, 463.4], [518, 461.9]], '#000'); g.globalCompositeOperation = 'source-over'; line([[511.5, 458.4], [924, 458.4]], BR, 3.4);
  // second, thinner line hugging the arch
  fill([[158, 469.5], [166, 459.4], [179.5, 447.4], [195.5, 441.8], [225, 438.8], [335, 436.8], [377, 436.4], [395.5, 440.6], [409, 449.4], [423, 462], [437.5, 476.5], [430.7, 476.5], [416, 467.4], [400, 455.6], [386, 449.2], [368, 446], [335, 445.8], [225, 448], [195.5, 451.2], [183, 455.4], [173, 462], [167, 469.5]], '#52202a');
  line([[161, 468.8], [168, 460.4], [180.6, 449.6], [196, 444], [225, 441], [335, 439], [376, 438.6], [394, 442.8], [407.6, 451.6], [421, 463.6], [434, 476]], LG, 1.2);

  // ---- lower field across wing and door
  fill([[445.5, 482.3], [714, 482.3], [703.5, 493], [686, 509], [662, 529], [655, 533.4], [646, 535.6], [472, 535.6], [469, 533.4]], DK2);
  camo([[466, 487], [700, 487], [691.5, 492.4], [506, 494], [500, 501], [506, 508.4], [655.5, 508.4], [642, 519.6], [636, 522], [500, 523], [486, 526]], RED, '#6b1826', 330, 1.35, .95);
  fill([[540, 489.6], [681, 489.6], [677, 491.6], [540, 491.6]], DK2); fill([[682.5, 487], [688, 487], [680, 492.4], [674.5, 492.4]], DK2);
  fill([[672.5, 509], [676.5, 509], [655, 524.4], [649, 526.8], [640, 527.6], [640, 526], [648, 524.4], [654, 521.8]], RED);
  fill([[456.5, 487], [463.4, 487], [479.6, 526], [473.4, 523.4]], lin(0, 487, 0, 526, [0, '#d8aa62'], [1, '#8a5a30']));
  // rear lower strip with its fade
  fill([[700, 509], [845, 509], [830, 516.4], [700, 516.4]], lin(712, 0, 830, 0, [0, 'rgba(216,178,110,0)'], [.38, 'rgba(208,164,88,.9)'], [.62, '#5f3326'], [.75, DK2]));
  fill([[688, 529], [700, 520], [704, 516.6], [709, 515.6], [829, 515.6], [840, 508], [924, 508], [924, 512], [908, 519.4], [893, 524.6], [871, 528.4], [850, 529]], DK2);
  const rl = [[702, 523.8], [709, 518], [829, 518], [836, 514.6], [844, 508.8], [905, 508.8], [893, 517], [880, 521.8], [866, 523.8]]; camo(rl, '#a81c2c', '#d06a3c', 0); g.save(); path([[832, 518], [844, 508.8], [905, 508.8], [893, 517], [880, 521.8], [840, 523.8]]); g.clip(); for (let i = 0; i < 110; i++) { g.fillStyle = i % 2 ? '#d0703c' : '#c23a34'; g.globalAlpha = .7; g.beginPath(); g.arc(warp(832 + rnd() * 74), 508 + rnd() * 16, .5 + rnd() * .9, 0, 7); g.fill(); } g.restore();
  // upper rear panel: pale, gold, dark, then two folds of gold and the mottled corner
  fill([[714, 477.6], [838, 477.6], [838, 492.4], [704, 492.4]], lin(716, 0, 835, 0, [0, 'rgba(214,180,120,0)'], [.45, '#c8995a'], [.72, '#5c3024'], [.86, DK2]));
  fill([[830, 473], [874, 473], [858, 492.4], [812, 492.4]], DK2); fill([[837.6, 477], [840.4, 477], [825.6, 492.4], [821.4, 492.4]], '#c18c4c'); fill([[850, 472.4], [882, 472.4], [872, 475.6], [857, 492.4], [842, 492.4], [846, 484]], lin(0, 472, 0, 492, [0, '#dcae58'], [1, '#a87638']));
  fill([[856, 492.6], [870, 476], [875, 471.8], [881, 470], [924, 470], [924, 492.6]], DK2); camo([[861, 491.6], [873, 477.4], [877, 474], [883, 472.6], [924, 472.6], [924, 491.6]], '#cf7a3a', '#c4352c', 90, .8, .75);
  // the dark bar with two gold lines that ties both fields together
  fill([[506, 492.4], [924, 492.4], [924, 508.6], [506, 508.6]], DK2); const loop = [[924, 497.2], [514, 497.2], [509.5, 498.4], [506.4, 501.4], [509.5, 504.8], [514, 506], [924, 506]]; line(loop, '#c68e52', 1.7);

  // ---- tray, ahead of the wheel arch
  fill([[1042, 484.6], [1090, 484], [1100, 480], [1122, 459], [1134, 454], [1287.5, 454], [1259.5, 505], [1042, 505]], DK2); fill([[1042, 454], [1287.5, 454], [1285.5, 458], [1042, 458]], BR);
  fill([[1042, 459.4], [1129, 459.4], [1098, 482.6], [1086, 484.8], [1042, 484.8]], lin(1042, 0, 1118, 0, [0, '#dcb868'], [.45, '#cda050'], [.78, '#6a3626'], [1, DK2]));
  { const f = [[1138, 493], [1150, 482], [1160, 468.6], [1166, 466], [1281, 466], [1270, 486], [1263, 497], [1140, 497]]; camo(f, HOT, '#7a1c2a', 150, 1.4, .8); fill(f, lin(0, 474, 0, 496, [0, 'rgba(43,16,21,0)'], [1, DK2])); }
  line([[1282.5, 459], [1152, 459], [1146, 460.6], [1140, 465], [1116, 486.4], [1107, 491.6], [1097, 494.4], [1086, 495.4], [1042, 495.4]], GD, 3); line([[1144, 463.6], [1112, 490]], '#c8944c', 1.6); line([[1281, 463.2], [1158, 463.2], [1151, 466.4], [1130, 487]], '#8e2430', 1);
  line([[1042, 502], [1261, 502]], '#c09050', 1.4);
  g.globalCompositeOperation = 'destination-out'; line([[1137, 457.6], [1130, 461.4], [1106, 481.8], [1098, 486.4], [1088, 488.4], [1042, 488.6]], '#000', 2.8); g.globalCompositeOperation = 'source-over';

  // ---- tray, behind the arch: red field, then lines running out to the corner
  fill([[1549.5, 450], [1674, 450], [1674, 501], [1582, 501]], DK2); { const f = [[1557, 461], [1658, 461], [1658, 496], [1576.5, 496]]; camo(f, HOT, '#7a1c2a', 120, 1.4, .8); fill(f, lin(0, 470, 0, 495, [0, 'rgba(43,16,21,0)'], [1, DK2])); }
  fill([[1549.5, 450], [1812, 450], [1809, 453.8], [1552, 453.8]], BR); fill([[1552.4, 454.2], [1809, 454.2], [1806, 457.4], [1554.4, 457.4]], GD); fill([[1660, 458], [1806, 458], [1804, 460.2], [1660, 460.2]], BR); fill([[1660, 461.8], [1804, 461.8], [1801, 464.2], [1660, 464.2]], lin(1660, 0, 1804, 0, [0, BR], [.7, BR], [1, 'rgba(106,44,46,.55)'])); line([[1660, 465.6], [1801, 465.6]], '#cda266', 1.2);
  fill([[1658, 466.4], [1756, 466.4], [1756, 491], [1658, 491]], lin(1658, 0, 1754, 0, [0, DK2], [.12, '#5a3024'], [.36, '#cb9c48'], [.62, 'rgba(216,178,104,.75)'], [1, 'rgba(226,200,150,0)'])); fill([[1658, 493], [1744, 493], [1741, 497], [1735, 501], [1658, 501]], DK2); fill([[1580, 497], [1736, 496.4], [1732, 499], [1581, 499]], '#b98a4c');
  return c;
}
export function stripeTexture(phone) { const t = new T.CanvasTexture(drawStripes(phone ? 1.8 : 2.4)); t.anisotropy = 8; t.colorSpace = T.NoColorSpace; t.premultiplyAlpha = true; t.flipY = false; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return t; }
// shader lines: outward-facing side paint only, not the insides of the tray, and never in the filler cup behind the right rear wheel
export const STRIPE_GLSL = `{ vec2 pp=vec2(262.5+(1.590-vOP.x)/${PXM.toFixed(8)},797.2-vOP.y/${PXM.toFixed(8)}); vec4 dc=texture2D(uStripe,(pp-vec2(${AREA[0]}.,${AREA[1]}.))/vec2(${AREA[2] - AREA[0]}.,${AREA[3] - AREA[1]}.)); vec3 sn=normalize(cross(dFdx(vOP),dFdy(vOP))); vec2 fc=abs(pp-vec2(1645.,479.5))/vec2(29.,29.5); fc*=fc;
  if(abs(vOP.z)>.79&&pp.x>${AREA[0]}.&&pp.x<${AREA[2]}.&&pp.y>${AREA[1]}.&&pp.y<${AREA[3]}.&&sn.z*sign(vOP.z)>.35&&!(vOP.z>0.&&dot(fc,fc)<1.)){ vec3 cc=dc.rgb/max(dc.a,.004); diffuseColor.rgb=mix(diffuseColor.rgb,cc*cc,dc.a); } }`;
