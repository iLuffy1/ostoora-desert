// Air, sun, moon and stars. The sky is ray-marched into a small texture that also colours haze, reflections and ambient light.
import * as T from '../vendor/three.min.js';
import { U, GLSL_SKY, GLSL_H } from './shared.js';
import { N, SIZE } from './world.js';
const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); qs.add(quad); quad.frustumCulled = false;
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const BR = [5.8e-6, 13.5e-6, 33.1e-6], BM = 1.5e-5;

export function createSky(renderer, scene, opt) {
  const rt = new T.WebGLRenderTarget(256, 128, { type: T.HalfFloatType, depthBuffer: false }); rt.texture.wrapS = T.RepeatWrapping; U.uSky.value = rt.texture;
  const mat = new T.ShaderMaterial({ vertexShader: VS, depthTest: false, depthWrite: false, uniforms: { rain: U.uRain, d: { value: new T.Vector3() }, night: { value: 0 }, moon: { value: new T.Vector3(.4, .6, .3).normalize() } }, fragmentShader: /* glsl */`
    precision highp float; varying vec2 vUv; uniform vec3 d, moon; uniform float night, rain; float ch(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); } float cn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(ch(i),ch(i+vec2(1,0)),f.x),mix(ch(i+vec2(0,1)),ch(i+vec2(1,1)),f.x),f.y); } const float Re=6360e3, Ra=6420e3; const vec3 bR=vec3(5.8e-6,13.5e-6,33.1e-6), bO=vec3(1.3e-6,3.8e-6,.2e-6); const float bM=${BM.toExponential()};
    vec2 od(vec3 p, vec3 s){ float b=dot(p,s), c=dot(p,p)-Ra*Ra, t=-b+sqrt(max(0.,b*b-c)), dt=t/6.; vec2 o=vec2(0.); for(int i=0;i<6;i++){ float h=length(p+s*(float(i)+.5)*dt)-Re; if(h<-400.) return vec2(1e7); h=max(h,0.); o+=exp(-h/vec2(8000.,1200.))*dt; } return o; }
    vec3 atm(vec3 v, vec3 s, float I){ vec3 p=vec3(0.,Re+60.,0.); float b=dot(p,v), t=-b+sqrt(b*b-dot(p,p)+Ra*Ra); float mu=dot(v,s), pR=.0596831*(1.+mu*mu), g=.78, pM=.1193662*((1.-g*g)*(1.+mu*mu))/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));
      vec2 o=vec2(0.); vec3 R=vec3(0.), M=vec3(0.), A=vec3(0.); float pt=0.; for(int i=0;i<22;i++){ float q=(float(i)+1.)/22., te=t*q*q, dt=te-pt; vec3 x=p+v*(pt+dt*.5); pt=te; vec2 dn=exp(-max(0.,length(x)-Re)/vec2(8000.,1200.))*dt; o+=dn; vec2 l=od(x,s); vec3 tr=exp(-(bR*(o.x+l.x)+bO*(o.x+l.x)+bM*1.1*(o.y+l.y))); R+=tr*dn.x; M+=tr*dn.y; vec3 t2=exp(-(bR*o.x+bM*1.1*o.y)); A+=t2*(bR*dn.x+vec3(1.,.86,.68)*bM*dn.y); }
      float ms=smoothstep(-.12,.35,s.y); return I*(R*bR*pR+M*bM*vec3(1.,.9,.76)*pM + A*.030*ms*mix(vec3(1.,.62,.45),vec3(1.),smoothstep(0.,.3,s.y))); }
    void main(){ float q=vUv.y*2.-1., e=sign(q)*q*q*1.5707963, a=(vUv.x-.5)*6.2831853; e=max(e,.004); vec3 v=vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a)); vec3 c=atm(v,d,21.)+atm(v,moon,.035*night)+vec3(.0016,.0026,.0058)*(1.-.5*v.y); if(rain>0.){ float day=smoothstep(-.12,.45,d.y); vec2 q=v.xz/(v.y+.22)*2.1; float cl=cn(q)*.5+cn(q*2.1+4.)*.3+cn(q*4.3+9.)*.2; vec3 g=mix(vec3(.0035,.0042,.006),mix(vec3(.30,.245,.21),vec3(.46,.49,.53),smoothstep(.0,.35,d.y)),day)*(.62+.72*smoothstep(.25,.75,cl))*mix(1.08,.86,smoothstep(0.,.6,v.y)); g+=vec3(.12,.12,.11)*day*pow(max(0.,dot(v,d)),6.); c=mix(c,g,rain*.97); } gl_FragColor=vec4(min(c,vec3(40.)),1.); }` });

  const dome = new T.Mesh(new T.SphereGeometry(1, 48, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { ...U, night: mat.uniforms.night, moon: mat.uniforms.moon, disc: { value: 1 } },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }', fragmentShader: /* glsl */`
    precision highp float; varying vec3 vD; uniform float night, disc, uTime, uRain; uniform vec3 moon; ${GLSL_SKY}
    float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
    void main(){ vec3 v=normalize(vD); vec3 c=skyAt(v); float mu=dot(v,uSunDir); if(disc>.5&&uRain<.5){ c+=uSunCol*(smoothstep(.99984,.99992,mu)*90.+exp((mu-1.)*2600.)*3.+exp((mu-1.)*260.)*.35)*smoothstep(-.01,.012,v.y);
      if(night>.01){ vec3 r=vec3(v.x*.94-v.z*.34,v.y,v.x*.34+v.z*.94); vec3 g=r*190., id=floor(g); float h=h31(id); if(h>.9965){ vec3 o=fract(g)-.5; float s=exp(-dot(o,o)*30.)*(h-.9965)/.0035; c+=vec3(.9,.95,1.)*s*s*.55*night*smoothstep(.02,.35,v.y)*(.75+.25*sin(uTime*3.+h*4000.)); }
        float mw=exp(-pow(dot(r,normalize(vec3(.5,.35,-.8)))*4.5,2.)); c+=vec3(.010,.011,.016)*mw*night*(.6+.4*h31(floor(r*40.)))*smoothstep(0.,.4,v.y);
        float m=dot(v,moon); vec3 up=normalize(cross(moon,vec3(0.,1.,.1))); float ph=smoothstep(-.004,.006,dot(v-moon,up)+.0045); c+=vec3(1.,.96,.86)*night*(smoothstep(.99990,.99994,m)*(1.1*ph+.02)+exp((m-1.)*1800.)*.05); } }
      gl_FragColor=vec4(c,1.); #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`.replace(/#include/g, '\n#include') })); dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome);

  // environment for reflections: sky above, sand below
  const envS = new T.Scene(), ground = new T.Mesh(new T.CircleGeometry(60, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial()); ground.position.y = -2.2; const d2 = dome.clone(); d2.material = dome.material.clone(); d2.material.uniforms = { ...dome.material.uniforms, disc: { value: 0 } }; d2.material.toneMapped = false; ground.material.toneMapped = false; envS.add(d2, ground);
  const pm = new T.PMREMGenerator(renderer); let env = null;

  const sun = new T.DirectionalLight(0xffffff, 1); sun.castShadow = true; const sm = opt.phone ? 1024 : 2048, r = opt.phone ? 15 : 24; sun.shadow.mapSize.set(sm, sm); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 10, far: 190 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .035; sun.shadow.radius = 2.2; scene.add(sun, sun.target);

  // sun shadow of the dunes, marched over the height map
  const mkS = () => { const t = new T.WebGLRenderTarget(N, N, { depthBuffer: false, format: T.RGBAFormat }); t.texture.wrapS = t.texture.wrapT = T.RepeatWrapping; t.texture.minFilter = t.texture.magFilter = T.LinearFilter; return t; };
  let A = mkS(), B = mkS(), strip = -1; U.uSh.value = A.texture;
  const shm = new T.ShaderMaterial({ vertexShader: VS, depthTest: false, uniforms: { ...U, L: { value: new T.Vector3() } }, fragmentShader: /* glsl */`precision highp float; precision highp int; varying vec2 vUv; uniform vec3 L; ${GLSL_H}
    void main(){ vec2 w=(floor(vUv*${N}.))*${SIZE / N}.; float h=hTex(ivec2(floor(vUv*${N}.)))+.12, tl=L.y/max(1e-3,length(L.xz)); vec2 a=normalize(L.xz); float s=1., t=2.5; for(int i=0;i<52;i++){ float k=h+t*tl; if(k>50.) break; s=min(s,.5+(k-hLin(w+a*t))/(t*.035+.12)*.5); if(s<=0.) break; t*=1.092; t+=.6; } gl_FragColor=vec4(vec3(smoothstep(0.,1.,clamp(s,0.,1.))),1.); }` });

  const S = { hour: 16.2, rate: 1 / 100, night: 0, dir: new T.Vector3(), light: new T.Vector3(), lastEnv: -99, lastSh: new T.Vector3(), sun, moon: mat.uniforms.moon.value };
  const col = new T.Color(), tmp = new T.Vector3();
  function solar() { const a = (S.hour - 6) / 12 * Math.PI, el = Math.sin(a), lat = .42; S.dir.set(Math.cos(a), el * Math.cos(lat), -el * Math.sin(lat) - .12).normalize(); }
  function trans(y) { const e = Math.max(y, -.02), deg = Math.asin(e) * 57.3, am = 1 / (e + .15 * Math.pow(Math.max(.05, deg + 3.885), -1.253)); return BR.map((b, i) => Math.exp(-(b * 8000 + BM * 1.1 * 1200 * [1, 1.12, 1.3][i]) * am)); }
  S.update = (dt, focus, force) => {
    S.hour = (S.hour + dt * S.rate * (S.hour > 19.5 || S.hour < 5 ? 1.6 : 1) + 24) % 24; solar(); const y = S.dir.y; S.night = T.MathUtils.smoothstep(-y, .05, .2); mat.uniforms.night.value = S.night;
    const t = trans(y), k = T.MathUtils.smoothstep(y, -.035, .03); const rn = U.uRain.value, dim = 1 - .955 * rn; col.setRGB(t[0], t[1], t[2]).multiplyScalar(6.2 * k * dim); U.uSunDir.value.copy(S.dir); U.uSunCol.value.copy(col);
    const useMoon = y < -.05; S.light.copy(useMoon ? S.moon : S.dir); if (useMoon) { sun.color.setRGB(.55, .68, 1); sun.intensity = .24 * S.night * dim; } else { const m = Math.max(col.r, col.g, col.b, 1e-4); sun.color.setRGB(col.r / m, col.g / m, col.b / m); sun.intensity = m; }
    S.day = !useMoon;
    // texel-snapped shadow box round the car
    tmp.copy(focus); const q = r * 2 / sm * 4; tmp.x = Math.round(tmp.x / q) * q; tmp.z = Math.round(tmp.z / q) * q; const L = S.light.y < .06 ? tmp2.copy(S.light).setY(.06).normalize() : S.light; sun.target.position.copy(tmp); sun.position.copy(tmp).addScaledVector(L, 95); sun.target.updateMatrixWorld();
    if (force || Math.abs(S.hour - S.lastEnv) > (S.dir.y > .3 ? .16 : .07)) { S.lastEnv = S.hour; mat.uniforms.d.value.copy(S.dir); const ac = renderer.autoClear; quad.material = mat; renderer.setRenderTarget(rt); renderer.render(qs, qc); renderer.setRenderTarget(null);
      const up = Math.max(0, S.light.y) * sun.intensity / Math.PI, a = skyAvg(y).map((q, i) => q + ([.30, .315, .33][i] * T.MathUtils.smoothstep(y, -.12, .45) + .004 - q) * rn); U.uAmb.value.setRGB(a[0], a[1], a[2]); ground.material.color.setRGB(.50 * (sun.color.r * up + a[0]), .33 * (sun.color.g * up + a[1]), .19 * (sun.color.b * up + a[2]));
      const e = pm.fromScene(envS, 0, .1, 100); if (env) env.dispose(); env = e; scene.environment = e.texture; renderer.autoClear = ac; }
    if (force || (strip < 0 && S.lastSh.distanceTo(S.light) > .012)) { strip = 0; shm.uniforms.L.value.copy(S.light); if (shm.uniforms.L.value.y < .02) shm.uniforms.L.value.y = .02; S.lastSh.copy(S.light); }
    if (strip >= 0) { const n = opt.phone ? 16 : 8, go = force ? n : 1; for (let i = 0; i < go; i++) { quad.material = shm; B.scissorTest = true; B.scissor.set(0, strip * N / n, N, N / n); const ac = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(B); renderer.render(qs, qc); renderer.setRenderTarget(null); renderer.autoClear = ac; if (++strip >= n) { [A, B] = [B, A]; U.uSh.value = A.texture; strip = -1; break; } } }
  };
  const tmp2 = new T.Vector3();
  function skyAvg(y) { const d = T.MathUtils.smoothstep(y, -.12, .5), w = T.MathUtils.smoothstep(y, -.14, .02) * (1 - T.MathUtils.smoothstep(y, .05, .35)); return [.004 + .26 * d + .10 * w, .006 + .33 * d + .07 * w, .013 + .45 * d + .075 * w]; }
  return S;
}
