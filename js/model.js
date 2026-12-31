// Reads the packed models made by tools/pack.mjs: gzip, delta-coded 16-bit positions and normals, 8 bytes of paint data per vertex.
import * as T from '../vendor/three.min.js';
export async function fetchBytes(url, onBytes) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); if (!r.body) return new Uint8Array(await r.arrayBuffer());
  const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onBytes?.(value.length); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
export async function loadModel(url, onBytes) {
  let b = await fetchBytes(url, onBytes); if (b[0] === 0x1f && b[1] === 0x8b) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const hl = new DataView(b.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + hl))), d = b.subarray(4 + hl);
  const planes = (p, n, c) => { const [lo, hi] = p.map(q => d.subarray(q[0], q[0] + q[1])), out = new Uint16Array(n * c); for (let k = 0; k < c; k++) { let v = 0; for (let i = 0; i < n; i++) { const z = lo[k * n + i] | hi[k * n + i] << 8; v = (v + ((z >>> 1) ^ -(z & 1))) & 65535; out[i * c + k] = v; } } return out; };
  const geo = o => { const g = new T.BufferGeometry(), n = o.n, q = planes(o.p, n, 3), pos = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) pos[i] = q[i] * o.s + o.min[i % 3]; g.setAttribute('position', new T.BufferAttribute(pos, 3));
    if (o.o) { const e = planes(o.o, n, 2), nr = new Int16Array(n * 4); for (let i = 0; i < n; i++) { let x = e[i * 2] / 32767.5 - 1, y = e[i * 2 + 1] / 32767.5 - 1; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const a = (1 - Math.abs(y)) * (x < 0 ? -1 : 1), c = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = a; y = c; } const l = 32767 / Math.hypot(x, y, z); nr[i * 4] = x * l; nr[i * 4 + 1] = y * l; nr[i * 4 + 2] = z * l; }
      const nb = new T.InterleavedBuffer(nr, 4); g.setAttribute('normal', new T.InterleavedBufferAttribute(nb, 3, 0, true)); const s = d.subarray(o.a[0], o.a[0] + o.a[1]), at = new Uint8Array(n * 8); for (let k = 0; k < 8; k++) { let v = 0; for (let i = 0; i < n; i++) { v = (v + s[k * n + i]) & 255; at[i * 8 + k] = v; } } const ab = new T.InterleavedBuffer(at, 8); g.setAttribute('aC', new T.InterleavedBufferAttribute(ab, 4, 0, true)); g.setAttribute('aM', new T.InterleavedBufferAttribute(ab, 4, 4, true)); }
    const ix = n > 65535 ? new Uint32Array(o.i) : new Uint16Array(o.i); let p = o.x[0], hw = 0; for (let i = 0; i < o.i; i++) { let v = 0, sh = 0, c; do { c = d[p++]; v |= (c & 127) << sh; sh += 7; } while (c & 128); ix[i] = hw - v; if (v === 0) hw++; } g.setIndex(new T.BufferAttribute(ix, 1)); return g; };
  const nodes = {}; for (const n of head.nodes) { const src = n.same ? nodes[n.same] : null; nodes[n.name] = { name: n.name, t: n.t, r: n.r, prims: src ? src.prims : n.prims.map(p => ({ m: p.m, geo: geo(p) })), shadow: n.sh ? geo(n.sh) : null }; }
  return { nodes, meta: head.meta };
}
