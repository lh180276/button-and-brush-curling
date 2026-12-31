// Screenshot scenes behind ?shot=cover|aim|score|title&seed=1. Each scene
// plays real deliveries through the real physics from a fresh match, so the
// frame is what a genuine mid-match position looks like — sheet from above,
// house, stones from both teams, a brush trail, end, hammer and score —
// and the same seed always gives the same frame.
import { SHEET } from './config.js';
import { makeStone, simulateToRest } from './physics.js';
import { scorePosition } from './rules.js';

function deliver(game, team, angle, speed, spin) {
  const stone = makeStone(team);
  stone.thrown = true;
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  game.stones.push(stone);
  simulateToRest(game.stones);
  if (stone.alive && !stone.touchedStone && stone.x < SHEET.hogX) stone.alive = false;
  game.thrown += 1;
  return stone;
}

// A believable end in progress: centre guard, draws either side of the
// button, a freeze, a hit that rolled to the wing, stones counting.
function buildEnd(game) {
  game.end = 3;
  game.hammer = 0; // RUBY holds the hammer
  game.totals = [4, 3];
  game.endScores = [[3, 0], [1, 3]];
  const seq = [
    [1, -0.0441, 4.496, 1], // Azure centre guard
    [0, 0.0877, 4.854, -1], // Ruby draw around it, top of the house
    [1, -0.0785, 4.974, 1], // Azure draw, other side
    [0, 0.0381, 4.905, -1], // Ruby come-around that clips the guard
    [1, -0.0464, 4.564, -1], // Azure corner guard
    [0, -0.0528, 5.011, 1], // Ruby draw to the button — shot stone
    [1, 0.0442, 4.822, 1], // Azure freeze attempt on the shot stone
    [0, 0.1435, 4.605, -1], // Ruby corner guard
    [1, 0.0856, 4.986, -1], // Azure wide draw, promoted a guard
  ];
  for (const [team, angle, speed, spin] of seq) deliver(game, team, angle, speed, spin);
}

export function stageShot(name, game) {
  game.resetMatch();
  game.ice = { label: 'TRUE ICE', frictionScale: 1 };
  buildEnd(game);
  if (name === 'title') {
    game.phase = 'title';
    game.message = 'Four ends. Eight stones each. Closest to the button scores.';
    return;
  }
  if (name === 'aim') {
    game.phase = 'aim';
    game.turnTeam = 0;
    game.aimAngle = -0.052;
    game.spin = 1;
    game.charge = 0.46;
    game.charging = true;
    game.message = 'Ruby to play — draw around the guard, hammer in hand';
    return;
  }
  if (name === 'score') {
    // Finish the end quickly so the counting stones and banner are real.
    const rest = [
      [0, 0.01, 4.94, -1], [1, -0.06, 5.9, 1], [0, 0.05, 5.0, 1],
      [1, 0.0, 4.88, 1], [0, -0.015, 4.97, -1], [1, 0.08, 5.02, -1],
      [0, 0.0, 4.93, 1],
    ];
    for (const [team, angle, speed, spin] of rest) deliver(game, team, angle, speed, spin);
    const result = scorePosition(game.stones);
    game.phase = 'banner';
    game.bannerTimer = 999;
    game.banner = result.team === -1
      ? { title: 'BLANK END', sub: 'No score — the hammer stays with RUBY' }
      : {
          title: `${result.team === 0 ? 'RUBY' : 'AZURE'} SCORES ${result.points}`,
          sub: `End 3 of 4 complete • RUBY ${game.totals[0] + (result.team === 0 ? result.points : 0)} — ${game.totals[1] + (result.team === 1 ? result.points : 0)} AZURE • hammer passes`,
        };
    game.message = 'End complete — counting stones starred';
    return;
  }
  // cover (default): a Ruby stone running down the sheet, brush working,
  // glossy trail behind it, house already crowded with both teams.
  game.phase = 'slide';
  game.turnTeam = 0;
  const stone = makeStone(0);
  stone.thrown = true;
  stone.x = 12.6;
  stone.y = 0.72;
  stone.vx = 2.55;
  stone.vy = -0.18;
  stone.spin = -1;
  stone.angle = 1.2;
  game.stones.push(stone);
  game.delivered = stone;
  game.sweeping = 1;
  game.stamina = 0.72;
  game.message = 'SWEEP! Melting a slick lane — later stones ride it farther';
  game.trail = [];
  game.melt = [];
  for (let i = 0; i < 26; i++) {
    const mt = i / 25;
    game.melt.push({ x: 7.4 + mt * 5.2, y: 1.55 - mt * 0.83 + Math.sin(mt * 9) * 0.05 });
  }
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    game.trail.push({
      x: 7.4 + t * 5.2,
      y: 1.55 - t * 0.83 + Math.sin(t * 9) * 0.05,
      life: 0.25 + t * 0.75,
    });
  }
}
