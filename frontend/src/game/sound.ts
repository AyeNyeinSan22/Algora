const MUTE_KEY = 'algora-sound-muted-v1';
const VOLUME_KEY = 'algora-sound-volume-v1';
const MAX_GAIN = 0.3;
const DEFAULT_VOLUME = 50; // 50% of 0.30 = 0.15 master gain
const FOOTSTEP_INTERVAL_MS = 280;

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let unlocked = false;
let lastFootstepAt = 0;

let muted = readMuted();
let volume = readVolume();

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === 'true';
  } catch {
    return false;
  }
}

function readVolume(): number {
  try {
    const raw = localStorage.getItem(VOLUME_KEY);
    if (raw === null) return DEFAULT_VOLUME;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return DEFAULT_VOLUME;
    return Math.max(0, Math.min(100, Math.round(parsed)));
  } catch {
    return DEFAULT_VOLUME;
  }
}

function saveMuted(value: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, String(value));
  } catch {
    return;
  }
}

function saveVolume(value: number): void {
  try {
    localStorage.setItem(VOLUME_KEY, String(value));
  } catch {
    return;
  }
}

function targetGain(): number {
  return muted ? 0 : (volume / 100) * MAX_GAIN;
}

function applyGain(): void {
  if (!ctx || !masterGain) return;
  masterGain.gain.setTargetAtTime(targetGain(), ctx.currentTime, 0.015);
}

function ensureContext(): AudioContext | null {
  if (!unlocked) return null;
  if (!ctx) {
    const AudioCtor = window.AudioContext;
    if (!AudioCtor) return null;
    ctx = new AudioCtor();
    masterGain = ctx.createGain();
    masterGain.gain.value = targetGain();
    masterGain.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') {
    void ctx.resume();
  }
  return ctx;
}

function unlockOnGesture(): void {
  unlocked = true;
  ensureContext();
}

window.addEventListener('keydown', unlockOnGesture, { once: true, capture: true });
window.addEventListener('pointerdown', unlockOnGesture, { once: true, capture: true });

function tone(
  freq: number,
  duration: number,
  options: { type?: OscillatorType; delay?: number; gain?: number; endFreq?: number } = {},
): void {
  if (muted || volume === 0) return;
  const audio = ensureContext();
  if (!audio || !masterGain) return;
  const start = audio.currentTime + (options.delay ?? 0);
  const osc = audio.createOscillator();
  const env = audio.createGain();
  osc.type = options.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, start);
  if (options.endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, options.endFreq), start + duration);
  }
  const peak = options.gain ?? 0.5;
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(peak, start + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(env);
  env.connect(masterGain);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(value: boolean): void {
  muted = value;
  saveMuted(value);
  applyGain();
}

export function toggleMuted(): boolean {
  setMuted(!muted);
  return muted;
}

export function getVolume(): number {
  return volume;
}

export function setVolume(percent: number): void {
  volume = Math.max(0, Math.min(100, Math.round(percent)));
  if (volume > 0 && muted) {
    muted = false;
    saveMuted(false);
  }
  saveVolume(volume);
  applyGain();
}

export function playFootstep(): void {
  if (muted || volume === 0) return;
  const nowMs = performance.now();
  if (nowMs - lastFootstepAt < FOOTSTEP_INTERVAL_MS) return;
  const audio = ensureContext();
  if (!audio || !masterGain) return;
  lastFootstepAt = nowMs;

  if (!noiseBuffer) {
    const length = Math.floor(audio.sampleRate * 0.04);
    noiseBuffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
  }

  const src = audio.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 650;
  const env = audio.createGain();
  const start = audio.currentTime;
  env.gain.setValueAtTime(0.28, start);
  env.gain.exponentialRampToValueAtTime(0.001, start + 0.038);

  src.connect(filter);
  filter.connect(env);
  env.connect(masterGain);
  src.start(start);
}

export function playDoor(): void {
  tone(523.25, 0.09, { type: 'triangle', gain: 0.4 });
  tone(659.25, 0.13, { type: 'triangle', delay: 0.075, gain: 0.45 });
}

export function playSit(): void {
  tone(261.63, 0.08, { type: 'sine', gain: 0.35 });
  tone(329.63, 0.1, { type: 'sine', delay: 0.05, gain: 0.3 });
}

export function playStand(): void {
  tone(329.63, 0.07, { type: 'sine', gain: 0.3 });
  tone(261.63, 0.1, { type: 'sine', delay: 0.045, gain: 0.35 });
}

export function playUiClick(): void {
  tone(587.33, 0.055, { type: 'sine', gain: 0.28, endFreq: 720 });
}

export function playSuccess(): void {
  tone(523.25, 0.1, { type: 'triangle', gain: 0.4 });
  tone(659.25, 0.1, { type: 'triangle', delay: 0.08, gain: 0.42 });
  tone(783.99, 0.18, { type: 'triangle', delay: 0.16, gain: 0.45 });
}

export function playError(): void {
  tone(196, 0.11, { type: 'triangle', gain: 0.4, endFreq: 164.81 });
  tone(164.81, 0.14, { type: 'triangle', delay: 0.09, gain: 0.35, endFreq: 138.59 });
}
