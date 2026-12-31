// The opposing skip. It does not cheat: it plans like a player, by throwing
// candidate shots in simulation — draws to the button, freezes, guards and
// take-outs on the shot stone — scoring each resting position with the real
// scoring rule plus a positional term, then playing the best with a
// difficulty-scaled execution error.
import { DIFFICULTY, SHEET, THROW } from './config.js';
import { cloneStones, makeStone, simulateToRest } from './physics.js';
import { distToTee, inFreeGuardZone, inHouse, scorePosition } from './rules.js';

function evaluate(stones, team, stonesRemainingAfter) {
  const score = scorePosition(stones);
  let value = 0;
  if (score.team === team) value += score.points * 2.4;
  else if (score.team === 1 - team) value -= score.points * 2.4;
  for (const s of stones) {
    if (!s.alive) continue;
    const d = distToTee(s);
    if (inHouse(s)) {
      // Stones near the button are worth more than the point they may score:
      // they are hard to move and they guard everything behind them.
      value += (s.team === team ? 1 : -1) * Math.max(0, 1.5 - d * 0.62);
    } else if (inFreeGuardZone(s)) {
      // A centre guard is an asset; a wide guard is decoration.
      value += (s.team === team ? 1 : -1) * Math.max(0, 0.55 - Math.abs(s.y) * 0.34);
    }
  }
  // With the last stone, points are everything; early, position is king.
  if (stonesRemainingAfter === 0) value *= 1.6;
  return value;
}

function candidateShots(stones, team) {
  const shots = [];
  const add = (label, angle, speed, spin) => shots.push({ label, angle, speed, spin });
  // Draws: both handles, to the button and to either side of it.
  for (const spin of [1, -1]) {
    for (const targetY of [0, 0.55, -0.55, 1.05, -1.05]) {
      add('Draw', Math.atan2(targetY - spin * 0.72, SHEET.teeX), THROW.drawSpeed + Math.abs(targetY) * 0.05, spin);
    }
    // Guards: centre and corner, short of the house.
    for (const targetY of [0, 0.8, -0.8]) {
      add('Guard', Math.atan2(targetY - spin * 0.55, SHEET.teeX - 3.4), 4.5, spin);
    }
    // Come-around: wide line, draw weight, curl in behind the guards.
    add('Come-around', Math.atan2(spin * -1.25, SHEET.teeX), THROW.drawSpeed + 0.12, spin);
  }
  // Take-outs and hit-and-rolls on every opposing stone that matters.
  const targets = stones
    .filter((s) => s.alive && s.team !== team && (inHouse(s) || inFreeGuardZone(s)))
    .sort((a, b) => distToTee(a) - distToTee(b))
    .slice(0, 4);
  for (const t of targets) {
    for (const spin of [1, -1]) {
      const angle = Math.atan2(t.y - spin * 0.15, t.x);
      add('Take-out', angle, 6.35, spin);
      add('Hit and roll', angle + spin * 0.012, 5.6, spin);
      // Freeze: draw weight straight at it, stop against it.
      add('Freeze', Math.atan2(t.y - spin * 0.6, t.x), THROW.drawSpeed - 0.18, spin);
    }
  }
  return shots;
}

/**
 * Choose the AI's delivery. Returns { label, angle, speed, spin } with the
 * execution error already applied, so what the player sees is what was aimed.
 */
export function chooseShot(stones, team, difficultyIndex, thrownCount, rng, frictionScale = 1) {
  const level = DIFFICULTY[difficultyIndex] || DIFFICULTY[1];
  const candidates = candidateShots(stones, team).slice(0, Math.max(level.candidates, 12));
  const remainingAfter = 16 - thrownCount - 1;
  let best = null;
  let bestValue = -Infinity;
  for (const shot of candidates) {
    const sim = cloneStones(stones);
    const stone = makeStone(team);
    stone.thrown = true;
    stone.vx = Math.cos(shot.angle) * shot.speed;
    stone.vy = Math.sin(shot.angle) * shot.speed;
    stone.spin = shot.spin;
    sim.push(stone);
    simulateToRest(sim, -1, 0, 16, frictionScale);
    // A stone that does not reach the hog line is worth nothing.
    if (stone.alive && !stone.touchedStone && stone.x < SHEET.hogX) stone.alive = false;
    const value = evaluate(sim, team, remainingAfter) + rng() * 0.04;
    if (value > bestValue) {
      bestValue = value;
      best = shot;
    }
  }
  const gauss = () => (rng() + rng() + rng() - 1.5) / 1.5;
  return {
    label: best.label,
    angle: best.angle + gauss() * level.aimError,
    speed: Math.max(THROW.minSpeed, Math.min(THROW.maxSpeed, best.speed + gauss() * level.weightError)),
    spin: best.spin,
  };
}

/** How much the AI sweeps its own stone: hard when it is light or curling off line. */
export function aiSweepDecision(stone, targetY) {
  if (!stone || !stone.alive) return 0;
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 0.4 || stone.x < SHEET.hogX - 1) return 0;
  const offLine = Math.abs(stone.y - targetY);
  if (stone.x > SHEET.teeX - 4 && speed < 1.5) return 1; // drag it into the house
  if (offLine > 0.85) return 0.85; // hold the line
  return 0.25;
}
