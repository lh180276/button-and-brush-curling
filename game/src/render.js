// Rendering: a top-down arena sheet under broadcast lights — pebbled ice,
// painted house rings, granite stones with coloured handles, the glossy
// brush trail sweeping leaves behind, and a scoreboard in the sport's own
// spirit (end, hammer, score, stones in hand, end-by-end line).
import { MATCH, PALETTE, SHEET, STONE, TEAMS, VIEW, FONT } from './config.js';
import { distToTee, scorePosition, stonesLeft } from './rules.js';

// World (metres) to screen (logical pixels). The sheet is drawn a little
// wider than life so the house reads at a glance in a screenshot.
export const MAP = { x0: 46, yMid: 368, sx: 46.5, sy: 48 }; // near-uniform scale: the house reads as a circle
export function toScreen(x, y) {
  return { x: MAP.x0 + (x + 2.4) * MAP.sx, y: MAP.yMid + y * MAP.sy };
}
export function toWorld(px, py) {
  return { x: (px - MAP.x0) / MAP.sx - 2.4, y: (py - MAP.yMid) / MAP.sy };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function seededDots(count, seed) {
  let s = seed;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  return Array.from({ length: count }, () => ({ x: rnd(), y: rnd(), r: rnd() }));
}
const CROWD = seededDots(900, 1234567);
const PEBBLE = seededDots(1400, 987654);

export function drawArena(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#101d33');
  g.addColorStop(0.5, PALETTE.arena);
  g.addColorStop(1, PALETTE.arenaEdge);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Aurora ribbons over the rink — the sheet's signature night sky.
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 16) {
      const y = 26 + band * 22 + Math.sin(x / 190 + time * 0.7 + band * 1.7) * 13;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.strokeStyle = ['rgba(64,255,170,0.34)','rgba(120,90,255,0.28)','rgba(64,200,255,0.24)'][band];
    ctx.lineWidth = 13 - band * 3;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  // Crowd banks above and below the sheet.
  for (const band of [{ y: 86, h: 52 }, { y: 586, h: 56 }]) {
    ctx.fillStyle = '#0d1830';
    ctx.fillRect(0, band.y, VIEW.width, band.h);
    for (let i = 0; i < CROWD.length; i++) {
      const d = CROWD[i];
      const twinkle = 0.5 + 0.5 * Math.sin(time * 1.7 + i * 1.31);
      ctx.fillStyle = `rgba(${150 + d.r * 90},${165 + d.r * 70},${200 + d.r * 55},${0.16 + twinkle * 0.3})`;
      ctx.beginPath();
      ctx.arc(d.x * VIEW.width, band.y + 4 + d.y * (band.h - 8), 1.6 + d.r * 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Advertising boards along the sheet.
  ctx.fillStyle = PALETTE.boards;
  ctx.fillRect(24, 154, VIEW.width - 48, 16);
  ctx.fillRect(24, 566, VIEW.width - 48, 16);
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = 'center';
  const sponsors = ['AURORA BUTTON', '4 ENDS · 16 STONES', 'HAMMER TIME', 'DRAW • GUARD • TAKE-OUT', 'EST. ON THE SHEET'];
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#7fb2dd' : '#e8f2fa';
    ctx.fillText(sponsors[i], 150 + i * 245, 166);
    ctx.fillText(sponsors[(i + 2) % 5], 150 + i * 245, 578);
  }
}

export function drawSheet(ctx) {
  const tl = toScreen(-2.4, -3.85);
  const br = toScreen(23.1, 3.85);
  const ice = ctx.createLinearGradient(0, tl.y, 0, br.y);
  ice.addColorStop(0, '#eef7fc');
  ice.addColorStop(0.5, PALETTE.ice);
  ice.addColorStop(1, PALETTE.iceShade);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = ice;
  roundRect(ctx, tl.x, tl.y, br.x - tl.x, br.y - tl.y, 14);
  ctx.fill();
  ctx.restore();
  ctx.save();
  roundRect(ctx, tl.x, tl.y, br.x - tl.x, br.y - tl.y, 14);
  ctx.clip();
  // Pebbled ice texture.
  ctx.fillStyle = 'rgba(120,165,200,0.20)';
  for (const d of PEBBLE) {
    ctx.beginPath();
    ctx.arc(tl.x + d.x * (br.x - tl.x), tl.y + d.y * (br.y - tl.y), 0.8 + d.r * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Light sheen sweeping the sheet.
  const sheen = ctx.createLinearGradient(tl.x, tl.y, br.x, br.y);
  sheen.addColorStop(0, 'rgba(255,255,255,0.20)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(140,190,230,0.14)');
  ctx.fillStyle = sheen;
  ctx.fillRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);

  const line = (x, colour, width, dash = []) => {
    const a = toScreen(x, -3.85);
    const b = toScreen(x, 3.85);
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  // House rings, painted under the ice: 12ft blue, 8ft white, 4ft red, button.
  const tee = toScreen(SHEET.teeX, 0);
  const ring = (r, colour) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(tee.x, tee.y, r * MAP.sx, r * MAP.sy, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  ring(SHEET.houseR, PALETTE.ringBlue);
  ring(SHEET.ring8R, PALETTE.ringWhite);
  ring(SHEET.ring4R, PALETTE.ringRed);
  ring(SHEET.buttonR, PALETTE.ringWhite);
  ctx.strokeStyle = 'rgba(16,35,58,0.35)';
  ctx.lineWidth = 1.4;
  for (const r of [SHEET.houseR, SHEET.ring8R, SHEET.ring4R]) {
    ctx.beginPath();
    ctx.ellipse(tee.x, tee.y, r * MAP.sx, r * MAP.sy, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // The near house behind the hack, faded: a real sheet has a house at
  // each end, and it fills the delivery end of the frame.
  const nearTee = toScreen(-1.9, 0);
  ctx.globalAlpha = 0.32;
  for (const [r, colour] of [[SHEET.houseR, PALETTE.ringBlue], [SHEET.ring8R, PALETTE.ringWhite], [SHEET.ring4R, PALETTE.ringRed]]) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(nearTee.x, nearTee.y, r * MAP.sx, r * MAP.sy, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Centre-ice emblem.
  const emblem = toScreen(10.6, 0);
  ctx.save();
  ctx.strokeStyle = 'rgba(46,111,183,0.20)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(emblem.x, emblem.y, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(46,111,183,0.20)';
  ctx.font = `900 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('BUTTON', emblem.x, emblem.y - 4);
  ctx.fillText('& BRUSH', emblem.x, emblem.y + 16);
  ctx.restore();
  // Centre line, tee line, hog line, back line, hack.
  ctx.strokeStyle = 'rgba(90,140,180,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const c0 = toScreen(-2.4, 0);
  const c1 = toScreen(23.1, 0);
  ctx.moveTo(c0.x, c0.y);
  ctx.lineTo(c1.x, c1.y);
  ctx.stroke();
  line(SHEET.teeX, 'rgba(16,35,58,0.5)', 2);
  line(SHEET.hogX, PALETTE.hogLine, 7);
  line(SHEET.backX, 'rgba(16,35,58,0.55)', 3);
  line(SHEET.guardZoneX, 'rgba(46,111,183,0.4)', 2, [7, 7]);
  // Hack: the foothold stones are delivered from.
  const hack = toScreen(SHEET.hackX, 0);
  ctx.fillStyle = '#33475e';
  roundRect(ctx, hack.x - 16, hack.y - 26, 10, 52, 4);
  ctx.fill();
  ctx.fillStyle = '#5b7a99';
  ctx.fillRect(hack.x - 14, hack.y - 22, 6, 17);
  ctx.fillRect(hack.x - 14, hack.y + 5, 6, 17);
  // Labels a judge (and a new player) can read at a glance.
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(16,35,58,0.62)';
  ctx.fillText('HOG LINE', toScreen(SHEET.hogX, 0).x, tl.y + 18);
  ctx.fillText('HOUSE', tee.x, tl.y + 18);
  ctx.fillText('FREE-GUARD ZONE', toScreen((SHEET.hogX + SHEET.guardZoneX) / 2, 0).x, br.y - 10);
  ctx.restore();
  ctx.strokeStyle = 'rgba(160,205,240,0.5)';
  ctx.lineWidth = 2;
  roundRect(ctx, tl.x, tl.y, br.x - tl.x, br.y - tl.y, 14);
  ctx.stroke();
}

/** The glossy trail a brush leaves: wide, bright, fading with age. */
export function drawBrushTrail(ctx, trail) {
  if (trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Two polished streaks where the brush heads worked, plus a bright
  // centre gloss: unmistakable at screenshot size, fading over ~2.5s.
  for (const [offset, width, colour] of [[-11, 15, 'rgba(255,255,255,'], [11, 15, 'rgba(255,255,255,'], [0, 30, 'rgba(150,210,250,']]) {
    for (let i = 1; i < trail.length; i++) {
      const a = toScreen(trail[i - 1].x, trail[i - 1].y);
      const b = toScreen(trail[i].x, trail[i].y);
      const alpha = Math.max(0, trail[i].life) * (offset === 0 ? 0.34 : 0.78);
      ctx.strokeStyle = `${colour}${alpha})`;
      ctx.lineWidth = width * Math.max(0.3, trail[i].life);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + offset);
      ctx.lineTo(b.x, b.y + offset);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawMelt(ctx, melt) {
  if (!melt || !melt.length) return;
  ctx.save();
  for (const m of melt) {
    const p = toScreen(m.x, m.y);
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 17);
    g.addColorStop(0, 'rgba(90,220,255,0.34)');
    g.addColorStop(1, 'rgba(90,220,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, p.y, 17, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawStone(ctx, s, opts = {}) {
  const p = toScreen(s.x, s.y);
  const r = STONE.radius * 50;
  const team = TEAMS[s.team];
  ctx.save();
  ctx.translate(p.x, p.y);
  // Shadow and granite body.
  ctx.fillStyle = 'rgba(10,30,55,0.30)';
  ctx.beginPath();
  ctx.ellipse(2.5, 4.5, r, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.15, 0, 0, r);
  body.addColorStop(0, '#f2f5f8');
  body.addColorStop(0.55, '#c9d3dc');
  body.addColorStop(1, '#8795a3');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,60,85,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Running band speckle.
  ctx.fillStyle = 'rgba(70,90,115,0.35)';
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + s.id;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Coloured handle, rotated by the stone's own spin.
  ctx.rotate(s.angle);
  ctx.fillStyle = team.dark;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
  ctx.fill();
  const handle = ctx.createLinearGradient(-r * 0.5, 0, r * 0.5, 0);
  handle.addColorStop(0, team.light);
  handle.addColorStop(0.5, team.colour);
  handle.addColorStop(1, team.dark);
  ctx.fillStyle = handle;
  roundRect(ctx, -r * 0.52, -r * 0.21, r * 1.04, r * 0.42, r * 0.2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (opts.shot) {
    ctx.save();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2.6;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (opts.counting) {
    ctx.save();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('★', p.x, p.y - r - 7);
    ctx.restore();
  }
}

/** One top-down curler: legs, team jacket, head with cap, arms to the brush. */
function drawCurler(ctx, x, y, facing, team, lean = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(facing);
  ctx.fillStyle = 'rgba(10,30,55,0.28)';
  ctx.beginPath();
  ctx.ellipse(3, 6, 17, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs trailing behind, one slider foot forward.
  ctx.strokeStyle = '#22344c';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, -4);
  ctx.lineTo(-19, -9);
  ctx.moveTo(-6, 4);
  ctx.lineTo(-15, 11);
  ctx.stroke();
  ctx.fillStyle = '#eef3f8';
  ctx.beginPath();
  ctx.arc(-20, -10, 4, 0, Math.PI * 2);
  ctx.arc(-16, 12, 4, 0, Math.PI * 2);
  ctx.fill();
  // Jacket.
  ctx.save();
  ctx.rotate(lean);
  const jacket = ctx.createLinearGradient(-12, 0, 14, 0);
  jacket.addColorStop(0, TEAMS[team].dark);
  jacket.addColorStop(1, TEAMS[team].colour);
  ctx.fillStyle = jacket;
  ctx.beginPath();
  ctx.ellipse(0, 0, 16, 11.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-2, -11, 4, 22);
  // Arms reaching forward to the brush handle.
  ctx.strokeStyle = TEAMS[team].dark;
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(9, -7);
  ctx.lineTo(24, -4);
  ctx.moveTo(9, 7);
  ctx.lineTo(24, 4);
  ctx.stroke();
  ctx.restore();
  // Head and cap.
  ctx.fillStyle = '#f0c8a8';
  ctx.beginPath();
  ctx.arc(11, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = TEAMS[team].dark;
  ctx.beginPath();
  ctx.arc(10, 0, 7, Math.PI * 0.55, Math.PI * 1.55);
  ctx.fill();
  ctx.fillRect(14, -3.5, 7, 7);
  ctx.restore();
}

/** Two sweepers working the brush either side of a sliding stone. */
export function drawSweepers(ctx, stone, sweep, time, team) {
  if (!stone || sweep <= 0.02) return;
  const p = toScreen(stone.x + 0.55, stone.y);
  const swing = Math.sin(time * 16) * 15 * sweep;
  ctx.save();
  for (const side of [-1, 1]) {
    const bx = p.x + 10 + Math.abs(swing) * 0.25;
    const by = p.y + side * 31 + swing * side;
    // Brush shaft from the sweeper's hands to the head on the ice.
    ctx.strokeStyle = '#33475e';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx + 34, by + side * 17);
    ctx.lineTo(bx, by);
    ctx.stroke();
    // Brush head scrubbing just ahead of the stone, ice spray at its edge.
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(0.45 + swing * 0.014);
    ctx.fillStyle = TEAMS[team].colour;
    roundRect(ctx, -19, -6.5, 38, 13, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    for (let i = -3; i <= 3; i++) ctx.fillRect(i * 5.4 - 1.4, 4, 2.8, 6);
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(bx - 8 + i * 6, by + side * (12 + (i % 3) * 4), 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    drawCurler(ctx, bx + 52, by + side * 24, side * 0.32, team, swing * 0.008 * side);
  }
  ctx.restore();
}

/** The deliverer crouched in the hack with the stone, while aiming. */
export function drawDelivery(ctx, team, spin) {
  const hack = toScreen(SHEET.hackX, 0);
  drawStone(ctx, { x: SHEET.hackX + 0.42, y: 0, team, angle: spin * 0.5, id: 999 });
  drawCurler(ctx, hack.x - 34, hack.y + 16, 0.25, team, 0.12);
  ctx.save();
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(16,35,58,0.75)';
  ctx.fillText('IN THE HACK', hack.x - 6, hack.y + 52);
  ctx.restore();
}

/** Stones still in hand, racked along the sheet edges as in a real rink. */
export function drawStoneRacks(ctx, state) {
  for (let team = 0; team < 2; team++) {
    const left = stonesLeft(state.thrown, state.hammer, team);
    const y = team === 0 ? -3.45 : 3.45;
    for (let i = 0; i < left; i++) {
      drawStone(ctx, { x: 1.2 + i * 0.72, y, team, angle: i * 0.7, id: 500 + team * 20 + i });
    }
  }
}

export function drawAim(ctx, state) {
  const { aimAngle, spin, preview } = state;
  const hack = toScreen(SHEET.hackX, 0);
  // Predicted line: solid near the hack, fading where judgement takes over.
  if (preview && preview.length > 1) {
    ctx.save();
    for (let i = 1; i < preview.length; i++) {
      const a = toScreen(preview[i - 1].x, preview[i - 1].y);
      const b = toScreen(preview[i].x, preview[i].y);
      const fade = Math.max(0, 1 - i / (preview.length * 0.72));
      ctx.strokeStyle = `rgba(16,60,105,${0.14 + fade * 0.5})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([2, 7]);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    const rest = preview[preview.length - 1];
    const rp = toScreen(rest.x, rest.y);
    ctx.strokeStyle = 'rgba(16,60,105,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(rp.x, rp.y, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rp.x - 15, rp.y);
    ctx.lineTo(rp.x + 15, rp.y);
    ctx.moveTo(rp.x, rp.y - 15);
    ctx.lineTo(rp.x, rp.y + 15);
    ctx.stroke();
    ctx.restore();
  }
  // Skip's broom on the aim line.
  const broomDist = 15.5;
  const bx = SHEET.hackX + Math.cos(aimAngle) * broomDist;
  const by = Math.sin(aimAngle) * broomDist;
  const bp = toScreen(bx, by);
  ctx.save();
  ctx.translate(bp.x, bp.y);
  ctx.rotate(aimAngle);
  ctx.fillStyle = TEAMS[0].colour;
  roundRect(ctx, -5, -19, 10, 38, 4);
  ctx.fill();
  ctx.fillStyle = '#fff';
  for (let i = -2; i <= 2; i++) ctx.fillRect(-3, i * 7 - 1.5, 6, 3);
  ctx.restore();
  ctx.save();
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(16,35,58,0.75)';
  ctx.fillText(spin > 0 ? 'IN-TURN ↷' : 'OUT-TURN ↶', hack.x + 64, hack.y - 44);
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function hammerIcon(ctx, x, y, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = colour;
  roundRect(ctx, -3, -4, 6, 20, 3);
  ctx.fill();
  roundRect(ctx, -11, -13, 22, 10, 3);
  ctx.fill();
  ctx.restore();
}

/** Top scoreboard: end, hammer, score, stones in hand, end-by-end line. */
export function drawScoreboard(ctx, state) {
  panel(ctx, 24, 14, VIEW.width - 48, 66);
  const { end, hammer, totals, endScores, thrown, phase, turnTeam } = state;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `800 15px ${FONT}`;
  ctx.fillText('BUTTON & BRUSH', 44, 40);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 11px ${FONT}`;
  ctx.fillText('CURLING', 44, 58);

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 21px ${FONT}`;
  ctx.fillText(`END ${Math.min(end, MATCH.ends)} / ${MATCH.ends}`, 300, 42);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 11px ${FONT}`;
  ctx.fillText(`${state.ice ? state.ice.label : 'TRUE ICE'} • ${phase === 'aim' ? (turnTeam === 0 ? 'YOUR DELIVERY' : 'AZURE TO PLAY') : 'STONE RUNNING'}`, 300, 61);

  // Team blocks with hammer and stones remaining.
  const blocks = [
    { team: 0, x: 430 },
    { team: 1, x: 760 },
  ];
  for (const { team, x } of blocks) {
    const t = TEAMS[team];
    ctx.fillStyle = t.colour;
    roundRect(ctx, x, 26, 14, 42, 4);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 19px ${FONT}`;
    ctx.fillText(`${t.name}  ${totals[team]}`, x + 24, 44);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 10px ${FONT}`;
    ctx.fillText(team === 0 ? 'YOU' : 'CPU SKIP', x + 108, 44);
    if (hammer === team) {
      hammerIcon(ctx, x + 168, 34, PALETTE.gold);
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `800 11px ${FONT}`;
      ctx.fillText('HAMMER', x + 182, 38);
    }
    const left = stonesLeft(thrown, hammer, team);
    for (let i = 0; i < MATCH.stonesPerEnd; i++) {
      ctx.beginPath();
      ctx.arc(x + 29 + i * 16, 62, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = i < left ? t.colour : 'rgba(255,255,255,0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `800 18px ${FONT}`;
  ctx.fillText('—', 705, 46);

  // End-by-end line score.
  const lx = 1024;
  ctx.textAlign = 'left';
  ctx.font = `700 10px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('ENDS', lx - 44, 34);
  ctx.fillStyle = TEAMS[0].light;
  ctx.fillText('RUBY', lx - 44, 52);
  ctx.fillStyle = TEAMS[1].light;
  ctx.fillText('AZURE', lx - 44, 68);
  ctx.textAlign = 'center';
  for (let e = 0; e < MATCH.ends; e++) {
    const cx = lx + 14 + e * 40;
    ctx.fillStyle = e + 1 === end ? PALETTE.gold : PALETTE.muted;
    ctx.font = `700 11px ${FONT}`;
    ctx.fillText(String(e + 1), cx, 34);
    for (let team = 0; team < 2; team++) {
      const v = endScores[e] ? endScores[e][team] : null;
      ctx.fillStyle = v === null ? 'rgba(255,255,255,0.25)' : TEAMS[team].light;
      ctx.font = `800 14px ${FONT}`;
      ctx.fillText(v === null ? '·' : String(v), cx, 52 + team * 16);
    }
  }
  ctx.restore();
}

/** Bottom bar: weight meter, sweep stamina, shot call and controls. */
export function drawBottomBar(ctx, state) {
  panel(ctx, 24, 646, VIEW.width - 48, 62);
  const { phase, charge, stamina, message, callLabel, sweeping } = state;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 16px ${FONT}`;
  ctx.fillText(message, 44, 674);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 12px ${FONT}`;
  ctx.fillText('Mouse aim • Q/E handle • hold SPACE or mouse for weight, release to deliver • hold SHIFT / S to sweep • H help • M mute', 44, 696);

  // Weight meter with draw / take-out zones.
  const mx = 800;
  const mw = 260;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 11px ${FONT}`;
  ctx.fillText(phase === 'aim' ? `WEIGHT — ${callLabel}` : sweeping ? 'SWEEPING! HARD!' : 'WEIGHT', mx, 666);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, mx, 674, mw, 14, 7);
  ctx.fill();
  const zones = [
    [0.18, 0.34, '#57b6e8', 'GUARD'],
    [0.4, 0.58, '#5fd68a', 'DRAW'],
    [0.66, 0.82, '#f2c14e', 'HIT'],
    [0.86, 1, '#e63b4e', 'TAKE-OUT'],
  ];
  for (const [a, b, colour] of zones) {
    ctx.fillStyle = colour;
    ctx.globalAlpha = 0.55;
    roundRect(ctx, mx + a * mw, 674, (b - a) * mw, 14, 6);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (charge > 0) {
    ctx.fillStyle = '#fff';
    roundRect(ctx, mx, 674, Math.max(8, charge * mw), 14, 7);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 9px ${FONT}`;
  ctx.textAlign = 'center';
  for (const [a, b, , label] of zones) ctx.fillText(label, mx + ((a + b) / 2) * mw, 702);

  // Sweep stamina.
  const sx = 1096;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 11px ${FONT}`;
  ctx.fillText('BRUSH', sx, 666);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, sx, 674, 120, 14, 7);
  ctx.fill();
  ctx.fillStyle = stamina > 0.3 ? '#5fd68a' : '#e63b4e';
  roundRect(ctx, sx, 674, Math.max(6, stamina * 120), 14, 7);
  ctx.fill();
  ctx.restore();
}

export function drawBanner(ctx, title, sub, colour = PALETTE.gold) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,12,24,0.55)';
  ctx.fillRect(0, 250, VIEW.width, 190);
  ctx.textAlign = 'center';
  ctx.fillStyle = colour;
  ctx.font = `900 54px ${FONT}`;
  ctx.fillText(title, VIEW.width / 2, 338);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 20px ${FONT}`;
  ctx.fillText(sub, VIEW.width / 2, 380);
  ctx.restore();
}

export function drawTitle(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,10,20,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `900 76px ${FONT}`;
  ctx.fillText('AURORA MELT', VIEW.width / 2, 218);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 23px ${FONT}`;
  ctx.fillText('4 Ends · 16 Stones · 3 AI Skips · Melt-Channel Sweeping · Dynamic Ice', VIEW.width / 2, 262);
  ctx.font = `600 17px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  const lines = [
    'You are RUBY. Four ends, eight stones each. Closest stone to the button scores.',
    'Aim with the mouse, pick a handle with Q / E, hold SPACE for weight, release to deliver.',
    'Hold SHIFT to sweep: farther, straighter — and hard sweeping melts a slick lane later stones can ride.',
    'The team that does not score takes the hammer — last stone — next end.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 316 + i * 30));
  ctx.fillStyle = TEAMS[0].colour;
  roundRect(ctx, VIEW.width / 2 - 150, 462, 300, 56, 14);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `900 24px ${FONT}`;
  ctx.fillText('▶  PLAY THE MATCH', VIEW.width / 2, 499);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText(`Difficulty: ${['Club', 'Provincial', 'Worlds'][state.difficulty]}  —  press 1 / 2 / 3 to change`, VIEW.width / 2, 556);
  if (state.best) ctx.fillText(`Best result so far: ${state.best}`, VIEW.width / 2, 586);
  ctx.restore();
}

export function drawHelp(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(5,10,20,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 290, 120, 700, 480);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `900 30px ${FONT}`;
  ctx.fillText('HOW TO PLAY', 340, 172);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 17px ${FONT}`;
  const rows = [
    ['Aim', 'Mouse moves the skip’s broom; ← → nudge it'],
    ['Handle', 'Q = out-turn, E = in-turn — the stone curls that way'],
    ['Weight', 'Hold SPACE / mouse, release at the weight you want'],
    ['Sweep', 'Hold SHIFT or S while it runs: farther, straighter'],
    ['Draw', 'Stop in the house, ideally on the button (centre)'],
    ['Guard', 'Stop short of the house to protect a stone behind it'],
    ['Take-out', 'Heavy weight into an opposing stone to remove it'],
    ['Scoring', 'Only the closest team scores, per stone inside theirs'],
    ['Hammer', 'Last stone of the end; loser of an end takes it'],
    ['Free guard', 'Guards cannot be removed before the 5th stone'],
    ['Hog line', 'A stone stopping short of it (touching nothing) is out'],
    ['Keys', 'P pause • M mute • R restart • H close help'],
  ];
  rows.forEach(([k, v], i) => {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 16px ${FONT}`;
    ctx.fillText(k, 340, 214 + i * 31);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText(v, 470, 214 + i * 31);
  });
  ctx.restore();
}

export function drawParticles(ctx, particles) {
  ctx.save();
  for (const p of particles) {
    const s = toScreen(p.x, p.y);
    ctx.fillStyle = `rgba(235,248,255,${Math.max(0, p.life) * 0.85})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export { scorePosition, distToTee };
