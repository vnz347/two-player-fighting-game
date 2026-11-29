// Boot and the one loop: input is read every frame, the match advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title (with a demo bout behind it), character select, fight and pause.
// ?seed=N fixes the demo and shot scenes. ?shot=title|select|fight|special|ko
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { FIGHTERS, RECORD_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { autopilotInput, createMatch, PHASE_FIGHT, PHASE_MATCH_END, stepMatch } from './combat.js';
import { createRenderer, SCREEN_FIGHT, SCREEN_PAUSED, SCREEN_SELECT, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const audio = createAudio();
const input = createInput(canvas);
const renderer = createRenderer(canvas);

let screen = SCREEN_TITLE;
let match = createMatch(FIGHTERS[0], FIGHTERS[2], random);
let sel = { p1: 0, p2: 2, p1Locked: false, p2Locked: false };
let record = readRecord();
let muted = false;
let restartQueued = false;
let matchCounted = false;

window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyR' && !event.repeat) restartQueued = true;
  audio.unlock();
});
canvas.addEventListener('pointerdown', () => audio.unlock());

function readRecord() {
  try {
    const raw = window.localStorage.getItem(RECORD_KEY);
    if (!raw) return { p1Wins: 0, p2Wins: 0, matches: 0 };
    const parsed = JSON.parse(raw);
    return { p1Wins: parsed.p1Wins | 0, p2Wins: parsed.p2Wins | 0, matches: parsed.matches | 0 };
  } catch {
    return { p1Wins: 0, p2Wins: 0, matches: 0 };
  }
}

function saveRecord() {
  try {
    window.localStorage.setItem(RECORD_KEY, JSON.stringify(record));
  } catch {
    // Storage can be off (private windows): the record then lasts this visit only.
  }
}

function announce(message) {
  status.textContent = message;
}

/** Drain the match's sound cues into the synth. */
function playCues() {
  for (const cue of match.events) {
    if (cue === 'punch') audio.punch();
    else if (cue === 'kick') audio.kick();
    else if (cue === 'block') audio.block();
    else if (cue === 'special') audio.special();
    else if (cue === 'ko') audio.ko();
    else if (cue === 'round') audio.round();
    else if (cue === 'jump') audio.jump();
    else if (cue === 'dash') audio.dash();
    else if (cue === 'hit') audio.hit();
  }
  match.events.length = 0;
}

function startFight() {
  match = createMatch(FIGHTERS[sel.p1], FIGHTERS[sel.p2], random);
  matchCounted = false;
  screen = SCREEN_FIGHT;
  audio.startMusic();
  announce(`${FIGHTERS[sel.p1].name} versus ${FIGHTERS[sel.p2].name}. Round 1. Fight!`);
}

function toSelect() {
  sel = { p1: 0, p2: 2, p1Locked: false, p2Locked: false };
  screen = SCREEN_SELECT;
  audio.stopMusic();
  announce('Choose your fighter.');
}

function toTitle() {
  match = createMatch(FIGHTERS[0], FIGHTERS[2], random);
  screen = SCREEN_TITLE;
  audio.stopMusic();
  announce('Ember Clash. Press Space or click to start.');
}

function runShot(name) {
  const scene = stageShot(name, random);
  screen = scene.screen;
  if (scene.match) match = scene.match;
  if (scene.sel) sel = scene.sel;
  let painted = 0;
  function paint() {
    renderer.draw({ screen, match, sel, record, muted, t: performance.now() / 1000 });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      window.__shotReady = true;
      if (window.__game) window.__game.shotReady = true;
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();
  let prevP1 = { left: false, right: false, punch: false };
  let prevP2 = { left: false, right: false, punch: false };

  function handleTitle() {
    const actions = input.takeActions();
    const pointer = input.takePointer();
    if (actions & ACTION_CONFIRM || pointer.pressed) {
      audio.confirm();
      toSelect();
      return;
    }
    // The demo bout plays itself behind the title; a finished one restarts.
    stepMatch(match, [autopilotInput(match, 0, 0.7), autopilotInput(match, 1, 0.7)]);
    match.events.length = 0;
    if (match.phase === PHASE_MATCH_END && match.phaseTime > 1.2) {
      match = createMatch(FIGHTERS[Math.floor(random() * FIGHTERS.length)], FIGHTERS[Math.floor(random() * FIGHTERS.length)], random);
    }
  }

  function handleSelect() {
    const actions = input.takeActions();
    const p1 = input.takePlayer(1);
    const p2 = input.takePlayer(2);
    const taps1 = input.takeTaps(1);
    const taps2 = input.takeTaps(2);
    const pointer = input.takePointer();
    if (!sel.p1Locked) {
      if (taps1.left) { sel.p1 = (sel.p1 + FIGHTERS.length - 1) % FIGHTERS.length; audio.select(); }
      if (taps1.right) { sel.p1 = (sel.p1 + 1) % FIGHTERS.length; audio.select(); }
      if (p1.punch && !prevP1.punch) { sel.p1Locked = true; audio.confirm(); }
    }
    if (!sel.p2Locked) {
      if (taps2.left) { sel.p2 = (sel.p2 + FIGHTERS.length - 1) % FIGHTERS.length; audio.select(); }
      if (taps2.right) { sel.p2 = (sel.p2 + 1) % FIGHTERS.length; audio.select(); }
      if (p2.punch && !prevP2.punch) { sel.p2Locked = true; audio.confirm(); }
    }
    prevP1 = { left: p1.left, right: p1.right, punch: p1.punch };
    prevP2 = { left: p2.left, right: p2.right, punch: p2.punch };
    if (pointer.pressed) {
      const cards = renderer.selectCards();
      for (const card of cards) {
        if (pointer.x >= card.x && pointer.x <= card.x + card.w && pointer.y >= card.y && pointer.y <= card.y + card.h) {
          if (!sel.p1Locked) { sel.p1 = card.index; sel.p1Locked = true; audio.confirm(); }
          else if (!sel.p2Locked) { sel.p2 = card.index; sel.p2Locked = true; audio.confirm(); }
          break;
        }
      }
    }
    if ((actions & ACTION_CONFIRM) && sel.p1Locked && sel.p2Locked) {
      audio.confirm();
      startFight();
    }
  }

  function handleFight() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (restartQueued && match.phase !== PHASE_MATCH_END) {
      restartQueued = false;
      startFight();
      return;
    }
    if (match.phase === PHASE_MATCH_END) {
      if (!matchCounted) {
        matchCounted = true;
        record.matches += 1;
        if (match.winner === 0) record.p1Wins += 1;
        else record.p2Wins += 1;
        saveRecord();
        announce(`${match.fighters[match.winner].def.name} wins the match!`);
      }
      if (actions & ACTION_CONFIRM) {
        audio.confirm();
        startFight();
      } else if (restartQueued) {
        restartQueued = false;
        toSelect();
      }
      return;
    }
    stepMatch(match, [input.takePlayer(1), input.takePlayer(2)]);
    playCues();
  }

  function handlePaused() {
    const actions = input.takeActions();
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_FIGHT;
      announce('Playing.');
    } else if (restartQueued) {
      restartQueued = false;
      startFight();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    while (accumulator >= STEP) {
      if (screen === SCREEN_TITLE) handleTitle();
      else if (screen === SCREEN_SELECT) handleSelect();
      else if (screen === SCREEN_FIGHT) handleFight();
      else if (screen === SCREEN_PAUSED) handlePaused();
      accumulator -= STEP;
    }
    renderer.draw({ screen, match, sel, record, muted, t: now / 1000 });
  }

  announce('Ember Clash. Press Space or click to start.');
  requestAnimationFrame(frame);
}

// What the playtest and the screenshot tool read.
window.__game = {
  get mode() { return screen; },
  get screen() { return screen; },
  get match() { return match; },
  get sel() { return sel; },
  get record() { return record; },
  get muted() { return muted; },
  shotReady: false,
};

if (shot) runShot(shot);
else runGame();
