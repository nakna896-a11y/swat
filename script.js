import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* =====================  ДАННЫЕ  ===================== */

const TIERS = {
  poor: {
    name: 'Бедная жизнь', money: 100,
    place: 'Комната в общежитии',
    room: { w: 3.4, h: 2.5, d: 3.4, wall: '#8a8478', floor: '#5b5650' }
  },
  middle: {
    name: 'Средний достаток', money: 5000,
    place: 'Съёмная квартира',
    room: { w: 5.5, h: 2.7, d: 5.5, wall: '#d8d2c6', floor: '#a98a68' }
  },
  rich: {
    name: 'Богатая жизнь', money: 250000,
    place: 'Особняк',
    room: { w: 10, h: 4.2, d: 10, wall: '#efe6d6', floor: '#7a5a3c' }
  }
};

const MODEL_URLS = [
  'girl.glb', // свой файл: положи girl.glb рядом с index.html, и он загрузится вместо запасной модели
  'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/models/gltf/Michelle.glb',
  'https://threejs.org/examples/models/gltf/Michelle.glb'
];

// Внешность: у каждой категории 4 варианта
const CATEGORIES = [
  {
    id: 'figure', title: 'Фигура', kind: 'bones',
    options: [{ label: 'Стройная' }, { label: 'Средняя' }, { label: 'Пышная' }, { label: 'Спортивная' }]
  },
  {
    id: 'hair', title: 'Цвет волос', kind: 'material',
    options: [
      { label: 'Тёмные', color: '#2a1a14' },
      { label: 'Каштановые', color: '#6b3f28' },
      { label: 'Рыжие', color: '#b04a1f' },
      { label: 'Светлые', color: '#d9bb7c' }
    ]
  },
  {
    id: 'skin', title: 'Цвет кожи', kind: 'material',
    options: [
      { label: 'Светлая', color: '#f1d0b8', tint: '#ffffff' },
      { label: 'Бежевая', color: '#e0b090', tint: '#e8c4a8' },
      { label: 'Смуглая', color: '#b9825a', tint: '#c99874' },
      { label: 'Тёмная', color: '#7a4e34', tint: '#8a5c42' }
    ]
  },
  {
    id: 'eyes', title: 'Цвет глаз', kind: 'material',
    options: [
      { label: 'Карие', color: '#5a3a24', tint: '#ffffff' },
      { label: 'Голубые', color: '#4f86c6', tint: '#9cc4ff' },
      { label: 'Зелёные', color: '#4f9a62', tint: '#a8e6b4' },
      { label: 'Серые', color: '#8a9096', tint: '#c4cad0' }
    ]
  },
  // Эти категории пока выключены: для них нужна модель с morph targets
  { id: 'face',  title: 'Форма лица',  kind: 'morph', match: /jaw|chin|cheek|face/i, options: [] },
  { id: 'eyeShape', title: 'Форма глаз', kind: 'morph', match: /eye|lid/i, options: [] },
  { id: 'nose',  title: 'Нос',         kind: 'morph', match: /nose/i, options: [] },
  { id: 'mouth', title: 'Рот',         kind: 'morph', match: /mouth|lip/i, options: [] },
  { id: 'hairStyle', title: 'Причёска', kind: 'none', options: [] }
];

const FIGURES = [
  { hips: 0.97, spine: 0.93, thigh: 0.92 }, // стройная
  { hips: 1.00, spine: 1.00, thigh: 1.00 }, // средняя
  { hips: 1.06, spine: 1.06, thigh: 1.14 }, // пышная
  { hips: 1.00, spine: 1.04, thigh: 1.06 }  // спортивная
];

const state = {
  tier: null, money: 0, day: 1,
  look: { figure: 1, hair: 0, skin: 0, eyes: 0, face: 0, eyeShape: 0, nose: 0, mouth: 0 },
  tab: 'figure'
};

/* =====================  СЦЕНА  ===================== */

const canvas = document.getElementById('scene');
const loadingEl = document.getElementById('loading');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
camera.position.set(0, 1.15, 4.8);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.9, 0);
controls.enablePan = false;
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 2.0;
controls.maxDistance = 7;
controls.maxPolarAngle = Math.PI * 0.53;
controls.minPolarAngle = Math.PI * 0.25;
controls.autoRotate = true;
controls.autoRotateSpeed = 1.0;

const key = new THREE.DirectionalLight(0xffeedd, 2.4);
key.position.set(2.5, 4, 3);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -2; key.shadow.camera.right = 2;
key.shadow.camera.top = 2.5; key.shadow.camera.bottom = -1;
key.shadow.camera.near = 0.5; key.shadow.camera.far = 12;
key.shadow.bias = -0.0005;
key.shadow.normalBias = 0.02;
scene.add(key);

const rim = new THREE.DirectionalLight(0x9db4ff, 1.6);
rim.position.set(-3, 2.5, -3);
scene.add(rim);

const platform = new THREE.Mesh(
  new THREE.CylinderGeometry(1.1, 1.15, 0.05, 80),
  new THREE.MeshStandardMaterial({ color: '#2b2833', roughness: 0.55, metalness: 0.2 })
);
platform.position.y = -0.025;
platform.receiveShadow = true;
scene.add(platform);

const shadowFloor = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.ShadowMaterial({ opacity: 0.35 })
);
shadowFloor.rotation.x = -Math.PI / 2;
shadowFloor.position.y = -0.051;
shadowFloor.receiveShadow = true;
scene.add(shadowFloor);

/* =====================  ЖИЛЬЁ (пока коробка)  ===================== */

let roomGroup = null;

function clearRoom() {
  if (!roomGroup) return;
  scene.remove(roomGroup);
  roomGroup.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
  });
  roomGroup = null;
}

function buildRoom(r) {
  clearRoom();
  roomGroup = new THREE.Group();

  const walls = new THREE.Mesh(
    new THREE.BoxGeometry(r.w, r.h, r.d),
    new THREE.MeshStandardMaterial({ color: r.wall, roughness: 0.95, side: THREE.BackSide })
  );
  walls.position.y = r.h / 2;
  walls.receiveShadow = true;

  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(walls.geometry),
    new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25 })
  );
  edges.position.y = r.h / 2;

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(r.w, r.d),
    new THREE.MeshStandardMaterial({ color: r.floor, roughness: 0.8 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.001;
  floor.receiveShadow = true;

  roomGroup.add(walls, edges, floor);
  scene.add(roomGroup);
}

/* =====================  ДЕВУШКА  ===================== */

let model = null;
const bones = {};                          // кости по коротким именам: hips, spine, leftarm...
const parts = { hair: [], skin: [], eyes: [] };  // материалы для перекраски
const originals = new Map();               // исходные цвета и текстуры
const idle = [];                           // лёгкие движения в покое

function shortName(n) {
  return n.toLowerCase().replace(/^mixamorig[:_]?/, '');
}

function classifyMaterial(mat, mesh) {
  const n = ((mat.name || '') + ' ' + (mesh.name || '')).toLowerCase();
  if (/lash|brow|teeth|tooth|tongue|cloth|top|bottom|shoe|pant|shirt|jacket/.test(n)) return null;
  if (/hair/.test(n)) return 'hair';
  if (/eye/.test(n)) return 'eyes';
  if (/body|skin|head|face/.test(n)) return 'skin';
  return null;
}

// Опускаем руки из T-позы. Направление «вниз» находим сами по положению кисти.
function lowerArm(side) {
  const arm = bones[side + 'arm'];
  const fore = bones[side + 'forearm'];
  const hand = bones[side + 'hand'];
  if (!arm || !hand) return;

  // уже опущены (A-поза или стойка) — ничего не трогаем
  const pa = arm.getWorldPosition(new THREE.Vector3());
  const ph = hand.getWorldPosition(new THREE.Vector3());
  if (pa.y - ph.y > 0.6 * pa.distanceTo(ph)) return;

  const axes = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
  const v = new THREE.Vector3();
  const q = new THREE.Quaternion();

  function tryBest(bone, angle, better) {
    const base = bone.quaternion.clone();
    let best = base.clone();
    let bestScore = better(null);
    for (const axis of axes) {
      for (const sign of [1, -1]) {
        bone.quaternion.copy(base).multiply(q.setFromAxisAngle(axis, sign * angle));
        bone.updateMatrixWorld(true);
        hand.getWorldPosition(v);
        const score = better(v);
        if (score < bestScore) { bestScore = score; best = bone.quaternion.clone(); }
      }
    }
    bone.quaternion.copy(best);
    bone.updateMatrixWorld(true);
  }

  // рука вниз (минимальная высота кисти)
  tryBest(arm, 1.3, p => (p ? p.y : Infinity));
  // локоть чуть согнут вперёд (максимум z кисти)
  if (fore) tryBest(fore, 0.28, p => (p ? -p.z : Infinity));
}

function addIdle(name, axis, amp, speed, phase = 0) {
  const b = bones[name];
  if (!b) return;
  idle.push({ b, base: b.quaternion.clone(), axis: new THREE.Vector3(...axis), amp, speed, phase });
}

const _q = new THREE.Quaternion();
function updateIdle(t) {
  for (const i of idle) i.b.quaternion.copy(i.base);
  for (const i of idle) {
    _q.setFromAxisAngle(i.axis, i.amp * Math.sin(t * i.speed + i.phase));
    i.b.quaternion.multiply(_q);
  }
}

function setupIdle() {
  // дыхание
  addIdle('spine1', [1, 0, 0], 0.018, 1.6);
  addIdle('spine2', [1, 0, 0], 0.012, 1.6, 0.4);
  // перенос веса с ноги на ногу
  addIdle('hips', [0, 0, 1], 0.03, 0.45);
  addIdle('hips', [0, 1, 0], 0.04, 0.3, 1);
  addIdle('spine', [0, 0, 1], 0.02, 0.45, 2.5);
  addIdle('leftupleg', [1, 0, 0], 0.05, 0.45, 0);
  addIdle('rightupleg', [1, 0, 0], 0.05, 0.45, Math.PI);
  addIdle('leftleg', [1, 0, 0], 0.05, 0.45, 0.5);
  addIdle('rightleg', [1, 0, 0], 0.05, 0.45, Math.PI + 0.5);
  // руки живут своей жизнью, не синхронно
  addIdle('leftarm', [1, 0, 0], 0.07, 0.6, 0);
  addIdle('leftarm', [0, 0, 1], 0.05, 0.37, 1);
  addIdle('leftforearm', [1, 0, 0], 0.18, 0.4, 0.8);
  addIdle('rightarm', [1, 0, 0], 0.06, 0.52, 2);
  addIdle('rightarm', [0, 0, 1], 0.05, 0.33, 0.2);
  addIdle('rightforearm', [1, 0, 0], 0.22, 0.31, 1.7);
  // голова осматривается
  addIdle('neck', [0, 1, 0], 0.10, 0.35);
  addIdle('head', [0, 1, 0], 0.22, 0.27, 1.3);
  addIdle('head', [1, 0, 0], 0.05, 0.5);
}

/* ---- морфы (форма лица, глаз, носа, рта) ---- */

const morphMeshes = [];
const MORPH_SKIP = /blink|look|viseme|jawopen|mouthopen|smile|frown|tongue|cheekpuff/i;

function setupMorphs() {
  model.traverse(o => {
    if (o.morphTargetDictionary && o.morphTargetInfluences) morphMeshes.push(o);
  });
  CATEGORIES.filter(c => c.kind === 'morph').forEach(cat => {
    const names = new Set();
    morphMeshes.forEach(m => Object.keys(m.morphTargetDictionary).forEach(n => {
      if (cat.match.test(n) && !MORPH_SKIP.test(n)) names.add(n);
    }));
    cat.names = [...names].slice(0, 3);
    cat.options = cat.names.length
      ? [{ label: 'Обычный' }, ...cat.names.map(n => ({ label: n }))]
      : [];
  });
}

function applyMorph(cat, i) {
  morphMeshes.forEach(m => {
    (cat.names || []).forEach(n => {
      const idx = m.morphTargetDictionary[n];
      if (idx !== undefined) m.morphTargetInfluences[idx] = 0;
    });
    if (i > 0) {
      const idx = m.morphTargetDictionary[cat.names[i - 1]];
      if (idx !== undefined) m.morphTargetInfluences[idx] = 0.9;
    }
  });
}

/* ---- внешность ---- */

function applyFigure(i) {
  const f = FIGURES[i];
  const sc = (b, k) => { if (b) b.scale.set(k, 1, k); };
  sc(bones.hips, f.hips);
  sc(bones.spine, f.spine);
  sc(bones.leftupleg, f.thigh);
  sc(bones.rightupleg, f.thigh);
}

function applyMaterialLook(cat, i) {
  const opt = cat.options[i];
  parts[cat.id].forEach(mat => {
    const orig = originals.get(mat);
    mat.color.copy(orig.color);
    mat.map = orig.map;

    if (i === 0 && cat.id !== 'hair') {
      // первый вариант = как в оригинале
    } else if (cat.id === 'hair') {
      if (i === 0) {
        // оригинал
      } else if (mat.map && !mat.transparent && !(mat.alphaTest > 0)) {
        mat.map = null;
        mat.color.set(opt.color);
      } else {
        mat.color.set(opt.color);
      }
    } else {
      mat.color.set(opt.tint);
    }
    mat.needsUpdate = true;
  });
}

function applyLook(id) {
  const cat = CATEGORIES.find(c => c.id === id);
  if (!model || !cat) return;
  const i = state.look[id];
  if (cat.kind === 'bones') applyFigure(i);
  else if (cat.kind === 'material') applyMaterialLook(cat, i);
  else if (cat.kind === 'morph') applyMorph(cat, i);
}

function isAvailable(cat) {
  if (cat.kind === 'none') return false;
  if (cat.kind === 'morph') return !!model && cat.options.length > 0;
  if (!model) return true; // пока грузится — не блокируем, применим после загрузки
  if (cat.kind === 'bones') return !!bones.hips;
  return parts[cat.id].length > 0;
}

/* ---- загрузка ---- */

function onModelLoaded(gltf) {
  model = gltf.scene;

  const meshNames = [];
  model.traverse(o => {
    if (o.isBone) bones[shortName(o.name)] = o;
    if (o.isMesh || o.isSkinnedMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false;

      const mats = Array.isArray(o.material) ? o.material : [o.material];
      meshNames.push(o.name + ' [' + mats.map(m => m.name).join(', ') + ']');
      mats.forEach(m => {
        const kind = classifyMaterial(m, o);
        if (kind && !originals.has(m)) {
          originals.set(m, { color: m.color.clone(), map: m.map });
          parts[kind].push(m);
        }
      });
    }
  });

  // рост ~1.7 м, ноги на подставке (считаем по костям, это надёжнее габаритов)
  model.updateMatrixWorld(true);
  const wp = n => (bones[n] ? bones[n].getWorldPosition(new THREE.Vector3()) : null);
  const head = wp('head');
  const footL = wp('leftfoot');
  const footR = wp('rightfoot');
  let k = 1;
  if (head && footL && footR) {
    const footY = (footL.y + footR.y) / 2;
    k = 1.7 / ((head.y - footY) * 1.2);
  } else {
    const box = new THREE.Box3().setFromObject(model, true);
    k = 1.7 / box.getSize(new THREE.Vector3()).y;
  }
  model.scale.multiplyScalar(k);
  model.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(model, true);
  const center = box.getCenter(new THREE.Vector3());
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= box.min.y;
  scene.add(model);
  model.updateMatrixWorld(true);

  // спокойная поза вместо T-позы и танца
  lowerArm('left');
  lowerArm('right');
  setupIdle();

  // если у модели один материал на всё (кожа, одежда, волосы вместе), красить по частям нельзя
  if (originals.size <= 1) {
    parts.hair = []; parts.skin = []; parts.eyes = [];
  }

  setupMorphs();
  Object.keys(state.look).forEach(applyLook);

  document.getElementById('parts-debug').textContent =
    'Части модели: ' + meshNames.join(' | ') + ' · костей: ' + Object.keys(bones).length;

  renderCreator();
  loadingEl.classList.add('hidden');
}

const gltfLoader = new GLTFLoader();

function loadModel(i = 0) {
  gltfLoader.load(
    MODEL_URLS[i],
    onModelLoaded,
    evt => {
      loadingEl.textContent = 'Загрузка персонажа… ' + (evt.loaded / 1048576).toFixed(1) + ' МБ';
    },
    err => {
      console.error('Не удалось загрузить модель:', MODEL_URLS[i], err);
      if (i + 1 < MODEL_URLS.length) loadModel(i + 1);
      else loadingEl.textContent = 'Не удалось загрузить персонажа. Обнови страницу.';
    }
  );
}
loadModel();

/* =====================  ИНТЕРФЕЙС  ===================== */

const creatorScreen = document.getElementById('creator-screen');
const startScreen = document.getElementById('start-screen');
const gameScreen = document.getElementById('game-screen');
const tabsEl = document.getElementById('tabs');
const optionsEl = document.getElementById('options');

function renderCreator() {
  tabsEl.innerHTML = '';
  CATEGORIES.forEach(cat => {
    const b = document.createElement('button');
    const ok = isAvailable(cat);
    b.className = 'tab' + (state.tab === cat.id ? ' active' : '') + (ok ? '' : ' disabled');
    b.textContent = cat.title;
    if (ok) b.addEventListener('click', () => { state.tab = cat.id; renderCreator(); });
    tabsEl.appendChild(b);
  });

  optionsEl.innerHTML = '';
  const cat = CATEGORIES.find(c => c.id === state.tab);
  if (!cat || !isAvailable(cat)) return;

  cat.options.forEach((opt, i) => {
    const b = document.createElement('button');
    b.className = 'option' + (state.look[cat.id] === i ? ' active' : '');
    if (opt.color) {
      const sw = document.createElement('span');
      sw.className = 'swatch';
      sw.style.background = opt.color;
      b.appendChild(sw);
    }
    b.appendChild(document.createTextNode(opt.label));
    b.addEventListener('click', () => {
      state.look[cat.id] = i;
      applyLook(cat.id);
      renderCreator();
    });
    optionsEl.appendChild(b);
  });
}

// Сдвиг картинки: на ПК девушка справа от меню, на телефоне — над меню
const view = { x: 0.2, y: 0, tx: 0.2, ty: 0 };

function isPortrait() {
  return window.innerWidth / window.innerHeight < 0.95;
}

function updateViewTargets() {
  const inGame = gameScreen.classList.contains('active');
  view.tx = inGame ? 0 : (isPortrait() ? 0 : 0.2);
  view.ty = inGame ? 0 : (isPortrait() ? 0.17 : 0);
}

function applyShift() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.setViewOffset(w, h, -w * view.x, h * view.y, w, h);
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = isPortrait() ? 44 : 30;
  camera.updateProjectionMatrix();
  updateViewTargets();
  view.x = view.tx;
  view.y = view.ty;
  applyShift();
}
window.addEventListener('resize', resize);
resize();

function showScreen(screen) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  screen.classList.add('active');
  updateViewTargets();
}

function renderHud() {
  document.getElementById('money').textContent = '$' + state.money.toLocaleString('en-US');
  document.getElementById('day').textContent = state.day;
}

function startGame(tierKey) {
  const tier = TIERS[tierKey];
  state.tier = tierKey;
  state.money = tier.money;
  state.day = 1;

  document.getElementById('tier-name').textContent = tier.name;
  document.getElementById('place').textContent = tier.place;
  renderHud();

  buildRoom(tier.room);
  platform.visible = false;
  shadowFloor.visible = false;
  controls.maxDistance = 9;
  controls.autoRotate = false;
  showScreen(gameScreen);
}

function backToMenu() {
  clearRoom();
  platform.visible = true;
  shadowFloor.visible = true;
  controls.maxDistance = 7;
  controls.autoRotate = true;
  showScreen(startScreen);
}

document.querySelectorAll('.choice').forEach(btn => {
  btn.addEventListener('click', () => startGame(btn.dataset.tier));
});
document.getElementById('back-btn').addEventListener('click', backToMenu);
document.getElementById('creator-next').addEventListener('click', () => showScreen(startScreen));
document.getElementById('to-creator').addEventListener('click', () => showScreen(creatorScreen));

renderCreator();

/* =====================  ЦИКЛ  ===================== */

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  if (model) updateIdle(t);

  if (Math.abs(view.tx - view.x) > 0.0005 || Math.abs(view.ty - view.y) > 0.0005) {
    view.x += (view.tx - view.x) * 0.08;
    view.y += (view.ty - view.y) * 0.08;
    applyShift();
  }

  controls.update();
  renderer.render(scene, camera);
}
animate();
