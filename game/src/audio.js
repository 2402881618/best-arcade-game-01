// Starlight Salvage — synthesized sound. Every effect is built from
// WebAudio oscillators, so the game ships no audio files and needs no
// network. All calls are safe before the first user gesture: the context
// is created lazily and stays silent until it is allowed to play.

let ctx = null;
let muted = false;
let master = null;

/** Create (or resume) the audio context on a user gesture. */
export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    // Audio is decoration; a browser without it still plays fine.
  }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted || ctx.state !== 'running') return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  } catch {
    // Never let a sound break the game loop.
  }
}

function noiseBurst(dur, vol) {
  if (!ctx || muted || ctx.state !== 'running') return;
  try {
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buffer;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(gain);
    gain.connect(master);
    src.start(now);
  } catch {
    // Ignore audio failures.
  }
}

/** A pickup blip that climbs in pitch as the combo grows. */
export function playPickup(combo) {
  const base = 520 + Math.min(combo, 8) * 55;
  tone(base, 0.12, 'sine', 0.5, base * 1.5);
  tone(base * 2, 0.08, 'triangle', 0.18);
}

/** A gold core pays more, so it sounds richer. */
export function playGold() {
  tone(660, 0.1, 'sine', 0.5, 990);
  setTimeout(() => tone(990, 0.14, 'sine', 0.45, 1320), 70);
}

/** A hull hit: a dull thud plus noise. */
export function playHit() {
  tone(140, 0.25, 'sawtooth', 0.5, 55);
  noiseBurst(0.2, 0.4);
}

/** The dash whoosh. */
export function playDash() {
  tone(300, 0.18, 'sine', 0.35, 900);
}

/** A shield cell absorbed a hit. */
export function playShield() {
  tone(880, 0.16, 'triangle', 0.4, 440);
  noiseBurst(0.08, 0.15);
}

/** The wave-clear chime. */
export function playWaveClear() {
  [523, 659, 784, 1047].forEach((f, i) => {
    setTimeout(() => tone(f, 0.18, 'triangle', 0.4), i * 85);
  });
}

/** The game-over descent. */
export function playGameOver() {
  [392, 330, 262, 196].forEach((f, i) => {
    setTimeout(() => tone(f, 0.3, 'sawtooth', 0.3, f * 0.85), i * 160);
  });
}
