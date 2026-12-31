// The wadi: reflections of sky and dunes, muddy depth, and ripples pushed out by the wheels.
import * as T from '../vendor/three.min.js';
import { U, GLSL_H, GLSL_SKY, GLSL_RAIN } from './shared.js';
import { SIZE, N } from './world.js';
const M = 128, C = .25, W = M * C;
export function createWater(scene, opt) {
  let a = new Float32Array(M * M), b = new Float32Array(M * M); const foam = new Float32Array(M * M), px = new Uint8Array(M * M * 4), t = new T.DataTexture(px, M, M, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; for (let i = 0; i < px.length; i++) px[i] = i % 4 < 2 ? 128 : 0; t.needsUpdate = true;
  // choppy surface tile: sum of waves that repeat
  const n = 256, d = new Uint8Array(n * n * 4), wv = []; for (let k = 0; k < 26; k++) { const f = 2 + k * .9, an = k * 2.4; wv.push([Math.round(Math.cos(an) * f), Math.round(Math.sin(an) * f), k * 1.7, 1 / (1.5 + f)]); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let x = 0, y = 0; for (const [p, q, h, s] of wv) { const c = Math.cos((p * i + q * j) / n * 6.28318 + h) * s; x += p * c; y += q * c; } d[(j * n + i) * 4] = 127.5 + x * 22; d[(j * n + i) * 4 + 1] = 127.5 + y * 22; d[(j * n + i) * 4 + 3] = 255; }
  const wt = new T.DataTexture(d, n, n, T.RGBAFormat); wt.wrapS = wt.wrapT = T.RepeatWrapping; wt.minFilter = T.LinearMipmapLinearFilter; wt.magFilter = T.LinearFilter; wt.generateMipmaps = true; wt.anisotropy = 8; wt.needsUpdate = true;
  const inv = { value: new T.Matrix4() };
  const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { ...U, uSim: { value: t }, uWv: { value: wt }, uInv: inv, uL: { value: new T.Vector3() }, uLc: { value: new T.Color() } },
    vertexShader: 'varying vec3 vW; uniform vec2 uCam; void main(){ vec4 w=vec4(position.x+uCam.x,0.,position.z+uCam.y,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: /* glsl */`
    precision highp float; precision highp int; varying vec3 vW; uniform sampler2D uSim,uWv,uSh,uRip; uniform vec3 uCarP,uL,uLc,uAmb; uniform float uTime,uRain; ${GLSL_RAIN} uniform mat4 uInv; ${GLSL_H} ${GLSL_SKY}
    void main(){ vec2 w=vW.xz; float dep=-hLin(w); if(dep<-.03) discard; vec3 lp=(uInv*vec4(vW,1.)).xyz; if(abs(lp.x+.2)<1.9&&abs(lp.z)<.74&&lp.y>.5) discard;
      vec3 v=vW-cameraPosition; float dist=length(v); v/=dist; float nr=smoothstep(140.,10.,dist);
      vec2 s=(texture2D(uWv,w/7.+vec2(uTime*.021,uTime*.013)).rg+texture2D(uWv,w.yx/11.3-vec2(uTime*.012,uTime*.017)).rg-1.)*(.05+.10*nr); vec2 q=abs(w-uCarP.xz); float k=1.-smoothstep(11.,15.,max(q.x,q.y)); vec4 sm=texture2D(uSim,w/${W}.); s+=(sm.rg-.502)*1.5*k; if(uRain>0.) s+=rings(w,uTime)*uRain*.13*smoothstep(18.,3.,dist);
      vec3 n=normalize(vec3(-s.x,1.,-s.y)), r=reflect(v,n); r.y=max(abs(r.y),-v.y*.55+.004); r=normalize(r); float F=.02+.98*pow(1.-max(0.,dot(-v,n)),5.); F=min(F,.92);
      vec3 rc=skyAt(r), bank=vec3(0.); float tt=3., hit=0.; for(int i=0;i<${opt.phone ? 9 : 16};i++){ vec3 p=vW+r*tt; float h=hLin(p.xz); float q2=smoothstep(-.25,1.,(h-p.y)/(tt*.035+.05))*(1.-smoothstep(250.,700.,tt))*smoothstep(2.,9.,tt); if(q2>hit){ hit=q2; bank=vec3(.50,.32,.17)*(uSunCol*max(uSunDir.y+.12,0.)*texture2D(uSh,p.xz/${SIZE}.).r*.26+uAmb); if(hit>.99) break; } tt*=1.42; } rc=mix(rc,bank,hit);
      float sh=texture2D(uSh,w/${SIZE}.).r; vec3 hv=normalize(uL-v); float sp=pow(max(0.,dot(n,hv)),900.)*60.+pow(max(0.,dot(n,hv)),120.)*1.2; rc+=uLc*sp*sh*.6;
      float al=1.-exp(-max(dep,0.)*3.1/max(.25,-v.y+.12)); vec3 lit=uLc*max(uL.y,0.)*sh*.32+uAmb; vec3 body=mix(vec3(.24,.17,.095),vec3(.075,.082,.05),smoothstep(.1,1.3,dep))*lit;
      float nz=texture2D(uRip,w/2.3+uTime*.01).a, fm=smoothstep(.55,1.05,sm.b*1.5*k+nz*.55); fm=max(fm,smoothstep(.05,.0,dep)*.28*smoothstep(.4,.6,nz)); al=max(al,fm*.8); body=mix(body,vec3(.62,.55,.45)*lit,fm); F*=smoothstep(-.02,.05,dep)*(1.-.7*fm);
      vec3 c=rc*F+body*al*(1.-F); float A=F+al*(1.-F); gl_FragColor=vec4(haze(c/max(A,1e-3),vW,cameraPosition),A);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb*=A; }` });
  const mesh = new T.Mesh(new T.PlaneGeometry(1800, 1800, 1, 1).rotateX(-Math.PI / 2), mat); mesh.frustumCulled = false; mesh.renderOrder = 2; scene.add(mesh);
  let cx = null, cz = null, live = 0, acc = 0; const w = i => i & (M - 1);
  const poke = (x, z, s, f) => { live = 9; const i = Math.floor(x / C), j = Math.floor(z / C); for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const k = w(j + q) * M + w(i + p), g = p || q ? .5 : 1; a[k] += s * g; foam[k] = Math.min(1, foam[k] + f * g); } };
  function update(dt, car, S) {
    inv.value.copy(car.matrixWorld).invert(); mat.uniforms.uL.value.copy(S.light); mat.uniforms.uLc.value.copy(S.sun.color).multiplyScalar(S.sun.intensity);
    if (live <= 0) return; live -= dt; const nx = Math.floor(U.uCarP.value.x / C), nz = Math.floor(U.uCarP.value.z / C);
    if (cx === null || Math.abs(nx - cx) > M || Math.abs(nz - cz) > M) { a.fill(0); b.fill(0); foam.fill(0); } else { for (let i = Math.min(nx, cx); i < Math.max(nx, cx); i++) for (let j = 0; j < M; j++) { const k = j * M + w(i + M / 2); a[k] = b[k] = foam[k] = 0; } for (let j = Math.min(nz, cz); j < Math.max(nz, cz); j++) for (let i = 0; i < M; i++) { const k = w(j + M / 2) * M + i; a[k] = b[k] = foam[k] = 0; } } cx = nx; cz = nz;
    acc = Math.min(acc + dt, .05); while (acc > 1 / 60) { acc -= 1 / 60; for (let j = 0; j < M; j++) { const r = j * M, u = w(j - 1) * M, e = w(j + 1) * M; for (let i = 0; i < M; i++) { const k = r + i; b[k] = ((a[u + i] + a[e + i] + a[r + w(i - 1)] + a[r + w(i + 1)]) * .5 - b[k]) * .982; foam[k] *= .978; } } [a, b] = [b, a]; }
    for (let j = 0; j < M; j++) { const r = j * M, u = w(j - 1) * M, e = w(j + 1) * M; for (let i = 0; i < M; i++) { const k = r + i, o = k * 4, x = 128 + (a[r + w(i + 1)] - a[r + w(i - 1)]) * 420, z = 128 + (a[e + i] - a[u + i]) * 420; px[o] = x < 0 ? 0 : x > 255 ? 255 : x; px[o + 1] = z < 0 ? 0 : z > 255 ? 255 : z; px[o + 2] = foam[k] * 255; } } t.needsUpdate = true;
  }
  return { mesh, update, poke };
}
