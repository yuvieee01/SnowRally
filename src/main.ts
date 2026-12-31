import * as THREE from 'three';
import { CONFIG } from './config.ts';
import { isGuide, isTyping } from './input.ts';
import { Driver, neutral } from './driver.ts';
import { turnBoards } from './turnBoards.ts';
import { raceMarkers } from './raceMarkers.ts';
import { Race } from './race.ts';
import { raceDialogs, racingInfo, readSettings, updateRace } from './raceHud.ts';
import { ghostFinish, secondVehicle } from './rallyModel.ts';
import { RallyAudio, defaults, type Channel } from './audio.ts';
import { hudMarkup, secondHud, createHud, icon } from './hud.ts';
import { roadHeight } from './terrain.ts';
import { spawnAt } from './track.ts';
import { createCar, speed } from './physics.ts';
import { VehicleAnimator } from './vehicleAnimation.ts';
import { TireTracks } from './tireTracks.ts';
import { SnowSpray, addHeadlights } from './environmentEffects.ts';
import { CinematicRenderer, graphicsDefaults, loadGraphics, saveGraphics, type Quality } from './cinematicRenderer.ts';
import { contactOcclusionTexture } from './winterLighting.ts';
import { createWorld, createVehicle } from './world.ts';
import './style.css';

const audio = new RallyAudio();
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
    <button id="drive" class="primary"><span>Solo Drive</span><span class="arrow">↗</span></button>
    <button id="duel" class="secondary"><span>HEAD-TO-HEAD</span><small>LOCAL • 2 PLAYERS</small></button>
    <button id="controls" class="secondary"><span class="key-icon">⌨</span> Driving controls</button>
    <button id="graphics" class="secondary">Graphics settings</button>
    <button class="secondary" id="menu-audio">Audio settings</button>
  </main>
  <section id="hud" class="hud hidden" aria-label="Driving information">
    <div class="player-tag">P1 <span>WASD</span></div>${racingInfo}${hudMarkup}
  </section>
  <section id="right-hud" class="hud hidden" aria-label="Player 2 driving information">
    <div class="player-tag">P2 <span>ARROWS</span></div>${racingInfo}${secondHud}
  </section>
  ${raceDialogs}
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
    <div class="control-list dual-controls">
      <div><strong>Player 1</strong><strong>Player 2</strong></div>
      <div><kbd>W A S D</kbd> Drive <kbd>Arrows</kbd></div>
      <div><kbd>Left Shift</kbd> Toggle drift <kbd>Right Shift</kbd></div>
      <div><kbd>E</kbd> Start / cancel boost <kbd>Enter</kbd></div>
      <div><kbd>R</kbd> Recover (−25% of boost) <kbd>Backspace</kbd></div>
      <div><span>Show controls</span><kbd>/ or ?</kbd></div>
      <div><span>Pause both</span><kbd>Esc</kbd></div>
    </div>
    <p class="dual-controls">Pass through the glowing checkpoints in order. The chequered stripe marks the finish. Press accelerate just as GO appears for a perfect launch. The second driver has 30 seconds to finish.</p>
    <div class="control-list solo-controls">
      <div><span>Show controls</span><kbd>/ or ?</kbd></div>
      <div><span>Accelerate</span><span><kbd>W</kbd> / <kbd>↑</kbd></span></div><div><span>Brake / reverse</span><span><kbd>S</kbd> / <kbd>↓</kbd></span></div>
      <div><span>Steer</span><span><kbd>A</kbd> <kbd>D</kbd> / <kbd>←</kbd> <kbd>→</kbd></span></div>
      <div><span>Toggle drift</span><kbd>Either Shift</kbd></div><div><span>Start / cancel boost</span><kbd>E</kbd></div>
      <div><span>Recover nearby</span><kbd>R</kbd></div><div><span>Master mute</span><kbd>M</kbd></div><div><span>Pause / resume</span><kbd>Esc</kbd></div>
    </div>
    <p class="solo-controls">Use WASD and the arrow keys together or interchangeably. Tap either Shift to arm drifting. Steer at speed, then countersteer and centre to recover, or tap Shift again to cancel. Drift to earn XP and boost. Tap E to start boost and tap again to save the remaining charge. Ice reduces grip and braking.</p>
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
    <button id="setup-return" class="secondary">Race setup</button>
    <button id="menu-return" class="secondary">Return to main menu</button>
  </dialog>`;

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const menu = el('menu'), hud = el('hud'), guide = el<HTMLDialogElement>('dialog'), pauseDialog = el<HTMLDialogElement>('pause-dialog');
let mode: 'menu' | 'playing' | 'paused' = 'menu';
let split = false;
let race: Race | undefined;
let direction: 1 | -1 = 1;
let front = Math.random() < .5 ? 0 : 1;
let impact = 0, shake = 0, shakeTime = 0;
function clearInteraction() {
  race = undefined;
  impact = shake = shakeTime = 0;
  for (const view of views) view.ghost(false);
}

let renderer: THREE.WebGLRenderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch {
  el('viewport').innerHTML = '<div class="error">WebGL is required to drive. Enable hardware acceleration and reload.</div>';
  el<HTMLButtonElement>('drive').disabled = true;
  el<HTMLButtonElement>('duel').disabled = true;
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
const markers = raceMarkers();
const boards = turnBoards();
scene.add(markers.group,boards.group);
const soloGraphics = loadGraphics();
let graphics = soloGraphics;
const contactMaterial = new THREE.MeshBasicMaterial({
  map: contactOcclusionTexture(), transparent: true, opacity: .91, depthWrite: false,
  polygonOffset: true, polygonOffsetFactor: -1,
});

function makeView(vehicle: ReturnType<typeof createVehicle>, prefix = '') {
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(3.94, 6.4, 5, 8), contactMaterial);
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = .075;
  vehicle.root.add(contact);
  const headlights = addHeadlights(vehicle.root);
  const tracks = new TireTracks(), spray = new SnowSpray();
  scene.add(vehicle.root, tracks.mesh, spray.mesh);
  const camera = new THREE.PerspectiveCamera(58, 1, .15, 1800);
  const driver = new Driver();
  return {
    ghost: ghostFinish(vehicle), vehicle, headlights, tracks, spray, contact, camera, driver, visualCar: driver.car,
    animator: new VehicleAnimator(vehicle), cluster: createHud(prefix),
    cinematic: new CinematicRenderer(renderer, scene, camera),
    snapCamera: true, cameraYaw: 0,
  };
}
type View = ReturnType<typeof makeView>;
const first = makeView(createVehicle());
const views = [first];
const { vehicle, tracks, spray } = first;
const soloHint = el('driving-hint').innerHTML;
const rightHud = el('right-hud');

function removeSecond() {
  const second = views.pop()!;
  second.driver.keyboard.dispose();
  second.cinematic.dispose();
  scene.remove(second.vehicle.root, second.tracks.mesh, second.spray.mesh);
  second.contact.geometry.dispose();
  second.vehicle.brake.dispose();
  second.headlights.dispose();
  second.spray.mesh.geometry.dispose();
  (second.spray.mesh.material as THREE.Material).dispose();
  second.tracks.mesh.geometry.dispose();
  const material = second.tracks.mesh.material as THREE.MeshStandardMaterial;
  material.map?.dispose();
  material.normalMap?.dispose();
  material.dispose();
}
const devQuery = new URLSearchParams(location.search);
if (import.meta.env.DEV && devQuery.has('handling-debug') && devQuery.get('surface') === 'ice') {
  Object.assign(first.driver.car, spawnAt(1));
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
if (import.meta.env.DEV && new URLSearchParams(location.search).has('vehicle-inspection')) {
  import('./vehicleInspection.ts').then(({ VehicleInspection }) => {
    inspection = new VehicleInspection(vehicle, tracks, spray);
    setMode('playing');
  });
}
renderer.info.autoReset = false;
function applyGraphics() {
  const ratio = Math.min(window.devicePixelRatio, graphics.quality === 'high' ? 1.6 : graphics.quality === 'medium' ? 1.2 : 1);
  renderer.setPixelRatio(ratio);
  const width = window.innerWidth / views.length;
  for (const { camera, cinematic } of views) {
    camera.aspect = width / window.innerHeight;
    camera.updateProjectionMatrix();
    cinematic.resize(width, window.innerHeight, ratio);
  }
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
function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  applyGraphics();
}
window.addEventListener('resize', resize);
resize();


const audioDialog = el<HTMLDialogElement>('audio-dialog');
// Unlock on the first menu interaction, including Solo Drive itself.
function unlockMenuAudio() {
  if (mode === 'menu') audio.startMenu();
}
document.addEventListener('pointerdown', unlockMenuAudio, true);
document.addEventListener('keydown', unlockMenuAudio, true);
document.addEventListener('click', e => {
  unlockMenuAudio();
  if ((e.target as Element).closest('button')) audio.click();
}, true);
function resetView(view: View) {
  view.vehicle.root.visible = true;
  view.tracks.clear();
  view.spray.clear();
  view.animator.reset();
  view.snapCamera = true;
  view.cluster.reset(view.driver.car.xp);
  audio.reset(views.indexOf(view));
}
function setMode(next: typeof mode, fresh = false) {
  if (race && !fresh && mode === 'paused' && next === 'playing') {
    race.resume();
    audio.signal(3);
  }
  mode = next;
  syncAudio();
  for (const view of views) {
    view.driver.keyboard.setEnabled(next === 'playing' && !race?.players[views.indexOf(view)].finished);
    view.driver.input = neutral;
  }
  document.querySelectorAll('.driving-hint').forEach(hint => {
    for (const animation of hint.getAnimations()) {
      if (next === 'paused') animation.pause();
      else if (next === 'playing') animation.play();
      else animation.cancel();
    }
  });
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
function configureSplit(active: boolean) {
  if (split === active) return;
  split = active;
  audio.route(active);
  markers.group.visible = active;
  if (active) views.push(makeView(secondVehicle(vehicle), 'p2-'));
  else removeSecond();
  world.pond.setSplit(active);
  graphics = active ? { ...soloGraphics } : soloGraphics;
  document.body.classList.toggle('split', active);
  el('restart').textContent = active ? 'Restart race' : 'Restart drive';
  rightHud.classList.toggle('hidden', !active);
  el('driving-hint').innerHTML = active
    ? '<kbd>WASD</kbd> Drive · <kbd>L Shift</kbd> Drift · <kbd>E</kbd> Boost · <kbd>R</kbd> Reset' : soloHint;
  el('p2-driving-hint').innerHTML =
    '<kbd>↑ ← ↓ →</kbd> Drive · <kbd>R Shift</kbd> Drift · <kbd>Enter</kbd> Boost · <kbd>Backspace</kbd> Reset';
  showQuality();
  resize();
}
const setup = el<HTMLDialogElement>('race-setup');
const confirmation = el<HTMLDialogElement>('confirm-race');
const result = el<HTMLDialogElement>('race-end');
function openSetup() {
  direction = Math.random() < .5 ? 1 : -1;
  el('direction').textContent = direction === 1 ? 'Clockwise' : 'Anticlockwise';
  setup.showModal();
}
function restart() {
  clearInteraction();
  if (split) {
    race = new Race(views.map(v=>v.driver), readSettings(setup.querySelector('form')!), direction, front);
  } else first.driver.start('solo',initialCar());
  for (const view of views) resetView(view);
  accumulator = 0;
  setMode('playing', true);
  boards.orient(race?.direction ?? 1);
  if (race) { audio.route(true); audio.signal(3); }
}
el('drive').onclick = restart;
el('duel').onclick = openSetup;
el('start-race').onclick = e => {
  e.preventDefault();
  setup.close();
  front = 1-front;
  configureSplit(true);
  restart();
};
window.addEventListener('keydown', e => {
  if (mode !== 'playing' || !isGuide(e) || isTyping(e) || e.altKey || e.ctrlKey || e.metaKey) return;
  e.preventDefault();
  if (!e.repeat) for (const view of views) view.cluster.showGuide();
});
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
  if (mode === 'playing' && !race?.complete) setMode('paused');
  audioDialog.showModal();
};
el('close-audio').onclick = () => audioDialog.close();
window.addEventListener('keydown', e => {
  if (!isTyping(e) && e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) mute();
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
  showQuality(); applyGraphics(); if (!split) saveGraphics(graphics);
};
const openGraphics = () => graphicsDialog.showModal();
el('graphics').onclick = openGraphics;
el('pause-graphics').onclick = openGraphics;
el('close-graphics').onclick = () => graphicsDialog.close();
for (const button of qualityButtons) button.onclick = () => {
  graphics.quality = button.dataset.quality as Quality;
  showQuality(); applyGraphics(); if (!split) saveGraphics(graphics);
};
blur.oninput = () => { graphics.blur = Number(blur.value) / 100; if (!split) saveGraphics(graphics); };
el('close-guide').onclick = () => guide.close();
el('pause').onclick = () => setMode('paused');
el('resume').onclick = () => setMode('playing');
function leave(setupAgain = false) {
  result.close();
  setMode('menu');
  clearInteraction();
  configureSplit(false);
  boards.orient(1);
  first.driver.start('solo');
  resetView(first);
  if (setupAgain) openSetup();
}
function confirmAction(title: string, action: () => void) {
  if (!race) return action();
  el('confirm-title').textContent = title;
  confirmation.returnValue = '';
  confirmation.onclose = () => {
    if (confirmation.returnValue === 'yes') action();
  };
  confirmation.showModal();
}
el('restart').onclick = () => confirmAction('Restart race?', restart);
el('menu-return').onclick = () => confirmAction('Leave race?', () => leave());
el('setup-return').onclick = () => confirmAction('Change race settings?', () => leave(true));
el('new-race').onclick = () => leave(true);
el('leave-race').onclick = () => leave();
result.oncancel = e => e.preventDefault();
pauseDialog.addEventListener('cancel', e => { e.preventDefault(); setMode('playing'); });
window.addEventListener('keydown', e => {
  if (e.key !== 'Escape' && e.code !== 'Escape') return;
  if (mode === 'menu' || confirmation.open || result.open || guide.open || graphicsDialog.open || audioDialog.open) return;
  e.preventDefault();
  e.stopPropagation();
  if (!e.repeat) setMode(mode === 'playing' ? 'paused' : 'playing');
}, true);

// Without this the car keeps driving with its keys released after switching windows.
function pauseWhenAway() { if (mode === 'playing' && !inspection && !race?.complete) setMode('paused'); }
function syncAudio() {
  audio.setMode(race?.complete || race?.resuming ? 'paused' : mode, !document.hidden && document.hasFocus());
}
function onFocusChange() {
  if (document.hidden || !document.hasFocus()) pauseWhenAway();
  syncAudio();
}
window.addEventListener('blur', () => {
  // Some browsers still report focus while dispatching blur.
  pauseWhenAway();
  audio.setMode(mode, false);
});
window.addEventListener('focus', onFocusChange);
document.addEventListener('visibilitychange', onFocusChange);

let last = 0, accumulator = 0;
function frame(now: number) {
  const cpuStart = performance.now();
  renderer.info.reset();
  const rawDt = last ? (now - last) / 1000 : 0;
  let dt = Math.min(rawDt, CONFIG.maxFrame);
  last = now;
  if (mode === 'playing' && !inspection && !race?.complete) {
    accumulator += dt;
    impact = 0;
    if (split) dt = 0;
    while (accumulator >= CONFIG.step) {
      accumulator -= CONFIG.step;
      if (!race) {
        if (first.driver.tick()) resetView(first);
        continue;
      }
      const count = race.count, interaction = race.interaction;
      if (!race.resuming) dt += CONFIG.step;
      if (!count) shakeTime = Math.max(0, shakeTime - CONFIG.step);
      const hit = race.step();
      if (race.count !== count) {
        audio.signal(race.count);
        if (!race.count) syncAudio();
      }
      if (race.launched) audio.launch();
      if (hit) {
        impact = shake = hit;
        shakeTime = .22;
      }
      for (const [i, view] of views.entries()) {
        if (interaction.recovered[i]) resetView(view);
        view.ghost(interaction.ghost[i] > 0 && !race.players[i].finished);
        if (race.players[i].finished && view.vehicle.root.visible) {
          view.vehicle.root.visible = false;
          view.spray.clear();
        }
      }
      if (race.complete) break;
    }
    if (impact) audio.collision(impact);
    for (const [i,{driver}] of views.entries()) {
      if (driver.wallHit) audio.wall(i,driver.wallHit);
      if (!race?.resuming) {
        audio.update(i,driver.car,driver.input,driver.box,driver.shift);
      }
      driver.wallHit = driver.shift = 0;
    }
  } else accumulator = 0;

  // Update both cars before either camera can see them.
  for (const view of views) updateVehicle(view, dt);
  if (world.evening) boards.illuminate(views.filter((_,i)=>!race?.players[i].finished).map(v=>v.headlights.light));
  const width = window.innerWidth / views.length;
  if (split) renderer.setScissorTest(true);
  // Offscreen composer passes own their whole targets. Scissor the final canvas pass.
  for (const [index, view] of views.entries()) {
    if (split) {
      renderer.setViewport(index * width, 0, width, window.innerHeight);
      renderer.setScissor(index * width, 0, width, window.innerHeight);
    }
    // Keep the finisher in their own view only, clear of the second driver.
    if (race?.players[index].finished) view.vehicle.root.visible = true;
    if (race) {
      const player = race.players[index];
      markers.showGate(player.finished ? null : player.next || (player.missed ? 0 : 1),race.direction,view.vehicle.root.position);
    }
    renderView(view, dt);
    if (race?.players[index].finished) view.vehicle.root.visible = false;
  }
  if (split) {
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);
  }
  if (race && !result.open) {
    updateRace(race);
    if (race.complete) audio.setMode('paused',document.hasFocus());
  }
  stats?.update(renderer, rawDt, performance.now() - cpuStart);
  requestAnimationFrame(frame);
}

function updateVehicle(view: View, dt: number) {
  const { driver, vehicle, animator, contact, tracks, spray } = view;
  if (race?.resuming) {
    view.visualCar = driver.car;
    return;
  }
  if (inspection) driver.car = inspection.update(dt);
  const { car, input: lastInput, box: transmission } = driver;
  const visualCar = view.visualCar = mode === 'playing' && !inspection && !race?.complete ? driver.pose(accumulator / CONFIG.step) : car;
  if (!inspection && mode !== 'paused') animator.update(visualCar, lastInput, Math.max(dt, .001));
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
  if (mode === 'playing' && !inspection && !race?.players[views.indexOf(view)].finished) {
    tracks.update(car);
    spray.update(car, lastInput, dt, graphics.quality === 'high' ? 1 : graphics.quality === 'medium' ? 0.75 : 0.45, impact);
  }
  if (mode === 'menu' && !lakeInspection) {
    // Animate the parked car without stepping the driving simulation.
    spray.idle(vehicle.root, dt);
    transmission.update(car, lastInput, dt);
    audio.update(0,car, lastInput, transmission, 0);
  }
  if (view === first) handlingDebug?.update(car, lastInput, dt);
}

function renderView(view: View, dt: number) {
  const { driver, vehicle, visualCar, camera, cinematic, cluster } = view;
  const { car, keyboard, box: transmission, input: lastInput } = driver;
  let { snapCamera, cameraYaw } = view;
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
  if (shakeTime > 0) {
    const kick = (.022 + .096 * shake) * (shakeTime / .22) ** 2;
    look.y += kick * Math.cos(85 * shakeTime);
    look.x += fz * kick * Math.sin(63 * shakeTime);
    look.z -= fx * kick * Math.sin(63 * shakeTime);
  }
  camera.lookAt(look);
  camera.fov = classic || lakeInspection || inspection ? 58 + Math.min(9, velocity * .2)
    : mode === 'menu' ? THREE.MathUtils.clamp(59 / camera.aspect, 39, 78) : 48 + Math.min(4, velocity * .1);
  // Preserve room for the instruments on narrow half-width views.
  if (split) camera.fov += THREE.MathUtils.clamp(10 / camera.aspect, 6, 17);
  camera.updateProjectionMatrix();
  view.snapCamera = snapCamera;
  view.cameraYaw = cameraYaw;
  world.forest(camera.position.x, camera.position.z, graphics.quality);
  world.focus(lakeInspection ? 0 : car.x + fx * 10, lakeInspection ? 0 : car.z + fz * 10);

  if (mode !== 'menu') {
    cluster.update(car, velocity, transmission, keyboard.drift.enabled, mode === 'playing' ? dt : 0);
  }
  const stopped = race?.complete || race?.resuming;
  const blurStrength = import.meta.env.DEV && devQuery.has('blur-test') ? 1
    : import.meta.env.DEV && devQuery.has('sharp-test') ? 0 : graphics.blur;
  cinematic.render(speed(car), mode === 'playing' && !stopped ? blurStrength : 0, graphics.quality, vehicle.root, world.offset, visualCar);
}
requestAnimationFrame(frame);
