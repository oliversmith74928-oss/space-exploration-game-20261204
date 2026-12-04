// Astral Chart — sound: every noise is synthesized with WebAudio.
// No audio files, no network: bleeps, pings and a soft engine hum.
'use strict';

/** A tiny synth: one AudioContext, lazily created on first user gesture. */
function makeAudio() {
  return {
    ctx: null,
    hum: null, // {osc, gain} of the engine hum while thrusting
    muted: false,
  };
}

/** Create (or reuse) the AudioContext; browsers require a user gesture first. */
function ensureAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return audio.ctx;
  }
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  audio.ctx = new Ctor();
  return audio.ctx;
}

/** One short synthesized note: frequency slides from `from` to `to`. */
function blip(audio, from, to, seconds, type, volume) {
  if (audio.muted) return;
  const ctx = ensureAudio(audio);
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(from, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), now + seconds);
  gain.gain.setValueAtTime(volume || 0.12, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + seconds + 0.02);
}

/** The scan ping: a bright note that falls away. */
function soundScan(audio) {
  blip(audio, 880, 220, 0.5, 'sine', 0.14);
  blip(audio, 1320, 660, 0.35, 'triangle', 0.06);
}

/** The discovery chime: three rising notes. */
function soundDiscovery(audio) {
  blip(audio, 523, 523, 0.18, 'triangle', 0.12);
  setTimeout(() => blip(audio, 659, 659, 0.18, 'triangle', 0.12), 110);
  setTimeout(() => blip(audio, 784, 784, 0.3, 'triangle', 0.12), 220);
}

/** The refuel clunk: a low thunk. */
function soundRefuel(audio) {
  blip(audio, 180, 60, 0.25, 'square', 0.08);
}

/** The charted-system fanfare: a short rising arpeggio. */
function soundCharted(audio) {
  blip(audio, 392, 392, 0.15, 'sine', 0.1);
  setTimeout(() => blip(audio, 523, 523, 0.2, 'sine', 0.1), 100);
}

/** Start the soft engine hum while the drive fires. */
function soundThrustStart(audio) {
  if (audio.muted || audio.hum) return;
  const ctx = ensureAudio(audio);
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.value = 55;
  gain.gain.value = 0.03;
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  audio.hum = { osc, gain };
}

/** Stop the engine hum. */
function soundThrustStop(audio) {
  if (!audio.hum) return;
  try {
    audio.hum.gain.gain.setTargetAtTime(0, audio.hum.osc.context.currentTime, 0.05);
    audio.hum.osc.stop(audio.hum.osc.context.currentTime + 0.2);
  } catch (e) { /* the context may already be gone */ }
  audio.hum = null;
}
