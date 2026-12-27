import * as THREE from 'three';
import { CONFIG } from './config.ts';
import { Keyboard } from './input.ts';
import { createCar, stepCar, speed } from './physics.ts';
import { createWorld, createVehicle } from './world.ts';
import './style.css';

const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
  <div id="viewport" aria-label="Snow rally driving scene"></div>
  <div class="vignette"></div>
  <header class="topbar">
    <div class="brand"><span class="brand-icon">S<span>R</span></span><span>SNOW RALLY <small>DRIVING PROTOTYPE</small></span></div>
    <div class="location"><span class="location-dot"></span> SNOWY PINE FOREST <span class="divider"></span> CIRCUIT 01</div>
  </header>
  <main id="menu" class="menu">
    <div class="eyebrow"><span class="line"></span> WINTER CIRCUIT / V1</div>
    <h1>SNOW<br><span>RALLY</span></h1>
    <p class="intro">Find your line through the winter forest.</p>
    <button id="drive" class="primary"><span>Start driving</span><span class="arrow">↗</span></button>
    <button id="controls" class="secondary"><span class="key-icon">⌨</span> Driving controls</button>
    <div class="menu-note"><span class="status-dot"></span> PLAYABLE PROTOTYPE</div>
  </main>
  <section id="hud" class="hud hidden" aria-label="Driving information">
    <div class="hud-top"><span class="hud-chip" id="surface">SNOW</span><button id="pause" class="pause">Ⅱ &nbsp; Pause</button></div>
    <div class="driving-hint"><kbd>W</kbd> / <kbd>S</kbd> Drive &nbsp; <kbd>A</kbd> / <kbd>D</kbd> Steer &nbsp; <kbd>Shift</kbd> Drift &nbsp; <kbd>E</kbd> Boost &nbsp; <kbd>R</kbd> Reset</div>
    <div class="instrument">
      <div class="instrument-label">VELOCITY</div>
      <div class="speed"><span id="speed">0</span><small> KM/H</small></div>
      <div class="meter"><div id="charge"></div></div>
      <div class="meter-caption"><span>BOOST</span><span id="xp">0 XP</span></div>
      <div id="drift-indicator" class="drift-indicator"></div>
    </div>
  </section>
  <footer class="footer"><span>SNOW RALLY <b> / </b> DEVELOPMENT BUILD</span><span>DESKTOP · KEYBOARD</span></footer>
  <dialog id="dialog">
    <div class="dialog-head"><span class="eyebrow">DRIVING GUIDE</span><button id="close-guide" aria-label="Close controls">×</button></div>
    <h2>Controls</h2>
    <div class="control-list">
      <div><span>Accelerate</span><kbd>W</kbd></div><div><span>Brake / reverse</span><kbd>S</kbd></div>
      <div><span>Steer</span><span><kbd>A</kbd> <kbd>D</kbd></span></div>
      <div><span>Drift</span><kbd>Left Shift</kbd></div><div><span>Boost</span><kbd>E</kbd></div>
      <div><span>Recover nearby</span><kbd>R</kbd></div><div><span>Pause</span><kbd>Esc</kbd></div>
    </div>
    <p>Hold Left Shift while steering at speed to drift and earn boost. Press E to spend all stored boost in one burst. Ice reduces grip and braking.</p>
  </dialog>
  <dialog id="pause-dialog">
    <div class="eyebrow">DRIVING PAUSED</div><h2>Paused</h2>
    <button id="resume" class="primary">Resume driving <span>→</span></button>
    <button id="restart" class="secondary">Restart drive</button>
    <button id="menu-return" class="secondary">Return to menu</button>
  </dialog>`;

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const menu = el('menu'), hud = el('hud'), guide = el<HTMLDialogElement>('dialog'), pauseDialog = el<HTMLDialogElement>('pause-dialog');
const keyboard = new Keyboard();
let mode: 'menu' | 'playing' | 'paused' = 'menu';
let car = createCar();

let renderer: THREE.WebGLRenderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch {
  el('viewport').innerHTML = '<div class="error">WebGL is required to drive. Enable hardware acceleration and reload.</div>';
  el<HTMLButtonElement>('drive').disabled = true;
  throw new Error('WebGL unavailable');
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
el('viewport').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const world = createWorld(scene);
const vehicle = createVehicle();
scene.add(vehicle);
const camera = new THREE.PerspectiveCamera(58, 1, 0.15, 1800);
const target = new THREE.Vector3(), desired = new THREE.Vector3(), look = new THREE.Vector3();
const lightOffset = new THREE.Vector3(-100, 130, 75);
let snapCamera = true;

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);
resize();

function setMode(next: typeof mode) {
  mode = next;
  keyboard.clear();
  menu.classList.toggle('hidden', next !== 'menu');
  hud.classList.toggle('hidden', next === 'menu');
  document.body.classList.toggle('driving', next !== 'menu');
  if (next === 'paused' && !pauseDialog.open) pauseDialog.showModal();
  if (next !== 'paused' && pauseDialog.open) pauseDialog.close();
}
function restart() {
  car = createCar(); snapCamera = true; setMode('playing');
}
el('drive').onclick = restart;
el('controls').onclick = () => guide.showModal();
el('close-guide').onclick = () => guide.close();
el('pause').onclick = () => setMode('paused');
el('resume').onclick = () => setMode('playing');
el('restart').onclick = restart;
el('menu-return').onclick = () => { car = createCar(); snapCamera = true; setMode('menu'); };
pauseDialog.addEventListener('cancel', e => { e.preventDefault(); setMode('playing'); });
window.addEventListener('keydown', e => {
  if (e.key !== 'Escape' && e.code !== 'Escape') return;
  if (mode === 'menu' || guide.open) return;
  e.preventDefault();
  e.stopPropagation();
  if (!e.repeat) setMode(mode === 'playing' ? 'paused' : 'playing');
}, true);

let last = 0, accumulator = 0;
function frame(now: number) {
  const dt = last ? Math.min((now - last) / 1000, CONFIG.maxFrame) : 0;
  last = now;
  if (mode === 'playing') {
    accumulator += dt;
    while (accumulator >= CONFIG.step) {
      stepCar(car, keyboard.read(), CONFIG.step);
      accumulator -= CONFIG.step;
    }
  } else accumulator = 0;

  vehicle.position.set(car.x, 0.08, car.z);
  vehicle.rotation.y = car.yaw;
  const velocity = speed(car);
  const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
  // Offset the opening view to leave room for the menu.
  const side = mode === 'menu' ? 1.6 : 0;
  desired.set(car.x - fx * (8.5 + velocity * 0.08) + Math.cos(car.yaw) * side, 4.1 + velocity * 0.035, car.z - fz * (8.5 + velocity * 0.08) - Math.sin(car.yaw) * side);
  if (snapCamera) { camera.position.copy(desired); snapCamera = false; }
  else camera.position.lerp(desired, 1 - Math.exp(-5 * dt));
  const framing = mode === 'menu' ? Math.min(3, 2.6 * camera.aspect) : 0;
  target.set(car.x + fx * 5 + Math.cos(car.yaw) * framing, 1.05, car.z + fz * 5 - Math.sin(car.yaw) * framing);
  look.copy(target);
  camera.lookAt(look);
  camera.fov = 58 + Math.min(9, velocity * 0.2);
  camera.updateProjectionMatrix();
  world.sun.position.set(car.x, 0, car.z).add(lightOffset);
  world.sun.target.position.set(car.x, 0, car.z);

  if (mode !== 'menu') {
    el('speed').textContent = String(Math.round(velocity * 3.6));
    el('surface').textContent = car.surface.toUpperCase();
    el('charge').style.width = car.charge + '%';
    el('xp').textContent = Math.floor(car.xp) + ' XP';
    el('drift-indicator').textContent = car.boosting ? 'BOOST ACTIVE' : car.drift ? 'DRIFTING' : '';
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
