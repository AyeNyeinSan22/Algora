const MUTE_KEY = 'algora-sound-muted-v1';
const VOLUME_KEY = 'algora-sound-volume-v1';
const MAX_GAIN = 0.35;
const DEFAULT_VOLUME = 50; // 50% of 0.35 = 0.175 master gain
const FOOTSTEP_INTERVAL_MS = 280;
const STEP_MS = 325; // ~92 BPM eighth-note cozy groove

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let bgmGain: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let unlocked = false;
let lastFootstepAt = 0;
let bgmTimer: number | null = null;
let bgmStep = 0;

let muted = readMuted();
let volume = readVolume();

// Cozy Cmaj7 -> Am7 -> Fmaj7 -> G6 pentatonic melody & soft pad (Hz)
const MELODY: ReadonlyArray<number | null> = [
  523.25, null, 659.25, 783.99, 659.25, null, 587.33, 523.25,
  440.0, null, 523.25, 659.25, 523.25, null, 440.0, null,
  349.23, null, 440.0, 523.25, 659.25, null, 587.33, 523.25,
  392.0, null, 493.88, 587.33, 659.25, null, 587.33, null,
];
const CHORDS: ReadonlyArray<readonly number[]> = [
  [261.63, 329.63, 392.0, 493.88], // Cmaj7
  [220.0, 261.63, 329.63, 392.0],  // Am7
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [196.0, 246.94, 293.66, 329.63], // G6
];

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
  masterGain.gain.setTargetAtTime(targetGain(), ctx.currentTime, 0.02);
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
    bgmGain = ctx.createGain();
    bgmGain.gain.value = 0.28;
    bgmGain.connect(masterGain);
  }
  if (ctx.state === 'suspended') {
    void ctx.resume();
  }
  return ctx;
}

function playBgmNote(freq: number, duration: number, type: OscillatorType, gain: number): void {
  if (!ctx || !bgmGain || muted || volume === 0) return;
  const start = ctx.currentTime;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(gain, start + 0.02);
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(env);
  env.connect(bgmGain);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function tickBgm(): void {
  if (muted || volume === 0 || !unlocked) return;
  if (!ensureContext()) return;
  if (bgmStep % 8 === 0) {
    const chord = CHORDS[Math.floor(bgmStep / 8) % CHORDS.length];
    for (const note of chord) {
      playBgmNote(note, 2.2, 'sine', 0.14);
    }
  }
  const lead = MELODY[bgmStep % MELODY.length];
  if (lead !== null) {
    playBgmNote(lead, 0.42, 'triangle', 0.22);
    playBgmNote(lead * 2, 0.22, 'sine', 0.05);
  }
  bgmStep = (bgmStep + 1) % MELODY.length;
}

function startBgm(): void {
  if (bgmTimer !== null || muted || volume === 0 || !unlocked) return;
  tickBgm();
  bgmTimer = window.setInterval(tickBgm, STEP_MS);
}

function stopBgm(): void {
  if (bgmTimer !== null) {
    window.clearInterval(bgmTimer);
    bgmTimer = null;
  }
}

function unlockOnGesture(): void {
  unlocked = true;
  ensureContext();
  startBgm();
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
  if (muted || volume === 0) stopBgm();
  else startBgm();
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
  if (volume === 0 || muted) stopBgm();
  else startBgm();
}

export function playFootstep(): void {
  if (muted || volume === 0) return;
  const nowMs = performance.now();
  if (nowMs - lastFootstepAt < FOOTSTEP_INTERVAL_MS) return;
  const audio = ensureContext();
  if (!audio || !masterGain) return;
  lastFootstepAt = nowMs;

  // Soft cushioned wooden step + subtle brush
  tone(135, 0.045, { type: 'sine', gain: 0.14, endFreq: 75 });

  if (!noiseBuffer) {
    const length = Math.floor(audio.sampleRate * 0.03);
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
  filter.frequency.value = 500;
  const env = audio.createGain();
  const start = audio.currentTime;
  env.gain.setValueAtTime(0.08, start);
  env.gain.exponentialRampToValueAtTime(0.001, start + 0.03);
  src.connect(filter);
  filter.connect(env);
  env.connect(masterGain);
  src.start(start);
}

export function playDoor(): void {
  tone(523.25, 0.1, { type: 'triangle', gain: 0.35 });
  tone(659.25, 0.12, { type: 'triangle', delay: 0.07, gain: 0.38 });
  tone(783.99, 0.18, { type: 'sine', delay: 0.14, gain: 0.36 });
}

export function playSit(): void {
  tone(261.63, 0.09, { type: 'sine', gain: 0.3 });
  tone(392.0, 0.12, { type: 'sine', delay: 0.055, gain: 0.28 });
}

export function playStand(): void {
  tone(392.0, 0.08, { type: 'sine', gain: 0.28 });
  tone(261.63, 0.12, { type: 'sine', delay: 0.05, gain: 0.3 });
}

export function playUiClick(): void {
  tone(660, 0.055, { type: 'sine', gain: 0.24, endFreq: 880 });
}

export function playSuccess(): void {
  tone(523.25, 0.11, { type: 'triangle', gain: 0.36 });
  tone(659.25, 0.11, { type: 'triangle', delay: 0.08, gain: 0.38 });
  tone(783.99, 0.12, { type: 'triangle', delay: 0.16, gain: 0.4 });
  tone(1174.66, 0.24, { type: 'sine', delay: 0.24, gain: 0.32 });
}

export function playError(): void {
  tone(220, 0.11, { type: 'sine', gain: 0.32, endFreq: 185 });
  tone(185, 0.15, { type: 'sine', delay: 0.09, gain: 0.28, endFreq: 146.83 });
}
