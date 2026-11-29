// The screenshot scenes behind ?shot=title|select|fight|special|ko.
// Each one plays the real rules forward from a fresh match for a fixed
// number of steps, steered by the combat autopilot, so the frame is what a
// short game really looks like and the same seed always gives the same frame.
import { FIELD, FIGHTERS, STEP } from './config.js';
import { autopilotInput, createMatch, PHASE_FIGHT, PHASE_MATCH_END, PHASE_ROUND_END, stepMatch } from './combat.js';
import { SCREEN_FIGHT, SCREEN_SELECT, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 4;
const SPECIAL_SECONDS = 14;
const KO_LIMIT_SECONDS = 240;
const SAMPLE = STEP;

/**
 * Run the autopilot for `seconds` (or until `stop` returns true) and return
 * the match. `skill1`/`skill2` tune each pilot's aggression; the KO scene
 * makes player 1 passive so player 2 wins the round.
 */
function play(match, seconds, skill1, skill2, stop) {
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (stop && stop(match)) break;
    const inputs = [
      autopilotInput(match, 0, skill1),
      autopilotInput(match, 1, skill2),
    ];
    stepMatch(match, inputs);
  }
  return match;
}

/**
 * Stage the named scene and return { screen, match, sel } for the renderer.
 * `random` is the seeded generator from main.js.
 */
export function stageShot(name, random) {
  if (name === 'select') {
    return {
      screen: SCREEN_SELECT,
      match: null,
      sel: { p1: 0, p2: 2, p1Locked: true, p2Locked: false },
    };
  }
  if (name === 'title') {
    const match = createMatch(FIGHTERS[0], FIGHTERS[2], random);
    play(match, TITLE_SECONDS, 0.8, 0.8);
    return { screen: SCREEN_TITLE, match, sel: null };
  }
  if (name === 'special') {
    const match = createMatch(FIGHTERS[0], FIGHTERS[1], random);
    // Fight until P1's meter is full, then fire the special and freeze while
    // the fireball is still in flight (the foe is moved far away first, so
    // the projectile does not connect before the frame is taken). The special
    // is retried for up to 1.5 s: P1 may be mid-attack or in hit-stun when
    // the meter first fills, and a single short window can miss it.
    const specialInput = { left: false, right: false, block: false, jump: false, punch: false, kick: false, special: true, dash: 0 };
    play(match, SPECIAL_SECONDS, 0.9, 0.7, (m) => {
      if (m.phase === PHASE_FIGHT && m.fighters[0].meter >= 50) {
        m.fighters[1].x = FIELD.width - 130;
        m.fighters[1].y = FIELD.groundY;
        for (let attempt = 0; attempt < 90 && m.projectiles.length === 0; attempt += 1) {
          stepMatch(m, [specialInput, autopilotInput(m, 1, 0.1)]);
        }
        for (let i = 0; i < 6; i += 1) stepMatch(m, [autopilotInput(m, 0, 0.05), autopilotInput(m, 1, 0.05)]);
        return true;
      }
      return false;
    });
    return { screen: SCREEN_FIGHT, match, sel: null };
  }
  if (name === 'ko') {
    const match = createMatch(FIGHTERS[1], FIGHTERS[3], random);
    // P1 barely fights back, so P2 wins the round and the K.O. banner shows.
    play(match, KO_LIMIT_SECONDS, 0.08, 1.0, (m) => m.phase === PHASE_ROUND_END || m.phase === PHASE_MATCH_END);
    return { screen: SCREEN_FIGHT, match, sel: null };
  }
  // Default: 'fight' — a mid-bout frame with both fighters trading blows.
  // Freeze once about 35 damage has been dealt between them: both are still
  // standing, both health bars are visibly worn, and a hit has just landed.
  // (The autopilot attacks so relentlessly that a fixed 9 s runs past the KO.)
  const match = createMatch(FIGHTERS[0], FIGHTERS[3], random);
  play(match, 12, 0.85, 0.85, (m) => {
    if (m.phase !== PHASE_FIGHT) return false;
    const dealt = 200 - m.fighters[0].health - m.fighters[1].health;
    return dealt >= 35;
  });
  return { screen: SCREEN_FIGHT, match, sel: null };
}
