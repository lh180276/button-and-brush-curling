// Curling rules: who throws, the hammer, the free-guard zone and scoring
// an end. Kept apart from the state machine so the AI scores positions with
// the same function that settles a real end.
import { MATCH, SHEET, STONE } from './config.js';

export function distToTee(s) {
  return Math.hypot(s.x - SHEET.teeX, s.y);
}

export function inHouse(s) {
  return s.alive && distToTee(s) <= SHEET.houseR + STONE.radius;
}

export function inFreeGuardZone(s) {
  return s.alive && s.x >= SHEET.hogX && s.x < SHEET.guardZoneX && Math.abs(s.y) < SHEET.sideY;
}

/**
 * Score a resting position. Only the team holding shot (closest stone)
 * scores, one point per stone closer than the opponent's best — the rule
 * that makes every end a fight for the button.
 * Returns { team: 0|1|-1, points, shotStoneId, counting: [ids] }.
 */
export function scorePosition(stones) {
  const inPlay = stones.filter(inHouse).sort((a, b) => distToTee(a) - distToTee(b));
  if (inPlay.length === 0) return { team: -1, points: 0, shotStoneId: -1, counting: [] };
  const holder = inPlay[0].team;
  const counting = [];
  for (const s of inPlay) {
    if (s.team !== holder) break;
    counting.push(s.id);
  }
  return { team: holder, points: counting.length, shotStoneId: inPlay[0].id, counting };
}

/** The team that throws next: stones alternate, hammer team throws last. */
export function teamToThrow(thrownCount, hammerTeam) {
  const firstTeam = 1 - hammerTeam;
  return thrownCount % 2 === 0 ? firstTeam : hammerTeam;
}

export function stonesLeft(thrownCount, hammerTeam, team) {
  let left = 0;
  for (let n = thrownCount; n < MATCH.stonesPerEnd * 2; n++) {
    if (teamToThrow(n, hammerTeam) === team) left++;
  }
  return left;
}

/**
 * After an end: the team that did not score takes the hammer; a blank end
 * keeps it where it is. That last-stone advantage is the whole strategy.
 */
export function nextHammer(scoringTeam, hammerTeam) {
  if (scoringTeam === -1) return hammerTeam;
  return 1 - scoringTeam;
}

/**
 * Free-guard rule, simplified to its spirit: before the fifth stone of the
 * end, an opponent stone resting in the free-guard zone may not be removed.
 * If a delivery does remove one, the guard is restored and the delivered
 * stone is taken out of play. `before` is the snapshot from before the shot.
 * Returns true when the rule fired.
 */
export function applyFreeGuardRule(stones, before, deliveredId, thrownCount) {
  if (thrownCount >= MATCH.freeGuardStones) return false;
  const delivered = stones.find((s) => s.id === deliveredId);
  if (!delivered) return false;
  let fired = false;
  for (const old of before) {
    if (old.team === delivered.team || !inFreeGuardZone(old)) continue;
    const now = stones.find((s) => s.id === old.id);
    if (now && !now.alive) {
      now.alive = true;
      now.x = old.x;
      now.y = old.y;
      now.vx = 0;
      now.vy = 0;
      fired = true;
    }
  }
  if (fired) {
    delivered.alive = false;
    delivered.vx = 0;
    delivered.vy = 0;
  }
  return fired;
}

/** A delivered stone that never reaches the hog line (and touched nothing) is removed. */
export function applyHogRule(stones, deliveredId) {
  const s = stones.find((st) => st.id === deliveredId);
  if (s && s.alive && !s.touchedStone && s.x < SHEET.hogX) {
    s.alive = false;
    return true;
  }
  return false;
}

export function shotName(angle, speed, stones, team) {
  if (speed > 5.9) return 'Take-out weight';
  if (speed > 5.35) return 'Hit and roll';
  const guards = stones.filter((s) => s.alive && s.x > SHEET.hogX && s.x < SHEET.guardZoneX).length;
  if (speed < 4.45) return guards > 0 ? 'Guard' : 'Centre guard';
  return 'Draw to the house';
}
