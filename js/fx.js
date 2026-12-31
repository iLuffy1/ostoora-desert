// Dust, thrown sand, mud and water drops: one pool of lit billboards.
import * as T from '../vendor/three.min.js';
import { U, GLSL_SKY } from './shared.js';
export function createFx(scene, opt) {
  const n = opt.phone ? 420 : 900, P = [], A = new Float32Array(n * 4), B = new Float32Array(n * 4), D = new Float32Array(n * 2); let head = 0;
  for (let i = 0; i < n; i++) P.push({ life: 0, max: 1 });
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const ia = new T.InstancedBufferAttribute(A, 4), ib = new T.InstancedBufferAttribute(B, 4), ic = new T.InstancedBufferAttribute(D, 2); for (const x of [ia, ib, ic]) x.setUsage(T.DynamicDrawUsage); g.setAttribute('a', ia); g.setAttribute('b', ib); g.setAttribute('c', ic);
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { ...U, uL: { value: new T.Color() }, uLd: { value: new T.Vector3() } },
    vertexShader: 'attribute vec4 a,b; attribute vec2 c; varying vec2 vQ; varying vec4 vB; varying vec2 vC; varying vec3 vW; void main(){ vQ=position.xy; vB=b; vC=c; float s=sin(c.x), k=cos(c.x); vec4 p=viewMatrix*vec4(a.xyz,1.); p.xy+=mat2(k,s,-s,k)*position.xy*a.w; vW=a.xyz; vB.a*=smoothstep(.6,2.2,-p.z); gl_Position=projectionMatrix*p; }',
    fragmentShader: `precision highp float; varying vec2 vQ; varying vec4 vB; varying vec2 vC; varying vec3 vW; uniform sampler2D uRip; uniform vec3 uL,uLd,uAmb; uniform float uSunVis; ${GLSL_SKY}
      void main(){ float r=length(vQ), a; if(vC.y>.5) a=smoothstep(1.,.35,r); else { float n=texture2D(uRip,vQ*.16+vC.x*.37).a, q=texture2D(uRip,vQ*.4+vC.x).a; a=smoothstep(1.,.05,r+(n-.5)*.9+(q-.5)*.4); a*=a; } a*=vB.a; if(a<.004) discard;
        float ph=.42+1.1*pow(max(0.,dot(normalize(vW-cameraPosition),uLd)),6.); vec3 c=vB.rgb*(uL*uSunVis*.20*ph+uAmb*1.05); gl_FragColor=vec4(haze(c,vW,cameraPosition),a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb*=a; }` });
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; scene.add(mesh); const R = Math.random;
  function add(o) { const p = P[head]; head = (head + 1) % n; Object.assign(p, { grow: 0, drag: 1, grav: 0, kind: 0, rot: R() * 6.3, vr: (R() - .5) * .8, floor: -1e9 }, o); p.life = p.max = o.max; }
  const SAND = [.66, .47, .29], MUD = [.13, .082, .05], WATER = [.75, .74, .68];
  return {
    dust(x, y, z, vx, vy, vz, k) { add({ x, y, z, vx, vy, vz, s: .22 + R() * .3, grow: 1.1 + R() * 1.5 + k, drag: 1.5, grav: -.12, max: 1.5 + R() * 2.2, al: .11 + .20 * k, col: SAND }); },
    grain(x, y, z, vx, vy, vz, mud) { add({ x, y, z, vx, vy, vz, s: mud ? .022 + R() * .06 : .03 + R() * .07, grow: mud ? 0 : .35, drag: .5, grav: 9.8, max: .7 + R() * .7, al: mud ? .95 : .55, col: mud ? MUD : SAND, kind: mud ? 1 : 0, floor: y - .5 }); },
    splash(x, y, z, vx, vy, vz, mist) { add({ x, y, z, vx, vy, vz, s: mist ? .25 + R() * .35 : .02 + R() * .05, grow: mist ? 1.3 : .12, drag: mist ? 1.4 : .35, grav: mist ? 5 : 9.8, max: mist ? .7 + R() * .5 : .8 + R() * .5, al: mist ? .30 : .7, col: WATER, kind: mist ? 0 : 1 }); },
    drip(x, y, z) { for (let i = 0; i < 2; i++) add({ x, y, z, vx: (R() - .5) * 1.1, vy: .7 + R() * .9, vz: (R() - .5) * 1.1, s: .004 + R() * .006, grow: .01, drag: .2, grav: 9.8, max: .16 + R() * .1, al: .55, col: WATER, kind: 1 }); },
    puff(p, v, k) { for (let i = 0; i < 2 + 3 * k; i++) add({ x: p.x, y: p.y, z: p.z, vx: v.x + (R() - .5) * .8, vy: v.y + .2 + R() * .4, vz: v.z + (R() - .5) * .8, s: .05 + R() * .07, grow: .7 + R() * .7, drag: 2.2, grav: -.25, max: .5 + R() * .7, al: .10 + .10 * k, col: [.16, .155, .15] }); },
    update(dt, S) { m.uniforms.uL.value.copy(S.sun.color).multiplyScalar(S.sun.intensity); m.uniforms.uLd.value.copy(S.light); let k = 0; const w = .7 * U.uWind.value;
      for (const p of P) { if (p.life <= 0) continue; p.life -= dt; const d = Math.exp(-p.drag * dt); p.vx = p.vx * d + (p.kind || p.grav > 4 ? 0 : w * dt); p.vz = p.vz * d + (p.kind || p.grav > 4 ? 0 : w * dt * .5); p.vy = p.vy * d - p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.s += p.grow * dt; p.rot += p.vr * dt; if (p.y < p.floor) p.life = 0; const q = Math.max(0, p.life / p.max), al = p.al * Math.min(1, (1 - q) * 9) * (p.kind ? Math.min(1, q * 4) : q * q);
        A[k * 4] = p.x; A[k * 4 + 1] = p.y; A[k * 4 + 2] = p.z; A[k * 4 + 3] = p.s; B[k * 4] = p.col[0]; B[k * 4 + 1] = p.col[1]; B[k * 4 + 2] = p.col[2]; B[k * 4 + 3] = al; D[k * 2] = p.rot; D[k * 2 + 1] = p.kind; k++; }
      g.instanceCount = k; if (k) { ia.needsUpdate = ib.needsUpdate = ic.needsUpdate = true; } } };
}
