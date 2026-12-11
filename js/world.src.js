import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const host = document.getElementById('world');
const hero = document.getElementById('top');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 980px)').matches;

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}

if (host && webglOK()) init();

function init() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0, 14);

  // world group: placed on the visual side of the hero (left in RTL), centred on mobile
  const world = new THREE.Group();
  scene.add(world);

  // lights for vivid colour accents
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9ccff, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(4, 6, 8); scene.add(key);
  const pink = new THREE.PointLight(0xff3fb4, 60, 30); pink.position.set(-6, 3, 4); scene.add(pink);
  const cyan = new THREE.PointLight(0x00d5ff, 60, 30); cyan.position.set(6, -3, 4); scene.add(cyan);
  const violet = new THREE.PointLight(0x7a5cff, 50, 30); violet.position.set(0, 5, -4); scene.add(violet);

  // --- core: a living iridescent blob
  const coreGeo = new THREE.IcosahedronGeometry(2.1, small ? 24 : 48);
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0x8a5cff, roughness: 0.16, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.08,
    iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 820, sheen: 1, sheenColor: new THREE.Color(0xff7ad9), sheenRoughness: 0.4
  });
  const uniforms = { uTime: { value: 0 } };
  coreMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uniforms.uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      vec3 transformed = vec3(position);
      float n = sin(position.x * 1.6 + uTime * 0.9) * sin(position.y * 1.9 + uTime * 0.7) * sin(position.z * 1.4 + uTime * 1.1);
      float n2 = sin(position.x * 3.1 - uTime * 1.3) * sin(position.z * 2.7 + uTime * 0.8);
      transformed += normal * (n * 0.28 + n2 * 0.07);
    `);
  };
  const core = new THREE.Mesh(coreGeo, coreMat);
  world.add(core);

  // inner glow sprite behind the core
  const glowTex = makeGlow(['rgba(255,122,217,0.55)', 'rgba(143,114,255,0.35)', 'rgba(0,213,255,0)']);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false }));
  glow.scale.set(11, 11, 1); glow.position.z = -2; world.add(glow);

  // --- orbit rings
  const ringMat = (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.25, metalness: 0.4, clearcoat: 1, emissive: c, emissiveIntensity: 0.25 });
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.035, 16, 200), ringMat(0xe0189a));
  ring1.rotation.set(1.2, 0.2, 0); world.add(ring1);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.03, 16, 220), ringMat(0x00c2e0));
  ring2.rotation.set(1.6, -0.5, 0.3); world.add(ring2);
  const ring3 = new THREE.Mesh(new THREE.TorusGeometry(5.3, 0.022, 16, 240), ringMat(0x6d4aff));
  ring3.rotation.set(1.35, 0.7, -0.2); world.add(ring3);

  // --- app tiles orbiting
  const loader = new THREE.TextureLoader();
  const logos = ['whatsapp', 'excel', 'sheets', 'gmail', 'calendar', 'instagram', 'facebook'];
  const tileGeo = new RoundedBoxGeometry(1.05, 1.05, 0.32, 5, 0.2);
  const tileMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05, metalness: 0 });
  const faceGeo = new THREE.PlaneGeometry(0.66, 0.66);
  const tiles = logos.map((name, i) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(tileGeo, tileMat));
    const tex = loader.load('logos/' + name + '.png'); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const face = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
    face.position.z = 0.17; g.add(face);
    const a = (i / logos.length) * Math.PI * 2;
    g.userData = { a, r: 4.0 + (i % 3) * 0.45, tilt: 0.55 + (i % 2) * 0.25, speed: 0.16 + (i % 3) * 0.03, bob: Math.random() * 6, y: (i % 2 ? 1 : -1) * 0.4 };
    world.add(g);
    return g;
  });

  // --- data pulses travelling from tiles into the core
  const pulseGeo = new THREE.SphereGeometry(0.075, 12, 12);
  const pulseCols = [0xe0189a, 0x00c2e0, 0x6d4aff, 0xffb020];
  const pulses = [];
  const count = small ? 10 : 18;
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(pulseGeo, new THREE.MeshBasicMaterial({ color: pulseCols[i % pulseCols.length], transparent: true }));
    m.userData = { tile: i % tiles.length, t: Math.random(), speed: 0.22 + Math.random() * 0.25 };
    world.add(m); pulses.push(m);
  }
  // trails: thin lines tile -> core
  const lineMat = new THREE.LineBasicMaterial({ color: 0x9b85ff, transparent: true, opacity: 0.28 });
  const lines = tiles.map(() => { const geo = new THREE.BufferGeometry().setFromPoints(new Array(24).fill(0).map(() => new THREE.Vector3())); const l = new THREE.Line(geo, lineMat); world.add(l); return l; });

  // --- dust
  const dustN = small ? 260 : 600;
  const pos = new Float32Array(dustN * 3), col = new Float32Array(dustN * 3);
  const palette = [new THREE.Color(0x6d4aff), new THREE.Color(0xe0189a), new THREE.Color(0x00c2e0), new THREE.Color(0xffb020)];
  for (let i = 0; i < dustN; i++) {
    const r = 3 + Math.random() * 9, t = Math.random() * Math.PI * 2, p = (Math.random() - 0.5) * 1.6;
    pos[i * 3] = Math.cos(t) * r; pos[i * 3 + 1] = p * 5; pos[i * 3 + 2] = Math.sin(t) * r - 2;
    const c = palette[i % 4]; col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  dGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dust = new THREE.Points(dGeo, new THREE.PointsMaterial({ size: 0.09, vertexColors: true, transparent: true, opacity: 0.75, map: makeGlow(['rgba(255,255,255,1)', 'rgba(255,255,255,0.6)', 'rgba(255,255,255,0)']), depthWrite: false }));
  world.add(dust);

  // --- layout
  function layout() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const mobile = w < 980;
    // RTL: text on the right, world on the left
    const visW = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z * camera.aspect;
    // follow the stage element so the world sits exactly behind the hero visual
    const stage = document.getElementById('f3d');
    const hr = host.getBoundingClientRect(), sr = stage ? stage.getBoundingClientRect() : null;
    const visH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    if (sr && sr.width) {
      const cx = (sr.left + sr.width / 2 - hr.left) / w * 2 - 1, cy = -((sr.top + sr.height / 2 - hr.top) / h * 2 - 1);
      world.position.x = cx * visW; world.position.y = cy * visH;
      const fit = (sr.width / w) * visW * 2 / 10;
      world.scale.setScalar(Math.max(0.42, Math.min(1.05, fit)));
    } else { world.position.set(mobile ? 0 : -visW * 0.5, 0, 0); world.scale.setScalar(mobile ? 0.55 : 0.8); }
    return;
    world.scale.setScalar(s);
  }
  layout();
  new ResizeObserver(layout).observe(host);

  // --- input
  const target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
  addEventListener('pointermove', (e) => { target.x = e.clientX / innerWidth - 0.5; target.y = e.clientY / innerHeight - 0.5; }, { passive: true });
  let scrollP = 0;
  addEventListener('scroll', () => { scrollP = Math.min(1, scrollY / (hero.offsetHeight || 800)); }, { passive: true });

  // --- loop, paused off screen
  let visible = true, raf = 0;
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible && !raf) raf = requestAnimationFrame(tick); }, { threshold: 0 }).observe(hero);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && visible && !raf) raf = requestAnimationFrame(tick); });

  const t0 = performance.now();
  const v = new THREE.Vector3(), mid = new THREE.Vector3(), center = new THREE.Vector3();
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3());

  function frame(t) {
    uniforms.uTime.value = t;
    core.rotation.y = t * 0.15 + scrollP * 1.2; core.rotation.x = Math.sin(t * 0.2) * 0.2;
    ring1.rotation.z = t * 0.12; ring2.rotation.z = -t * 0.09; ring3.rotation.z = t * 0.05;
    glow.material.opacity = 0.85 + Math.sin(t * 1.2) * 0.15;
    tiles.forEach((g) => {
      const u = g.userData, a = u.a + t * u.speed;
      g.position.set(Math.cos(a) * u.r, u.y + Math.sin(a) * u.r * Math.sin(u.tilt) * 0.42 + Math.sin(t * 1.3 + u.bob) * 0.18, Math.sin(a) * u.r * Math.cos(u.tilt));
      g.lookAt(camera.position.x - world.position.x, camera.position.y - world.position.y, camera.position.z);
      g.rotateZ(Math.sin(t * 0.8 + u.bob) * 0.12);
      const sc = 0.85 + (g.position.z + 5) / 18; g.scale.setScalar(sc);
    });
    tiles.forEach((g, i) => {
      mid.copy(g.position).multiplyScalar(0.5); mid.y += 1.2;
      curve.v0.copy(g.position); curve.v1.copy(mid); curve.v2.copy(center);
      const arr = lines[i].geometry.attributes.position;
      for (let k = 0; k < 24; k++) { curve.getPoint(k / 23, v); arr.setXYZ(k, v.x, v.y, v.z); }
      arr.needsUpdate = true;
    });
    pulses.forEach((p) => {
      const u = p.userData, g = tiles[u.tile];
      u.t += u.speed * 0.016; if (u.t > 1) { u.t = 0; u.tile = (u.tile + 3) % tiles.length; }
      mid.copy(g.position).multiplyScalar(0.5); mid.y += 1.2;
      curve.v0.copy(g.position); curve.v1.copy(mid); curve.v2.copy(center);
      curve.getPoint(u.t, p.position);
      p.material.opacity = Math.sin(u.t * Math.PI);
      p.scale.setScalar(0.7 + Math.sin(u.t * Math.PI) * 0.8);
    });
    dust.rotation.y = t * 0.02;
    cur.x += (target.x - cur.x) * 0.05; cur.y += (target.y - cur.y) * 0.05;
    world.rotation.y = cur.x * 0.45; world.rotation.x = cur.y * 0.25 + scrollP * 0.3;
    camera.position.y = -scrollP * 1.5;
    camera.lookAt(0, camera.position.y * 0.6, 0);
    renderer.render(scene, camera);
  }

  function tick() {
    raf = 0;
    if (!visible || document.hidden) return;
    frame((performance.now() - t0) / 1000);
    raf = requestAnimationFrame(tick);
  }

  if (reduce) { frame(2.5); }
  else raf = requestAnimationFrame(tick);
  host.classList.add('on');
  window.__world = { frame, renderer };
}

function makeGlow(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, stops[0]); g.addColorStop(0.45, stops[1]); g.addColorStop(1, stops[2]);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
