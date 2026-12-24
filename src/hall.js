// The exam hall. The room's light was worked out in advance with a path tracer (see README), once for
// morning sun and once for tube lights, so here it only has to be mixed. People, bell and fans are live.
import * as T from '../vendor/three.js?v=251890a6';
import { Spring, calmMotion, clamp } from './spring.js?v=251890a6';
import { buildDoll, buildInvigilator, KINDS } from './people.js?v=251890a6';

// Morning sun through the five left windows, worked out per pixel so the patches slide over people as they move.
const LIGHT = `
  uniform float uSun, uTube, uGlow; uniform vec3 uTint;
  float sunny(vec3 p){
    float t=p.x+7.0, z=p.z+.80*t, y=p.y+.21*t, s=0.;
    for(int i=0;i<5;i++){ float a=-9.6+float(i)*3.0; s+=smoothstep(a,a+.1,z)*(1.-smoothstep(a+1.65,a+1.75,z)); }
    return s*smoothstep(1.25,1.35,y)*(1.-smoothstep(3.65,3.75,y));
  }
  const vec3 SUN=normalize(vec3(-1.,.21,.80));
  vec3 lit(vec3 n, vec3 p){
    float day=.46+.24*n.y-.20*n.x+.22*n.z, tubes=.40+.36*n.y;
    vec3 c=uSun*(vec3(.80,.93,1.)*max(day,.05)+vec3(1.,.72,.40)*2.7*max(dot(n,SUN),0.)*sunny(p)+vec3(.55,.16,.10)*.28*max(-n.y,0.));
    return c+uTube*vec3(.78,1.,.88)*max(tubes,.06)+uGlow*vec3(1.,.80,.56)*max(0.,n.z*.8+.1)*.5/(1.+.5*dot(p-vec3(0.,1.,0.),p-vec3(0.,1.,0.)));
  }
  vec3 film(vec3 c){ c*=uTint; c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }`;

const COLUMNS = [-5.4, -3.6, -1.8, 0, 1.8, 3.6, 5.4], ROWS = [-8.55, -6.95, -5.35, -3.75, -2.15, -0.55, 1.05, 2.65];
const BELL = { x: 1.05, y: 1.78, z: -2.7, r: 0.36 };

export async function createHall(canvas, handle, { onStrike = () => {}, onProgress = () => {} } = {}) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.NoToneMapping;
  renderer.outputColorSpace = T.LinearSRGBColorSpace;      // the shaders finish the colour themselves
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(46, 1, 0.05, 60);
  const light = { uSun: { value: 1 }, uTube: { value: 0 }, uGlow: { value: 0 }, uTint: { value: new T.Vector3(1, 1, 1) }, uTime: { value: 0 } };

  // ---------- the room ----------
  const texLoader = new T.TextureLoader(), done = { n: 0 }, PARTS = ['floor', 'front', 'room', 'near', 'desks'];
  const texture = src => new Promise((ok, no) => texLoader.load(src, t => {
    t.colorSpace = T.NoColorSpace; t.flipY = false; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    onProgress(++done.n / (PARTS.length * 2 + 3)); ok(t);
  }, undefined, no));
  const base = new URL('../assets/', import.meta.url).href;
  const [gltf, envSun, envTube, ...maps] = await Promise.all([
    new T.GLTFLoader().loadAsync(base + 'hall.glb'), texture(base + 'env_sun.jpg'), texture(base + 'env_tube.jpg'),
    ...PARTS.flatMap(p => [texture(`${base}${p}_sun.jpg`), texture(`${base}${p}_tube.jpg`)]),
  ]);
  gltf.scene.updateMatrixWorld(true);
  const room = new T.Group(); scene.add(room);
  const found = []; gltf.scene.traverse(o => { if (o.isMesh) found.push(o); });
  for (const o of found) {
    const i = PARTS.indexOf(o.name.replace(/[._]\d+$/, ''));
    if (i < 0) continue;
    const m = new T.Mesh(o.geometry, new T.ShaderMaterial({
      uniforms: { ...light, a: { value: maps[i * 2] }, b: { value: maps[i * 2 + 1] }, tint: { value: new T.Vector3(...(PARTS[i] === 'floor' ? [0.74, 0.50, 0.50] : [1, 1, 1])) } },
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 u; uniform sampler2D a,b; uniform vec3 tint; ${LIGHT}
        void main(){ vec3 s=texture2D(a,u).rgb, t=texture2D(b,u).rgb; gl_FragColor=vec4(film((s*s*4.*uSun+t*t*4.*uTube)*tint),1.); }`,
    }));
    m.applyMatrix4(o.matrixWorld); room.add(m);
  }

  // What is outside the windows: bright morning, or night.
  const outside = new T.ShaderMaterial({
    uniforms: light, side: T.DoubleSide,
    vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `varying vec3 w; ${LIGHT}
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
      void main(){ float leaf=n(w.zy*1.3)*.6+n(w.zy*3.7)*.4, tree=smoothstep(.0,.35,leaf*1.7-(w.y-1.2)*.42-.12);
        vec3 sky=mix(vec3(1.5,1.3,.98),vec3(.86,1.15,1.35),smoothstep(1.,4.5,w.y)), c=mix(sky,vec3(.34,.46,.20)*(.7+leaf*.9),tree*.8);
        gl_FragColor=vec4(film(c*(uSun*1.05+.004)+vec3(.006,.012,.03)),1.); }`,
  });
  for (const x of [-7.9, 7.9]) { const p = new T.Mesh(new T.PlaneGeometry(26, 9), outside); p.rotation.y = Math.PI / 2; p.position.set(x, 3, -3); scene.add(p); }

  // Sunbeams, one from each window, and the dust in them.
  {
    const pos = [], fade = [], d = 9;
    for (let i = 0; i < 5; i++) {
      const z0 = -9.6 + i * 3, z1 = z0 + 1.75, a = [[1.25, z0], [1.25, z1], [3.75, z1], [3.75, z0]].map(([y, z]) => [-6.95, y, z]), b = a.map(([x, y, z]) => [x + d, y - 0.21 * d, z - 0.8 * d]);
      for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; for (const [v, f] of [[a[k], 1], [a[j], 1], [b[j], 0], [a[k], 1], [b[j], 0], [b[k], 0]]) { pos.push(...v); fade.push(f); } }
      for (const s of [0.33, 0.66]) { const m = z0 + 1.75 * s; for (const [y, z, x, f] of [[1.25, m, 0, 1], [3.75, m, 0, 1], [3.75, m, d, 0], [1.25, m, 0, 1], [3.75, m, d, 0], [1.25, m, d, 0]]) { pos.push(-6.95 + x, y - 0.21 * x, z - 0.8 * x); fade.push(f); } }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('f', new T.Float32BufferAttribute(fade, 1));
    scene.add(new T.Mesh(g, new T.ShaderMaterial({
      uniforms: light, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      vertexShader: 'attribute float f; varying float v; varying vec3 w; void main(){ v=f; w=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying float v; varying vec3 w; uniform float uSun; void main(){ float a=v*v*.030*smoothstep(-.1,1.2,w.y)*smoothstep(-11.,-9.8,w.z); gl_FragColor=vec4(vec3(1.,.78,.5)*a*uSun*uSun,1.); }',
    })));
    const n = 420, p = new Float32Array(n * 3), s = new Float32Array(n);
    for (let i = 0; i < n; i++) { p.set([(Math.random() * 2 - 1) * 6.5, Math.random() * 4.6, -10.5 + Math.random() * 11], i * 3); s[i] = Math.random(); }
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(p, 3)); q.setAttribute('s', new T.BufferAttribute(s, 1));
    const dust = new T.Points(q, new T.ShaderMaterial({
      uniforms: light, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `attribute float s; varying float v; uniform float uTime; ${LIGHT}
        void main(){ vec3 p=position; p.x+=sin(uTime*.11+s*40.)*.5; p.y=mod(p.y+uTime*.02*(s-.3)+9.2,4.6); p.z+=cos(uTime*.09+s*70.)*.5; v=sunny(p)*uSun*(.4+.6*s)+.05*uTube; vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=(8.+14.*s)/max(1.,-m.z)*2.; }`,
      fragmentShader: 'varying float v; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.85,.62)*v*.55*smoothstep(.5,.0,d),1.); }',
    })); dust.frustumCulled = false; scene.add(dust);
  }

  // ---------- people ----------
  const paintMaterial = instanced => new T.ShaderMaterial({
    uniforms: { ...light, uBob: { value: 0 } }, defines: instanced ? { CROWD: 1 } : {},
    vertexShader: `attribute vec3 tone; attribute vec2 kind; varying vec3 c,n,w;
      #ifdef CROWD
        attribute vec4 pose; attribute vec4 more; attribute vec3 shirt; attribute vec3 skin;
      #endif
      uniform float uTime;
      mat2 r(float a){ float s=sin(a),k=cos(a); return mat2(k,s,-s,k); }
      void main(){ vec3 p=position, m=normal; c=tone;
      #ifdef CROWD
        c=kind.y>1.5?skin*tone:kind.y>.5?shirt*tone:tone;
        if(kind.x>.5&&kind.x<1.5){ p-=vec3(0.,1.05,0.); p.yz=r(pose.y)*p.yz; m.yz=r(pose.y)*m.yz; p.xz=r(pose.x)*p.xz; m.xz=r(pose.x)*m.xz; p+=vec3(0.,1.05,0.); }
        if(kind.x>1.5){ float q=uTime*9.+more.x*50.; p+=more.y*vec3(sin(q)*.018+sin(q*.13)*.03,abs(sin(q*.5))*.004,cos(q*1.3)*.012); p.y+=more.z*smoothstep(-.10,-.42,p.z)*.55; p.z+=more.z*smoothstep(-.10,-.42,p.z)*.28; }
        float up=p.y; p.yz=r(-pose.w*.35)*p.yz; p.y=mix(p.y,p.y*pose.z,1.);
      #else
        float s=sin(uTime*2.6)*uBobbing(p);
      #endif
      #ifdef USE_INSTANCING
        vec4 q4=modelMatrix*instanceMatrix*vec4(p,1.); n=mat3(modelMatrix)*mat3(instanceMatrix)*m;
      #else
        vec4 q4=modelMatrix*vec4(p+vec3(s,0.,0.),1.); n=mat3(modelMatrix)*m;
      #endif
        w=q4.xyz; gl_Position=projectionMatrix*viewMatrix*q4; }`.replace('uniform float uTime;', instanced ? 'uniform float uTime;' : 'uniform float uTime,uBob; float uBobbing(vec3 p){ return uBob*.035*smoothstep(1.1,.0,p.y); }'),
    fragmentShader: `varying vec3 c,n,w; ${LIGHT}
      void main(){ vec3 m=normalize(n), v=normalize(cameraPosition-w); float rim=pow(1.-max(dot(m,v),0.),3.);
        vec3 l=lit(m,w)*(.55+.45*smoothstep(.35,1.05,w.y)); gl_FragColor=vec4(film(c*l*1.25+rim*lit(vec3(0.,.6,.2),w)*.10),1.); }`,
  });
  const seats = [];
  ROWS.forEach((z, row) => COLUMNS.forEach((x, col) => { if (!(col === 3 && row === 5)) seats.push({ x, z: z + 0.6, row, col, seed: Math.abs(Math.sin(row * 12.99 + col * 78.23) * 43758.5) % 1 }); }));
  const SHIRTS = ['#e9e4d4', '#b9d3dd', '#f0c9d2', '#f2dc9a', '#c9d8b4', '#d5c3e0', '#d9a3ab', '#9fc3c0'], SKINS = ['#b27c57', '#c8926b', '#93624a', '#d6a47e', '#a06c4c'];
  const linear = hex => new T.Color(hex).convertSRGBToLinear();
  const crowd = new T.Group(); scene.add(crowd);
  const meshes = KINDS.map(kind => {
    const mine = seats.filter(s => KINDS[Math.floor(s.seed * 997) % KINDS.length] === kind), g = buildDoll(T, kind), m = new T.InstancedMesh(g, paintMaterial(true), mine.length);
    const pose = new Float32Array(mine.length * 4), more = new Float32Array(mine.length * 4), shirt = new Float32Array(mine.length * 3), skin = new Float32Array(mine.length * 3);
    mine.forEach((s, i) => {
      s.mesh = m; s.i = i; s.pose = pose; s.more = more; more[i * 4] = s.seed; more[i * 4 + 1] = 1; pose[i * 4 + 2] = 1;
      linear(SHIRTS[Math.floor(s.seed * 7919) % SHIRTS.length]).toArray(shirt, i * 3); linear(SKINS[Math.floor(s.seed * 5003) % SKINS.length]).toArray(skin, i * 3);
      s.drop = new Spring(3.2, 90, 11); s.yaw = new Spring(0, 38, 8); s.nod = new Spring(-0.42, 38, 8); s.hand = new Spring(0, 70, 9); s.lean = new Spring(0, 40, 8); s.in = false; s.due = 0; s.scale = 0.95 + 0.1 * ((s.seed * 31) % 1);
    });
    for (const [name, a, n] of [['pose', pose, 4], ['more', more, 4], ['shirt', shirt, 3], ['skin', skin, 3]]) g.setAttribute(name, new T.InstancedBufferAttribute(a, n));
    m.frustumCulled = false; crowd.add(m); return m;
  });
  const guard = new T.Mesh(buildInvigilator(T), paintMaterial(false)); guard.visible = false; scene.add(guard);
  const walk = { x: 6.2, z: 2.2, tx: 6.2, tz: 2.2, face: 0, moving: 0, path: [], onArrive: null };

  // ---------- the bell: a brass plate on a rope, as in most Indian schools ----------
  const bell = new T.Group(), plate = new T.Group(); bell.position.set(BELL.x, BELL.y + 0.62, BELL.z); bell.add(plate); scene.add(bell);
  const brass = new T.ShaderMaterial({
    uniforms: { ...light, a: { value: envSun }, b: { value: envTube }, uHit: { value: 0 } },
    vertexShader: 'varying vec3 n,w,o; void main(){ o=position; vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; n=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*q; }',
    fragmentShader: `varying vec3 n,w,o; uniform sampler2D a,b; uniform float uHit; ${LIGHT}
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); }
      float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
      vec3 env(vec3 d,float q){ vec2 u=vec2(atan(d.x,-d.z)/6.28318+.5,acos(clamp(d.y,-1.,1.))/3.14159); vec3 s=textureLod(a,u,q).rgb,t=textureLod(b,u,q).rgb; return s*s*4.*uSun+t*t*4.*uTube; }
      void main(){ vec3 m=normalize(n), v=normalize(w-cameraPosition); vec2 p=o.xy; float r=length(p), q=atan(p.y,p.x);
        // beaten by hand: shallow dents, turning lines, and a face that is not quite flat
        vec2 dent=vec2(ns(p*17.)-ns(p*17.+vec2(.5,0.)),ns(p*17.)-ns(p*17.+vec2(0.,.5))); m=normalize(m+vec3(dent*.55,0.)+vec3(p*1.15,0.)*step(.5,abs(n.z))+vec3(p/max(r,.01),0.)*sin(r*190.+uHit*40.)*(.02+uHit*.22));
        float old=smoothstep(.42,.8,ns(p*6.)*.6+ns(p*21.)*.4)*.55+smoothstep(.27,.35,r)*.55, f=pow(1.-abs(dot(m,-v)),4.), sheen=pow(abs(cos(q-2.25)),14.)*smoothstep(.02,.16,r)*(.6+.4*ns(vec2(q*9.,r*60.)));
        vec3 metal=mix(vec3(.96,.60,.20),vec3(.30,.15,.06),clamp(old,0.,1.)), c=env(reflect(v,m),1.2+old*2.)*mix(metal,vec3(1.),f*.5)*1.55+metal*lit(m,w)*(.13+.55*sheen);
        gl_FragColor=vec4(film(c),1.); }`,
  });
  {
    const r = BELL.r, lip = [[0, 0.018], [r * 0.86, 0.018], [r * 0.93, 0.028], [r * 0.985, 0.022], [r, 0], [r * 0.985, -0.022], [r * 0.93, -0.028], [r * 0.86, -0.018], [0, -0.018]].map(([x, y]) => new T.Vector2(x, y));
    const disc = new T.Mesh(new T.LatheGeometry(lip.reverse(), 72), brass); disc.geometry.rotateX(Math.PI / 2); disc.position.y = -0.62; plate.add(disc);
    const rope = new T.MeshBasicMaterial({ color: 0x4a3524 }), cord = (x0, y0, x1, y1, w) => { const l = Math.hypot(x1 - x0, y1 - y0), c = new T.Mesh(new T.CylinderGeometry(w, w, l, 6), rope); c.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0); c.rotation.z = -Math.atan2(x1 - x0, y1 - y0); return c; };
    plate.add(cord(-0.16, -0.36, 0, 0, 0.011), cord(0.16, -0.36, 0, 0, 0.011)); bell.add(cord(0, 0, 0, 3, 0.014)); bell.rope = rope;
  }
  const mallet = new T.Group(); {
    const wood = linear('#8a5a30'), dark = linear('#5c3a1e');
    const head = new T.CylinderGeometry(0.062, 0.062, 0.17, 20), stick = new T.CylinderGeometry(0.014, 0.018, 0.5, 10); head.rotateX(Math.PI / 2); stick.translate(0, -0.28, 0);
    for (const [g, c] of [[head, wood], [stick, dark]]) { const n = g.attributes.position.count; g.setAttribute('tone', new T.Float32BufferAttribute(Array(n).fill([c.r, c.g, c.b]).flat(), 3)); g.setAttribute('kind', new T.Float32BufferAttribute(new Float32Array(n * 2), 2)); mallet.add(new T.Mesh(g, paintMaterial(false))); }
    scene.add(mallet);
  }
  const swing = new Spring(0, 34, 1.5), twist = new Spring(0, 22, 1.6), arm = new Spring(0, 260, 20), hide = new Spring(0, 40, 9);

  // ---------- fans and clock ----------
  const fanPaint = paintMaterial(false), fans = [];
  {
    const c = linear('#d8d8cc'), dress = g => { const n = g.attributes.position.count; g.setAttribute('tone', new T.Float32BufferAttribute(Array(n).fill([c.r, c.g, c.b]).flat(), 3)); g.setAttribute('kind', new T.Float32BufferAttribute(new Float32Array(n * 2), 2)); return g; };
    const rod = dress(new T.CylinderGeometry(0.015, 0.015, 0.8, 8)), hub = dress(new T.CylinderGeometry(0.13, 0.16, 0.11, 20)), blade = dress(new T.BoxGeometry(0.62, 0.012, 0.14).translate(0.45, 0, 0));
    for (const z of [-8.4, -4.9, -1.4]) for (const x of [-3.6, 0, 3.6]) {
      const f = new T.Group(), spin = new T.Group(); f.position.set(x, 4.02, z + 1.6); f.add(new T.Mesh(rod, fanPaint).translateY(0.45)); spin.add(new T.Mesh(hub, fanPaint));
      for (let i = 0; i < 3; i++) { const b = new T.Mesh(blade, fanPaint); b.rotation.y = i * 2.0944; b.rotation.order = 'YXZ'; b.rotation.x = 0.2; spin.add(b); }
      f.add(spin); scene.add(f); fans.push(spin);
    }
  }
  const face = document.createElement('canvas'); face.width = face.height = 256; const faceTex = new T.CanvasTexture(face); faceTex.colorSpace = T.NoColorSpace;
  const clock = new T.Mesh(new T.CircleGeometry(0.5, 48), new T.ShaderMaterial({
    uniforms: { ...light, t: { value: faceTex } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; uniform sampler2D t; ${LIGHT} void main(){ vec3 c=texture2D(t,u).rgb; gl_FragColor=vec4(film(c*c*(uSun*.62+uTube*.55+.03)),1.); }`,
  })); clock.position.set(-5.6, 3.45, -10.93); scene.add(clock);
  const drawClock = angle => {
    const g = face.getContext('2d'), R = 128; g.setTransform(1, 0, 0, 1, R, R); g.fillStyle = '#5c1f1c'; g.beginPath(); g.arc(0, 0, 127, 0, 7); g.fill(); g.fillStyle = '#f4f0e2'; g.beginPath(); g.arc(0, 0, 110, 0, 7); g.fill(); g.strokeStyle = '#22252a';
    for (let i = 0; i < 12; i++) { g.save(); g.rotate(i * Math.PI / 6); g.lineWidth = i % 3 ? 5 : 10; g.beginPath(); g.moveTo(0, -102); g.lineTo(0, i % 3 ? -88 : -80); g.stroke(); g.restore(); }
    for (const [a, l, w, c] of [[angle / 12, 52, 12, '#22252a'], [angle, 78, 8, '#22252a'], [angle * 12, 88, 3, '#c22b4e']]) { g.save(); g.rotate(a); g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 14); g.lineTo(0, -l); g.stroke(); g.restore(); }
    faceTex.needsUpdate = true;
  };

  // ---------- the wall is the page's voice: painted lettering, and the board under it ----------
  const paint = document.createElement('canvas'), paintTex = new T.CanvasTexture(paint); paintTex.colorSpace = T.NoColorSpace; paintTex.generateMipmaps = true; paintTex.minFilter = T.LinearMipmapLinearFilter;
  const words = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({
    uniforms: { t: { value: paintTex }, k: { value: 0 } }, transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor,
    vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform float k; void main(){ float e=k*1.6-u.x*.9-(1.-u.y)*.2, a=texture2D(t,u).r*smoothstep(0.,.16,e); gl_FragColor=vec4(mix(vec3(1.),vec3(.52,.10,.13),a),1.); }',
  })); words.renderOrder = 2; scene.add(words);
  const chalk = document.createElement('canvas'); chalk.width = 1024; chalk.height = 288; const chalkTex = new T.CanvasTexture(chalk); chalkTex.colorSpace = T.NoColorSpace;
  const slate = new T.Mesh(new T.PlaneGeometry(4.75, 1.336), new T.ShaderMaterial({
    uniforms: { ...light, t: { value: chalkTex } }, transparent: true, depthWrite: false, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; uniform sampler2D t; ${LIGHT} void main(){ vec4 c=texture2D(t,u); gl_FragColor=vec4(film(c.rgb*(uSun*.7+uTube*.7+.02)),c.a); }`,
  })); slate.position.set(0, 2.12, -10.9); scene.add(slate);
  let lines = [], shown = '', portrait = false;
  const ink = new Spring(0, 14, 7.5);
  // on a phone a line breaks at the space nearest its middle
  const halves = l => { const at = [...l.matchAll(/ /g)].map(m => m.index).sort((a, b) => Math.abs(a - l.length / 2) - Math.abs(b - l.length / 2))[0]; return at > 0 && at < l.length - 1 ? [l.slice(0, at), l.slice(at + 1)] : [l]; };
  function layWords() {
    const tall = 1.92, wide = Math.min(9.7, 2 * Math.tan(fov.goal * Math.PI / 360) * 11.2 * camera.aspect * (portrait ? 0.86 : 0.94)), px = 210;
    paint.width = Math.round(wide * px); paint.height = Math.round(tall * px);
    const g = paint.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, paint.width, paint.height); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const set = !portrait ? lines[0] || [] : lines[1] || halves((lines[0] || []).join(' ')); let size = paint.height / (set.length * 0.92) * (set.length === 1 ? 0.92 : 1);
    for (const l of set) { g.font = `700 ${size}px Khand`; size *= Math.min(1, paint.width * 0.98 / g.measureText(l).width); }
    g.font = `700 ${size}px Khand`; const step = size * 0.86, top = paint.height / 2 - step * (set.length - 1) / 2 + size * 0.31;
    set.forEach((l, i) => g.fillText(l, paint.width / 2, top + i * step));
    g.globalCompositeOperation = 'multiply'; for (let i = 0; i < 900; i++) { const v = 205 + Math.random() * 50; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(Math.random() * paint.width, Math.random() * paint.height, 2 + Math.random() * 60, 1 + Math.random() * 3); } g.globalCompositeOperation = 'source-over';
    paintTex.dispose(); paintTex.needsUpdate = true; words.scale.set(wide, tall, 1); words.position.set(0, 3.93, -10.965);
  }
  // say('Ring the bell.') or say('Wide version', ['Narrow', 'version'])
  let queue = null;
  function say(wide, narrow) {
    const next = [[].concat(wide), narrow ? [].concat(narrow) : null], id = JSON.stringify(next);
    if (id === shown) return;
    shown = id; if (ink.x < 0.05) { queue = null; lines = next; layWords(); ink.set(0); ink.goal = 1; } else { queue = next; ink.goal = 0; ink.k = 60; ink.c = 15; }
  }
  function board(draw) { const g = chalk.getContext('2d'); g.clearRect(0, 0, 1024, 288); if (draw) { g.fillStyle = g.strokeStyle = '#e9ede2'; g.textBaseline = 'middle'; draw(g, 1024, 288); } chalkTex.needsUpdate = true; }

  // ---------- moods, moved by springs ----------
  const sun = new Spring(1, 5, 4.2), tube = new Spring(0.12, 30, 9), glow = new Spring(0, 12, 6), fov = new Spring(46, 9, 6), pitch = new Spring(0.02, 14, 7), yaw = new Spring(0, 14, 7), roll = new Spring(0, 20, 5), lean = new Spring(0, 16, 7);
  const state = { stare: 0, stretch: 0, breath: 0, flicker: 0, ticking: 1, fan: 1, clockRate: 1, exam: false };
  let hands = 5.2, fanSpeed = 4, view = { x: 0, y: 0 }, width = 0, height = 0;
  const look = new Spring(0, 10, 6), lookY = new Spring(0, 10, 6);
  function frame() {
    portrait = camera.aspect < 0.8;
    const f = state.exam ? (portrait ? 66 : 54) : portrait ? 62 : 44;
    fov.goal = f + state.stretch * 26; pitch.goal = state.exam ? (portrait ? -0.165 : height < 480 ? -0.16 : -0.035) : portrait ? 0.03 : 0.055;
    const half = Math.tan(f * Math.PI / 360) * 2.95 * camera.aspect; bell.position.x = portrait ? 0 : Math.min(1.46, half * 0.68); bell.position.y = BELL.y + 0.62 + (portrait ? -0.46 : -0.42);
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || (w === width && h === height)) return;
    width = w; height = h; renderer.setPixelRatio(sharp * Math.min(devicePixelRatio || 1, w * h > 1.2e6 ? 1.5 : 2)); renderer.setSize(w, h, false); const was = camera.aspect; camera.aspect = w / h; if (was !== camera.aspect) { frame(); fov.set(fov.goal); layWords(); }
  }

  let full = false;
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), Z = new T.Vector3(), eye = new T.Vector3(0, 1.38, 0.25);
  let time = 0, struck = -1;
  function step(dt) {
    time += dt; light.uTime.value = time;
    light.uSun.value = Math.max(0, sun.step(dt)) * (1 + state.breath * 0.16); const blink = state.flicker > 0 && Math.sin(time * 5.1) + Math.sin(time * 7.7) > 1.1 ? 0.72 : 1;
    light.uTube.value = Math.max(0, tube.step(dt)) * blink; light.uGlow.value = Math.max(0, glow.step(dt));
    bell.rope.color.setRGB(0.10, 0.065, 0.04).multiplyScalar(0.25 + light.uSun.value * 0.8 + light.uTube.value * 0.6).convertLinearToSRGB();
    for (const s of seats) {
      if (s.due && time >= s.due) { s.due = 0; if (s.coming) { s.in = true; s.drop.set(3); s.drop.goal = 0; } else if (s.in && s.drop.goal < 5) { s.drop.goal = 6; s.due = time + 0.9; } else { s.in = false; s.drop.set(3.2); s.hand.goal = 0; } }
      const i = s.i * 4, y = s.drop.step(dt), squash = s.in ? clamp(1 - s.drop.v * 0.012, 0.8, 1.18) : 1, toMe = Math.atan2(eye.x - s.x, eye.z - s.z);
      // Heads point down the hall (away from you) until they turn to stare.
      let turn = Math.atan2(Math.sin(toMe - Math.PI), Math.cos(toMe - Math.PI)); turn = clamp(turn, -2.7, 2.7);
      const watching = state.stare > s.seed * 0.98 + 0.01; s.yaw.goal = watching ? turn : Math.sin(time * 0.5 + s.seed * 60) * 0.10; s.nod.goal = watching ? 0.02 : -0.44 + Math.sin(time * 0.8 + s.seed * 90) * 0.05; s.lean.goal = watching ? 0.05 : 0.32;
      s.pose[i] = -s.yaw.step(dt); s.pose[i + 1] = s.nod.step(dt); s.pose[i + 2] = squash; s.pose[i + 3] = s.lean.step(dt); s.more[i + 1] = watching ? 0 : 1; s.more[i + 2] = s.hand.step(dt);
      M.compose(P.set(s.x, s.in || y < 3 ? y : -50, s.z), Q.setFromEuler(E.set(0, (s.seed - 0.5) * 0.12, 0)), Z.setScalar(s.scale)); s.mesh.setMatrixAt(s.i, M);
    }
    for (const m of meshes) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.pose.needsUpdate = true; m.geometry.attributes.more.needsUpdate = true; }
    // the invigilator walks the aisles
    if (guard.visible) {
      const dx = walk.tx - walk.x, dz = walk.tz - walk.z, d = Math.hypot(dx, dz), speed = 1.25;
      if (d > 0.03) { const k = Math.min(1, speed * dt / d); walk.x += dx * k; walk.z += dz * k; walk.moving = Math.min(1, walk.moving + dt * 4); walk.goalFace = Math.atan2(dx, dz); }
      else if (walk.path.length) [walk.tx, walk.tz] = walk.path.shift();
      else { walk.moving = Math.max(0, walk.moving - dt * 4); walk.goalFace = Math.atan2(eye.x - walk.x, eye.z - walk.z); if (walk.onArrive) { const f = walk.onArrive; walk.onArrive = null; f(); } }
      let a = walk.goalFace - walk.face; a = Math.atan2(Math.sin(a), Math.cos(a)); walk.face += a * Math.min(1, dt * 5);
      guard.position.set(walk.x, Math.abs(Math.sin(time * 4.4)) * 0.018 * walk.moving, walk.z); guard.rotation.set(walk.moving ? 0 : 0.07, walk.face, Math.sin(time * 4.4) * 0.025 * walk.moving); guard.material.uniforms.uBob.value = walk.moving;
    }
    // bell and mallet
    const h = hide.step(dt), a = arm.step(dt); if (struck >= 0 && a > 0.93) { swing.v -= 3.4 * struck; twist.v += (Math.random() - 0.3) * 3.2 * struck; brass.uniforms.uHit.value = struck; onStrike(struck); struck = -1; arm.goal = 0; }
    brass.uniforms.uHit.value *= Math.exp(-dt * 1.7); plate.rotation.set(swing.step(dt), twist.step(dt), 0); bell.position.setY(bell.position.y); bell.visible = h < 0.98; const lift = h * 2.4; plate.position.y = lift; for (const c of bell.children) if (c !== plate) c.position.y = 1.5 + lift;
    mallet.visible = bell.visible; mallet.position.set(bell.position.x - 0.40 + a * 0.33, bell.position.y - 0.66 + lift + a * 0.02 + Math.sin(time * 1.4) * 0.008, BELL.z + 0.42 - a * 0.30); mallet.rotation.set(0.25 - a * 0.25, -0.5 + 0.35 * a, 0.55 - a * 0.35);
    fanSpeed += (state.fan * 7 - fanSpeed) * Math.min(1, dt * 0.55); fans.forEach((s, i) => { s.rotation.y -= fanSpeed * dt * (1 + i * 0.04); });
    hands += dt * state.clockRate * 0.10472 / 12 * state.ticking; drawClockEvery(hands);
    words.material.uniforms.k.value = Math.max(0, ink.step(dt)); if (queue && ink.x < 0.04) { lines = queue; queue = null; layWords(); ink.set(0); ink.goal = 1; ink.k = 14; ink.c = 7.5; }
    camera.fov = clamp(fov.step(dt), 20, 110); look.goal = view.x * (portrait ? 0.05 : 0.09); lookY.goal = -view.y * 0.035; const sway = calmMotion.matches ? 0 : Math.sin(time * 0.6) * 0.0035;
    camera.rotation.order = 'YXZ'; camera.rotation.set(pitch.step(dt) + lookY.step(dt) + sway, yaw.step(dt) - look.step(dt), roll.step(dt)); camera.position.set(eye.x + look.x * 0.5 + lean.step(dt), eye.y + sway, eye.z - state.stretch * 0.35); camera.updateProjectionMatrix();
  }
  let lastHands = -1; function drawClockEvery(a) { const tick = Math.floor(a * 12 / 0.10472); if (tick !== lastHands) { lastHands = tick; drawClock(tick * 0.10472 / 12); if (state.ticking && api.onTick) api.onTick(); } }

  // If frames come late, draw fewer pixels rather than fewer frames.
  let running = false, last = 0, id = 0, frames = 0, spent = 0, sharp = 1, cost = 3;
  const pace = dt => { if (frames++ < 0) return; spent += dt; if (frames < 45) return; const mean = spent / frames; frames = spent = 0; if (mean > 0.0195 && sharp > 0.5) { sharp *= 0.84; width = 0; } };
  const loop = now => { id = requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; pace(dt); resize(); const from = performance.now(); frame(); step(dt); follow(); renderer.render(scene, camera); cost += (performance.now() - from - cost) * 0.06; };

  // ---------- touching the bell: a round button lies over it and follows it ----------
  let held = null;
  const strike = (power = 1) => { if (struck < 0 && !hide.goal) { struck = clamp(power, 0.5, 1.6); arm.v = -6; arm.goal = 1; } };
  canvas.parentElement.addEventListener('pointermove', e => { const b = canvas.getBoundingClientRect(); view = { x: clamp((e.clientX - b.left) / b.width * 2 - 1, -1, 1), y: clamp((e.clientY - b.top) / b.height * 2 - 1, -1, 1) }; });
  handle.addEventListener('pointermove', e => { if (!held) return; held.pull = clamp((e.clientY - held.y) / 160, -1, 1); swing.goal = held.pull * 0.55; twist.goal = clamp((e.clientX - held.x) / 200, -1, 1) * 0.8; });
  handle.addEventListener('pointerdown', e => { held = { x: e.clientX, y: e.clientY, pull: 0 }; handle.setPointerCapture(e.pointerId); });
  const drop = () => { if (!held) return; const p = Math.abs(held.pull); held = null; swing.goal = twist.goal = 0; strike(0.9 + p * 0.7); };
  handle.addEventListener('pointerup', drop); handle.addEventListener('pointercancel', () => { held = null; swing.goal = twist.goal = 0; });
  handle.addEventListener('click', e => { if (e.detail === 0) strike(1); });
  const follow = () => { const b = api.bellBox(); handle.style.transform = `translate(${b.x}px,${b.y}px) translate(-50%,-50%)`; handle.style.width = handle.style.height = `${b.r * 2.2}px`; };

  const api = {
    state, say, board, strike, sun, tube, glow, roll, lean, yaw, seats, portrait: () => portrait, onTick: null,
    start() { if (!running) { running = true; frames = -30; spent = 0; last = performance.now(); id = requestAnimationFrame(loop); } }, stop() { running = false; cancelAnimationFrame(id); },
    info: () => ({ triangles: renderer.info.render.triangles, calls: renderer.info.render.calls, pixels: renderer.getPixelRatio(), ms: cost }),
    // for pictures and tests: advance by hand
    advance(seconds, draw = true) { resize(); for (let t = 0; t < seconds; t += 0.03) { frame(); step(0.03); } follow(); if (draw) renderer.render(scene, camera); },
    // the student whose head would cover the bell waits until it has gone up
    bell(show) { hide.goal = show ? 0 : 1; const s = seats.find(s => s.row === 4 && s.col === (portrait ? 3 : 4)); if (full) { s.in = true; s.drop.goal = show ? 6 : 0; } },
    // where the bell is on the page, for the keyboard button that sits over it
    bellBox() { P.set(bell.position.x, bell.position.y - 0.62, BELL.z).project(camera); const r = BELL.r * 1.15 / (Math.tan(camera.fov * Math.PI / 360) * 2.95) * height / 2; return { x: (P.x + 1) / 2 * width, y: (1 - P.y) / 2 * height, r }; },
    enter() { full = true; seats.forEach(s => { if (!hide.goal && s.row === 4 && s.col === (portrait ? 3 : 4)) return; s.coming = true; s.due = time + (calmMotion.matches ? 0.001 : ((7 - s.row) * 90 + Math.abs(s.col - 3) * 60 + s.seed * 160) / 1000); }); },
    leave() { full = false; seats.forEach(s => { s.coming = false; s.due = time + s.seed * 0.7 + 0.001; }); },
    hand(i, up = 1) { const near = seats.filter(s => s.row < 5 && s.row > 0).sort((a, b) => a.seed - b.seed)[i % 28]; if (near) near.hand.goal = up; },
    handsDown() { seats.forEach(s => { s.hand.goal = 0; }); },
    guard(where, onArrive) {
      if (where === 'away') { walk.path = [[2.7, 2.2], [6.2, 2.2]]; walk.onArrive = () => { guard.visible = false; }; if (walk.x > 1.5) walk.path = [[6.2, 2.2]]; [walk.tx, walk.tz] = walk.path.shift(); return; }
      if (!guard.visible) { guard.visible = true; walk.x = 0.9; walk.z = -8.6; walk.tx = walk.x; walk.tz = walk.z; walk.face = 0; }
      walk.path = where === 'desk' ? [portrait ? [0.95, -3.0] : [0.92, -1.25]] : [[0.9, -8.4], [-0.9, -8.2], [-0.9, -3]]; walk.onArrive = onArrive || null; [walk.tx, walk.tz] = walk.path.shift();
    },
    guardAt: () => (guard.visible ? { x: walk.x, z: walk.z, moving: walk.moving } : null),
    relight() { layWords(); },
  };
  resize();
  return api;
}
