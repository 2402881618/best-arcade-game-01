// Starlight Salvage — everything the player sees: the starfield, the
// ship, the rocks and cores, the HUD (score on top, hull in a corner,
// wave number) and the title / pause / game-over screens. It reads the
// world and never writes to it.

import { COLOURS, CORE, SHIP, VIEW, WAVES } from './config.js';
import { PHASE, coresToClear } from './world.js';

let ctx = null;

export function bindRenderer(canvas) {
  ctx = canvas.getContext('2d');
}

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground(world) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, COLOURS.spaceTop);
  g.addColorStop(1, COLOURS.spaceBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Two soft nebulae, fixed in place.
  ctx.fillStyle = COLOURS.nebulaA;
  ctx.beginPath();
  ctx.ellipse(240, 190, 320, 150, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLOURS.nebulaB;
  ctx.beginPath();
  ctx.ellipse(1020, 620, 360, 170, -0.3, 0, Math.PI * 2);
  ctx.fill();
  // Parallax stars, twinkling.
  for (const s of world.stars) {
    const a = 0.35 + 0.55 * Math.abs(Math.sin(s.twinkle));
    ctx.globalAlpha = a * (0.5 + s.layer * 0.25);
    ctx.fillStyle = '#dfe6ff';
    ctx.fillRect(s.x, s.y, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function drawShip(world) {
  const ship = world.ship;
  if (world.phase === PHASE.OVER) return;
  // Mercy blink while invulnerable.
  if (ship.invulnerable > 0 && Math.floor(world.time * 12) % 2 === 0 && ship.dashTime <= 0) return;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  ctx.shadowColor = COLOURS.ship;
  ctx.shadowBlur = 16;
  // A dart-shaped skiff: nose, swept wings, cockpit.
  ctx.fillStyle = COLOURS.ship;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -13);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, 13);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLOURS.shipTrim;
  ctx.beginPath();
  ctx.arc(5, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(125, 249, 255, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-12, -13);
  ctx.lineTo(-18, -18);
  ctx.moveTo(-12, 13);
  ctx.lineTo(-18, 18);
  ctx.stroke();
  ctx.restore();
  // Shield ring.
  if (ship.shield) {
    ctx.save();
    ctx.strokeStyle = COLOURS.shield;
    ctx.globalAlpha = 0.7 + 0.3 * Math.sin(world.time * 5);
    ctx.lineWidth = 2.5;
    ctx.shadowColor = COLOURS.shield;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, SHIP.radius + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawAsteroid(a) {
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(a.angle);
  ctx.fillStyle = a.shade > 0.5 ? COLOURS.asteroid : COLOURS.asteroidDark;
  ctx.strokeStyle = '#b7aed1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const n = a.verts.length;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2;
    const r = a.radius * a.verts[i];
    if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
    else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Craters.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.arc(-a.radius * 0.25, -a.radius * 0.1, a.radius * 0.22, 0, Math.PI * 2);
  ctx.arc(a.radius * 0.35, a.radius * 0.3, a.radius * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCore(c) {
  const pulse = 1 + 0.18 * Math.sin(c.pulse);
  const colour = c.gold ? COLOURS.gold : COLOURS.core;
  ctx.save();
  ctx.translate(c.x, c.y);
  // Fade out in the last two seconds of life.
  if (c.life - c.age < 2) ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(c.pulse * 2));
  ctx.shadowColor = colour;
  ctx.shadowBlur = 18;
  ctx.fillStyle = colour;
  // A four-point star gem.
  ctx.beginPath();
  ctx.moveTo(0, -11 * pulse);
  ctx.quadraticCurveTo(3.5 * pulse, -3.5 * pulse, 11 * pulse, 0);
  ctx.quadraticCurveTo(3.5 * pulse, 3.5 * pulse, 0, 11 * pulse);
  ctx.quadraticCurveTo(-3.5 * pulse, 3.5 * pulse, -11 * pulse, 0);
  ctx.quadraticCurveTo(-3.5 * pulse, -3.5 * pulse, 0, -11 * pulse);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.arc(-2.5, -2.5, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShieldCell(s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.globalAlpha = 0.75 + 0.25 * Math.sin(s.pulse);
  ctx.shadowColor = COLOURS.shield;
  ctx.shadowBlur = 16;
  ctx.strokeStyle = COLOURS.shield;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLOURS.shield;
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(5, 0);
  ctx.lineTo(0, 6);
  ctx.lineTo(-5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawParticles(world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(world) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 19px "Segoe UI", system-ui, sans-serif';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.colour;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawHud(world) {
  // Top bar: hull top-left, score top-centre, wave top-right.
  ctx.fillStyle = COLOURS.hudPanel;
  rr(0, 0, VIEW.width, 64, 0);
  ctx.fill();
  ctx.textBaseline = 'middle';
  // Hull: three little skiffs, lost ones greyed out.
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = COLOURS.muted;
  ctx.fillText('HULL', 24, 24);
  for (let i = 0; i < WAVES.startLives; i++) {
    const x = 92 + i * 30;
    const y = 24;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = i < world.lives ? COLOURS.ship : 'rgba(120, 130, 160, 0.35)';
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-7, -7);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  if (world.ship.shield) {
    ctx.fillStyle = COLOURS.shield;
    ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('SHIELD', 24, 48);
  }
  // Score, big and centred.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.text;
  ctx.font = 'bold 34px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(String(world.score).padStart(6, '0'), VIEW.width / 2, 26);
  ctx.fillStyle = COLOURS.muted;
  ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('SCORE', VIEW.width / 2, 50);
  // Combo meter under the score.
  if (world.combo > 1) {
    const frac = Math.max(0, 1 - (world.time - world.comboTimer) / CORE.comboWindow);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`COMBO x${world.combo}`, VIEW.width / 2, 78);
    ctx.fillStyle = 'rgba(255, 217, 77, 0.25)';
    ctx.fillRect(VIEW.width / 2 - 50, 90, 100, 5);
    ctx.fillStyle = '#ffd94d';
    ctx.fillRect(VIEW.width / 2 - 50, 90, 100 * frac, 5);
  }
  // Wave, top-right, with progress to the next wave.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLOURS.text;
  ctx.font = 'bold 24px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`WAVE ${world.wave}`, VIEW.width - 24, 24);
  ctx.fillStyle = COLOURS.muted;
  ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(
    `CORES ${world.coresThisWave} / ${coresToClear(world)}`,
    VIEW.width - 24,
    48,
  );
  // Dash cooldown, bottom-left.
  const dashFrac = 1 - world.ship.dashCooldown / 1.6;
  ctx.textAlign = 'left';
  ctx.fillStyle = COLOURS.muted;
  ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('DASH', 24, VIEW.height - 28);
  ctx.fillStyle = 'rgba(125, 249, 255, 0.25)';
  ctx.fillRect(78, VIEW.height - 32, 110, 8);
  ctx.fillStyle = dashFrac >= 1 ? COLOURS.ship : 'rgba(125, 249, 255, 0.6)';
  ctx.fillRect(78, VIEW.height - 32, 110 * dashFrac, 8);
  if (dashFrac >= 1) {
    ctx.fillStyle = COLOURS.ship;
    ctx.fillText('READY  [SPACE]', 196, VIEW.height - 28);
  }
}

function drawBanner(world) {
  if (world.bannerTimer <= 0 || !world.banner) return;
  const a = Math.min(1, world.bannerTimer / 0.6);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.text;
  ctx.font = 'bold 54px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = COLOURS.ship;
  ctx.shadowBlur = 24;
  ctx.fillText(world.banner, VIEW.width / 2, VIEW.height / 2 - 60);
  ctx.restore();
}

function drawTitle(world) {
  ctx.fillStyle = 'rgba(5, 8, 22, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.text;
  ctx.font = 'bold 76px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = '#58b6ff';
  ctx.shadowBlur = 30;
  ctx.fillText('STARLIGHT', VIEW.width / 2, 268);
  ctx.fillText('SALVAGE', VIEW.width / 2, 348);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Catch the cores. Dodge the rocks. Chain the combo.', VIEW.width / 2, 408);
  ctx.fillStyle = COLOURS.muted;
  ctx.font = '20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('WASD / ARROWS to fly      SPACE / CLICK to dash', VIEW.width / 2, 470);
  ctx.fillText('Gold cores pay 5x  •  Dashing through a rock shatters it', VIEW.width / 2, 502);
  ctx.fillStyle = COLOURS.text;
  ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
  const blink = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', VIEW.width / 2, 580);
  ctx.globalAlpha = 1;
  ctx.fillStyle = COLOURS.muted;
  ctx.font = '15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('3 hull  •  Waves get faster  •  M mutes the sound', VIEW.width / 2, 640);
}

function drawPause() {
  ctx.fillStyle = 'rgba(5, 8, 22, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.text;
  ctx.font = 'bold 52px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
  ctx.fillStyle = COLOURS.muted;
  ctx.font = '20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Press P to keep flying', VIEW.width / 2, VIEW.height / 2 + 34);
}

function drawGameOver(world) {
  ctx.fillStyle = 'rgba(5, 8, 22, 0.68)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff4d6d';
  ctx.font = 'bold 62px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = '#ff4d6d';
  ctx.shadowBlur = 26;
  ctx.fillText('SALVAGE RUN OVER', VIEW.width / 2, 270);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLOURS.muted;
  ctx.font = 'bold 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', VIEW.width / 2, 340);
  ctx.fillStyle = COLOURS.text;
  ctx.font = 'bold 84px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(String(world.score).padStart(6, '0'), VIEW.width / 2, 424);
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(
    `Reached WAVE ${world.wave}  •  ${world.coresCollected} cores salvaged  •  Best ${String(world.best).padStart(6, '0')}`,
    VIEW.width / 2,
    486,
  );
  ctx.fillStyle = COLOURS.text;
  ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
  const blink = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('PRESS R TO FLY AGAIN', VIEW.width / 2, 560);
  ctx.globalAlpha = 1;
}

/** Draw one frame of the world onto the bound canvas. */
export function renderWorld(world) {
  if (!ctx) return;
  ctx.save();
  if (world.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawBackground(world);
  for (const c of world.cores) drawCore(c);
  for (const s of world.shields) drawShieldCell(s);
  for (const a of world.asteroids) drawAsteroid(a);
  drawShip(world);
  drawParticles(world);
  drawFloaters(world);
  ctx.restore();
  if (world.phase !== PHASE.TITLE) drawHud(world);
  drawBanner(world);
  if (world.phase === PHASE.TITLE) drawTitle(world);
  if (world.phase === PHASE.PAUSED) drawPause();
  if (world.phase === PHASE.OVER) drawGameOver(world);
}
