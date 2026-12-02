// Starlight Salvage — the game loop, the screen state machine and the
// screenshot modes. Live play runs on requestAnimationFrame; a URL like
// ?shot=play&seed=7 instead simulates a run with a built-in autopilot
// and freezes one frame, so the maker can capture the game mid-flight.

import { VIEW } from './config.js';
import { createInput } from './input.js';
import { bindRenderer, renderWorld } from './render.js';
import { PHASE, createWorld, startRun, updateWorld } from './world.js';
import { toggleMute, unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '20261201');

const input = createInput(canvas);
const world = createWorld(seed);
bindRenderer(canvas);

// Exposed for play-testing from the console or a driver.
window.__game = { world, PHASE };

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

/** The autopilot: chase the nearest core, dash away from a close rock.
 *  It drives the same input the player uses, so a simulated run proves
 *  the controls work. */
function autopilot(world, input) {
  const ship = world.ship;
  let best = null;
  let bestD = Infinity;
  for (const c of world.cores) {
    const d = Math.hypot(c.x - ship.x, c.y - ship.y);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  if (best) {
    const dx = best.x - ship.x;
    const dy = best.y - ship.y;
    const d = Math.hypot(dx, dy) || 1;
    // Ease off when right on top of the core.
    const mag = Math.min(1, d / 60);
    input.injectMove((dx / d) * mag, (dy / d) * mag);
  } else {
    input.injectMove(0, 0);
  }
  let dash = false;
  for (const a of world.asteroids) {
    const d = Math.hypot(a.x - ship.x, a.y - ship.y);
    if (d < a.radius + 110) {
      const closing = (a.x - ship.x) * a.vx + (a.y - ship.y) * a.vy;
      if (closing > 0) {
        dash = true;
        break;
      }
    }
  }
  input.injectDash(dash);
}

function announce() {
  if (!status) return;
  const lines = {
    [PHASE.TITLE]: 'Starlight Salvage. Press Enter to launch.',
    [PHASE.PLAYING]: `Score ${world.score}. Wave ${world.wave}. ${world.lives} hull left.`,
    [PHASE.PAUSED]: 'Paused.',
    [PHASE.OVER]: `Game over. Final score ${world.score}. Press R to fly again.`,
  };
  status.textContent = lines[world.phase] ?? '';
}

let last = performance.now();
let frozen = false;

function frame(now) {
  if (frozen) return;
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  handleKeys();
  if (world.phase === PHASE.PLAYING) autopilotIdle();
  updateWorld(world, input, dt);
  renderWorld(world);
  requestAnimationFrame(frame);
}

function autopilotIdle() {
  // Live play: no autopilot. The input stays exactly what the player did.
}

function handleKeys() {
  if (input.wasPressed('Enter')) {
    unlockAudio();
    if (world.phase === PHASE.TITLE || world.phase === PHASE.OVER) startRun(world);
  }
  if (input.wasPressed('KeyR')) {
    if (world.phase === PHASE.OVER || world.phase === PHASE.PLAYING || world.phase === PHASE.PAUSED) {
      unlockAudio();
      startRun(world);
    }
  }
  if (input.wasPressed('KeyP')) {
    if (world.phase === PHASE.PLAYING) world.phase = PHASE.PAUSED;
    else if (world.phase === PHASE.PAUSED) world.phase = PHASE.PLAYING;
  }
  if (input.wasPressed('KeyM')) {
    const muted = toggleMute();
    if (status) status.textContent = muted ? 'Sound off.' : 'Sound on.';
  }
  if (input.wasClicked()) {
    unlockAudio();
    if (world.phase === PHASE.TITLE) startRun(world);
  }
  announce();
}

/** Run the simulation forward in fixed steps, then freeze one frame. */
function simulate(seconds, drive) {
  const step = 1 / 60;
  const steps = Math.floor(seconds / step);
  for (let i = 0; i < steps; i++) {
    if (drive) drive(world, input);
    updateWorld(world, input, step);
    if (world.phase === PHASE.OVER) break;
  }
}

function runShotMode() {
  frozen = true;
  if (shot === 'start') {
    simulate(6, null);
  } else if (shot === 'play') {
    startRun(world);
    simulate(18, autopilot);
  } else if (shot === 'surge') {
    startRun(world);
    // Play until wave 4, or a minute of flight, whichever comes first.
    const step = 1 / 60;
    for (let i = 0; i < 60 * 60; i++) {
      autopilot(world, input);
      updateWorld(world, input, step);
      if (world.phase === PHASE.OVER || world.wave >= 4) break;
    }
  } else if (shot === 'over') {
    startRun(world);
    // Fly well first, then go idle: the rocks do their work, and the
    // run ends with a real score on the board.
    simulate(15, autopilot);
    simulate(60, null);
    if (world.phase !== PHASE.OVER) {
      world.lives = 0;
      world.phase = PHASE.OVER;
      world.best = Math.max(world.best, world.score);
    }
  }
  renderWorld(world);
}

if (shot) runShotMode();
else requestAnimationFrame(frame);
