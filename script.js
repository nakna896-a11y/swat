import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* =====================  ДАННЫЕ  ===================== */

const TIERS = {
  poor:   { name: 'Бедная жизнь',     money: 100 },
  middle: { name: 'Средний достаток', money: 5000 },
  rich:   { name: 'Богатая жизнь',    money: 250000 }
};

const state = { tier: null, money: 0, day: 1 };

// Готовая реалистичная модель девушки из примеров three.js (два адреса на случай сбоя)
const MODEL_URLS = [
  'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/models/gltf/Michelle.glb',
  'https://threejs.org/examples/models/gltf/Michelle.glb'
];

/* =====================  СЦЕНА  ===================== */

const canvas = document.getElementById('scene');
const loadingEl = document.getElementById('loading');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();

// Студийное освещение (мягкий отражённый свет, как в фотостудии)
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
controls.autoRotateSpeed = 1.2;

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

// Подставка и тень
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

/* =====================  ДЕВУШКА  ===================== */

let mixer = null;

function onModelLoaded(gltf) {
  const model = gltf.scene;

  model.traverse(o => {
    if (o.isMesh || o.isSkinnedMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false;
    }
  });

  // приводим к росту ~1.7 м и ставим ногами на подставку
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  model.scale.setScalar(1.7 / size.y);

  box.setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= box.min.y;

  scene.add(model);

  if (gltf.animations && gltf.animations.length) {
    mixer = new THREE.AnimationMixer(model);
    mixer.clipAction(gltf.animations[0]).play();
  }

  loadingEl.classList.add('hidden');
}

const gltfLoader = new GLTFLoader();

function loadModel(i = 0) {
  gltfLoader.load(
    MODEL_URLS[i],
    onModelLoaded,
    undefined,
    err => {
      console.error('Не удалось загрузить модель:', MODEL_URLS[i], err);
      if (i + 1 < MODEL_URLS.length) {
        loadModel(i + 1);
      } else {
        loadingEl.textContent = 'Не удалось загрузить модель. Проверь интернет и обнови страницу.';
      }
    }
  );
}
loadModel();

/* =====================  ИНТЕРФЕЙС  ===================== */

const startScreen = document.getElementById('start-screen');
const gameScreen = document.getElementById('game-screen');

// На старте девушка справа, в игре по центру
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
  btn.addEventListener('click', () => startGame(btn.dataset.tier));
});
document.getElementById('back-btn').addEventListener('click', backToMenu);

/* =====================  ЦИКЛ  ===================== */

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();

  if (mixer) mixer.update(dt);

  if (Math.abs(shiftTarget - shiftCurrent) > 0.0005) {
    shiftCurrent += (shiftTarget - shiftCurrent) * 0.08;
    applyShift();
  }

  controls.update();
  renderer.render(scene, camera);
}
animate();
