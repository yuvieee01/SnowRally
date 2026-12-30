import * as THREE from 'three';
import { CONFIG } from './config.ts';
import { Keyboard } from './input.ts';
import { RallyAudio, defaults, type Channel } from './audio.ts';
import { Transmission } from './transmission.ts';
import { hudMarkup, createHud, icon } from './hud.ts';
import { roadHeight } from './terrain.ts';
import { spawnAt } from './track.ts';
import { createCar, stepCar, speed, type Actions } from './physics.ts';
import { interpolateCar } from './interpolation.ts';
import { VehicleAnimator } from './vehicleAnimation.ts';
import { TireTracks } from './tireTracks.ts';
import { SnowSpray, addHeadlights } from './environmentEffects.ts';
import { CinematicRenderer, graphicsDefaults, loadGraphics, saveGraphics, type Quality } from './cinematicRenderer.ts';
import { contactOcclusionTexture } from './winterLighting.ts';
import { createWorld, createVehicle } from './world.ts';
import './style.css';

const audio = new RallyAudio();
let transmission = new Transmission(), shift = 0;
const channels = Object.keys(defaults) as Channel[];
const labels = ['Master', 'Engine', 'Tyres & driving', 'Ambience', 'Interface', 'Music'];
const app = document.querySelector<HTMLDivElement>('#app')!;
function restoreButton(panel: 'audio' | 'graphics') {
  const label = `Restore ${panel} defaults`;
  return `<button type="button" class="restore" id="restore-${panel}" title="${label}" aria-label="${label}">
    ${icon('M3 11a9 9 0 1 1 2 7 M3 4v7h7')}
  </button>`;
}
app.innerHTML = `
  <div id="viewport" aria-label="Snow rally driving scene"></div>
  <div class="vignette"></div>
  <header class="topbar">
    <div class="brand"><span class="brand-icon">S<span>R</span></span><span>SNOW RALLY <small>PINE FOREST · CIRCUIT 01</small></span></div>
    <div class="location"><span class="location-dot"></span> SNOWY PINE FOREST <span class="divider"></span> CIRCUIT 01</div>
  </header>
  <main id="menu" class="menu">
    <div class="eyebrow"><span class="line"></span> WINTER CIRCUIT / V1</div>
    <h1>SNOW<br><span>RALLY</span></h1>
    <p class="intro">Find your line through the winter forest.</p>
    <button id="drive" class="primary"><span>Start driving</span><span class="arrow">↗</span></button>
    <button id="controls" class="secondary"><span class="key-icon">⌨</span> Driving controls</button>
    <button id="graphics" class="secondary">Graphics settings</button>
    <button class="secondary" id="menu-audio">Audio settings</button>
  </main>
  <section id="hud" class="hud hidden" aria-label="Driving information">
    ${hudMarkup}
  </section>
  <dialog id="audio-dialog">
    <div class="dialog-head"><span class="eyebrow">SR / SOUND</span>${restoreButton('audio')}<button id="close-audio" aria-label="Close audio settings">×</button></div>
    <h2>Audio settings</h2>
    ${channels.map((k,i)=>`<label class="mix">${labels[i]}<input id="mix-${k}" type="range" min="0" max="100"><output></output></label>`).join('')}
    <p class="credit">Goliath by <a href="https://www.scottbuckley.com.au/library/goliath/" target="_blank" rel="noopener">Scott Buckley</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a></p>
    <button class="secondary" id="mute" aria-pressed="false"></button>
  </dialog>
  <dialog id="dialog">
    <div class="dialog-head"><span class="eyebrow">DRIVING GUIDE</span><button id="close-guide" aria-label="Close controls">×</button></div>
    <h2>Controls</h2>
    <div class="control-list">
      <div><span>Accelerate</span><span><kbd>W</kbd> / <kbd>↑</kbd></span></div><div><span>Brake / reverse</span><span><kbd>S</kbd> / <kbd>↓</kbd></span></div>
      <div><span>Steer</span><span><kbd>A</kbd> <kbd>D</kbd> / <kbd>←</kbd> <kbd>→</kbd></span></div>
      <div><span>Toggle drift</span><kbd>Either Shift</kbd></div><div><span>Start / cancel boost</span><kbd>E</kbd></div>
      <div><span>Recover nearby</span><kbd>R</kbd></div><div><span>Master mute</span><kbd>M</kbd></div><div><span>Pause / resume</span><kbd>Esc</kbd></div>
    </div>
    <p>Use WASD and the arrow keys together or interchangeably. Tap either Shift to arm drifting. Steer at speed, then countersteer and centre to recover, or tap Shift again to cancel. Drift to earn XP and boost. Tap E to start boost and tap again to save the remaining charge. Ice reduces grip and braking.</p>
  </dialog>
  <dialog id="graphics-dialog">
    <div class="dialog-head"><span class="eyebrow">DISPLAY</span>${restoreButton('graphics')}<button id="close-graphics" aria-label="Close graphics settings">×</button></div>
    <h2>Graphics</h2>
    <div class="setting">Quality <div class="quality-buttons" role="group" aria-label="Graphics quality"><button data-quality="low">Low</button><button data-quality="medium">Medium</button><button data-quality="high">High</button></div></div>
    <label class="setting">Motion blur <input id="blur" type="range" min="0" max="100" step="5"></label>
    <p>Set motion blur to zero to disable it.</p>
  </dialog>
  <dialog id="pause-dialog">
    <div class="eyebrow">SR / WINTER CIRCUIT</div><h2>Paused</h2>
    <button id="resume" class="primary">Resume <span>▶</span></button>
    <button id="restart" class="secondary">Restart drive</button>
    <button id="pause-controls" class="secondary">Controls</button>
    <button id="pause-audio" class="secondary">Audio settings</button>
    <button id="pause-graphics" class="secondary">Graphics settings</button>
    <button id="menu-return" class="secondary">Return to main menu</button>
  </dialog>`;

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const menu = el('menu'), hud = el('hud'), guide = el<HTMLDialogElement>('dialog'), pauseDialog = el<HTMLDialogElement>('pause-dialog');
const SOLO_STEERING = 2; // Fixed 200% steering response.
const keyboard = new Keyboard();
let mode: 'menu' | 'playing' | 'paused' = 'menu';
let car = createCar();
let previousCar = { ...car };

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
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
el('viewport').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const world = createWorld(scene, renderer);
const graphics = loadGraphics();
const tracks = new TireTracks();
scene.add(tracks.mesh);
const vehicle = createVehicle();
scene.add(vehicle.root);
const contact = new THREE.Mesh(new THREE.PlaneGeometry(3.94, 6.4, 5, 8), new THREE.MeshBasicMaterial({
  map: contactOcclusionTexture(), transparent: true, opacity: .91, depthWrite: false,
  polygonOffset: true, polygonOffsetFactor: -1,
}));
contact.rotation.x = -Math.PI / 2; contact.position.y = 0.075;
vehicle.root.add(contact);
const spray = new SnowSpray();
scene.add(spray.mesh);
addHeadlights(vehicle.root);
const devQuery = new URLSearchParams(location.search);
if (import.meta.env.DEV && devQuery.has('handling-debug') && devQuery.get('surface') === 'ice') {
  Object.assign(car, spawnAt(1));
}
if (import.meta.env.DEV && devQuery.has('grazing')) {
  world.sun.intensity = 3.5;
  scene.environmentIntensity = 0.25;
  scene.traverse(object => { if (object instanceof THREE.HemisphereLight) object.intensity = 0.6; });
}
if (import.meta.env.DEV && devQuery.has('night')) {
  scene.backgroundIntensity = 0.12;
  scene.environmentIntensity = 0.14;
  if (scene.fog instanceof THREE.FogExp2) scene.fog.color.set(0x354860);
  scene.traverse(object => {
    if (object instanceof THREE.DirectionalLight) object.intensity = 0.25;
    if (object instanceof THREE.HemisphereLight) object.intensity = 0.2;
  });
}
const animator = new VehicleAnimator(vehicle);
const lakeInspection = import.meta.env.DEV && new URLSearchParams(location.search).has('lake-inspection');
if (lakeInspection) document.body.classList.add('lake-inspection');
let stats: import('./renderStats.ts').RenderStats | undefined;
if (import.meta.env.DEV && new URLSearchParams(location.search).has('render-stats')) {
  import('./renderStats.ts').then(({ RenderStats }) => { stats = new RenderStats(); });
}
let inspection: import('./vehicleInspection.ts').VehicleInspection | undefined;
let handlingDebug: import('./handlingDebug.ts').HandlingDebug | undefined;
if (import.meta.env.DEV && devQuery.has('handling-debug')) {
  import('./handlingDebug.ts').then(({ HandlingDebug }) => { handlingDebug = new HandlingDebug(); });
}
let lastInput: Actions = { accelerate: false, brake: false, left: false, right: false, drift: false, boost: false, reset: false };
if (import.meta.env.DEV && new URLSearchParams(location.search).has('vehicle-inspection')) {
  import('./vehicleInspection.ts').then(({ VehicleInspection }) => {
    inspection = new VehicleInspection(vehicle, tracks, spray);
    setMode('playing');
  });
}
const camera = new THREE.PerspectiveCamera(58, 1, 0.15, 1800);
const cinematic = new CinematicRenderer(renderer, scene, camera);
renderer.info.autoReset = false;
function applyGraphics() {
  const ratio = Math.min(window.devicePixelRatio, graphics.quality === 'high' ? 1.6 : graphics.quality === 'medium' ? 1.2 : 1);
  renderer.setPixelRatio(ratio);
  cinematic.resize(window.innerWidth, window.innerHeight, ratio);
  world.pond.setResolution(graphics.quality === 'high' ? 512 : graphics.quality === 'medium' ? 256 : 128);
  const shadowSize = graphics.quality === 'high' ? 2048 : graphics.quality === 'medium' ? 1280 : 768;
  if (world.sun.shadow.mapSize.x !== shadowSize) {
    world.sun.shadow.map?.dispose(); world.sun.shadow.map = null;
    world.sun.shadow.mapSize.set(shadowSize, shadowSize);
  }
}
applyGraphics();
const target = new THREE.Vector3(), desired = new THREE.Vector3(), look = new THREE.Vector3();
const classic = devQuery.get('camera') === 'classic';
let snapCamera = true, cameraYaw = car.yaw;

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  applyGraphics();
}
window.addEventListener('resize', resize);
resize();

const cluster = createHud();
const audioDialog = el<HTMLDialogElement>('audio-dialog');
// Unlock on the first menu interaction, including Start driving itself.
function unlockMenuAudio() {
  if (mode === 'menu') audio.startMenu();
}
document.addEventListener('pointerdown', unlockMenuAudio, true);
document.addEventListener('keydown', unlockMenuAudio, true);
document.addEventListener('click', e => {
  unlockMenuAudio();
  if ((e.target as Element).closest('button')) audio.click();
}, true);
function resetFeedback() {
  keyboard.drift.reset();
  transmission = new Transmission();
  shift = 0;
  audio.reset();
  cluster.reset(car.xp);
}
function setMode(next: typeof mode) {
  mode = next;
  syncAudio();
  keyboard.setEnabled(next === 'playing');
  for (const animation of el('driving-hint').getAnimations()) {
    if (next === 'paused') animation.pause();
    else if (next === 'playing') animation.play();
    else animation.cancel();
  }
  lastInput = { accelerate: false, brake: false, left: false, right: false, drift: false, boost: false, reset: false };
  menu.classList.toggle('hidden', next !== 'menu');
  hud.classList.toggle('hidden', next === 'menu');
  document.body.classList.toggle('driving', next !== 'menu');
  if (next === 'paused' && !pauseDialog.open) pauseDialog.showModal();
  if (next !== 'paused' && pauseDialog.open) pauseDialog.close();
}
function initialCar() {
  const next = createCar();
  if (import.meta.env.DEV && devQuery.has('handling-debug') && devQuery.get('surface') === 'ice') {
    Object.assign(next, spawnAt(1));
  }
  return next;
}
function restart() {
  car = initialCar(); previousCar = { ...car }; tracks.clear(); spray.clear(); animator.reset(); snapCamera = true; resetFeedback(); setMode('playing');
}
el('drive').onclick = restart;
el('controls').onclick = el('pause-controls').onclick = () => guide.showModal();
for (const key of channels) {
  const slider = el<HTMLInputElement>('mix-'+key);
  const output = slider.nextElementSibling!;
  slider.oninput = () => {
    audio.mix[key] = Number(slider.value)/100;
    output.textContent = slider.value+'%';
    audio.apply();
  };
}
function showMute() {
  el('mute').setAttribute('aria-pressed', String(audio.mix.muted));
  el('mute').textContent = audio.mix.muted ? 'Unmute all' : 'Mute all';
  el('audio').classList.toggle('muted', audio.mix.muted);
}
function showAudio() {
  for (const key of channels) {
    const slider = el<HTMLInputElement>('mix-'+key);
    slider.value = String(Math.round(audio.mix[key]*100));
    slider.nextElementSibling!.textContent = slider.value+'%';
  }
  showMute();
}
showAudio();
el('restore-audio').onclick = () => {
  Object.assign(audio.mix, defaults, { muted: false });
  audio.apply();
  showAudio();
};
function mute() { audio.mix.muted = !audio.mix.muted; audio.apply(); showMute(); }
el('mute').onclick = mute;
el('menu-audio').onclick = el('pause-audio').onclick = el('audio').onclick = () => {
  if (mode === 'playing') setMode('paused');
  audioDialog.showModal();
};
el('close-audio').onclick = () => audioDialog.close();
window.addEventListener('keydown', e => {
  if (e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) mute();
});
const graphicsDialog = el<HTMLDialogElement>('graphics-dialog');
const qualityButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-quality]')), blur = el<HTMLInputElement>('blur');
function showQuality() {
  blur.value = String(graphics.blur * 100);
  for (const button of qualityButtons) button.setAttribute('aria-pressed', String(button.dataset.quality === graphics.quality));
}
showQuality();
el('restore-graphics').onclick = () => {
  Object.assign(graphics, graphicsDefaults);
  showQuality(); applyGraphics(); saveGraphics(graphics);
};
const openGraphics = () => graphicsDialog.showModal();
el('graphics').onclick = openGraphics;
el('pause-graphics').onclick = openGraphics;
el('close-graphics').onclick = () => graphicsDialog.close();
for (const button of qualityButtons) button.onclick = () => {
  graphics.quality = button.dataset.quality as Quality;
  showQuality(); applyGraphics(); saveGraphics(graphics);
};
blur.oninput = () => { graphics.blur = Number(blur.value) / 100; saveGraphics(graphics); };
el('close-guide').onclick = () => guide.close();
el('pause').onclick = () => setMode('paused');
el('resume').onclick = () => setMode('playing');
el('restart').onclick = restart;
el('menu-return').onclick = () => { car = createCar(); previousCar = { ...car }; tracks.clear(); spray.clear(); animator.reset(); snapCamera = true; resetFeedback(); setMode('menu'); };
pauseDialog.addEventListener('cancel', e => { e.preventDefault(); setMode('playing'); });
window.addEventListener('keydown', e => {
  if (e.key !== 'Escape' && e.code !== 'Escape') return;
  if (mode === 'menu' || guide.open || graphicsDialog.open || audioDialog.open) return;
  e.preventDefault();
  e.stopPropagation();
  if (!e.repeat) setMode(mode === 'playing' ? 'paused' : 'playing');
}, true);

// Without this the car keeps driving with its keys released after switching windows.
function pauseWhenAway() { if (mode === 'playing' && !inspection) setMode('paused'); }
function syncAudio() {
  audio.setMode(mode, !document.hidden && document.hasFocus());
}
function onFocusChange() {
  if (document.hidden || !document.hasFocus()) pauseWhenAway();
  syncAudio();
}
window.addEventListener('blur', onFocusChange);
window.addEventListener('focus', onFocusChange);
document.addEventListener('visibilitychange', onFocusChange);

let last = 0, accumulator = 0;
function frame(now: number) {
  const cpuStart = performance.now();
  renderer.info.reset();
  const rawDt = last ? (now - last) / 1000 : 0;
  const dt = Math.min(rawDt, CONFIG.maxFrame);
  last = now;
  if (mode === 'playing' && !inspection) {
    accumulator += dt;
    while (accumulator >= CONFIG.step) {
      lastInput = keyboard.read(car, CONFIG.step);
      previousCar = { ...car };
      stepCar(car, lastInput, CONFIG.step, SOLO_STEERING);
      if (lastInput.reset || (previousCar.damage > car.damage && !car.damage)) {
        resetFeedback(); tracks.clear(); spray.clear(); animator.reset();
      }
      shift = transmission.update(car, lastInput, CONFIG.step) || shift;
      if (Math.hypot(car.x - previousCar.x, car.z - previousCar.z) > 2) previousCar = { ...car };
      accumulator -= CONFIG.step;
    }
  } else { accumulator = 0; previousCar = { ...car }; }
  const visualCar = mode === 'playing' && !inspection ? interpolateCar(previousCar, car, accumulator / CONFIG.step) : car;

  if (inspection) car = inspection.update(dt);
  else if (mode !== 'paused') animator.update(visualCar, lastInput, Math.max(dt, .001));
  // Conform the contact patch to road undulations independently of body roll.
  const coords = contact.geometry.attributes.position;
  const origin = vehicle.root.position;
  const c = Math.cos(vehicle.root.rotation.y), s = Math.sin(vehicle.root.rotation.y);
  for (let i = 0; i < coords.count; i++) {
    const x = coords.getX(i), z = -coords.getY(i);
    const height = roadHeight(origin.x + c * x + s * z, origin.z - s * x + c * z);
    coords.setZ(i, height - origin.y - contact.position.y + .018);
  }
  coords.needsUpdate = true;
  if (mode === 'playing' && !inspection) {
    tracks.update(car);
    spray.update(car, lastInput, dt, graphics.quality === 'high' ? 1 : graphics.quality === 'medium' ? 0.75 : 0.45);
  }
  if (mode === 'menu' && !lakeInspection) {
    // Animate the parked car without stepping the driving simulation.
    spray.idle(vehicle.root, dt);
    transmission.update(car, lastInput, dt);
    audio.update(car, lastInput, transmission, 0);
  }
  handlingDebug?.update(car, lastInput, dt);
  const velocity = speed(visualCar);
  const travelYaw = velocity > 4 ? Math.atan2(visualCar.vx, visualCar.vz) : visualCar.yaw;
  const travelDelta = Math.atan2(Math.sin(travelYaw - visualCar.yaw), Math.cos(travelYaw - visualCar.yaw));
  const desiredYaw = visualCar.yaw + (mode === 'playing' ? THREE.MathUtils.clamp(travelDelta, -0.8, 0.8) * (classic ? .22 : .57) : 0);
  const yawDelta = Math.atan2(Math.sin(desiredYaw - cameraYaw), Math.cos(desiredYaw - cameraYaw));
  if (snapCamera) cameraYaw = desiredYaw;
  else cameraYaw += yawDelta * (1 - Math.exp(-4.5 * dt));
  const fx = Math.sin(cameraYaw), fz = Math.cos(cameraYaw);
  // Offset the opening view to leave room for the menu.
  const side = mode === 'menu' ? 1.6 : Math.max(-1.3, Math.min(1.3, (visualCar.steering + visualCar.assist) * speed(visualCar) / 7));
  if (classic || lakeInspection || inspection) {
    desired.set(visualCar.x - fx * (8.5 + velocity * 0.08) + Math.cos(cameraYaw) * side, 4.1 + velocity * 0.035, visualCar.z - fz * (8.5 + velocity * 0.08) - Math.sin(cameraYaw) * side);
    if (snapCamera) { camera.position.copy(desired); snapCamera = false; }
    else camera.position.lerp(desired, 1 - Math.exp(-5 * dt));
    const framing = mode === 'menu' ? Math.min(3, 2.6 * camera.aspect) : 0;
    target.set(visualCar.x + fx * 5 + Math.cos(cameraYaw) * framing, 1.05, visualCar.z + fz * 5 - Math.sin(cameraYaw) * framing);
  } else {
    snapCamera = false;
    const { x, y, z } = vehicle.root.position;
    const travel = Math.min(1, velocity / 38);
    const menuView = mode === 'menu';
    const distance = menuView ? 6.15 : 7.39 + travel * .25;
    const lateral = menuView ? 4.85 : .18 * side;
    // The anchor travels with the vehicle. Damping only yaw keeps the
    // chase distance constant under acceleration and rapid recovery.
    camera.position.set(x - fx * distance + fz * lateral, y + (menuView ? 1.86 : 2.92), z - fz * distance - fx * lateral);
    target.set(x + fx * 3.7, y + 1.17, z + fz * 3.7);
    if (menuView) target.set(x + fz * 1.54, y + 1.04, z - fx * 1.54);
  }
  if (lakeInspection) {
    camera.position.set(0, 8, -30);
    target.set(0, 0, 12);
  } else if (inspection) {
    const c = Math.cos(car.yaw), s = Math.sin(car.yaw);
    const rear = new URLSearchParams(location.search).has('effects') ? -4 : 4;
    camera.position.set(car.x + 5 * c + rear * s, 2.8 + vehicle.root.position.y, car.z - 5 * s + rear * c);
    target.set(car.x, 0.9 + vehicle.root.position.y, car.z);
  }
  look.copy(target);
  camera.lookAt(look);
  camera.fov = classic || lakeInspection || inspection ? 58 + Math.min(9, velocity * .2)
    : mode === 'menu' ? THREE.MathUtils.clamp(59 / camera.aspect, 39, 78) : 48 + Math.min(4, velocity * .1);
  camera.updateProjectionMatrix();
  world.forest(camera.position.x, camera.position.z, graphics.quality);
  world.focus(lakeInspection ? 0 : car.x + fx * 10, lakeInspection ? 0 : car.z + fz * 10);

  if (mode !== 'menu') {
    cluster.update(car, velocity, transmission, keyboard.drift.enabled, mode === 'playing' ? dt : 0);
    if (mode === 'playing') audio.update(car, lastInput, transmission, shift);
    shift = 0;
  }
  const blurStrength = import.meta.env.DEV && devQuery.has('blur-test') ? 1
    : import.meta.env.DEV && devQuery.has('sharp-test') ? 0 : graphics.blur;
  cinematic.render(speed(car), mode === 'playing' ? blurStrength : 0, graphics.quality, vehicle.root, world.offset, visualCar);
  stats?.update(renderer, rawDt, performance.now() - cpuStart);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
