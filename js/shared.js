// GPU copies of the desert data, uniforms every shader shares, and the patch that gives three's materials our light and haze.
import * as T from '../vendor/three.min.js';
import { N, SIZE, CELL, ROAD } from './world.js';

export const U = { uTime: { value: 0 }, uCam: { value: new T.Vector2() }, uSunDir: { value: new T.Vector3(0, 1, 0) }, uSunCol: { value: new T.Color(1, 1, 1) }, uAmb: { value: new T.Color(.3, .4, .5) },
  uSky: { value: null }, uH: { value: null }, uNT: { value: null }, uSh: { value: null }, uTrk: { value: null }, uRip: { value: null }, uRN: { value: null }, uLN: { value: null }, uMT: { value: null }, uFog: { value: .00042 }, uSunVis: { value: 1 }, uWind: { value: 1 }, uCarP: { value: new T.Vector3() }, uRain: { value: 0 }, uLamp: { value: 0 }, uRT: { value: null } };

export function uploadWorld(world) {
  const { H, M, S } = world, m = N - 1, mk = (d, f, t, l) => { const x = new T.DataTexture(d, N, N, f, t); x.wrapS = x.wrapT = T.RepeatWrapping; x.minFilter = x.magFilter = l; x.needsUpdate = true; return x; };
  U.uH.value = mk(H, T.RedFormat, T.FloatType, T.NearestFilter);
  const nt = new Uint16Array(N * N * 4), hf = T.DataUtils.toHalfFloat;
  for (let j = 0; j < N; j++) { const a = ((j - 1) & m) * N, b = j * N, c = ((j + 1) & m) * N; for (let i = 0; i < N; i++) { const l = (i - 1) & m, r = (i + 1) & m, k = (b + i) * 4;
    nt[k] = hf((H[a + r] - H[a + l] + 4 * (H[b + r] - H[b + l]) + H[c + r] - H[c + l]) / (12 * CELL)); nt[k + 1] = hf((H[c + l] - H[a + l] + 4 * (H[c + i] - H[a + i]) + H[c + r] - H[a + r]) / (12 * CELL)); nt[k + 2] = hf(M[b + i]); nt[k + 3] = hf(S[b + i]); } }
  const x = mk(nt, T.RGBAFormat, T.HalfFloatType, T.LinearFilter); x.minFilter = T.LinearMipmapLinearFilter; x.generateMipmaps = true; x.anisotropy = 4; U.uNT.value = x;
}

// Tiling detail: rg = slope of wind ripples, b = fine grain, a = soft cloudy noise
export function makeRipples() {
  const n = 512, h = new Float32Array(n * n), d = new Uint8Array(n * n * 4), P = 2 * Math.PI, rnd = (() => { let s = 5; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const grid = (g) => { const v = Array.from({ length: g * g }, rnd); return (x, y) => { x = x * g; y = y * g; const i = Math.floor(x), j = Math.floor(y), f = x - i, e = y - j, a = f * f * (3 - 2 * f), b = e * e * (3 - 2 * e), q = (p, r) => v[((r % g + g) % g) * g + ((p % g + g) % g)]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; };
  const g1 = grid(4), g2 = grid(9), g3 = grid(23), g4 = grid(64);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / n, y = j / n; let t = 5 * x + 17 * y + 1.5 * (g1(x, y) - .5) * 1.6 + .9 * (g2(x, y) - .5) + .25 * (g3(x, y) - .5); t -= Math.floor(t); const r = t < .68 ? t / .68 : (1 - t) / .32; h[j * n + i] = (r * r * (3 - 2 * r)) * (.35 + .9 * g2(x + .3, y + .6)); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / n, y = j / n, k = j * n + i, q = (a, b) => h[((b + n) % n) * n + ((a + n) % n)];
    d[k * 4] = 127.5 + 300 * (q(i + 1, j) - q(i - 1, j)); d[k * 4 + 1] = 127.5 + 300 * (q(i, j + 1) - q(i, j - 1)); d[k * 4 + 2] = 90 + 75 * rnd() + 60 * g4(x, y); d[k * 4 + 3] = 255 * (.45 * g1(x, y) + .3 * g2(x, y) + .17 * g3(x, y) + .08 * g4(x, y)); }
  const t = new T.DataTexture(d, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; U.uRip.value = t;
}

export const GLSL_H = /* glsl */`
uniform highp sampler2D uH;
float hTex(ivec2 p){ return texelFetch(uH, p & ${N - 1}, 0).r; }
vec4 bsp(float f){ float g=1.-f; return vec4(g*g*g, 3.*f*f*f-6.*f*f+4., -3.*f*f*f+3.*f*f+3.*f+1., f*f*f)/6.; }
float hgt(vec2 w){ w/=${CELL}.; ivec2 i=ivec2(floor(w)); vec4 a=bsp(w.x-float(i.x)), b=bsp(w.y-float(i.y)); float s=0.;
  for(int j=0;j<4;j++){ s+=b[j]*dot(a, vec4(hTex(i+ivec2(-1,j-1)),hTex(i+ivec2(0,j-1)),hTex(i+ivec2(1,j-1)),hTex(i+ivec2(2,j-1)))); } return s; }
float hLin(vec2 w){ w/=${CELL}.; ivec2 i=ivec2(floor(w)); vec2 f=w-vec2(i); return mix(mix(hTex(i),hTex(i+ivec2(1,0)),f.x),mix(hTex(i+ivec2(0,1)),hTex(i+ivec2(1,1)),f.x),f.y); }`;
export const GLSL_SKY = /* glsl */`
uniform sampler2D uSky; uniform vec3 uSunDir, uSunCol; uniform float uFog;
vec3 skyAt(vec3 d){ float e=asin(clamp(d.y,-1.,1.))/1.5707963; return textureLod(uSky, vec2(atan(d.z,d.x)/6.2831853+.5, .5+.5*sign(e)*sqrt(abs(e))), 0.).rgb; }
vec3 haze(vec3 c, vec3 wp, vec3 cam){ vec3 v=wp-cam; float d=length(v); v/=d; float low=exp(-max(0.,min(wp.y,cam.y))*.012); float f=1.-exp(-pow(d*uFog*low,1.25)); return mix(c, skyAt(normalize(vec3(v.x, max(v.y,.015), v.z))), f); }`;

// the road's centre line, and the street lamps along it (48 round the map), for every shader that needs them
export const LAMP = { n: 48, gap: SIZE / 48, side: 5.3, reach: 3.1, h: 8.2 };
const w2 = (4 * Math.PI / SIZE).toFixed(9), w5 = (10 * Math.PI / SIZE).toFixed(9), f1 = x => Number.isInteger(x) ? x + '.' : String(x);
export const GLSL_ROAD = /* glsl */`
uniform float uRain, uLamp;
float roadZ(float x){ return ${f1(ROAD.a)}+${f1(ROAD.b)}*sin(${w2}*x+.6)+${f1(ROAD.c)}*sin(${w5}*x+2.); }
float roadS(float x){ return ${f1(ROAD.b)}*${w2}*cos(${w2}*x+.6)+${f1(ROAD.c)}*${w5}*cos(${w5}*x+2.); }
float roadD(vec2 w){ float s=roadS(w.x); return (mod(w.y-roadZ(w.x)+${SIZE / 2}.,${SIZE}.)-${SIZE / 2}.)/sqrt(1.+s*s); }
vec3 lampAt(float x, float y, float z0){ float s=roadS(x), l=sqrt(1.+s*s); float z=roadZ(x)+${f1(LAMP.reach)}/l; z+=floor((z0-z)/${SIZE}.+.5)*${SIZE}.; return vec3(x-s/l*${f1(LAMP.reach)},y+${f1(LAMP.h)},z); }
vec3 lampLit(vec3 p, vec3 n, float y, vec3 v, out vec3 spec){ vec3 o=vec3(0.); spec=vec3(0.); float k=floor(p.x/${LAMP.gap.toFixed(5)}+.5); for(int i=-1;i<=1;i++){ vec3 L=lampAt((k+float(i))*${LAMP.gap.toFixed(5)},y,p.z)-p; float d=length(L); L/=d; float a=max(0.,dot(n,L))*pow(max(0.,L.y),1.5)*60./(d*d+8.); o+=vec3(1.,.72,.40)*a; spec+=vec3(1.,.72,.40)*pow(max(0.,dot(n,normalize(L+v))),600.)*step(0.,dot(n,L))*6.*max(0.,L.y); } return o*uLamp; }`;
// rings that raindrops push out on standing water: slope of the surface
export const GLSL_RAIN = /* glsl */`
float rh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 rings(vec2 w, float t){ vec2 o=vec2(0.); for(int i=0;i<3;i++){ vec2 p=w*(3.1+float(i)*1.3)+float(i)*7.7, c=floor(p); float r=rh(c+float(i)*3.), tt=t*1.7+r*9., a=fract(tt), r2=rh(c+floor(tt)*.37); vec2 q=p-c-.5-(vec2(r2,rh(c.yx+floor(tt)*.61))-.5)*.4; float l=length(q)+1e-4, d=l-a*.30; o+=q/l*sin(d*70.)*smoothstep(.07,.0,abs(d))*(1.-a)*(1.-a); } return o; }`;

const visPat = 'getDirectionalLightInfo( directionalLight, directLight );';
export const dirVis = T.ShaderChunk.lights_fragment_begin.replace(visPat, visPat + '\n directLight.color *= gSunVis;');
if (dirVis === T.ShaderChunk.lights_fragment_begin) console.warn('sun visibility patch did not apply');

// Every standard material goes through here. `o` may add: vertPars, vert (moves `transformed`), fragPars, color, normal, sunVis, after
export function patch(mat, o = {}) {
  mat.fog = false; mat.userData.u = o.uniforms || {};
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP; varying vec3 vOP; uniform float uTime; ${o.vertPars || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vOP=transformed; ${o.vert || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n { vec4 p=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n p=instanceMatrix*p;\n#endif\n vWP=(modelMatrix*p).xyz; }`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP; varying vec3 vOP; uniform float uTime, uSunVis; float gSunVis=1.; ${GLSL_SKY} ${o.fragPars || ''}`)
      .replace('#include <lights_fragment_begin>', `gSunVis=${o.sunVis || 'uSunVis'};\n${dirVis}`)
      .replace('#include <tonemapping_fragment>', `${o.after || ''}\n gl_FragColor.rgb=haze(gl_FragColor.rgb, vWP, cameraPosition);\n#include <tonemapping_fragment>`);
    if (o.color) f = f.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + o.color);
    if (o.normal) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + o.normal);
    if (o.coat) f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n' + o.coat);
    s.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => o.key || 'plain'; return mat;
}

// Scanned sand (Poly Haven, CC0): wind ripples with height, loose trodden sand with grain, wet mud
export async function loadSand(base = 'tex/') { const l = new T.TextureLoader(), get = async (n, an) => { const t = await l.loadAsync(base + n + '.jpg'); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = an; t.colorSpace = T.NoColorSpace; return t; }; [U.uRN.value, U.uLN.value, U.uMT.value, U.uRT.value] = await Promise.all([get('ripple', 8), get('loose', 4), get('mud', 4), get('road', 8)]); }
