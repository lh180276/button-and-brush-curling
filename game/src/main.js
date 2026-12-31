// Button & Brush — a complete curling match against an AI skip.
// State machine: title -> aim / ai -> slide -> (next stone | end banner) ->
// match over. Physics, rules, AI, rendering, input and sound live in their
// own modules; this file only conducts them.
import { BEST_KEY, MATCH, SHEET, STEP, SWEEP, TEAMS, THROW, VIEW } from './config.js';
import { anyMoving, cloneStones, makeStone, speedOf, stepPhysics, traceLine } from './physics.js';
import { applyFreeGuardRule, applyHogRule, nextHammer, scorePosition, shotName, teamToThrow } from './rules.js';
import { aiSweepDecision, chooseShot } from './ai.js';
import { Input } from './input.js';
import { RinkAudio } from './audio.js';
import {
  drawAim, drawArena, drawBanner, drawBottomBar, drawBrushTrail, drawHelp,
  drawDelivery, drawMelt, drawParticles, drawScoreboard, drawSheet, drawStone, drawStoneRacks, drawSweepers, drawTitle, toWorld,
} from './render.js';
import { stageShot } from './shots.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const params = new URLSearchParams(location.search);
const rng = mulberry32(Number(params.get('seed')) || 20261228);

class Game {
  constructor() {
    this.audio = new RinkAudio();
    this.difficulty = 1;
    this.best = localStorage.getItem(BEST_KEY) || '';
    this.paused = false;
    this.showHelp = false;
    this.time = 0;
    this.resetMatch();
    this.phase = 'title';
  }

  resetMatch() {
    this.end = 1;
    this.hammer = rng() < 0.5 ? 0 : 1;
    this.totals = [0, 0];
    this.endScores = [];
    this.startEnd();
    this.message = this.hammer === 0
      ? 'You hold the hammer — last stone of the end'
      : 'Azure holds the hammer — steal the end if you can';
  }

  startEnd() {
    // Ice condition for the end: fast ice runs long, heavy ice curls more
    // and dies early. Both skips read the same sheet.
    const roll = rng();
    this.ice = roll < 0.3
      ? { label: 'FAST ICE', frictionScale: 0.93 }
      : roll > 0.72
        ? { label: 'HEAVY ICE', frictionScale: 1.08 }
        : { label: 'TRUE ICE', frictionScale: 1 };
    this.stones = [];
    this.thrown = 0;
    this.delivered = null;
    this.beforeShot = null;
    this.trail = [];
    this.melt = [];
    this.particles = [];
    this.aimAngle = 0;
    this.spin = 1;
    this.charge = 0;
    this.charging = false;
    this.sweeping = 0;
    this.stamina = 1;
    this.aiTimer = 0;
    this.aiPlan = null;
    this.banner = null;
    this.bannerTimer = 0;
    this.turnTeam = teamToThrow(0, this.hammer);
    this.phase = this.turnTeam === 0 ? 'aim' : 'ai';
  }

  get preview() {
    if (this.phase !== 'aim') return null;
    const speed = this.charging
      ? THROW.minSpeed + this.charge * (THROW.maxSpeed - THROW.minSpeed)
      : THROW.drawSpeed;
    return traceLine(this.aimAngle, speed, this.spin, 0, this.ice.frictionScale);
  }

  get callLabel() {
    const speed = this.charging
      ? THROW.minSpeed + this.charge * (THROW.maxSpeed - THROW.minSpeed)
      : THROW.drawSpeed;
    return shotName(this.aimAngle, speed, this.stones, 0);
  }

  deliver(team, angle, speed, spin, label) {
    this.beforeShot = cloneStones(this.stones);
    const stone = makeStone(team);
    stone.thrown = true;
    stone.vx = Math.cos(angle) * speed;
    stone.vy = Math.sin(angle) * speed;
    stone.spin = spin;
    this.stones.push(stone);
    this.delivered = stone;
    this.phase = 'slide';
    this.charge = 0;
    this.charging = false;
    this.message = `${TEAMS[team].name} plays ${label}…`;
    this.audio.release();
    this.audio.startLoops();
  }

  settleShot() {
    const deliveredId = this.delivered ? this.delivered.id : -1;
    const guardFired = applyFreeGuardRule(this.stones, this.beforeShot || [], deliveredId, this.thrown);
    const hogged = applyHogRule(this.stones, deliveredId);
    this.thrown += 1;
    this.delivered = null;
    this.sweeping = 0;
    if (this.thrown >= MATCH.stonesPerEnd * 2) {
      this.finishEnd();
      return;
    }
    this.turnTeam = teamToThrow(this.thrown, this.hammer);
    const standing = scorePosition(this.stones);
    const standingText = standing.team === -1
      ? 'House is empty'
      : `${TEAMS[standing.team].name} lying ${standing.points}`;
    if (guardFired) this.message = `Free-guard rule! Guard restored, stone removed. ${standingText}.`;
    else if (hogged) this.message = `Hogged — short of the hog line, stone removed. ${standingText}.`;
    else this.message = `${standingText}. ${this.turnTeam === 0 ? 'Your delivery' : 'Azure to play'} — stone ${this.thrown + 1} of 16`;
    this.phase = this.turnTeam === 0 ? 'aim' : 'ai';
    this.aiTimer = 0;
    this.aiPlan = null;
  }

  finishEnd() {
    const result = scorePosition(this.stones);
    const row = [0, 0];
    if (result.team !== -1) {
      row[result.team] = result.points;
      this.totals[result.team] += result.points;
    }
    this.endScores.push(row);
    const lastEnd = this.end >= MATCH.ends;
    if (lastEnd && this.totals[0] === this.totals[1]) {
      // Tied after four: one extra end, hammer to the team that did not
      // score last — curling never leaves a match drawn.
      this.banner = { title: 'TIED MATCH', sub: 'One extra end decides it — hammer passes to the team that did not score' };
    } else if (lastEnd) {
      const winner = this.totals[0] > this.totals[1] ? 0 : 1;
      this.banner = {
        title: winner === 0 ? '🏆 RUBY WINS THE MATCH' : 'AZURE WINS THE MATCH',
        sub: `Final score RUBY ${this.totals[0]} — ${this.totals[1]} AZURE • press R or click to play again`,
      };
      const record = `RUBY ${this.totals[0]}–${this.totals[1]} AZURE (${['Club', 'Provincial', 'Worlds'][this.difficulty]})`;
      if (winner === 0) {
        this.best = record;
        try { localStorage.setItem(BEST_KEY, record); } catch { /* private mode */ }
      }
    } else if (result.team === -1) {
      this.banner = {
        title: 'BLANK END',
        sub: `No score — ${TEAMS[this.hammer].name} keeps the hammer • RUBY ${this.totals[0]} — ${this.totals[1]} AZURE`,
      };
    } else {
      this.banner = {
        title: `${TEAMS[result.team].name} SCORES ${result.points}`,
        sub: `End ${this.end} of ${MATCH.ends} complete • RUBY ${this.totals[0]} — ${this.totals[1]} AZURE • hammer to ${TEAMS[1 - result.team].name}`,
      };
    }
    this.audio.crowd(result.team === 0);
    this.phase = 'banner';
    this.bannerTimer = lastEnd && this.totals[0] !== this.totals[1] ? 999 : 3.4;
    this.pendingHammer = nextHammer(result.team, this.hammer);
    this.pendingEnd = this.end + 1;
    this.message = 'End complete — counting stones starred';
  }

  advanceAfterBanner() {
    if (this.end >= MATCH.ends && this.totals[0] !== this.totals[1]) {
      this.phase = 'over';
      return;
    }
    this.end = this.pendingEnd;
    this.hammer = this.pendingHammer;
    this.startEnd();
    this.message = `End ${this.end} — ${TEAMS[this.hammer].name} holds the hammer • ${this.ice.label.toLowerCase()}`;
  }

  update(dt, input) {
    this.time += dt;
    for (const p of this.trail) p.life -= dt / 2.6;
    this.trail = this.trail.filter((p) => p.life > 0);
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt * 1.6;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    this.stamina = Math.min(1, this.stamina + SWEEP.staminaRegen * dt * (this.sweeping > 0 ? 0.25 : 1));

    if (input.pressed.has('m')) this.message = this.audio.toggleMute() ? 'Sound off' : 'Sound on';
    if (input.pressed.has('h')) this.showHelp = !this.showHelp;
    if (input.pressed.has('p') && this.phase !== 'title') this.paused = !this.paused;
    if (this.paused || this.showHelp) return;

    if (this.phase === 'title') {
      if (input.pressed.has('1')) this.difficulty = 0;
      if (input.pressed.has('2')) this.difficulty = 1;
      if (input.pressed.has('3')) this.difficulty = 2;
      if (input.pressed.has(' ') || input.pressed.has('enter') || input.mousePressed) {
        this.audio.ensure();
        this.audio.uiClick();
        this.resetMatch();
      }
      return;
    }
    if (input.pressed.has('r')) {
      this.resetMatch();
      return;
    }
    if (this.phase === 'over') {
      if (input.mousePressed || input.pressed.has(' ')) this.resetMatch();
      return;
    }
    if (this.phase === 'banner') {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0 || input.mousePressed || input.pressed.has(' ')) this.advanceAfterBanner();
      return;
    }

    if (this.phase === 'aim') {
      const world = toWorld(input.mouse.x, input.mouse.y);
      const mouseAngle = Math.atan2(world.y, 15.5);
      if (Math.abs(mouseAngle) < 0.4) this.aimAngle = mouseAngle;
      if (input.keys.has('arrowleft')) this.aimAngle -= 0.14 * dt;
      if (input.keys.has('arrowright')) this.aimAngle += 0.14 * dt;
      this.aimAngle = Math.max(-THROW.aimMaxAngle, Math.min(THROW.aimMaxAngle, this.aimAngle));
      if (input.pressed.has('q')) this.spin = -1;
      if (input.pressed.has('e')) this.spin = 1;
      if (input.charging) {
        if (!this.charging) {
          this.charging = true;
          this.charge = 0;
          this.audio.ensure();
        }
        this.charge = Math.min(1, this.charge + dt / THROW.chargeSeconds);
      } else if (this.charging) {
        const speed = THROW.minSpeed + this.charge * (THROW.maxSpeed - THROW.minSpeed);
        this.deliver(0, this.aimAngle, speed, this.spin, this.callLabel.toLowerCase());
      }
      return;
    }

    if (this.phase === 'ai') {
      this.aiTimer += dt;
      if (!this.aiPlan) {
        this.aiPlan = chooseShot(this.stones, 1, this.difficulty, this.thrown, rng, this.ice.frictionScale);
        this.message = `Azure skip calls: ${this.aiPlan.label}`;
      }
      if (this.aiTimer > 1.05) {
        const plan = this.aiPlan;
        this.aiPlan = null;
        this.deliver(1, plan.angle, plan.speed, plan.spin, plan.label.toLowerCase());
      }
      return;
    }

    if (this.phase === 'slide') {
      const stone = this.delivered;
      let sweep = 0;
      if (stone && stone.alive) {
        if (stone.team === 0 && input.sweeping && this.stamina > 0.02) {
          sweep = 1;
          this.stamina = Math.max(0, this.stamina - SWEEP.staminaDrain * dt);
        } else if (stone.team === 1) {
          sweep = aiSweepDecision(stone, 0);
        }
      }
      this.sweeping = sweep;
      const steps = Math.max(1, Math.round(dt / STEP));
      for (let i = 0; i < steps; i++) {
        const events = stepPhysics(this.stones, STEP, stone ? stone.id : -1, sweep, this.ice.frictionScale, this.melt);
        for (const ev of events) {
          this.audio.clack(ev.strength);
          for (let k = 0; k < 10; k++) {
            const a = rng() * Math.PI * 2;
            this.particles.push({
              x: ev.x, y: ev.y,
              vx: Math.cos(a) * (0.4 + rng()), vy: Math.sin(a) * (0.4 + rng()),
              r: 1.5 + rng() * 2.5, life: 0.7,
            });
          }
        }
      }
      if (stone && stone.alive && sweep > 0.05 && speedOf(stone) > 0.3) {
        this.trail.push({ x: stone.x + 0.45, y: stone.y, life: 1 });
        const lastMelt = this.melt[this.melt.length - 1];
        if (!lastMelt || Math.hypot(stone.x - lastMelt.x, stone.y - lastMelt.y) > 0.32) {
          this.melt.push({ x: stone.x + 0.45, y: stone.y });
          if (this.melt.length > 260) this.melt.shift();
        }
        if (this.trail.length > 220) this.trail.shift();
        if (stone.team === 0) this.message = 'SWEEP! You are melting a slick lane for later stones…';
      }
      this.audio.updateLoops(stone && stone.alive ? speedOf(stone) : 0, sweep);
      if (!anyMoving(this.stones)) {
        this.audio.updateLoops(0, 0);
        this.settleShot();
      }
    }
  }

  draw(ctx) {
    drawArena(ctx, this.time);
    drawSheet(ctx);
    drawStoneRacks(ctx, this);
    drawBrushTrail(ctx, this.trail);
    drawMelt(ctx, this.melt);
    if (this.phase === 'aim') {
      drawAim(ctx, this);
      drawDelivery(ctx, 0, this.spin);
    }
    const standing = scorePosition(this.stones);
    const sorted = [...this.stones].filter((s) => s.alive).sort((a, b) => a.y - b.y);
    for (const s of sorted) {
      drawStone(ctx, s, {
        shot: s.id === standing.shotStoneId,
        counting: this.phase === 'banner' && standing.counting.includes(s.id),
      });
    }
    if (this.phase === 'slide' && this.delivered) {
      drawSweepers(ctx, this.delivered, this.sweeping, this.time, this.delivered.team);
    }
    drawParticles(ctx, this.particles);
    drawScoreboard(ctx, this);
    drawBottomBar(ctx, this);
    if (this.phase === 'banner' && this.banner) drawBanner(ctx, this.banner.title, this.banner.sub);
    if (this.phase === 'title') drawTitle(ctx, this);
    if (this.paused) drawBanner(ctx, 'PAUSED', 'Press P to resume');
    if (this.showHelp) drawHelp(ctx);
    const status = document.getElementById('status');
    if (status) status.textContent = this.message;
  }
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas, VIEW);
const game = new Game();

const shot = params.get('shot');
if (shot) {
  stageShot(shot, game);
  game.time = 4.2; // a lively crowd, frozen for the frame
}

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = Math.round(VIEW.width * scale * (window.devicePixelRatio || 1));
  canvas.height = Math.round(VIEW.height * scale * (window.devicePixelRatio || 1));
  canvas.style.width = `${Math.round(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.round(VIEW.height * scale)}px`;
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) game.update(dt, input);
  ctx.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
  game.draw(ctx);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
