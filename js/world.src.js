import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const host = document.getElementById('world');
const hero = document.getElementById('top');
const params = new URLSearchParams(location.search);
const VARIANT = params.get('v') || host?.dataset.variant || 'a';
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 980px)').matches;
const C = { pu: 0x6d4aff, pk: 0xe0189a, cy: 0x00c2e0, am: 0xffb020, lav: 0xb9a6ff };

function webglOK() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }
if (host && webglOK()) init();

function init() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: params.has('record') });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.9;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  camera.position.set(0, 0, 20);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xe7defc, 0.7));
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-5, 8, 10); scene.add(key);
  const pinkL = new THREE.PointLight(0xff4fc0, 140, 40, 2); pinkL.position.set(-8, -4, 6); scene.add(pinkL);
  const cyanL = new THREE.PointLight(0x2fd8ff, 140, 40, 2); cyanL.position.set(8, 5, 6); scene.add(cyanL);

  const anchor = new THREE.Group(); scene.add(anchor);   // follows the video frame
  const stageEl = document.getElementById('f3d');
  const glow = (stops) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(([o, col]) => g.addColorStop(o, col)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

  const updaters = [];
  let frameHalf = { w: 4, h: 2.4 };   // frame half size in world units, set by layout

  // ---------- shared builders
  const glossy = (color, o = {}) => new THREE.MeshPhysicalMaterial(Object.assign({ color, roughness: 0.16, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.06, iridescence: 0.6, iridescenceIOR: 1.5, sheen: 0.6, sheenColor: new THREE.Color(0xffffff) }, o));

  function makeTiles(names, radius) {
    const loader = new THREE.TextureLoader();
    const geo = new RoundedBoxGeometry(1, 1, 0.3, 5, 0.2);
    const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 });
    const face = new THREE.PlaneGeometry(0.62, 0.62);
    return names.map((n, i) => {
      const g = new THREE.Group(); g.add(new THREE.Mesh(geo, mat));
      const tex = loader.load('logos/' + n + '.png'); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      const f = new THREE.Mesh(face, new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false })); f.position.z = 0.16; g.add(f);
      g.userData = { i, phase: (i / names.length) * Math.PI * 2, bob: i * 1.7 };
      anchor.add(g); return g;
    });
  }

  // ---------- variant A: an orbit system around the screen
  if (VARIANT === 'a') {
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, small ? 20 : 40), glossy(0x8a5cff, { iridescence: 1, sheenColor: new THREE.Color(0xff7ad9) }));
    const U = { uTime: { value: 0 } };
    core.material.onBeforeCompile = (sh) => { sh.uniforms.uTime = U.uTime; sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position; float n = sin(position.x*1.8+uTime*.9)*sin(position.y*2.1+uTime*.7)*sin(position.z*1.6+uTime*1.1); transformed += normal*n*.22;`); };
    anchor.add(core);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow([[0, 'rgba(255,122,217,.6)'], [.45, 'rgba(143,114,255,.35)'], [1, 'rgba(255,255,255,0)']]), depthWrite: false, transparent: true }));
    anchor.add(halo);
    const rings = [[C.pk, 0.03, 0.55, 0.18], [C.cy, 0.026, 0.8, -0.22], [C.pu, 0.022, 0.38, 0.4]].map(([c, t, tilt, rz], k) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(1, t, 12, 240), glossy(c, { emissive: c, emissiveIntensity: 0.35, iridescence: 0 }));
      m.userData = { tilt, rz, k }; anchor.add(m); return m;
    });
    const tiles = makeTiles(['whatsapp', 'excel', 'gmail', 'calendar', 'sheets', 'instagram', 'facebook'], 1);
    const pulseGeo = new THREE.SphereGeometry(0.06, 12, 12);
    const pulses = rings.flatMap((r, k) => [0, 1, 2].map((j) => { const m = new THREE.Mesh(pulseGeo, new THREE.MeshBasicMaterial({ color: [C.pk, C.cy, C.pu][k], toneMapped: false })); m.userData = { ring: r, off: j / 3 + k * 0.1 }; anchor.add(m); return m; }));
    updaters.push((t) => {
      U.uTime.value = t;
      const R = Math.max(frameHalf.w, frameHalf.h);
      core.position.set(-frameHalf.w * 0.9, frameHalf.h * 0.86, -2);
      core.scale.setScalar(R * (small ? 0.22 : 0.3));
      core.rotation.y = t * 0.2;
      halo.position.copy(core.position); halo.scale.setScalar(R * (1.6 + Math.sin(t) * 0.06));
      rings.forEach((r) => { const u = r.userData; r.scale.setScalar(R * (1.08 + u.k * 0.09)); r.rotation.set(u.tilt + Math.sin(t * 0.3 + u.k) * 0.06, u.rz, t * (0.08 + u.k * 0.03) * (u.k % 2 ? -1 : 1)); r.position.z = -R * 0.9; });
      tiles.forEach((g) => {
        const u = g.userData, a = u.phase + t * 0.18;
        g.position.set(Math.cos(a) * frameHalf.w * 1.13, Math.sin(a) * frameHalf.h * (small ? 1.12 : 1.38) + Math.sin(t * 1.2 + u.bob) * 0.15, -R * 0.3 + Math.sin(a) * R * 0.25);
        g.rotation.set(Math.sin(t * 0.7 + u.bob) * 0.25, Math.cos(t * 0.6 + u.bob) * 0.35, Math.sin(t * 0.5 + u.bob) * 0.15);
        g.scale.setScalar(R * (small ? 0.17 : 0.22));
      });
      pulses.forEach((p) => { const r = p.userData.ring; const a = (t * 0.35 + p.userData.off) * Math.PI * 2; p.position.set(Math.cos(a), Math.sin(a), 0).applyEuler(r.rotation).multiplyScalar(r.scale.x).add(r.position); p.scale.setScalar(R * 0.18); });
    });
  }

  // ---------- variant B: glossy brand shapes floating through the hero
  if (VARIANT === 'b') {
    const geos = [new THREE.SphereGeometry(1, 48, 48), new THREE.TorusGeometry(0.8, 0.32, 32, 96), new THREE.CapsuleGeometry(0.45, 1.1, 12, 32), new RoundedBoxGeometry(1.3, 1.3, 1.3, 6, 0.3), new THREE.TorusKnotGeometry(0.62, 0.22, 160, 24), new THREE.IcosahedronGeometry(0.95, 0)];
    const cols = [C.pu, C.pk, C.cy, C.lav, C.am, 0xff7ad9];
    const n = small ? 9 : 16;
    const shapes = [];
    const rnd = (a, b) => a + Math.random() * (b - a);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geos[i % geos.length], glossy(cols[i % cols.length], { iridescence: i % 3 === 0 ? 1 : 0.4 }));
      m.userData = { x: rnd(-1, 1), y: rnd(-1, 1), z: rnd(-6, 2), s: rnd(0.35, 0.95), rs: [rnd(-0.5, 0.5), rnd(-0.5, 0.5)], ph: rnd(0, 6) };
      scene.add(m); shapes.push(m);
    }
    updaters.push((t, view) => {
      shapes.forEach((m) => {
        const u = m.userData;
        // keep shapes off the text column (RTL text sits on the right)
        const xr = small ? u.x : (u.x < 0.25 ? u.x : -0.2 - (u.x - 0.25) * 0.9) ;
        m.position.set(xr * view.w * 0.95, u.y * view.h * 0.9 + Math.sin(t * 0.6 + u.ph) * 0.35, u.z);
        m.rotation.set(t * u.rs[0] + u.ph, t * u.rs[1], 0);
        m.scale.setScalar(u.s * (small ? 0.8 : 1.15));
      });
    });
    makeTiles(['whatsapp', 'excel', 'calendar'], 1).forEach((g) => updaters.push((t) => {
      const u = g.userData, a = u.phase + t * 0.25;
      g.position.set(Math.cos(a) * frameHalf.w * 1.2, Math.sin(a) * frameHalf.h * 1.3, -0.5);
      g.rotation.set(0.2 * Math.sin(t + u.bob), 0.3 * Math.cos(t * 0.8 + u.bob), 0);
      g.scale.setScalar(Math.max(frameHalf.w, frameHalf.h) * 0.2);
    }));
  }

  // ---------- variant C: a flowing iridescent ribbon behind the hero
  if (VARIANT === 'c') {
    const segs = small ? 160 : 320;
    const geo = new THREE.PlaneGeometry(34, 3.2, segs, 24);
    const colA = new THREE.Color(C.pk), colB = new THREE.Color(C.pu), colC = new THREE.Color(C.cy);
    const colors = []; const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = (p.getX(i) + 17) / 34; const c = u < 0.5 ? colA.clone().lerp(colB, u * 2) : colB.clone().lerp(colC, (u - 0.5) * 2); colors.push(c.r, c.g, c.b); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const mat = glossy(0xffffff, { vertexColors: true, side: THREE.DoubleSide, iridescence: 1, roughness: 0.12, sheenColor: new THREE.Color(0xffd6f3) });
    const U = { uTime: { value: 0 } };
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = U.uTime;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader
        .replace('#include <beginnormal_vertex>', `
          float xx = position.x; float tw = xx*0.22 + uTime*0.35;
          vec3 objectNormal = vec3(0.0, -sin(tw), cos(tw));`)
        .replace('#include <begin_vertex>', `
          vec3 transformed = position;
          float w = sin(xx*0.28 + uTime*0.5)*2.2 + sin(xx*0.11 - uTime*0.3)*1.6;
          float twist = xx*0.22 + uTime*0.35;
          transformed.y = position.y*cos(twist) + w;
          transformed.z = position.y*sin(twist) + sin(xx*0.2+uTime*0.4)*2.0;`);
    };
    const ribbon = new THREE.Mesh(geo, mat); ribbon.rotation.z = 0.32; ribbon.position.z = -4; scene.add(ribbon);
    const ribbon2 = new THREE.Mesh(new THREE.PlaneGeometry(34, 1.2, segs, 8), mat); ribbon2.rotation.z = 0.32; ribbon2.position.set(0, -2.2, -6); scene.add(ribbon2);
    const tiles = makeTiles(['whatsapp', 'excel', 'gmail', 'calendar'], 1);
    updaters.push((t) => {
      U.uTime.value = t;
      tiles.forEach((g) => { const u = g.userData, a = u.phase + t * 0.2;
        g.position.set(Math.cos(a) * frameHalf.w * 1.22, Math.sin(a) * frameHalf.h * 1.3 + Math.sin(t + u.bob) * 0.12, 0.5 * Math.sin(a));
        g.rotation.set(0.25 * Math.sin(t * 0.8 + u.bob), 0.35 * Math.cos(t * 0.6 + u.bob), 0.1 * Math.sin(t * 0.5 + u.bob));
        g.scale.setScalar(Math.max(frameHalf.w, frameHalf.h) * 0.19); });
    });
  }

  // ---------- occluder matching the video frame, so 3D can pass in front of and behind it
  const front = false;
  const occ = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial(params.has('occ') ? { color: 0xff0000, transparent: true, opacity: 0.4 } : { colorWrite: false }));
  occ.renderOrder = -1; occ.visible = front; anchor.add(occ);
  if (front) host.classList.add('front');
  const tilt = { x: 0, y: 0 };
  updaters.push(() => {
    occ.scale.set(frameHalf.w * 0.95, frameHalf.h * 0.95, 1);
    occ.rotation.set(-THREE.MathUtils.degToRad(5 - tilt.y * 8), -THREE.MathUtils.degToRad(-12 - tilt.x * 10), 0);
  });

  // ---------- dust, shared
  const dustN = small ? 140 : 320, pos = new Float32Array(dustN * 3), col = new Float32Array(dustN * 3);
  const pal = [C.pu, C.pk, C.cy, C.am].map((c) => new THREE.Color(c));
  for (let i = 0; i < dustN; i++) { pos.set([(Math.random() - 0.5) * 30, (Math.random() - 0.5) * 16, -Math.random() * 8], i * 3); const c = pal[i % 4]; col.set([c.r, c.g, c.b], i * 3); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); dg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ size: 0.12, vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, map: glow([[0, 'rgba(255,255,255,1)'], [.5, 'rgba(255,255,255,.5)'], [1, 'rgba(255,255,255,0)']]) }));
  scene.add(dust);

  // ---------- layout: map the frame's pixel box into world units at z = 0
  const view = { w: 1, h: 1 };
  function layout() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    view.h = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z; view.w = view.h * camera.aspect;
    const hr = host.getBoundingClientRect(), sr = stageEl ? stageEl.getBoundingClientRect() : null;
    if (sr && sr.width) {
      const px = (view.w * 2) / w;
      anchor.position.set(((sr.left + sr.width / 2 - hr.left) - w / 2) * px, -((sr.top + sr.height / 2 - hr.top) - h / 2) * px, 0);
      frameHalf = { w: (stageEl.offsetWidth || sr.width) / 2 * px, h: (stageEl.offsetHeight || sr.height) / 2 * px };
    }
  }
  layout(); new ResizeObserver(layout).observe(host); addEventListener('load', layout);

  // ---------- input and loop
  const tgt = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
  addEventListener('pointermove', (e) => { tgt.x = e.clientX / innerWidth - 0.5; tgt.y = e.clientY / innerHeight - 0.5; }, { passive: true });
  let visible = true, raf = 0;
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible && !raf) raf = requestAnimationFrame(tick); }).observe(hero);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && visible && !raf) raf = requestAnimationFrame(tick); });

  function frame(t) {
    updaters.forEach((f) => f(t, view));
    dust.rotation.z = t * 0.01; dust.position.x = Math.sin(t * 0.1) * 0.5;
    cur.x += (tgt.x - cur.x) * 0.05; cur.y += (tgt.y - cur.y) * 0.05;
    if (front) {
      tilt.x = cur.x; tilt.y = cur.y;
      if (stageEl) stageEl.style.transform = `rotateY(${-12 - tilt.x * 10}deg) rotateX(${5 - tilt.y * 8}deg)`;
    } else { camera.position.x = cur.x * 1.6; camera.position.y = -cur.y * 1.0; camera.lookAt(0, 0, 0); }
    renderer.render(scene, camera);
  }
  const t0 = performance.now();
  function tick() { raf = 0; if (!visible || document.hidden) return; frame((performance.now() - t0) / 1000); raf = requestAnimationFrame(tick); }
  if (reduce) frame(3); else raf = requestAnimationFrame(tick);
  host.classList.add('on');
  window.__app = { renderer };
  requestAnimationFrame(() => { window.__ready = true; });
}
