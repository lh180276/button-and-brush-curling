// Stone physics: ice drag, rotational curl, sweeping and stone-on-stone
// collisions. Pure functions over plain stone objects, so the AI can clone a
// position and simulate candidate shots with exactly the rules the player
// throws under, and the aim preview can trace a real predicted line.
import { SHEET, STONE, SWEEP } from './config.js';

let nextId = 1;

export function makeStone(team) {
  return {
    id: nextId++,
    team,
    x: SHEET.hackX,
    y: 0,
    vx: 0,
    vy: 0,
    spin: 1, // +1 curls toward +y, -1 toward -y, 0 is a dead handle
    angle: 0, // handle rotation, for drawing
    alive: true,
    thrown: false,
    touchedStone: false,
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}

export function speedOf(s) {
  return Math.hypot(s.vx, s.vy);
}

export function isMoving(s) {
  return s.alive && speedOf(s) > STONE.stopSpeed;
}

export function anyMoving(stones) {
  return stones.some(isMoving);
}

/**
 * Advance every stone by dt. `sweep` is 0..1 (how hard the brush is working
 * on the delivered stone) and applies only to `sweptId`. Returns collision
 * events [{x, y, strength}] so the caller can play the clack and shake dust.
 */
export function stepPhysics(stones, dt, sweptId = -1, sweep = 0, frictionScale = 1, melt = null) {
  const events = [];
  for (const s of stones) {
    if (!s.alive) continue;
    const speed = speedOf(s);
    if (speed <= STONE.stopSpeed) {
      s.vx = 0;
      s.vy = 0;
      continue;
    }
    const swept = s.id === sweptId ? sweep : 0;
    // Curl grows as the stone slows: the handle bites late, which is what
    // makes a draw swing in behind a guard in the last metres.
    const bite = Math.min(1, Math.max(0, 1.15 - speed / 4.6));
    const curlAccel = STONE.curl * bite * (1 - SWEEP.curlCut * swept) * s.spin;
    const px = -s.vy / speed;
    const py = s.vx / speed;
    s.vx += px * curlAccel * dt;
    s.vy += py * curlAccel * dt;
    // Ice drag, eased by sweeping: a swept stone runs farther and straighter.
    // Melt channel: hard sweeping melts a slick lane into the ice. Later
    // stones riding that lane lose far less speed — sweep early, cash in late.
    let meltCut = 0;
    if (melt) for (const m of melt) {
      const dx = s.x - m.x, dy = s.y - m.y;
      if (dx * dx + dy * dy < 0.16) { meltCut = 0.34; break; }
    }
    const drag = STONE.friction * frictionScale * (1 - SWEEP.frictionCut * swept) * (1 - meltCut);
    const newSpeed = Math.max(0, speedOf(s) - drag * dt);
    const scale = speedOf(s) > 0 ? newSpeed / speedOf(s) : 0;
    s.vx *= scale;
    s.vy *= scale;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * (0.6 + speed * 0.22);
    // Out of play: over a side line or through the back of the house.
    if (Math.abs(s.y) > SHEET.sideY || s.x > SHEET.backX + STONE.radius || s.x < SHEET.hackX - 2.2) {
      s.alive = false;
      s.vx = 0;
      s.vy = 0;
    }
  }
  // Stone-on-stone: equal masses, near-elastic, with a whisper of spin
  // transfer so a struck stone rolls off with a handle of its own.
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (!a.alive) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (!b.alive) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = STONE.radius * 2;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = (rel * (1 + STONE.restitution)) / 2;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;
      a.touchedStone = true;
      b.touchedStone = true;
      const spinKick = Math.max(-1, Math.min(1, (a.vy * nx - a.vx * ny) * 0.35));
      b.spin = Math.max(-1.2, Math.min(1.2, b.spin * 0.4 + spinKick));
      if (rel > 0.12) events.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: Math.min(1, rel / 3.2) });
    }
  }
  return events;
}

/** Run a cloned position to rest. Used by the AI and the shot planner. */
export function simulateToRest(stones, sweptId = -1, sweep = 0, maxSeconds = 16, frictionScale = 1) {
  const dt = 1 / 60;
  const events = [];
  for (let t = 0; t < maxSeconds && anyMoving(stones); t += dt) {
    events.push(...stepPhysics(stones, dt, sweptId, sweep, frictionScale));
  }
  for (const s of stones) {
    s.vx = 0;
    s.vy = 0;
  }
  return events;
}

/**
 * Trace where a delivery with this aim, weight and handle would run on an
 * empty sheet. The aim preview draws the first part of this line; the rest
 * is the player's judgement, exactly as a skip's broom only shows the line.
 */
export function traceLine(angle, speed, spin, sweep = 0, frictionScale = 1) {
  const ghost = makeStone(0);
  ghost.vx = Math.cos(angle) * speed;
  ghost.vy = Math.sin(angle) * speed;
  ghost.spin = spin;
  const points = [{ x: ghost.x, y: ghost.y }];
  const dt = 1 / 60;
  for (let t = 0; t < 16 && isMoving(ghost); t += dt) {
    stepPhysics([ghost], dt, ghost.id, sweep, frictionScale);
    if (points.length === 0 || Math.hypot(ghost.x - points[points.length - 1].x, ghost.y - points[points.length - 1].y) > 0.35) {
      points.push({ x: ghost.x, y: ghost.y });
    }
  }
  points.push({ x: ghost.x, y: ghost.y, rest: true });
  return points;
}
