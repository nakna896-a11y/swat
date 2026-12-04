import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/* =====================  ДАННЫЕ  ===================== */

const TIERS = {
  poor: {
    name: 'Бедная жизнь',
    money: 100,
    outfit: {
      top: '#7d8085', topFrom: 0.98, topTo: 1.47, topOff: 0.014,
      sleeves: 'long', hood: true,
      bottom: 'jeans', bottomColor: '#4a5f7a',
      shoes: '#3a3a3f', sole: '#d9d9d9',
      jewelry: false
    }
  },
  middle: {
    name: 'Средний достаток',
    money: 5000,
    outfit: {
      top: '#e0728f', topFrom: 1.06, topTo: 1.47, topOff: 0.007,
      sleeves: 'short',
      bottom: 'skirt', bottomColor: '#3e5c8a',
      skirt: [[0.235, 0.8], [0.268, 0.62]],
      shoes: '#f4f4f4', sole: '#e4e4e4',
      jewelry: false
    }
  },
  rich: {
    name: 'Богатая жизнь',
    money: 250000,
    outfit: {
      top: '#16161f', topFrom: 1.10, topTo: 1.37, topOff: 0.007,
      sleeves: 'none',
      bottom: 'skirt', bottomColor: '#8b1e3f',
      skirt: [[0.22, 0.75], [0.245, 0.5], [0.262, 0.28]],
      shoes: '#8b1e3f', sole: '#8b1e3f',
      belt: true,
      jewelry: true
    }
  }
};

const state = { tier: null, money: 0, day: 1 };

/* =====================  СЦЕНА  ===================== */

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
camera.position.set(0, 1.05, 4.4);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.88, 0);
controls.enablePan = false;
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 2.2;
controls.maxDistance = 6;
controls.maxPolarAngle = Math.PI * 0.53;
controls.minPolarAngle = Math.PI * 0.25;
controls.autoRotate = true;
controls.autoRotateSpeed = 1.4;

// Свет
scene.add(new THREE.HemisphereLight(0xffffff, 0xbfa9cf, 0.95));

const key = new THREE.DirectionalLight(0xfff3e6, 2.2);
key.position.set(2.5, 3.5, 3);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -2; key.shadow.camera.right = 2;
key.shadow.camera.top = 2.5; key.shadow.camera.bottom = -1;
key.shadow.camera.near = 0.5; key.shadow.camera.far = 12;
key.shadow.bias = -0.0005;
key.shadow.normalBias = 0.02;
scene.add(key);

const rim = new THREE.DirectionalLight(0xc9a8ff, 1.2);
rim.position.set(-3, 2.5, -3);
scene.add(rim);

// Пол: круглая подставка + мягкая тень вокруг
const platform = new THREE.Mesh(
  new THREE.CylinderGeometry(1.0, 1.05, 0.06, 64),
  new THREE.MeshStandardMaterial({ color: '#f7eef9', roughness: 0.85 })
);
platform.position.y = -0.03;
platform.receiveShadow = true;
scene.add(platform);

const shadowFloor = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.ShadowMaterial({ opacity: 0.22 })
);
shadowFloor.rotation.x = -Math.PI / 2;
shadowFloor.position.y = -0.061;
shadowFloor.receiveShadow = true;
scene.add(shadowFloor);

/* =====================  ПОМОЩНИКИ  ===================== */

function mat(color, roughness = 0.8, double = false) {
  return new THREE.MeshStandardMaterial({
    color, roughness, metalness: 0,
    side: double ? THREE.DoubleSide : THREE.FrontSide
  });
}

function shadowed(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function ball(r, material, sx = 1, sy = 1, sz = 1) {
  const m = shadowed(new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), material));
  m.scale.set(sx, sy, sz);
  return m;
}

function cyl(rTop, rBottom, h, material, seg = 24) {
  return shadowed(new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), material));
}

function latheMesh(points, material, zScale = 0.62) {
  const m = shadowed(new THREE.Mesh(new THREE.LatheGeometry(points, 48), material));
  m.scale.z = zScale;
  return m;
}

function disposeGroup(g) {
  g.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
  });
}

// Профиль женского торса: [радиус, высота]
const torsoCurve = new THREE.CatmullRomCurve3([
  [0.150, 0.86], [0.178, 0.95], [0.165, 1.04], [0.125, 1.13],
  [0.138, 1.22], [0.155, 1.30], [0.148, 1.38], [0.118, 1.45], [0.050, 1.49]
].map(([r, y]) => new THREE.Vector3(r, y, 0)));
const torsoSamples = torsoCurve.getPoints(160);

function torsoProfile(y0, y1, off) {
  return torsoSamples
    .filter(p => p.y >= y0 && p.y <= y1)
    .map(p => new THREE.Vector2(p.x + off, p.y));
}

/* =====================  ТЕЛО ДЕВУШКИ  ===================== */

const figure = new THREE.Group();
scene.add(figure);

const skin = mat('#f1c7a8', 0.65);
const hairMat = mat('#4b2a1e', 0.45, true);

// торс и бёдра
figure.add(latheMesh(torsoProfile(0.86, 1.49, 0), skin));
const hipSkin = ball(1, skin, 0.165, 0.10, 0.105);
hipSkin.position.set(0, 0.9, 0);
figure.add(hipSkin);

// шея
const neck = cyl(0.040, 0.046, 0.12, skin);
neck.position.y = 1.46;
figure.add(neck);

// ноги
[-1, 1].forEach(s => {
  const x = s * 0.085;
  const thigh = cyl(0.075, 0.054, 0.42, skin); thigh.position.set(x, 0.69, 0);
  const knee = ball(0.054, skin);                knee.position.set(x, 0.48, 0);
  const calf = cyl(0.052, 0.036, 0.41, skin);   calf.position.set(x, 0.275, 0);
  const ankle = ball(0.036, skin);               ankle.position.set(x, 0.07, 0);
  figure.add(thigh, knee, calf, ankle);
});

// руки
function armPivot(side) {
  const g = new THREE.Group();
  g.position.set(side * 0.172, 1.425, 0);
  g.rotation.z = side * 0.1;
  return g;
}

function bodyArm(side) {
  const g = armPivot(side);
  g.add(ball(0.047, skin));
  const up = cyl(0.038, 0.031, 0.28, skin); up.position.y = -0.14; g.add(up);

  const el = new THREE.Group();
  el.position.y = -0.28; el.rotation.x = -0.25;
  el.add(ball(0.031, skin));
  const fo = cyl(0.031, 0.024, 0.25, skin); fo.position.y = -0.125; el.add(fo);
  const hand = ball(0.03, skin, 1, 1.35, 0.65); hand.position.y = -0.275; el.add(hand);
  g.add(el);
  return g;
}
figure.add(bodyArm(-1), bodyArm(1));

// голова
const head = new THREE.Group();
head.position.y = 1.585;
figure.add(head);

const skull = ball(1, skin, 0.092, 0.105, 0.098);
head.add(skull);

// лицо
const eyeWhite = mat('#ffffff', 0.4);
const iris = mat('#3b2a24', 0.3);
const dark = mat('#2a1c18', 0.6);
const lipMat = mat('#c4566b', 0.4);

[-1, 1].forEach(s => {
  const w = ball(0.016, eyeWhite, 1, 1, 0.6); w.position.set(s * 0.036, 0.012, 0.084); head.add(w);
  const i = ball(0.0105, iris, 1, 1, 0.5);   i.position.set(s * 0.036, 0.012, 0.090); head.add(i);
  const h = ball(0.0035, eyeWhite, 1, 1, 0.5); h.position.set(s * 0.036 + 0.004, 0.017, 0.0955); head.add(h);

  const lash = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.004, 0.004), dark));
  lash.position.set(s * 0.036, 0.0285, 0.0875); lash.rotation.z = -s * 0.1; head.add(lash);

  const brow = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.005, 0.006), hairMat));
  brow.position.set(s * 0.037, 0.043, 0.0825); brow.rotation.z = s * 0.12; head.add(brow);

  const blush = new THREE.Mesh(
    new THREE.CircleGeometry(0.014, 20),
    new THREE.MeshBasicMaterial({ color: '#f09aa6', transparent: true, opacity: 0.4, depthWrite: false })
  );
  blush.position.set(s * 0.058, -0.012, 0.0765); blush.rotation.y = s * 0.7; head.add(blush);
});

const nose = ball(0.011, skin, 1, 0.9, 1); nose.position.set(0, -0.012, 0.094); head.add(nose);

const mouth = shadowed(new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.0028, 8, 20, Math.PI), lipMat));
mouth.rotation.z = Math.PI;
mouth.position.set(0, -0.036, 0.091);
head.add(mouth);

// волосы: шапка сверху, бока и спина, чёлка
const hairGroup = new THREE.Group();
hairGroup.scale.set(0.098, 0.111, 0.104);
head.add(hairGroup);

const crown = shadowed(new THREE.Mesh(new THREE.SphereGeometry(1, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.38), hairMat));
const sides = shadowed(new THREE.Mesh(new THREE.SphereGeometry(1.002, 36, 24, Math.PI * 0.92, Math.PI * 1.16, 0, Math.PI * 0.62), hairMat));
const fringe = shadowed(new THREE.Mesh(new THREE.SphereGeometry(1.004, 32, 12, Math.PI * 0.1, Math.PI * 0.8, Math.PI * 0.3, Math.PI * 0.15), hairMat));
hairGroup.add(crown, sides, fringe);

// пряди у лица
[-1, 1].forEach(s => {
  const lock = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.13, 6, 12), hairMat));
  lock.position.set(s * 0.09, -0.06, 0.035);
  lock.rotation.z = s * 0.06;
  head.add(lock);
});

// длинные волосы сзади
const longHair = shadowed(new THREE.Mesh(
  new THREE.CylinderGeometry(0.1, 0.082, 0.46, 32, 1, true, Math.PI * 0.45, Math.PI * 1.1),
  hairMat
));
longHair.position.set(0, 1.36, -0.045);
longHair.scale.z = 0.75;
figure.add(longHair);

/* =====================  ОДЕЖДА  ===================== */

let outfitGroup = null;

function sleeveArm(side, material, long) {
  const g = armPivot(side);
  g.add(ball(0.053, material));
  if (long) {
    const up = cyl(0.046, 0.038, 0.28, material); up.position.y = -0.14; g.add(up);
    const el = new THREE.Group();
    el.position.y = -0.28; el.rotation.x = -0.25;
    el.add(ball(0.039, material));
    const fo = cyl(0.038, 0.032, 0.2, material); fo.position.y = -0.1; el.add(fo);
    g.add(el);
  } else {
    const up = cyl(0.046, 0.042, 0.15, material); up.position.y = -0.075; g.add(up);
  }
  return g;
}

function buildOutfit(o) {
  const g = new THREE.Group();
  const topM = mat(o.top, 0.85, true);
  const botM = mat(o.bottomColor, 0.8, true);

  // верх
  g.add(latheMesh(torsoProfile(o.topFrom, o.topTo, o.topOff), topM));

  // рукава
  if (o.sleeves !== 'none') {
    g.add(sleeveArm(-1, topM, o.sleeves === 'long'), sleeveArm(1, topM, o.sleeves === 'long'));
  }

  // капюшон
  if (o.hood) {
    const hood = ball(0.075, topM, 1.15, 0.8, 0.75);
    hood.position.set(0, 1.455, -0.07);
    g.add(hood);
  }

  // низ
  if (o.bottom === 'jeans') {
    g.add(latheMesh(torsoProfile(0.86, 1.14, 0.009), botM));
    const hip = ball(1, botM, 0.172, 0.108, 0.11); hip.position.set(0, 0.9, 0); g.add(hip);
    [-1, 1].forEach(s => {
      const x = s * 0.085;
      const thigh = cyl(0.084, 0.063, 0.42, botM); thigh.position.set(x, 0.69, 0);
      const knee = ball(0.063, botM);               knee.position.set(x, 0.48, 0);
      const calf = cyl(0.06, 0.047, 0.405, botM);   calf.position.set(x, 0.2775, 0);
      g.add(thigh, knee, calf);
    });
    // заплатка на колене
    const patch = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.004), mat('#8aa0b8', 0.9)));
    patch.position.set(-0.085, 0.5, 0.064);
    g.add(patch);
  } else {
    const pts = [[0.137, 1.13], [0.173, 1.04], [0.192, 0.95], ...o.skirt].map(([r, y]) => new THREE.Vector2(r, y));
    const smooth = new THREE.SplineCurve(pts).getPoints(40);
    g.add(latheMesh(smooth, botM, 0.66));
  }

  // пояс
  if (o.belt) {
    const beltWrap = new THREE.Group();
    beltWrap.scale.z = 0.64;
    const belt = shadowed(new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.008, 10, 56), mat('#d4af37', 0.3)));
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 1.13;
    beltWrap.add(belt);
    g.add(beltWrap);
  }

  // украшения
  if (o.jewelry) {
    const gold = mat('#d4af37', 0.25);
    gold.metalness = 0.8;
    const chain = shadowed(new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.004, 8, 40), gold));
    chain.rotation.x = Math.PI / 2 + 0.1;
    chain.position.set(0, 1.45, 0.005);
    const pendant = ball(0.01, gold); pendant.position.set(0, 1.43, 0.079);
    g.add(chain, pendant);

    [-1, 1].forEach(s => {
      const stud = ball(0.009, gold); stud.position.set(s * 0.083, 1.525, 0.005);
      const drop = ball(0.006, gold); drop.position.set(s * 0.083, 1.503, 0.005);
      g.add(stud, drop);
    });
  }

  // обувь
  const shoeM = mat(o.shoes, 0.5);
  const soleM = mat(o.sole, 0.7);
  [-1, 1].forEach(s => {
    const x = s * 0.085;
    const shoe = ball(0.05, shoeM, 1, 0.8, 2.2); shoe.position.set(x, 0.042, 0.045);
    const sole = ball(0.05, soleM, 1.03, 0.28, 2.25); sole.position.set(x, 0.014, 0.045);
    g.add(shoe, sole);
  });

  return g;
}

function dress(tierKey) {
  if (outfitGroup) {
    figure.remove(outfitGroup);
    disposeGroup(outfitGroup);
  }
  outfitGroup = buildOutfit(TIERS[tierKey].outfit);
  figure.add(outfitGroup);
}

/* =====================  ИНТЕРФЕЙС  ===================== */

const startScreen = document.getElementById('start-screen');
const gameScreen = document.getElementById('game-screen');

// Сдвиг картинки: на старте девушка справа, в игре по центру
let shiftCurrent = 0.2;
let shiftTarget = 0.2;

function applyShift() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.setViewOffset(w, h, -w * shiftCurrent, 0, w, h);
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  applyShift();
}
window.addEventListener('resize', resize);
resize();

function showScreen(screen) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  screen.classList.add('active');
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

  dress(tierKey);
  document.getElementById('tier-name').textContent = tier.name;
  renderHud();

  controls.autoRotate = false;
  shiftTarget = 0;
  showScreen(gameScreen);
}

function backToMenu() {
  controls.autoRotate = true;
  shiftTarget = 0.2;
  showScreen(startScreen);
}

document.querySelectorAll('.choice').forEach(btn => {
  const k = btn.dataset.tier;
  btn.addEventListener('mouseenter', () => dress(k));
  btn.addEventListener('focus', () => dress(k));
  btn.addEventListener('click', () => startGame(k));
});
document.getElementById('back-btn').addEventListener('click', backToMenu);

/* =====================  ЗАПУСК  ===================== */

dress('middle');

const clock = new THREE.Clock();
let firstFrame = true;

function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  // дыхание и лёгкие движения головы
  figure.scale.y = 1 + Math.sin(t * 1.7) * 0.003;
  head.rotation.y = Math.sin(t * 0.6) * 0.12;
  head.rotation.z = Math.sin(t * 0.45) * 0.03;

  if (Math.abs(shiftTarget - shiftCurrent) > 0.0005) {
    shiftCurrent += (shiftTarget - shiftCurrent) * 0.08;
    applyShift();
  }

  controls.update();
  renderer.render(scene, camera);

  if (firstFrame) {
    firstFrame = false;
    document.getElementById('loading').classList.add('hidden');
  }
}
animate();
