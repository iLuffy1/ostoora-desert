// Sand you drive on: nested grids that follow the camera, ripples, damp ground, mud, and the tracks the car leaves.
import * as T from '../vendor/three.min.js';
import { U, patch, GLSL_H, GLSL_ROAD, GLSL_RAIN } from './shared.js';
import { SIZE, N } from './world.js';
export const TN = 2048, TC = .0625, TW = TN * TC;   // track map: 128 m square around the car, 6 cm cells

export function createTerrain(scene, renderer, opt) {
  const G = opt.phone ? 96 : 128, LV = opt.phone ? 9 : 9, s0 = opt.phone ? .16 : .125, h = G / 2, pos = [], idx = [];
  for (let l = 0; l < LV; l++) { const s = s0 * 2 ** l, b = pos.length / 3; for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) pos.push(i - h, s, j - h);
    const hole = l ? h / 2 - 1 : 0; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = i - h, z = j - h; if (l && x >= -hole && x + 1 <= hole && z >= -hole && z + 1 <= hole) continue; const a = b + j * (G + 1) + i; if ((i + j) & 1) idx.push(a, a + G + 1, a + 1, a + 1, a + G + 1, a + G + 2); else idx.push(a, a + G + 2, a + 1, a, a + G + 1, a + G + 2); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(new Float32Array(pos.length).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx);
  const data = new Uint8Array(TN * TN * 2); for (let i = 0; i < data.length; i += 2) data[i] = 128;
  const trk = new T.DataTexture(data, TN, TN, T.RGFormat); trk.wrapS = trk.wrapT = T.RepeatWrapping; trk.minFilter = trk.magFilter = T.LinearFilter; trk.unpackAlignment = 2; trk.needsUpdate = true; U.uTrk.value = trk;

  const m = patch(new T.MeshStandardMaterial({ roughness: 1, metalness: 0 }), { key: 'terrain' + G, sunVis: 'texture2D(uSh, vWP.xz/' + SIZE + '.+' + (.5 / N) + ').r',
    vertPars: `${GLSL_H} uniform vec2 uCam; uniform vec3 uCarP; uniform sampler2D uTrk; flat varying vec4 vIn;`,
    vert: `{ float s=position.y; vec2 c=floor(uCam/(2.*s))*2.*s, w=position.xz*s+c; float a=clamp((max(abs(w.x-uCam.x),abs(w.y-uCam.y))/(s*${h}.)-.68)/.2,0.,1.); w-=mod(position.xz,2.)*s*a; float y=hgt(w);
      if(s<.6){ vec2 q=abs(w-uCarP.xz); float k=1.-smoothstep(${TW / 2 - 14}.,${TW / 2 - 6}.,max(q.x,q.y)); y+=(textureLod(uTrk,w/${TW}.,0.).r-.502)*.7*k; }
      transformed=vec3(w.x,y,w.y); if(s<${s0 * 1.5}) vIn=vec4(1.,1.,-1.,-1.); else { vec2 ci=floor(uCam/s)*s; float e=s*${h / 2 - .3}; vIn=vec4(ci-e,ci+e); } }`,
    fragPars: `flat varying vec4 vIn; uniform sampler2D uNT,uSh,uRip,uTrk,uRN,uLN,uMT,uRT; uniform vec3 uCarP; ${GLSL_ROAD} ${GLSL_RAIN} vec2 gSl; float gMud,gWet,gGl,gRd; vec4 gT;
      vec2 ripN(vec4 a){ return a.rg*2.-1.; } vec2 sc(vec4 a){ vec2 n=a.rg*2.-1.; return -n/max(.45,sqrt(max(0.,1.-dot(n,n)))); }`,
    color: `if(vWP.x>vIn.x&&vWP.x<vIn.z&&vWP.z>vIn.y&&vWP.z<vIn.w) discard;
      { vec2 w=vWP.xz; vec4 n=texture2D(uNT, w/${SIZE}.+${.5 / N}); gSl=n.xy; float st=length(n.xy), dist=length(vWP-cameraPosition);
        vec4 r1=texture2D(uRip,w/3.1), r2=texture2D(uRip,w.yx/19.7+.31), r3=texture2D(uRip,w/143.), r4=texture2D(uRip,w/.83+.5);
        float edge=n.z+(r2.a-.5)*.5+(r1.a-.5)*.35; gMud=smoothstep(.36,.58,edge);
        gWet=1.-smoothstep(.02,.42+.35*(r2.a-.5),vWP.y);
        vec2 q=abs(w-uCarP.xz); float k=1.-smoothstep(${TW / 2 - 14}.,${TW / 2 - 6}.,max(q.x,q.y)); gT=vec4(.502,0.,0.,k);
        if(k>0.){ vec2 uv=w/${TW}.; float e=1./${TN}.; vec2 c=texture2D(uTrk,uv).rg; float dx=texture2D(uTrk,uv+vec2(e,0.)).r-texture2D(uTrk,uv-vec2(e,0.)).r, dz=texture2D(uTrk,uv+vec2(0.,e)).r-texture2D(uTrk,uv-vec2(0.,e)).r; gSl+=vec2(dx,dz)*k*(.7/${2 * TC}); gT.xy=mix(gT.xy,c,k); }
        float und=1.-gT.y, calm=(1.-gMud)*(1.-.85*gWet)*und*smoothstep(.62,.34,st), nr=smoothstep(60.,8.,dist);
        vec4 a1=texture2D(uRN,w/4.3), a2=texture2D(uRN,w/17.+vec2(.37,.12)), b1=texture2D(uLN,w/2.7), b2=texture2D(uLN,w.yx/9.1+.23); float rk=smoothstep(.30,.62,r3.a+(r2.a-.5)*.5), fr=smoothstep(90.,14.,dist), lo=clamp((1.-rk)*.55+gT.y*.9+gMud*1.3,0.,1.2);
        gSl+=sc(a1)*calm*fr*(.25+.85*rk)*.85+sc(a2)*calm*smoothstep(520.,70.,dist)*(.20+.55*rk)+sc(b1)*fr*lo*.75+sc(b2).yx*smoothstep(220.,30.,dist)*lo*.45*(1.-.7*gWet)+(r4.b-.5)*.05*nr;
        vec3 dune=mix(vec3(.60,.315,.128),vec3(.70,.41,.19),r3.a), flatS=mix(vec3(.60,.39,.21),vec3(.52,.335,.18),r2.a); float hi=smoothstep(1.,9.,vWP.y+(r3.a-.5)*5.);
        vec3 sand=mix(flatS,dune,hi); sand*=(.80+.24*mix(.5,a1.b,calm*fr*rk)+.10*mix(.5,a2.b,calm)+.16*mix(.5,b1.b,fr))*(1.+(r2.a-.5)*.16); sand*=1.-.13*gT.y;
        vec3 mud=mix(vec3(.125,.078,.045),vec3(.20,.135,.083),r2.a*.6+r1.a*.6); mud*=(.55+1.25*texture2D(uMT,w/3.3).g)*(1.-.25*gT.y);
        sand*=mix(1.,.43,gWet); vec3 c=mix(sand,mud,gMud); float pud=gMud*smoothstep(.56,.40,r2.a+ (gT.x-.502)*2.2)*smoothstep(1.4,.3,vWP.y);
        gGl=max(pud, gWet*.55*smoothstep(.22,.04,vWP.y)); gSl*=1.-.85*pud; c*=1.-.35*pud; diffuseColor.rgb=c; roughnessFactor=mix(mix(1.,.62,gMud),.10,gGl); roughnessFactor=mix(roughnessFactor,.55,gWet*.5*(1.-gGl));
        // rain darkens the sand and pocks it
        diffuseColor.rgb*=mix(1.,.50,uRain*(1.-gMud*.5)*(1.-gWet*.7)); roughnessFactor=mix(roughnessFactor,.62,uRain*(1.-gGl)*.8);
        float rd=roadD(w), ard=abs(rd), aa=max(fwidth(rd),.004); gRd=0.;
        if(ard<14.){ float fade=smoothstep(70.,8.,dist); vec4 t1=texture2D(uRT,w/1.9), t2=texture2D(uRT,w.yx/7.3+.37); float crumb=(r4.a-.5)*.34+(r1.a-.5)*.22;
          float sh=1.-smoothstep(4.6,7.2,ard+crumb*2.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.30,.20)*(.55+.75*mix(.5,b1.b,fr))*mix(1.,.5,uRain),sh*.75); gSl=mix(gSl,n.xy+sc(b1)*fr*.5,sh);
          gRd=1.-smoothstep(3.75-aa,3.75+aa,ard+crumb*.5);
          if(gRd>0.){ float lum=mix(.5,mix(t1.b,t2.b,.35),fade); vec3 as=mix(vec3(.092,.090,.088),vec3(.150,.146,.139),r3.a*.5+r2.a*.5)*(.52+.95*lum);
            float ln=abs(ard-1.87), tr=smoothstep(.42,.12,abs(ln-.79)); as*=1.-.16*tr;                                     // darker, polished where tyres run
            float seam=smoothstep(.022+aa,.0,abs(rd-.42-(r1.a-.5)*.05))*.35+smoothstep(.02+aa,.0,abs(fract(w.x/23.+(r2.a-.5)*.012)-.5)*23.)*.4*smoothstep(.45,.6,r3.a); as*=1.-seam*fade;
            float worn=smoothstep(.12,.46,lum+r2.a*.35-.1); float edge=smoothstep(.075+aa,.075-aa*.5,abs(ard-3.42)), dash=smoothstep(.07+aa,.07-aa*.5,ard)*step(fract(w.x/9.),.36); as=mix(as,vec3(.62,.40,.045)*(.7+.5*lum),edge*worn*.92); as=mix(as,vec3(.60,.595,.57)*(.7+.5*lum),dash*worn*.92);
            as*=1.-.72*gT.y;                                                                                       // rubber left by spinning tyres
            float dr=smoothstep(.60,.86,r2.a*.62+r1.a*.28+r3.a*.18+smoothstep(1.6,3.75,ard)*.30-uRain*.35+(r4.a-.5)*.2); as=mix(as,sand*mix(1.,.5,uRain),dr*.80);
            float low=smoothstep(.47,.60,texture2D(uRip,w/31.+.13).a+tr*.045+(r1.a-.5)*.10)*uRain*(1.-dr); as*=mix(1.,.52,uRain*(1.-dr*.5)); as*=1.-.3*low;
            float ro=mix(mix(.95,.89,tr),mix(.34,.035,low),uRain*(1.-.6*dr)); vec2 as2=n.xy+(t1.rg*2.-1.)*vec2(-1.,1.)*.42*fade*(1.-dr*.6)*(1.-.96*low)*(1.-.55*uRain)+sc(b1)*dr*fr*.6; if(uRain>0.) as2+=rings(w,uTime)*uRain*(.16*low+.03)*smoothstep(16.,3.,dist);
            diffuseColor.rgb=mix(diffuseColor.rgb,as,gRd); roughnessFactor=mix(roughnessFactor,ro,gRd); gSl=mix(gSl,as2,gRd); gGl=mix(gGl,low,gRd); } }
        else if(uRain>0.&&gGl>.05) gSl+=rings(w,uTime)*uRain*gGl*.14*smoothstep(16.,3.,dist);
        if(uLamp>0.&&ard<34.){ vec3 sp; vec3 lt=lampLit(vWP,normalize(vec3(-gSl.x,1.,-gSl.y)),vWP.y-.05,normalize(cameraPosition-vWP),sp); totalEmissiveRadiance+=diffuseColor.rgb*lt+sp*uLamp*.5*gGl; } }`,
    normal: `normal=normalize((viewMatrix*vec4(normalize(vec3(-gSl.x,1.,-gSl.y)),0.)).xyz);`,
    after: `{ vec3 v=normalize(cameraPosition-vWP); float g=texture2D(uRip,vWP.xz*3.7).b*texture2D(uRip,vWP.zx*5.3+.4).b; float d=length(vWP-cameraPosition); gl_FragColor.rgb+=uSunCol*gSunVis*smoothstep(.50,.62,g)*pow(max(0.,dot(normalize(uSunDir+v),normalize(vec3(-gSl.x,1.,-gSl.y)))),14.)*.10*(1.-gMud)*(1.-gWet)*(1.-gRd)*(1.-uRain)*smoothstep(26.,3.,d); }` });
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; scene.add(mesh);

  // ---- tracks
  let cx = null, cz = null; const rects = []; const wrap = i => ((i % TN) + TN) % TN;
  function clearRows(axis, from, to) { const a = Math.min(from, to), n = Math.min(TN, Math.abs(to - from)); for (let k = 0; k < n; k++) { const r = wrap(a + k); if (axis) data.fill(0, r * TN * 2, (r + 1) * TN * 2); for (let i = 0; i < TN; i++) { const o = (axis ? r * TN + i : i * TN + r) * 2; data[o] = 128; data[o + 1] = 0; } } rects.push(axis ? [0, a, TN, n] : [a, 0, n, TN]); }
  function flush() { if (!rects.length) return; const p = renderer.properties.get(trk), gl = renderer.getContext(); if (!p.__webglTexture) { trk.needsUpdate = true; rects.length = 0; return; }
    renderer.state.activeTexture(gl.TEXTURE0); renderer.state.bindTexture(gl.TEXTURE_2D, p.__webglTexture); for (const q of [gl.UNPACK_FLIP_Y_WEBGL, gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL]) gl.pixelStorei(q, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 2); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, TN);
    const up = (x, y, w, h) => { if (w > 0 && h > 0) { gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RG, gl.UNSIGNED_BYTE, data); } };
    for (const [x, y, w, h] of rects) { const X = wrap(x), Y = wrap(y), w1 = Math.min(w, TN - X), h1 = Math.min(h, TN - Y); up(X, Y, w1, h1); up(0, Y, w - w1, h1); up(X, 0, w1, h - h1); up(0, 0, w - w1, h - h1); }
    for (const q of [gl.UNPACK_ROW_LENGTH, gl.UNPACK_SKIP_PIXELS, gl.UNPACK_SKIP_ROWS]) gl.pixelStorei(q, 0); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); rects.length = 0; }
  // Press a tyre into the ground: x,z centre, (fx,fz) rolling direction, depth in metres, spin 0..1
  function stamp(x, z, fx, fz, depth, spin, len = .16, wid = .135, hard = false) {
    const R = 6 + (len > .2 ? 3 : 0), ix = Math.floor(x / TC), iz = Math.floor(z / TC); depth = Math.min(depth, .33);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const px = (ix + i + .5) * TC - x, pz = (iz + j + .5) * TC - z, u = Math.abs(px * fx + pz * fz), v = Math.abs(-px * fz + pz * fx); if (u > len + .12 || v > wid + .16) continue;
      const o = (wrap(iz + j) * TN + wrap(ix + i)) * 2, old = data[o], a = 1 - T.MathUtils.smoothstep(u, len - .03, len + .10);
      if (hard) { if (v < wid && a > .3) data[o + 1] = Math.max(data[o + 1], 235 * spin * a * (1 - .5 * T.MathUtils.smoothstep(Math.abs(v - wid * .6), 0, wid * .5))); continue; }
      if (v < wid) { const e = 1 - .5 * T.MathUtils.smoothstep(v, wid - .06, wid), t = 128 - depth * a * e * 364; if (t < old) data[o] = Math.max(0, t); if (a > .3) data[o + 1] = Math.max(data[o + 1], (150 + 105 * spin) * a); }
      else if (old >= 126) { const b = depth * .42 * a * Math.exp(-(((v - wid - .055) / .05) ** 2)), t = 128 + b * 364; if (t > old) data[o] = Math.min(255, t); data[o + 1] = Math.max(data[o + 1], 90 * a * (1 - (v - wid) / .16)); } }
    rects.push([ix - R, iz - R, 2 * R + 1, 2 * R + 1]);
  }
  function follow(x, z) { const nx = Math.floor(x / TC / 32) * 32, nz = Math.floor(z / TC / 32) * 32; if (cx === null || Math.abs(nx - cx) > TN || Math.abs(nz - cz) > TN) { for (let i = 0; i < data.length; i += 2) { data[i] = 128; data[i + 1] = 0; } trk.needsUpdate = true; cx = nx; cz = nz; return; }
    const H = TN / 2; if (nx !== cx) { clearRows(0, nx > cx ? cx + H : cx - H, nx > cx ? nx + H : nx - H); cx = nx; } if (nz !== cz) { clearRows(1, nz > cz ? cz + H : cz - H, nz > cz ? nz + H : nz - H); cz = nz; } }
  return { mesh, stamp, follow, flush, depthAt: (x, z) => (128 - data[(wrap(Math.floor(z / TC)) * TN + wrap(Math.floor(x / TC))) * 2]) / 364 };
}
