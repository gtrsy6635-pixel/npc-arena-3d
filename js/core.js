'use strict';
// ---------------- config / state ----------------
const CFG = {
  sensMul: 1, volume: 0.7, shadows: true,
  arena: 58, population: 14,
  walk: 4.2, sprint: 6.9, jump: 6.4, gravity: 20,
  eye: 1.62, radius: 0.38,
  fireRate: 0.105, magSize: 30, reloadTime: 1.6,
  dmg: { head: 100, torso: 40, limb: 20 },
};
const stats = { score: 0, kills: 0, heads: 0, shots: 0, hits: 0, time: 0 };
let mode = 'menu';                 // menu | play | pause
let fallbackLook = false;          // pointer lock недоступен
let yaw = 0, pitch = 0, recoilOff = 0, bloom = 0;
let firing = false, dryPlayed = false, reloading = false, reloadT = 0, ammo = CFG.magSize, nextFire = 0;
let bobPhase = 0, landDip = 0, fovCur = 75;
const keys = {};
const player = { pos: new THREE.Vector3(0, 0, 26), vel: new THREE.Vector3(), vy: 0, grounded: true };
const npcs = []; const respawnQueue = []; let npcSerial = 0;
const colliders = []; const worldSolids = [];
let elapsed = 0;

const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, t) => a + (b - a) * t;
function lerpAngle(a, b, t){ let d = ((b - a + Math.PI) % (Math.PI*2) + Math.PI*2) % (Math.PI*2) - Math.PI; return a + d * t; }

// ---------------- renderer / scene ----------------
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch(e){ $('#err').classList.remove('hidden'); $('#errmsg').textContent = 'WebGL недоступен: ' + e.message; throw e; }
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
$('#app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc9d5db, 55, 230);
const camera = new THREE.PerspectiveCamera(75, innerWidth/innerHeight, 0.05, 700);
camera.rotation.order = 'YXZ';

const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x8a7f6a, 0.6); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dc, 1.25);
sun.position.set(60, 85, 35); sun.castShadow = CFG.shadows;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -90; sun.shadow.camera.right = 90;
sun.shadow.camera.top = 90; sun.shadow.camera.bottom = -90;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 260;
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun); scene.add(sun.target);
