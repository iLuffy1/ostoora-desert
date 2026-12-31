// Fire out of the tailpipe: a ragged plume that lives for a tenth of a second, the light it throws, and a puff of soot.
import * as T from '../vendor/three.min.js';
export function createFlame(parent, pos, dir) {
  const n = 5, L = [], g = new T.PlaneGeometry(1, 1).translate(.5, 0, 0), d = new T.Vector3(...dir).normalize(), root = new T.Group(); root.position.set(...pos); parent.add(root);
  const mat = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uA: { value: 1 }, uK: { value: 0 }, uS: { value: 0 }, uD: { value: d }, uSize: { value: new T.Vector2(.5, .3) } },
    vertexShader: 'varying vec2 vQ; uniform vec3 uD; uniform vec2 uSize; void main(){ vQ=vec2(position.x,position.y*2.); vec3 o=(modelMatrix*vec4(0.,0.,0.,1.)).xyz, a=normalize(mat3(modelMatrix)*uD), v=normalize(cameraPosition-o); vec3 s=cross(a,v); float l=length(s); s/=max(l,.05); vec3 p=o+a*(position.x*uSize.x*max(l,.45))+s*position.y*uSize.y+cross(v,s)*0.; if(l<.45) p+=s*0.; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
    fragmentShader: `precision highp float; varying vec2 vQ; uniform float uA,uK,uS;
      float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fb(vec2 p){ return n(p)*.5+n(p*2.1+7.)*.28+n(p*4.3+3.)*.15+n(p*8.7)*.07; }
      void main(){ float x=vQ.x, y=vQ.y; vec2 q=vec2(x*3.2-uK*5.+uS*31.,y*1.6+uS*17.); float t=fb(q), t2=fb(q*1.9+t*2.); y+=(t-.5)*.75*x; float w=mix(.16,.62,smoothstep(0.,.55,x))*(1.-smoothstep(.62,1.02,x+ (t2-.5)*.5)); float b=1.-smoothstep(w*.25,w+.02,abs(y)+(t2-.45)*.42*x); b*=smoothstep(-.02,.05,x); float e=b*(1.-uK*uK); if(e<.01) discard;
        float hot=clamp(e*1.5-x*.75-uK*.55+.25*t2,0.,1.); vec3 c=mix(vec3(1.5,.22,.02),vec3(3.2,1.15,.22),smoothstep(.08,.45,hot)); c=mix(c,vec3(4.6,3.6,2.1),smoothstep(.45,.95,hot)); c+=vec3(.12,.35,1.6)*(1.-smoothstep(.0,.20,x))*b*(1.-uK); gl_FragColor=vec4(c*e*uA,1.);
        #include <colorspace_fragment>
      }` });
  for (let i = 0; i < n; i++) { const m = new T.Mesh(g, mat()); m.frustumCulled = false; m.visible = false; m.renderOrder = 7; root.add(m); L.push({ m, t: 1, d: .1 }); } const lamp = new T.PointLight(0xff8a3a, 0, 9, 1.7); lamp.position.copy(d).multiplyScalar(.3); root.add(lamp); let k = 0, lit = 0;
  return { root, get lit() { return lit; }, fire(s) { const f = L[k++ % n]; f.t = 0; f.d = .075 + .085 * s; const u = f.m.material.uniforms, z = .20 + .72 * s; u.uSize.value.set(z, z * (.34 + Math.random() * .14)); u.uS.value = Math.random(); u.uA.value = .7 + .7 * s; f.m.visible = true; lit = Math.max(lit, .35 + s); },
    update(dt) { for (const f of L) if (f.m.visible) { f.t += dt / f.d; if (f.t >= 1) f.m.visible = false; else f.m.material.uniforms.uK.value = f.t; } lit *= Math.exp(-dt * 17); if (lit < .01) lit = 0; lamp.intensity = lit * 26; } };
}
