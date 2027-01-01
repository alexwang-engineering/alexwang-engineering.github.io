// Tiger I asset viewer: loads the delivered GLB files unchanged and lets the viewer check
// the things a game engine would use: LOD meshes, pivots (turret, gun, wheels), the scrolling
// track material, the collision proxies and the real-world size.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// The delivered files, byte for byte; they are stored as assets of this page (a page file cannot be a .glb).
const MODELS = [
  { name: 'Tiger_I.glb', url: 'Tiger_I.glb' },
  { name: 'Tiger_I_LOD1.glb', url: 'Tiger_I_LOD1.glb' },
  { name: 'Tiger_I_LOD2.glb', url: 'Tiger_I_LOD2.glb' },
];
const COLLISION = { name: 'Tiger_I_Collision.glb', url: 'Tiger_I_Collision.glb' };
const TILE_M = 8 * 0.130;          // one track texture tile = 8 links of 130 mm
const R_WHEEL = 0.400;             // road wheel radius, m
const R_SPROCKET = 20 * 0.130 / (2 * Math.PI);   // pitch radius of the 20-tooth sprocket
const R_IDLER = 0.300;

const $ = (id) => document.getElementById(id);
const canvas = $('view');
const stage = $('stage');
const statusEl = $('status');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (err) {
  // Without this the page said "Loading" for ever.
  statusEl.innerHTML = 'This browser cannot show 3D graphics (WebGL is off or missing). <a href="../img/tiger.jpg">See a picture of the model</a> instead.';
  throw err;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.85;

const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
const HOME = { pos: new THREE.Vector3(7.6, 4.3, 10.4), target: new THREE.Vector3(0, 1.25, 0.9) };
camera.position.copy(HOME.pos);
const controls = new OrbitControls(camera, canvas);
controls.target.copy(HOME.target);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.autoRotateSpeed = 1.2;
controls.minDistance = 2.5;
controls.maxDistance = 40;
controls.maxPolarAngle = Math.PI * 0.497;
controls.update();

const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
sun.position.set(6.5, 11, 7.5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun);

const ground = new THREE.Mesh(new THREE.CircleGeometry(16, 64), new THREE.ShadowMaterial({ opacity: 0.3 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);
let grid = null;

function themeColors() {
  const cs = getComputedStyle(document.documentElement);
  const get = (name) => new THREE.Color(cs.getPropertyValue(name).trim() || '#888');
  scene.background = get('--stage');
  if (grid) { scene.remove(grid); grid.geometry.dispose(); grid.material.dispose(); }
  grid = new THREE.GridHelper(24, 24, get('--grid-strong'), get('--grid'));   // 1 m squares
  grid.position.y = 0.002;
  scene.add(grid);
  dirty = true;
}

// ----------------------------------------------------------------------------- state
const state = { lod: 0, wire: false, collision: false, yaw: 0, elev: 0, speed: 0 };
const lods = [null, null, null];     // loaded model roots
let collisionRoot = null;
let dirty = true;
let travelled = 0;                   // metres driven, drives wheel angles and the track offset
const loader = new GLTFLoader();
// Decode the embedded textures through <img> elements (blob: image URLs) rather than fetch() + createImageBitmap,
// so that texture loading does not depend on the host page allowing fetch() of blob: URLs.
loader.register((parser) => {
  const imgLoader = new THREE.TextureLoader(parser.options.manager);
  imgLoader.setCrossOrigin(parser.options.crossOrigin);
  parser.textureLoader = imgLoader;
  return { name: 'VIEWER_img_texture_decode' };
});

function prepare(root) {
  const info = { root, wheels: [], sprockets: [], idlers: [], trackTextures: new Set(), materials: new Set(), tris: 0, meshes: 0, geoms: new Set() };
  root.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      info.meshes += 1;
      info.geoms.add(o.geometry.uuid);
      info.tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      info.materials.add(o.material);
      if (o.material.name === 'M_Tiger_Track') {
        for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) {
          const t = o.material[key];
          if (t) { t.wrapS = t.wrapT = THREE.RepeatWrapping; info.trackTextures.add(t); }
        }
      }
    }
    if (/^Wheel_[LR]\d$/.test(o.name)) info.wheels.push(o);
    if (/^Sprocket_[LR]$/.test(o.name)) info.sprockets.push(o);
    if (/^Idler_[LR]$/.test(o.name)) info.idlers.push(o);
  });
  info.turret = root.getObjectByName('Turret');
  info.gun = root.getObjectByName('Gun');
  return info;
}

function measure(root) {
  // size of the file as loaded (neutral pose): overall box, and the box without the gun for the hull length
  root.updateMatrixWorld(true);
  const all = new THREE.Box3();
  const noGun = new THREE.Box3();
  const tracks = new THREE.Box3();
  const tmp = new THREE.Box3();
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    tmp.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
    all.union(tmp);
    let underGun = false;
    for (let p = o; p; p = p.parent) if (p.name === 'Gun') underGun = true;
    if (!underGun) noGun.union(tmp);
    if (o.name.startsWith('Track_')) tracks.union(tmp);
  });
  const s = all.getSize(new THREE.Vector3());
  return {
    lengthGun: s.z, width: s.x, height: s.y,
    hull: noGun.max.z - noGun.min.z, tracks: tracks.max.x - tracks.min.x, lowest: all.min.y,
  };
}

function loadLod(i) {
  if (lods[i]) return Promise.resolve(lods[i]);
  setStatus(`Loading ${MODELS[i].name}…`);
  return new Promise((resolve, reject) => {
    loader.load(MODELS[i].url, (gltf) => {
      const info = prepare(gltf.scene);
      info.size = measure(gltf.scene);
      gltf.scene.visible = false;
      scene.add(gltf.scene);
      lods[i] = info;
      resolve(info);
    }, (ev) => {
      // A compressed transfer has no total: say how much has arrived instead of nothing.
      if (state.lod === i) setStatus(`Loading ${MODELS[i].name}… ${ev.total ? `${Math.round(100 * ev.loaded / ev.total)}%` : `${(ev.loaded / 1e6).toFixed(1)} MB`}`);
    }, (err) => reject(err));
  });
}

function loadCollision() {
  if (collisionRoot) return Promise.resolve(collisionRoot);
  return new Promise((resolve, reject) => {
    loader.load(COLLISION.url, (gltf) => {
      const mat = new THREE.MeshBasicMaterial({ color: 0x35d07f, wireframe: true, transparent: true, opacity: 0.9, depthTest: false });
      let n = 0, tris = 0;
      gltf.scene.traverse((o) => {
        if (o.isMesh) { o.material = mat; o.renderOrder = 5; n += 1; tris += o.geometry.index.count / 3; }
      });
      collisionRoot = { root: gltf.scene, turret: gltf.scene.getObjectByName('Turret'), gun: gltf.scene.getObjectByName('Gun'), pieces: n, tris };
      scene.add(gltf.scene);
      resolve(collisionRoot);
    }, undefined, reject);
  });
}

function setStatus(text) {
  statusEl.textContent = text;
  statusEl.hidden = !text;
}

function applyPose() {
  const yaw = THREE.MathUtils.degToRad(state.yaw);
  const elev = THREE.MathUtils.degToRad(state.elev);
  const targets = lods.filter(Boolean).concat(collisionRoot ? [collisionRoot] : []);
  for (const t of targets) {
    if (t.turret) t.turret.rotation.y = yaw;       // turret ring axis = +Y
    if (t.gun) t.gun.rotation.x = -elev;           // trunnion axis = +X (vehicle left); negative lifts the muzzle
  }
  for (const t of lods.filter(Boolean)) {
    for (const w of t.wheels) w.rotation.x = travelled / R_WHEEL;
    for (const w of t.sprockets) w.rotation.x = travelled / R_SPROCKET;
    for (const w of t.idlers) w.rotation.x = travelled / R_IDLER;
    for (const tex of t.trackTextures) tex.offset.y = (travelled / TILE_M) % 1;
  }
  dirty = true;
}

const fmt = (v, d = 3) => v.toFixed(d);
function showStats() {
  const cur = lods[state.lod];
  if (!cur) return;
  $('s-tris').textContent = Math.round(cur.tris).toLocaleString('en-GB');
  $('s-nodes').textContent = `${cur.meshes} nodes, ${cur.geoms.size} unique meshes`;
  for (const [id, metres] of Object.entries({ hull: cur.size.hull, gun: cur.size.lengthGun, tracks: cur.size.tracks, width: cur.size.width, height: cur.size.height })) {
    const cell = $(`m-${id}`);
    cell.textContent = fmt(metres);
    const mm = Math.round((metres - Number(cell.previousElementSibling.textContent)) * 1000);
    $(`d-${id}`).textContent = `${mm > 0 ? '+' : mm < 0 ? '−' : ''}${Math.abs(mm)} mm`;
  }
  $('s-file').textContent = MODELS[state.lod].name;
}

async function showLod(i) {
  state.lod = i;
  $('retry').hidden = true;
  for (const b of document.querySelectorAll('[data-lod]')) b.setAttribute('aria-pressed', String(Number(b.dataset.lod) === i));
  try {
    const info = await loadLod(i);
    if (state.lod !== i) return;
    lods.forEach((l, k) => { if (l) l.root.visible = (k === i); });
    for (const m of info.materials) m.wireframe = state.wire;
    applyPose();
    showStats();
    setStatus('');
  } catch (err) {
    if (state.lod !== i) return;
    setStatus(`Could not load ${MODELS[i].name}.`);
    $('retry').hidden = false;
    console.error(err);
  }
}

// ----------------------------------------------------------------------------- controls
for (const b of document.querySelectorAll('[data-lod]')) b.addEventListener('click', () => showLod(Number(b.dataset.lod)));

$('retry').addEventListener('click', () => showLod(state.lod));

$('wire').addEventListener('change', (e) => {
  state.wire = e.target.checked;
  for (const l of lods.filter(Boolean)) for (const m of l.materials) m.wireframe = state.wire;
  dirty = true;
});

$('collision').addEventListener('change', async (e) => {
  state.collision = e.target.checked;
  try {
    const c = await loadCollision();
    c.root.visible = state.collision;
    $('collision-note').textContent = state.collision ? `${c.pieces} convex pieces, ${c.tris} triangles` : '';
    applyPose();
  } catch (err) {
    e.target.checked = state.collision = false;   // ticking it again tries again
    $('collision-note').textContent = 'Could not load the collision file. Tick the box to try again.';
  }
});

$('turn').addEventListener('change', (e) => { controls.autoRotate = e.target.checked; dirty = true; });

function bindRange(id, key, outId, unit, digits = 0) {
  const el = $(id), out = $(outId);
  const update = () => {
    state[key] = Number(el.value);
    out.textContent = `${state[key] > 0 && key !== 'yaw' ? '+' : ''}${state[key].toFixed(digits)}${unit}`;
    applyPose();
  };
  el.addEventListener('input', update);
  update();
}
bindRange('yaw', 'yaw', 'yaw-out', '°');
bindRange('elev', 'elev', 'elev-out', '°');
bindRange('speed', 'speed', 'speed-out', ' km/h');

// The same looks as dragging and scrolling, for the keyboard. The tank faces +Z.
const VIEWS = { front: [0, 0.12, 1], side: [1, 0.12, 0], back: [0, 0.12, -1], top: [0, 1, 0.001] };
for (const b of document.querySelectorAll('[data-view]')) b.addEventListener('click', () => {
  const distance = camera.position.distanceTo(controls.target);
  camera.position.copy(controls.target.copy(HOME.target)).addScaledVector(new THREE.Vector3(...VIEWS[b.dataset.view]).normalize(), distance);
  controls.update();
  dirty = true;
});
for (const b of document.querySelectorAll('[data-zoom]')) b.addEventListener('click', () => {
  camera.position.sub(controls.target).multiplyScalar(Number(b.dataset.zoom)).add(controls.target);
  controls.update();   // keeps the distance inside its limits
  dirty = true;
});

$('picture').addEventListener('click', () => {
  renderer.render(scene, camera);   // drawn and read in one go: the canvas is empty after the browser has shown it
  canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'tiger-i.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }, 'image/png');
});

$('reset').addEventListener('click', () => {
  for (const [id, v] of [['yaw', 0], ['elev', 0], ['speed', 0]]) { $(id).value = v; $(id).dispatchEvent(new Event('input')); }
  controls.autoRotate = $('turn').checked = false;
  camera.position.copy(HOME.pos);
  controls.target.copy(HOME.target);
  controls.update();
  dirty = true;
});

controls.addEventListener('change', () => { dirty = true; });

function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // keep the whole 8.45 m vehicle in frame on narrow (portrait) stages
  camera.fov = camera.aspect < 1 ? 46 : 32;
  camera.updateProjectionMatrix();
  dirty = true;
}
new ResizeObserver(resize).observe(stage);

new MutationObserver(themeColors).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', themeColors);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (state.speed !== 0) {
    travelled += (state.speed / 3.6) * dt;
    applyPose();
  }
  if (controls.update()) dirty = true;
  if (dirty) {
    renderer.render(scene, camera);
    dirty = false;
  }
  requestAnimationFrame(frame);
}

themeColors();
resize();
requestAnimationFrame(frame);
// On a phone, or when the visitor asked to save data, start with the 3.4 MB model instead of the 9.4 MB one.
const light = window.matchMedia('(max-width: 820px)').matches || navigator.connection?.saveData;
showLod(light ? 1 : 0);
window.__viewer = { state, lods, scene, camera, controls, renderer, applyPose, showLod };
