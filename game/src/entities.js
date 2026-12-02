// Starlight Salvage — the things that fly around: the ship, asteroids,
// salvage cores, shield cells, particles and floating score text. Each
// factory builds a plain object; the world owns the lists and the rules.

import { ASTEROID, CORE, PICKUP, SHIP } from './config.js';
import { edgePoint, range } from './random.js';

/** The player's salvage skiff, centred, facing up. */
export function makeShip(width, height) {
  return {
    kind: 'ship',
    x: width / 2,
    y: height / 2,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    radius: SHIP.radius,
    invulnerable: 0,
    dashTime: 0,
    dashCooldown: 0,
    shield: false,
    trailTimer: 0,
  };
}

/** A tumbling rock drifting in from an edge. */
export function makeAsteroid(rng, width, height, wave) {
  const p = edgePoint(rng, width, height, 70);
  const radius = range(rng, ASTEROID.minRadius, ASTEROID.maxRadius);
  // Aim roughly at the middle of the field, with a random offset.
  const tx = width / 2 + range(rng, -260, 260);
  const ty = height / 2 + range(rng, -180, 180);
  const dx = tx - p.x;
  const dy = ty - p.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = Math.min(
    ASTEROID.baseSpeed + wave * ASTEROID.speedPerWave + range(rng, 0, 50),
    ASTEROID.maxSpeed,
  );
  // A jagged silhouette, fixed per rock so it tumbles as one shape.
  const verts = [];
  const n = 9 + Math.floor(rng() * 4);
  for (let i = 0; i < n; i++) {
    verts.push(range(rng, 0.72, 1.12));
  }
  return {
    kind: 'asteroid',
    x: p.x,
    y: p.y,
    vx: (dx / dist) * speed,
    vy: (dy / dist) * speed,
    radius,
    angle: range(rng, 0, Math.PI * 2),
    spin: range(rng, -ASTEROID.spinMax, ASTEROID.spinMax),
    verts,
    shade: range(rng, 0, 1),
  };
}

/** A glowing salvage core, drifting slowly across the field. */
export function makeCore(rng, width, height, avoid) {
  // Spawn away from the ship so a core never appears on top of it.
  let x = 0;
  let y = 0;
  for (let tries = 0; tries < 12; tries++) {
    x = range(rng, 60, width - 60);
    y = range(rng, 90, height - 60);
    if (!avoid || Math.hypot(x - avoid.x, y - avoid.y) > 180) break;
  }
  const angle = range(rng, 0, Math.PI * 2);
  const speed = range(rng, CORE.driftMin, CORE.driftMax);
  const gold = rng() < CORE.goldChance;
  return {
    kind: 'core',
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: CORE.radius,
    gold,
    value: gold ? CORE.goldValue : CORE.baseValue,
    life: CORE.life,
    age: 0,
    pulse: range(rng, 0, Math.PI * 2),
  };
}

/** A shield cell dropped by a shattered asteroid. */
export function makeShieldCell(x, y) {
  return {
    kind: 'shield',
    x,
    y,
    vx: 0,
    vy: 0,
    radius: PICKUP.radius,
    life: 9,
    age: 0,
    pulse: 0,
  };
}

/** One spark of an explosion, a pickup flash or a thruster trail. */
export function makeParticle(x, y, vx, vy, life, size, colour) {
  return { x, y, vx, vy, life, maxLife: life, size, colour };
}

/** A burst of sparks flying out from a point. */
export function burst(particles, x, y, count, colour, speed, life, size) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.3 + Math.random() * 0.9);
    particles.push(
      makeParticle(x, y, Math.cos(a) * s, Math.sin(a) * s, life * (0.6 + Math.random() * 0.7), size, colour),
    );
  }
}

/** Floating "+20" text that rises and fades. */
export function makeFloater(x, y, text, colour) {
  return { x, y, text, colour, life: 1.1, maxLife: 1.1 };
}
