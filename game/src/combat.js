// The match: two fighters, rounds, the timer, projectiles and particles.
// Owns hit resolution (attack boxes vs body boxes, block, meter gain),
// round flow (intro -> fight -> round end -> next round / match end) and the
// simple autopilot the screenshot scenes and a demo use.
import { FIELD, FIGHTER, MOVES, ROUND_SECONDS, ROUNDS_TO_WIN, STEP } from './config.js';
import { attackBox, bodyBox, createFighter, gainMeter, isBlocking, stepFighter, takeHit } from './fighter.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const INTRO_TIME = 1.6;
const ROUND_END_TIME = 2.4;
const MATCH_END_TIME = 4.0;

export function createMatch(def1, def2, random) {
  const match = {
    random,
    phase: PHASE_INTRO,
    phaseTime: 0,
    timer: ROUND_SECONDS,
    round: 1,
    winner: null, // fighter index (0/1) that won the match, or null
    roundWinner: -1,
    hitstop: 0,
    shake: 0,
    slowmo: 0,
    fighters: [
      createFighter(def1, FIELD.width / 2 - 260, 1),
      createFighter(def2, FIELD.width / 2 + 260, -1),
    ],
    projectiles: [],
    particles: [],
    sparks: [],
    embers: [],
    events: [], // sound cues for the caller: 'punch' | 'kick' | 'block' | 'special' | 'ko' | 'round' | 'jump' | 'dash'
    announced: false,
  };
  for (let i = 0; i < 26; i += 1) {
    match.embers.push({
      x: random() * FIELD.width, y: random() * FIELD.height,
      s: 1 + random() * 2.5, v: 12 + random() * 26, drift: (random() - 0.5) * 18,
      a: 0.25 + random() * 0.5,
    });
  }
  return match;
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function spawnSparks(match, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const ang = match.random() * Math.PI * 2;
    const v = speed * (0.4 + match.random() * 0.8);
    match.sparks.push({
      x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - 60,
      life: 0.35 + match.random() * 0.25, max: 0.6, color,
      size: 2 + match.random() * 4,
    });
  }
}

function spawnProjectile(match, owner, kind) {
  const f = match.fighters[owner];
  const def = f.def.special;
  const y = kind === 'shockwave' ? FIELD.groundY - 26 : f.y - 96;
  match.projectiles.push({
    owner, kind, def,
    x: f.x + f.facing * (f.width / 2 + 20),
    y,
    vx: f.facing * def.speed,
    w: def.size * 1.6, h: def.size,
    damage: Math.round(def.damage * f.def.power),
    life: 1.6,
    hit: false,
  });
}

function resolveAttack(match, attackerIdx) {
  const attacker = match.fighters[attackerIdx];
  const defender = match.fighters[1 - attackerIdx];
  if (attacker.attackHit) return;
  const box = attackBox(attacker);
  if (!box) return;
  // A dive special hits on landing instead of through the box: handled in step.
  if (attacker.attackKind === 'special' && attacker.def.special.kind === 'dive') return;
  const body = bodyBox(defender);
  if (!boxesOverlap(box, body)) return;
  attacker.attackHit = true;
  const blocked = isBlocking(defender, attacker.x);
  const dealt = takeHit(defender, box.damage, box.knockback, attacker.x, blocked);
  gainMeter(attacker, MOVES[attacker.attackKind].meter);
  gainMeter(defender, blocked ? 4 : 6);
  match.hitstop = Math.max(match.hitstop, box.hitstop);
  match.shake = Math.max(match.shake, blocked ? 3 : 7);
  const hx = defender.x - defender.facing * 20;
  const hy = defender.y - 90;
  spawnSparks(match, hx, hy, blocked ? '#9fd8ff' : '#ffe9a8', blocked ? 6 : 12, blocked ? 160 : 320);
  match.events.push(blocked ? 'block' : (attacker.attackKind === 'kick' ? 'kick' : 'punch'));
  if (defender.health <= 0) endRound(match, attackerIdx);
}

function resolveProjectiles(match) {
  for (const p of match.projectiles) {
    if (p.hit) continue;
    p.x += p.vx * STEP;
    p.life -= STEP;
    const foe = match.fighters[1 - p.owner];
    const body = bodyBox(foe);
    const box = { x: p.x - p.w / 2, y: p.y - p.h / 2, w: p.w, h: p.h };
    if (boxesOverlap(box, body)) {
      p.hit = true;
      const blocked = isBlocking(foe, p.x - p.vx);
      takeHit(foe, p.damage, 260, p.x - p.vx, blocked);
      gainMeter(match.fighters[p.owner], 8);
      gainMeter(foe, 5);
      spawnSparks(match, p.x, p.y, '#ffd23c', 14, 340);
      match.hitstop = Math.max(match.hitstop, 0.07);
      match.shake = Math.max(match.shake, 6);
      match.events.push(blocked ? 'block' : 'hit');
      if (foe.health <= 0) endRound(match, p.owner);
    }
    if (p.life <= 0 || p.x < -60 || p.x > FIELD.width + 60) p.hit = true;
  }
  match.projectiles = match.projectiles.filter((p) => !p.hit);
}

function resolveDive(match, idx) {
  const f = match.fighters[idx];
  if (f.attackKind !== 'special' || f.def.special.kind !== 'dive') return;
  if (f.specialFired || !f.onGround || f.attackTime < 0.05) return;
  // The dive lands when the fighter touches the ground mid-attack.
  if (f.attackTime > 0.1 && f.y >= FIELD.groundY - 1) {
    f.specialFired = true;
    const foe = match.fighters[1 - idx];
    const dx = Math.abs(foe.x - f.x);
    match.shake = Math.max(match.shake, 10);
    spawnSparks(match, f.x, FIELD.groundY - 10, '#bfe9ff', 18, 380);
    if (dx < 150 && Math.abs(foe.y - FIELD.groundY) < 120) {
      const blocked = isBlocking(foe, f.x);
      takeHit(foe, Math.round(f.def.special.damage * f.def.power), 340, f.x, blocked);
      gainMeter(f, 8);
      match.events.push(blocked ? 'block' : 'hit');
      if (foe.health <= 0) endRound(match, idx);
    }
  }
}

function endRound(match, winnerIdx) {
  if (match.phase !== PHASE_FIGHT) return;
  match.phase = PHASE_ROUND_END;
  match.phaseTime = 0;
  match.roundWinner = winnerIdx;
  match.fighters[winnerIdx].roundsWon += 1;
  match.fighters[winnerIdx].state = 'win';
  match.slowmo = 0.5;
  match.events.push('ko');
}

function endMatch(match) {
  match.phase = PHASE_MATCH_END;
  match.phaseTime = 0;
  match.winner = match.roundWinner;
  match.events.push('round');
}

function nextRound(match) {
  match.round += 1;
  match.timer = ROUND_SECONDS;
  match.phase = PHASE_INTRO;
  match.phaseTime = 0;
  match.roundWinner = -1;
  match.projectiles = [];
  match.sparks = [];
  for (let i = 0; i < match.fighters.length; i += 1) {
    const f = match.fighters[i];
    f.health = FIGHTER.maxHealth;
    f.meter = Math.min(f.meter, FIGHTER.maxMeter);
    f.state = 'idle';
    f.x = FIELD.width / 2 + (i === 0 ? -260 : 260);
    f.y = FIELD.groundY;
    f.vx = 0; f.vy = 0;
    f.facing = i === 0 ? 1 : -1;
    f.attackKind = null;
    f.onGround = true;
  }
  match.announced = false;
}

/** Advance the match one fixed step. `inputs` is [p1Input, p2Input] (see input.js). */
export function stepMatch(match, inputs) {
  const dt = STEP;
  if (match.hitstop > 0) {
    match.hitstop -= dt;
    return;
  }
  const scale = match.slowmo > 0 ? 0.35 : 1;
  match.slowmo = Math.max(0, match.slowmo - dt);
  match.shake = Math.max(0, match.shake - dt * 26);
  match.phaseTime += dt * scale;

  // Ambient embers always drift.
  for (const e of match.embers) {
    e.y -= e.v * dt;
    e.x += e.drift * dt + Math.sin(e.y * 0.02) * 0.3;
    if (e.y < -8) { e.y = FIELD.height + 8; e.x = match.random() * FIELD.width; }
  }
  for (const s of match.sparks) {
    s.life -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 500 * dt;
  }
  match.sparks = match.sparks.filter((s) => s.life > 0);

  if (match.phase === PHASE_INTRO) {
    if (match.phaseTime >= 0.4 && !match.announced) {
      match.announced = true;
      match.events.push('round');
    }
    if (match.phaseTime >= INTRO_TIME) {
      match.phase = PHASE_FIGHT;
      match.phaseTime = 0;
    }
    return;
  }

  if (match.phase === PHASE_ROUND_END) {
    // The loser lies still; the winner celebrates.
    for (const f of match.fighters) {
      if (f.state === 'ko') stepFighter(f, {}, match.fighters[1 - match.fighters.indexOf(f)], match.events);
    }
    if (match.phaseTime >= ROUND_END_TIME) {
      if (match.fighters[match.roundWinner].roundsWon >= ROUNDS_TO_WIN) endMatch(match);
      else nextRound(match);
    }
    return;
  }

  if (match.phase === PHASE_MATCH_END) return;

  // PHASE_FIGHT
  match.timer -= dt * scale;
  if (match.timer <= 0) {
    match.timer = 0;
    const [a, b] = match.fighters;
    const winner = a.health === b.health ? (a.x < b.x ? 0 : 1) : (a.health > b.health ? 0 : 1);
    // A timeout still ends the round: the loser takes a fall.
    takeHit(match.fighters[1 - winner], 999, 0, match.fighters[winner].x, false);
    endRound(match, winner);
    return;
  }

  for (let i = 0; i < 2; i += 1) {
    const f = match.fighters[i];
    const foe = match.fighters[1 - i];
    const before = f.state;
    stepFighter(f, inputs[i], foe, match.events);
    // A special that just started fires its projectile / dive.
    if (before !== 'attack' && f.state === 'attack' && f.attackKind === 'special' && !f.specialFired) {
      const kind = f.def.special.kind;
      if (kind === 'projectile' || kind === 'shockwave') {
        spawnProjectile(match, i, kind);
        f.specialFired = true;
        match.events.push('special');
      } else if (kind === 'dive') {
        // Launch upward, then crash down.
        f.vy = -FIGHTER.jumpSpeed * 0.9;
        f.onGround = false;
        f.specialFired = false; // fires on landing
        match.events.push('special');
      }
    }
    resolveDive(match, i);
  }
  resolveAttack(match, 0);
  resolveAttack(match, 1);
  resolveProjectiles(match);
}

/**
 * A simple autopilot for screenshot scenes and the demo: walk toward the foe,
 * attack in range, jump sometimes, block sometimes, use the special when the
 * meter is full. `skill` 0..1 scales aggression.
 */
export function autopilotInput(match, idx, skill) {
  const me = match.fighters[idx];
  const foe = match.fighters[1 - idx];
  const r = match.random;
  const dist = Math.abs(foe.x - me.x);
  const toward = foe.x > me.x;
  const input = {
    left: false, right: false, block: false, jump: false,
    punch: false, kick: false, special: false, dash: 0,
  };
  if (me.state === 'ko' || me.state === 'hit') return input;
  if (dist > 130) {
    input.left = !toward;
    input.right = toward;
    if (r() < 0.02 * skill) input.dash = toward ? 1 : -1;
    if (r() < 0.01 * skill) input.jump = true;
  } else if (dist > 90) {
    if (r() < 0.25 * skill) input.kick = true;
    else if (r() < 0.3 * skill) { input.left = !toward; input.right = toward; }
  } else {
    const roll = r();
    if (roll < 0.3 * skill) input.punch = true;
    else if (roll < 0.45 * skill) input.kick = true;
    else if (roll < 0.5 * skill) input.block = true;
    else if (roll < 0.55 * skill) input.jump = true;
  }
  if (me.meter >= FIGHTER.specialCost && r() < 0.5 * skill && dist < 420) input.special = true;
  if (foe.state === 'attack' && r() < 0.35) input.block = true;
  return input;
}
