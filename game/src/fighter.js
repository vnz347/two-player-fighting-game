// One fighter: position, velocity, health, meter and the state machine that
// drives every move. States: idle, walk, jump, attack, block, hit, ko, win.
// Attacks carry their own timing from config.MOVES; the fighter reports the
// attack box while its active window is open.
import { FIELD, FIGHTER, MOVES } from './config.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_ATTACK = 'attack';
export const STATE_BLOCK = 'block';
export const STATE_HIT = 'hit';
export const STATE_KO = 'ko';
export const STATE_WIN = 'win';

/** Seconds a fighter stays in hit-stun after taking a blow. */
const HIT_STUN = 0.28;
/** Seconds of dash: a quick burst with a short cooldown. */
const DASH_TIME = 0.16;
const DASH_SPEED = 950;
const DASH_COOLDOWN = 0.5;

export function createFighter(def, x, facing) {
  return {
    def,
    x, y: FIELD.groundY,
    vx: 0, vy: 0,
    width: FIGHTER.width, height: FIGHTER.height,
    facing, // 1 faces right, -1 faces left
    state: STATE_IDLE,
    health: FIGHTER.maxHealth,
    meter: 0,
    roundsWon: 0,
    // attack bookkeeping
    attackKind: null,
    attackTime: 0,
    attackHit: false,
    // timers
    hitTime: 0,
    dashTime: 0,
    dashCooldown: 0,
    onGround: true,
    walkPhase: 0,
    flash: 0,
    blocking: false,
    // special projectile bookkeeping (set by combat when the move fires)
    specialFired: false,
  };
}

/** Start an attack; returns false when the fighter cannot act right now. */
export function startAttack(f, kind) {
  if (f.state === STATE_KO || f.state === STATE_HIT || f.state === STATE_ATTACK) return false;
  if (kind === 'special' && f.meter < FIGHTER.specialCost) return false;
  if (kind === 'special') f.meter -= FIGHTER.specialCost;
  f.attackKind = kind;
  f.attackTime = 0;
  f.attackHit = false;
  f.specialFired = false;
  f.state = STATE_ATTACK;
  f.vx = 0;
  return true;
}

/** Apply damage (after block/chip rules in combat): returns the damage dealt. */
export function takeHit(f, damage, knockback, fromX, blocked) {
  if (f.state === STATE_KO) return 0;
  const dealt = blocked ? FIGHTER.blockChip : damage;
  f.health = Math.max(0, f.health - dealt);
  f.flash = 0.12;
  if (blocked) {
    f.vx = (f.x < fromX ? -1 : 1) * knockback * 0.3;
    if (f.health <= 0) {
      f.state = STATE_KO;
      f.vy = -320;
    }
    return dealt;
  }
  f.state = STATE_HIT;
  f.hitTime = HIT_STUN;
  f.vx = (f.x < fromX ? -1 : 1) * knockback;
  if (!f.onGround) f.vy = Math.min(f.vy, -140);
  if (f.health <= 0) {
    f.state = STATE_KO;
    f.vy = -420;
    f.vx = (f.x < fromX ? -1 : 1) * 260;
  }
  return dealt;
}

/** Gain meter, capped at the max. */
export function gainMeter(f, amount) {
  f.meter = Math.min(FIGHTER.maxMeter, f.meter + amount);
}

/**
 * Advance one fighter one fixed step. `input` is { left, right, block, jump,
 * punch, kick, special, dash } already resolved to this fighter's facing;
 * `foe` is the other fighter (for facing and separation); `events` collects
 * sound cues ('jump' | 'dash' | 'attack' | 'special') for the caller.
 */
export function stepFighter(f, input, foe, events) {
  if (f.flash > 0) f.flash -= 1 / 60;
  if (f.dashCooldown > 0) f.dashCooldown -= 1 / 60;

  // Face the foe while free to act.
  if (f.state !== STATE_KO && f.state !== STATE_ATTACK && f.state !== STATE_HIT) {
    f.facing = foe.x >= f.x ? 1 : -1;
  }

  if (f.state === STATE_KO) {
    // A KO'd fighter is launched, falls with gravity, then lies still.
    f.vy += FIGHTER.gravity * (1 / 60);
    f.y += f.vy * (1 / 60);
    if (f.y >= FIELD.groundY) {
      f.y = FIELD.groundY;
      f.vy = 0;
      f.onGround = true;
    }
    f.x += f.vx * (1 / 60);
    f.vx *= 0.9;
    return;
  }

  if (f.state === STATE_HIT) {
    f.hitTime -= 1 / 60;
    f.x += f.vx * (1 / 60);
    f.vx *= 0.86;
    if (f.hitTime <= 0) f.state = STATE_IDLE;
    keepInBounds(f, foe);
    return;
  }

  if (f.state === STATE_ATTACK) {
    const move = MOVES[f.attackKind];
    f.attackTime += 1 / 60;
    // A dive special falls fast once it starts.
    if (f.attackKind === 'special' && f.def.special.kind === 'dive') {
      f.vy += FIGHTER.gravity * 2.4 * (1 / 60);
      f.y += f.vy * (1 / 60);
      if (f.y >= FIELD.groundY) {
        f.y = FIELD.groundY;
        f.vy = 0;
        f.onGround = true;
      }
    }
    if (f.attackTime >= move.startup + move.active + move.recover) {
      f.state = STATE_IDLE;
      f.attackKind = null;
      f.onGround = f.y >= FIELD.groundY;
    }
    keepInBounds(f, foe);
    return;
  }

  // Free to act.
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  f.blocking = !!input.block && f.onGround;

  if (input.jump && f.onGround && !f.blocking) {
    f.vy = -FIGHTER.jumpSpeed * f.def.jump;
    f.onGround = false;
    f.state = STATE_JUMP;
    events.push('jump');
  } else if (input.dash !== 0 && f.dashCooldown <= 0 && f.onGround && !f.blocking) {
    f.dashTime = DASH_TIME;
    f.dashCooldown = DASH_COOLDOWN;
    f.vx = input.dash * DASH_SPEED;
    events.push('dash');
  }

  if (f.dashTime > 0) {
    f.dashTime -= 1 / 60;
    f.x += f.vx * (1 / 60);
  } else if (dir !== 0 && !f.blocking) {
    f.vx = dir * FIGHTER.walkSpeed * f.def.speed;
    f.x += f.vx * (1 / 60);
    f.walkPhase += (1 / 60) * 10;
    f.state = f.onGround ? STATE_WALK : STATE_JUMP;
  } else {
    f.vx = 0;
    f.state = f.blocking ? STATE_BLOCK : (f.onGround ? STATE_IDLE : STATE_JUMP);
  }

  // Gravity.
  if (!f.onGround) {
    f.vy += FIGHTER.gravity * (1 / 60);
    f.y += f.vy * (1 / 60);
    if (f.y >= FIELD.groundY) {
      f.y = FIELD.groundY;
      f.vy = 0;
      f.onGround = true;
      if (f.state === STATE_JUMP) f.state = STATE_IDLE;
    }
  }

  // Attacks (ground or air jab/kick; special any time).
  if (input.punch && startAttack(f, 'jab')) events.push('attack');
  else if (input.kick && startAttack(f, 'kick')) events.push('attack');
  else if (input.special && startAttack(f, 'special')) events.push('special');

  keepInBounds(f, foe);
}

/** Keep the fighter on the stage and out of the foe's body. */
function keepInBounds(f, foe) {
  const minX = 70;
  const maxX = FIELD.width - 70;
  f.x = Math.max(minX, Math.min(maxX, f.x));
  // Push apart when bodies overlap.
  const gap = (f.width + foe.width) / 2 - 14;
  const dx = foe.x - f.x;
  if (Math.abs(dx) < gap && Math.abs(f.y - foe.y) < f.height) {
    const push = (gap - Math.abs(dx)) / 2 + 0.5;
    const sign = dx >= 0 ? 1 : -1;
    f.x -= sign * push;
    foe.x += sign * push;
    f.x = Math.max(minX, Math.min(maxX, f.x));
    foe.x = Math.max(minX, Math.min(maxX, foe.x));
  }
}

/**
 * The attack box while the current attack is in its active window, or null.
 * Returned in world coordinates: { x, y, w, h, kind, damage, knockback }.
 */
export function attackBox(f) {
  if (f.state !== STATE_ATTACK || !f.attackKind) return null;
  const move = MOVES[f.attackKind];
  const def = f.def;
  if (f.attackTime < move.startup || f.attackTime > move.startup + move.active) return null;
  const range = move.range * def.range;
  const x = f.facing === 1 ? f.x + f.width / 2 - 8 : f.x - f.width / 2 + 8 - range;
  const y = f.attackKind === 'kick' ? f.y - 78 : f.y - 108;
  const h = f.attackKind === 'kick' ? 52 : 46;
  return {
    x, y, w: range, h,
    kind: f.attackKind,
    damage: Math.round(move.damage * def.power),
    knockback: move.knockback * def.power,
    hitstop: move.hitstop,
  };
}

/** The body box a hit is tested against. */
export function bodyBox(f) {
  const crouch = f.state === STATE_BLOCK ? 14 : 0;
  return {
    x: f.x - f.width / 2,
    y: f.y - f.height + crouch,
    w: f.width,
    h: f.height - crouch,
  };
}

/** True while the fighter is holding block and facing the attack. */
export function isBlocking(f, fromX) {
  return f.blocking && f.state === STATE_BLOCK && (fromX < f.x ? f.facing === -1 : f.facing === 1);
}
