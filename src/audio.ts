import type { Car, Actions } from './physics.ts';
import type { Transmission } from './transmission.ts';

export const defaults = { master: .72, engine: .78, effects: .67, ambience: .52, ui: .45, music: .75 };
export type Channel = keyof typeof defaults;
type Mix = typeof defaults & { muted: boolean };
const storageKey = 'snow-rally-mix';
function readMix(): Mix {
  const mix = { ...defaults, muted: false };
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) ?? '{}');
    for (const key of Object.keys(defaults) as Channel[]) {
      if (Number.isFinite(data[key])) mix[key] = Math.max(0, Math.min(1, data[key]));
    }
    mix.muted = data.muted === true;
  } catch { /* Storage is optional. */ }
  return mix;
}

export function levels(car: Car, input: Actions, brakePressure = 1) {
  const speed = Math.hypot(car.vx, car.vz);
  const forward = car.vx*Math.sin(car.yaw) + car.vz*Math.cos(car.yaw);
  const moving = Math.min(1, speed / 22);
  const slip = Math.min(1, Math.abs(Math.sin(car.slip))*speed / 8);
  const braking = input.brake && forward > 0 ? moving * brakePressure : 0;
  const snow = { snow: 1, deep: 1.7, ice: .18, compacted: .63 }[car.surface];
  return {
    roll: moving * snow * (.26 + .62*braking),
    slide: slip * (.35 + .65*moving),
    powder: snow * (slip + .54*braking + (input.accelerate ? .22*moving : 0)),
    ice: car.surface === 'ice' ? moving * (.13 + slip + .5*braking) : 0,
    wind: (speed/46)**2,
    coast: forward > 1 && !input.accelerate ? moving : 0
  };
}

function smooth(param: AudioParam, value: number, time: number, duration = .028) {
  param.setTargetAtTime(value, time, duration);
}

function createGraph(ctx: AudioContext) {
  function gain(parent: AudioNode | AudioParam, value = 0) {
    const node = ctx.createGain();
    node.gain.value = value;
    if (parent instanceof AudioParam) node.connect(parent);
    else node.connect(parent);
    return node;
  }
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.ratio.value = 9;
  limiter.connect(ctx.destination);
  const master = gain(limiter), driving = gain(master);
  const soundtrack = gain(master, 1);
  const engineLevel = gain(master, .7);
  const buses = { master, engine: gain(engineLevel), effects: gain(driving), ambience: gain(driving),
    music: gain(soundtrack), ui: gain(master) };
  const track = new Audio('/assets/audio/music/sb_goliath.mp3');
  track.loop = true;
  ctx.createMediaElementSource(track).connect(buses.music);
  const noise = ctx.createBuffer(1, ctx.sampleRate*4, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i=0; i<samples.length; i++) samples[i] = Math.random()*2-1;

  const impacts = new Set<AudioBufferSourceNode>();
  function texture(bus: GainNode, frequency: number, q: number, duration = 0) {
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
    const volume = gain(bus);
    source.buffer = noise;
    source.loop = !duration;
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = q;
    source.connect(filter).connect(volume);
    const now = ctx.currentTime;
    source.start(now, Math.random()*3);
    if (duration) {
      source.stop(now + duration);
      if (bus !== buses.ui) impacts.add(source);
      source.onended = () => {
        impacts.delete(source);
        source.disconnect(); filter.disconnect(); volume.disconnect();
      };
    }
    return volume.gain;
  }
  function transient(frequency: number, seconds: number, amount: number, bus = buses.effects) {
    const a = texture(bus, frequency, 1.4, seconds), t = ctx.currentTime;
    a.linearRampToValueAtTime(amount, t+.006);
    a.exponentialRampToValueAtTime(.0001, t+seconds);
  }
  // Uneven exhaust pulses across a four-stroke cycle. A separate intake
  // resonance opens with throttle even when the wheel speed is constant.
  function motor(harmonics: number[], cutoff: number) {
    const oscillator = ctx.createOscillator(), filter = ctx.createBiquadFilter();
    oscillator.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(harmonics.length), Float32Array.from(harmonics)));
    const volume = gain(buses.engine);
    filter.frequency.value = cutoff;
    oscillator.connect(filter).connect(volume);
    oscillator.start();
    return { detune: oscillator.detune, pitch: oscillator.frequency, tone: filter.frequency, volume: volume.gain };
  }
  const exhaust = motor([0,.17,.45,.1,1,.11,.19,.06,.56,.08,.11,.08,.33,.03,.07,.02,.24], 470);
  const intake = motor([0,1,.64,.38,.38,.28,.15,.2,.08,.1,.11,.07], 1300);
  const combustion = texture(buses.engine, 238, .78), overrun = texture(buses.engine, 112, 1.3);
  // Gate a noisy exhaust layer at the firing frequency. Shared, filtered
  // detune noise gives both voices the same small cycle-to-cycle variation.
  const flutter = ctx.createBufferSource(), low = ctx.createBiquadFilter();
  flutter.buffer = noise;
  flutter.loop = true;
  low.frequency.value = 24;
  const wobble = gain(exhaust.detune, 390);
  wobble.connect(intake.detune);
  flutter.connect(low).connect(wobble);
  flutter.start();
  const pulse = ctx.createOscillator();
  const rasp = texture(buses.engine, 680, .72);
  pulse.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(5), Float32Array.from([0,1,.65,.35,.19])));
  const depth = gain(rasp, 0);
  pulse.connect(depth);
  pulse.start();
  const roll = texture(buses.effects, 310, .65), slide = texture(buses.effects, 880, 1.24);
  const powder = texture(buses.effects, 2500, .72), ice = texture(buses.effects, 3900, 2.1);
  const wind = texture(buses.ambience, 490, .46), jet = texture(buses.effects, 1460, .54);
  let previousBoost = false, damage = 0, brakeStart: number | undefined;
  return {
    track, buses, driving, soundtrack, engineLevel,
    click: () => transient(1050, .057, .26, buses.ui),
    reset() {
      previousBoost = false; damage = 0; brakeStart = undefined;
      for (const source of impacts) source.stop();
      impacts.clear();
      for (const param of [jet, roll, slide, powder, ice, wind, overrun, combustion, rasp, depth.gain, exhaust.volume, intake.volume]) {
        smooth(param, 0, ctx.currentTime, .009);
      }
    },
    update(car: Car, input: Actions, box: Transmission, shift: number, collision = 0) {
      const t = ctx.currentTime, f = box.rpm / 120, load = box.load, rev = box.rpm/8000;
      // A tap brushes the snow, a sustained key press builds a stronger spray.
      brakeStart = input.brake ? brakeStart ?? t : undefined;
      const mix = levels(car, input, brakeStart === undefined ? 0 : Math.min(1, .25 + (t-brakeStart)*3));
      smooth(exhaust.pitch, f, t, .011);
      smooth(intake.pitch, f*4.006, t, .011);
      smooth(exhaust.volume, .155 + .21*load + .09*rev, t);
      smooth(exhaust.tone, 310 + rev*870 + load*620, t);
      smooth(intake.volume, .022 + rev*.12 + load*.18, t);
      smooth(intake.tone, 420 + rev*1550 + load*1940, t);
      smooth(pulse.frequency, f*4, t, .011);
      smooth(depth.gain, .12 + load*.4, t);
      smooth(rasp, .065 + load*.15 + rev*.08, t);
      smooth(combustion, .105 + load*.22, t);
      smooth(overrun, mix.coast*.39, t);
      smooth(roll, mix.roll*.32, t);
      smooth(slide, mix.slide*.36, t);
      smooth(powder, mix.powder*.15, t);
      smooth(ice, mix.ice*.17, t);
      smooth(wind, .018 + mix.wind*.25, t);
      smooth(jet, car.boosting ? .23 : 0, t, .012);
      if (shift) {
        transient(370, .094, .64, buses.engine);
        if (shift < 0) transient(160, .19, .64, buses.engine);
      }
      if (previousBoost !== car.boosting) {
        if (car.boosting) transient(630, .31, .55);
        else transient(car.charge > 0 ? 1800 : 380, car.charge > 0 ? .11 : .32, .34);
      }
      if (collision) transient(105, .32, .55 + 1.4 * collision);
      else if (car.damage > damage) transient(125, .39, Math.min(2, .52 + (car.damage-damage)/9));
      previousBoost = car.boosting;
      damage = car.damage;
    }
  };
}

export class RallyAudio {
  mix = readMix();
  private ctx?: AudioContext;
  private graph?: ReturnType<typeof createGraph>;
  startMenu() {
    if (!window.AudioContext) return;
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.graph = createGraph(this.ctx);
      this.apply();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
    const track = this.graph?.track;
    if (track?.paused) void track.play().catch(() => {});
  }
  click() { this.graph?.click(); }
  apply() {
    try { localStorage.setItem(storageKey, JSON.stringify(this.mix)); } catch { /* session only */ }
    if (!this.graph || !this.ctx) return;
    for (const k of Object.keys(defaults) as Channel[]) {
      smooth(this.graph.buses[k].gain, k === 'master' && this.mix.muted ? 0 : this.mix[k], this.ctx.currentTime);
    }
  }
  setMode(mode: 'menu' | 'playing' | 'paused', focused: boolean) {
    if (!this.graph || !this.ctx) return;
    const now = this.ctx.currentTime;
    smooth(this.graph.driving.gain, focused && mode === 'playing' ? 1 : 0, now, .015);
    const engine = mode === 'playing' ? 1 : mode === 'menu' ? .7 : 0;
    smooth(this.graph.engineLevel.gain, focused ? engine : 0, now, .035);
    // Duck independently so changing the slider while paused remains reversible.
    const level = mode === 'paused' ? .3 : 1;
    smooth(this.graph.soundtrack.gain, focused ? level : 0, now, focused ? .12 : .015);
  }
  reset() { this.graph?.reset(); }
  update(...args: Parameters<ReturnType<typeof createGraph>['update']>) { this.graph?.update(...args); }
}
