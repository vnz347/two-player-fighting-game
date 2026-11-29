// Every tuning number, colour and fighter definition in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Round length in seconds; a round ends on KO or when the timer hits zero. */
export const ROUND_SECONDS = 60;
/** Rounds a fighter must win to take the match (best of 3). */
export const ROUNDS_TO_WIN = 2;

export const FIGHTER = {
  width: 64,
  height: 132,
  walkSpeed: 300,
  jumpSpeed: 780,
  gravity: 2100,
  maxHealth: 100,
  maxMeter: 100,
  specialCost: 50,
  blockChip: 2,
};

/** Move table. range is the reach in front of the fighter, in pixels. */
export const MOVES = {
  jab: { damage: 6, range: 78, startup: 0.06, active: 0.08, recover: 0.14, knockback: 90, hitstop: 0.05, meter: 7 },
  kick: { damage: 11, range: 118, startup: 0.12, active: 0.1, recover: 0.24, knockback: 220, hitstop: 0.08, meter: 10 },
  special: { damage: 16, range: 0, startup: 0.18, active: 0.1, recover: 0.34, knockback: 320, hitstop: 0.1, meter: 0 },
};

export const PALETTE = {
  backdrop: '#14101f',
  skyTop: '#2b1e4d',
  skyMid: '#7a2e4d',
  skyLow: '#e8724a',
  sun: '#ffd27a',
  mountainFar: '#4a2b5e',
  mountainNear: '#33204a',
  ground: '#241a33',
  groundTop: '#3a2b52',
  platform: '#4b3566',
  panel: '#1d1530',
  panelEdge: '#6b4fa3',
  text: '#f5eedd',
  muted: '#b9a8d6',
  p1: '#ff5a3c',
  p2: '#3ca8ff',
  health: '#58d654',
  healthLow: '#ff5340',
  meter: '#ffd23c',
  spark: '#ffe9a8',
  accent: '#ffd23c',
};

/** Four original fighters. speed/power/range are multipliers on the base moves. */
export const FIGHTERS = [
  {
    id: 'ember',
    name: 'EMBER',
    title: 'Fox Spirit of Flame',
    color: '#ff7a2f',
    dark: '#c23d12',
    accent: '#ffd23c',
    speed: 1.18, power: 0.95, range: 0.95, jump: 1.05,
    special: { name: 'Fireball', kind: 'projectile', speed: 620, damage: 16, size: 26 },
    blurb: 'Fast claws, quicker feet. Her fireball keeps foes honest.',
  },
  {
    id: 'boulder',
    name: 'BOULDER',
    title: 'Stone Golem of the Ridge',
    color: '#9aa3b2',
    dark: '#5d6675',
    accent: '#7ee0a3',
    speed: 0.78, power: 1.45, range: 1.15, jump: 0.82,
    special: { name: 'Rockquake', kind: 'shockwave', speed: 430, damage: 18, size: 34 },
    blurb: 'Slow, heavy, unstoppable. His quake rolls along the ground.',
  },
  {
    id: 'zephyr',
    name: 'ZEPHYR',
    title: 'Storm Hawk of the Gale',
    color: '#4fc3f7',
    dark: '#1d6fb8',
    accent: '#e8f7ff',
    speed: 1.08, power: 0.9, range: 1.0, jump: 1.3,
    special: { name: 'Cyclone Dive', kind: 'dive', speed: 0, damage: 20, size: 40 },
    blurb: 'Highest jumper in the arena. Her dive crashes down from above.',
  },
  {
    id: 'volt',
    name: 'VOLT',
    title: 'Spark Eel of the Deep',
    color: '#b388ff',
    dark: '#6a3fd4',
    accent: '#ffe14d',
    speed: 1.0, power: 1.1, range: 1.25, jump: 1.0,
    special: { name: 'Chain Bolt', kind: 'projectile', speed: 880, damage: 14, size: 20 },
    blurb: 'Long reach and a lightning bolt faster than the eye.',
  },
];

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the match record is kept between visits (this browser only). */
export const RECORD_KEY = 'ember-clash.record';
