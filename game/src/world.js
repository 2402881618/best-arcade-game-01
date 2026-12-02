// Starlight Salvage — the simulation: spawning, waves, movement,
// collisions, combos and scoring. Pure state updates; the renderer only
// reads this world, it never changes it.

import { ASTEROID, CORE, SHIP, VIEW, WAVES } from './config.js';
import { burst, makeAsteroid, makeCore, makeFloater, makeShieldCell, makeShip } from './entities.js';
import { makeRng } from './random.js';
import { playDash, playGameOver, playGold, playHit, playPickup, playShield, playWaveClear } from './audio.js';

export const PHASE = {
  TITLE: 'title',
  PLAYING: 'playing',
  PAUSED: 'paused',
  OVER: 'over',
};

/** A fresh world: ship centred, field empty, wave 1 waiting. */
export function createWorld(seed) {
  const rng = makeRng(seed);
  return {
    rng,
    phase: PHASE.TITLE,
    time: 0,
    ship: makeShip(VIEW.width, VIEW.height),
    asteroids: [],
    cores: [],
    shields: [],
    particles: [],
    floaters: [],
    stars: makeStars(rng),
    score: 0,
    best: 0,
    lives: WAVES.startLives,
    wave: 1,
    coresCollected: 0,
    coresThisWave: 0,
    combo: 0,
    comboTimer: 0,
    shake: 0,
    banner: '',
    bannerTimer: 0,
    asteroidTimer: 0,
    coreTimer: 0,
    stats: { shots: 0, hits: 0 },
  };
}

/** Three parallax layers of stars for the background. */
function makeStars(rng) {
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = 46 - layer * 12;
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng() * VIEW.width,
        y: rng() * VIEW.height,
        size: 0.6 + layer * 0.7 + rng() * 0.8,
        layer,
        twinkle: rng() * Math.PI * 2,
      });
    }
  }
  return stars;
}

/** Start a run: reset the field and open wave 1. */
export function startRun(world) {
  world.phase = PHASE.PLAYING;
  world.time = 0;
  world.ship = makeShip(VIEW.width, VIEW.height);
  world.asteroids = [];
  world.cores = [];
  world.shields = [];
  world.particles = [];
  world.floaters = [];
  world.score = 0;
  world.lives = WAVES.startLives;
  world.wave = 1;
  world.coresCollected = 0;
  world.coresThisWave = 0;
  world.combo = 0;
  world.comboTimer = 0;
  world.shake = 0;
  world.banner = `WAVE 1`;
  world.bannerTimer = WAVES.bannerTime;
  world.asteroidTimer = 0.4;
  world.coreTimer = 0;
  for (let i = 0; i < 5; i++) world.cores.push(makeCore(world.rng, VIEW.width, VIEW.height, world.ship));
  for (let i = 0; i < 3; i++) world.asteroids.push(makeAsteroid(world.rng, VIEW.width, VIEW.height, 1));
}

/** The wave is cleared when enough cores were collected. */
export function coresToClear(world) {
  return WAVES.coresPerWave(world.wave);
}

function nextWave(world) {
  world.wave += 1;
  world.coresThisWave = 0;
  const bonus = WAVES.waveBonus(world.wave - 1);
  world.score += bonus;
  world.floaters.push(makeFloater(VIEW.width / 2, VIEW.height / 2 + 90, `WAVE BONUS +${bonus}`, '#ffd94d'));
  world.banner = `WAVE ${world.wave}`;
  world.bannerTimer = WAVES.bannerTime;
  playWaveClear();
}

function collectCore(world, core) {
  const now = world.time;
  if (world.comboTimer > 0 && now - world.comboTimer < CORE.comboWindow) {
    world.combo = Math.min(world.combo + 1, CORE.comboMax);
  } else {
    world.combo = 1;
  }
  world.comboTimer = now;
  const gained = core.value * world.combo;
  world.score += gained;
  world.coresCollected += 1;
  world.coresThisWave += 1;
  world.floaters.push(
    makeFloater(core.x, core.y - 14, `+${gained}${world.combo > 1 ? `  x${world.combo}` : ''}`, core.gold ? '#ff9d2e' : '#ffd94d'),
  );
  burst(world.particles, core.x, core.y, core.gold ? 22 : 12, core.gold ? '#ff9d2e' : '#ffd94d', 160, 0.5, 2.4);
  if (core.gold) playGold();
  else playPickup(world.combo);
  if (world.coresThisWave >= coresToClear(world)) nextWave(world);
}

function loseHull(world) {
  const ship = world.ship;
  if (ship.shield) {
    ship.shield = false;
    ship.invulnerable = SHIP.invulnerableAfterHit;
    burst(world.particles, ship.x, ship.y, 26, '#59e6ff', 260, 0.6, 3);
    playShield();
    world.floaters.push(makeFloater(ship.x, ship.y - 24, 'SHIELD DOWN', '#59e6ff'));
    return;
  }
  world.lives -= 1;
  world.combo = 0;
  world.comboTimer = 0;
  world.shake = 14;
  burst(world.particles, ship.x, ship.y, 42, '#ff4d6d', 320, 0.9, 3.2);
  burst(world.particles, ship.x, ship.y, 20, '#ffd94d', 200, 0.7, 2.4);
  playHit();
  if (world.lives <= 0) {
    world.phase = PHASE.OVER;
    world.best = Math.max(world.best, world.score);
    playGameOver();
  } else {
    ship.invulnerable = SHIP.invulnerableAfterHit;
    ship.vx = 0;
    ship.vy = 0;
  }
}

function shatterAsteroid(world, asteroid) {
  burst(world.particles, asteroid.x, asteroid.y, Math.floor(asteroid.radius), '#8a7f9e', 220, 0.7, 3);
  burst(world.particles, asteroid.x, asteroid.y, 8, '#ffd94d', 140, 0.5, 2.2);
  if (world.rng() < 0.05 && world.shields.length < 2) {
    world.shields.push(makeShieldCell(asteroid.x, asteroid.y));
  }
}

function moveShip(world, input, dt) {
  const ship = world.ship;
  const auto = input.autoMove;
  const mv = auto ?? input.moveVector();
  if (mv.x !== 0 || mv.y !== 0) {
    ship.vx += mv.x * SHIP.thrust * dt;
    ship.vy += mv.y * SHIP.thrust * dt;
    const target = Math.atan2(mv.y, mv.x);
    ship.angle = turnToward(ship.angle, target, SHIP.turnRate * dt);
    // Thruster trail while accelerating.
    ship.trailTimer -= dt;
    if (ship.trailTimer <= 0) {
      ship.trailTimer = SHIP.trailEvery;
      const bx = ship.x - Math.cos(ship.angle) * 18;
      const by = ship.y - Math.sin(ship.angle) * 18;
      world.particles.push({
        x: bx, y: by,
        vx: -Math.cos(ship.angle) * 90 + (Math.random() - 0.5) * 40,
        vy: -Math.sin(ship.angle) * 90 + (Math.random() - 0.5) * 40,
        life: 0.35, maxLife: 0.35, size: 2.6, colour: '#7df9ff',
      });
    }
  }
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  // Dash: a burst of speed and a blink of invulnerability.
  ship.dashCooldown = Math.max(0, ship.dashCooldown - dt);
  const wantDash = auto ? input.autoDash : input.dashHeld();
  if (wantDash && ship.dashCooldown <= 0) {
    const dir = mv.x !== 0 || mv.y !== 0 ? mv : { x: Math.cos(ship.angle), y: Math.sin(ship.angle) };
    ship.vx += dir.x * SHIP.dashSpeed;
    ship.vy += dir.y * SHIP.dashSpeed;
    ship.dashTime = SHIP.dashTime;
    ship.dashCooldown = SHIP.dashCooldown;
    playDash();
  }
  ship.dashTime = Math.max(0, ship.dashTime - dt);
  ship.invulnerable = Math.max(0, ship.invulnerable - dt);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The field wraps: fly off one edge, come back on the other.
  if (ship.x < -20) ship.x = VIEW.width + 20;
  if (ship.x > VIEW.width + 20) ship.x = -20;
  if (ship.y < -20) ship.y = VIEW.height + 20;
  if (ship.y > VIEW.height + 20) ship.y = -20;
}

function turnToward(angle, target, maxStep) {
  let diff = target - angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) <= maxStep) return target;
  return angle + Math.sign(diff) * maxStep;
}

function spawnTick(world, dt) {
  world.asteroidTimer -= dt;
  const cap = WAVES.asteroidsAtOnce(world.wave);
  if (world.asteroidTimer <= 0 && world.asteroids.length < cap) {
    world.asteroids.push(makeAsteroid(world.rng, VIEW.width, VIEW.height, world.wave));
    world.asteroidTimer = Math.max(0.35, 1.6 - world.wave * 0.12);
  }
  world.coreTimer -= dt;
  if (world.coreTimer <= 0 && world.cores.length < 9) {
    world.cores.push(makeCore(world.rng, VIEW.width, VIEW.height, world.ship));
    world.coreTimer = 0.9;
  }
}

function collide(world) {
  const ship = world.ship;
  const vulnerable = ship.invulnerable <= 0 && ship.dashTime <= 0;
  for (let i = world.asteroids.length - 1; i >= 0; i--) {
    const a = world.asteroids[i];
    const d = Math.hypot(a.x - ship.x, a.y - ship.y);
    if (d < a.radius + ship.radius - 4) {
      if (vulnerable) {
        shatterAsteroid(world, a);
        world.asteroids.splice(i, 1);
        loseHull(world);
        if (world.phase !== PHASE.PLAYING) return;
      } else if (ship.dashTime > 0) {
        // Dashing through a rock shatters it: risk pays.
        shatterAsteroid(world, a);
        world.asteroids.splice(i, 1);
        world.score += 25;
        world.floaters.push(makeFloater(a.x, a.y - 10, '+25 SHATTER', '#7df9ff'));
      }
    }
  }
  for (let i = world.cores.length - 1; i >= 0; i--) {
    const c = world.cores[i];
    if (Math.hypot(c.x - ship.x, c.y - ship.y) < c.radius + ship.radius + 6) {
      world.cores.splice(i, 1);
      collectCore(world, c);
    }
  }
  for (let i = world.shields.length - 1; i >= 0; i--) {
    const s = world.shields[i];
    if (Math.hypot(s.x - ship.x, s.y - ship.y) < s.radius + ship.radius + 6) {
      world.shields.splice(i, 1);
      ship.shield = true;
      world.floaters.push(makeFloater(s.x, s.y - 14, 'SHIELD UP', '#59e6ff'));
      playShield();
    }
  }
}

/** Advance the world by dt seconds. Called from the game loop and, with a
 *  fixed step, from screenshot mode. */
export function updateWorld(world, input, dt) {
  world.time += dt;
  world.shake = Math.max(0, world.shake - dt * 26);
  world.bannerTimer = Math.max(0, world.bannerTimer - dt);
  // Stars twinkle and drift whether or not a run is live.
  for (const s of world.stars) {
    s.twinkle += dt * 2;
    s.x -= (0.4 + s.layer * 1.1) * dt;
    if (s.x < 0) s.x = VIEW.width;
  }
  // Particles and floaters always animate.
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - 1.4 * dt;
    p.vy *= 1 - 1.4 * dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.floaters.length - 1; i >= 0; i--) {
    const f = world.floaters[i];
    f.life -= dt;
    f.y -= 34 * dt;
    if (f.life <= 0) world.floaters.splice(i, 1);
  }
  if (world.phase === PHASE.TITLE) {
    // A slow demo drift behind the title: rocks tumble past.
    if (world.asteroids.length < 5) {
      world.asteroids.push(makeAsteroid(world.rng, VIEW.width, VIEW.height, 1));
    }
    driftBodies(world, dt);
    return;
  }
  if (world.phase !== PHASE.PLAYING) return;
  // Combo decays when the window closes.
  if (world.combo > 0 && world.time - world.comboTimer > CORE.comboWindow) {
    world.combo = 0;
  }
  moveShip(world, input, dt);
  spawnTick(world, dt);
  driftBodies(world, dt);
  // Cores age out so the field keeps turning over.
  for (let i = world.cores.length - 1; i >= 0; i--) {
    const c = world.cores[i];
    c.age += dt;
    c.pulse += dt * 5;
    if (c.age > c.life) world.cores.splice(i, 1);
  }
  for (let i = world.shields.length - 1; i >= 0; i--) {
    const s = world.shields[i];
    s.age += dt;
    s.pulse += dt * 5;
    if (s.age > s.life) world.shields.splice(i, 1);
  }
  collide(world);
}

function driftBodies(world, dt) {
  for (const a of world.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.angle += a.spin * dt;
    // Rocks that drift off re-enter from the far edge, still tumbling.
    if (a.x < -90) a.x = VIEW.width + 80;
    if (a.x > VIEW.width + 90) a.x = -80;
    if (a.y < -90) a.y = VIEW.height + 80;
    if (a.y > VIEW.height + 90) a.y = -80;
  }
  for (const c of world.cores) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    if (c.x < 20 || c.x > VIEW.width - 20) c.vx *= -1;
    if (c.y < 80 || c.y > VIEW.height - 20) c.vy *= -1;
  }
}
