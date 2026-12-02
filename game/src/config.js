// Starlight Salvage — tuning constants. One place for every number the
// game balances on, so a wave or a pickup can be retuned without touching
// the simulation or the renderer.

export const VIEW = { width: 1280, height: 800 };

export const SHIP = {
  radius: 14,
  thrust: 1500, // px / s^2
  maxSpeed: 430, // px / s
  drag: 1.6, // velocity damping per second
  turnRate: 9.0, // radians / s toward the move direction
  dashSpeed: 950, // impulse applied by a dash
  dashTime: 0.22, // seconds of invulnerability while dashing
  dashCooldown: 1.6, // seconds between dashes
  invulnerableAfterHit: 2.0, // seconds of mercy after losing hull
  trailEvery: 0.016, // seconds between thruster particles
};

export const CORE = {
  radius: 9,
  baseValue: 10,
  goldChance: 0.09, // share of cores that are gold
  goldValue: 50,
  comboWindow: 3.0, // seconds to keep a combo alive
  comboMax: 8,
  driftMin: 18,
  driftMax: 46,
  life: 14, // seconds before an uncollected core fades out
};

export const ASTEROID = {
  minRadius: 16,
  maxRadius: 44,
  baseSpeed: 55,
  speedPerWave: 9,
  maxSpeed: 240,
  spinMax: 2.4, // radians / s
};

export const PICKUP = {
  shieldChance: 0.05, // chance a destroyed asteroid drops a shield cell
  radius: 12,
};

export const WAVES = {
  startLives: 3,
  coresPerWave: (wave) => 8 + wave * 2, // cores to collect to clear a wave
  asteroidsAtOnce: (wave) => Math.min(4 + wave * 2, 22),
  waveBonus: (wave) => 100 * wave,
  bannerTime: 2.2, // seconds the "WAVE N" banner shows
};

export const COLOURS = {
  spaceTop: '#070b1d',
  spaceBottom: '#120a2e',
  nebulaA: 'rgba(88, 60, 220, 0.20)',
  nebulaB: 'rgba(20, 160, 200, 0.16)',
  core: '#ffd94d',
  coreGlow: 'rgba(255, 217, 77, 0.55)',
  gold: '#ff9d2e',
  ship: '#7df9ff',
  shipTrim: '#f5f7ff',
  asteroid: '#8a7f9e',
  asteroidDark: '#5d5470',
  shield: '#59e6ff',
  danger: '#ff4d6d',
  text: '#f2f4ff',
  muted: '#9aa3c7',
  hudPanel: 'rgba(8, 12, 32, 0.55)',
};
