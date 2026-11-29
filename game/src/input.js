// Keyboard and pointer input for two players on one keyboard.
// P1: A/D move, W jump, S block, F punch, G kick, H special, double-tap A/D to dash.
// P2: arrows move/jump/block, Comma punch, Period kick, Slash special, double-tap arrows to dash.
// Held keys steer; one-shot presses (attacks, jump, confirm, pause) are queued as
// bit flags and taken once by the loop, so a press between two frames is never lost.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const P1 = {
  left: new Set(['KeyA']),
  right: new Set(['KeyD']),
  jump: new Set(['KeyW']),
  block: new Set(['KeyS']),
  punch: new Set(['KeyF']),
  kick: new Set(['KeyG']),
  special: new Set(['KeyH']),
  dash: new Set(['KeyA', 'KeyD']),
};
const P2 = {
  left: new Set(['ArrowLeft']),
  right: new Set(['ArrowRight']),
  jump: new Set(['ArrowUp']),
  block: new Set(['ArrowDown']),
  punch: new Set(['Comma']),
  kick: new Set(['Period']),
  special: new Set(['Slash']),
  dash: new Set(['ArrowLeft', 'ArrowRight']),
};
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

/** A double-tap of a move key within this many seconds is a dash. */
const DASH_WINDOW = 0.28;

function makePlayerState() {
  return {
    left: false, right: false, jump: false, block: false,
    punch: false, kick: false, special: false, dash: 0,
    lastTap: { left: -9, right: -9 },
    // One-shot direction taps: a quick tap of A/D or an arrow is a cursor
    // move on the select screen even if it is released between two frames.
    taps: { left: false, right: false },
  };
}

export function createInput(target) {
  const p1 = makePlayerState();
  const p2 = makePlayerState();
  let actions = 0;
  let pointer = { x: 0, y: 0, pressed: false };
  let pointerQueued = false;

  function press(player, field, code, now) {
    player[field] = true;
    if (field === 'left' || field === 'right') {
      player.taps[field] = true;
      const last = player.lastTap[field];
      if (now - last < DASH_WINDOW) player.dash = field === 'left' ? -1 : 1;
      player.lastTap[field] = now;
    }
  }

  window.addEventListener('keydown', (event) => {
    const now = performance.now() / 1000;
    const code = event.code;
    let handled = true;
    if (P1.left.has(code)) { if (!event.repeat) press(p1, 'left', code, now); }
    else if (P1.right.has(code)) { if (!event.repeat) press(p1, 'right', code, now); }
    else if (P1.jump.has(code)) { if (!event.repeat) p1.jump = true; }
    else if (P1.block.has(code)) p1.block = true;
    else if (P1.punch.has(code)) { if (!event.repeat) p1.punch = true; }
    else if (P1.kick.has(code)) { if (!event.repeat) p1.kick = true; }
    else if (P1.special.has(code)) { if (!event.repeat) p1.special = true; }
    else if (P2.left.has(code)) { if (!event.repeat) press(p2, 'left', code, now); }
    else if (P2.right.has(code)) { if (!event.repeat) press(p2, 'right', code, now); }
    else if (P2.jump.has(code)) { if (!event.repeat) p2.jump = true; }
    else if (P2.block.has(code)) p2.block = true;
    else if (P2.punch.has(code)) { if (!event.repeat) p2.punch = true; }
    else if (P2.kick.has(code)) { if (!event.repeat) p2.kick = true; }
    else if (P2.special.has(code)) { if (!event.repeat) p2.special = true; }
    else if (CONFIRM.has(code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (MUTE.has(code)) { if (!event.repeat) actions |= ACTION_MUTE; }
    else handled = false;
    if (handled) event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    const code = event.code;
    if (P1.left.has(code)) p1.left = false;
    else if (P1.right.has(code)) p1.right = false;
    else if (P1.block.has(code)) p1.block = false;
    else if (P2.left.has(code)) p2.left = false;
    else if (P2.right.has(code)) p2.right = false;
    else if (P2.block.has(code)) p2.block = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    for (const p of [p1, p2]) {
      p.left = false; p.right = false; p.block = false; p.jump = false;
      p.punch = false; p.kick = false; p.special = false; p.dash = 0;
    }
  });

  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top, pressed: true };
    pointerQueued = true;
  });
  target.addEventListener('pointermove', (event) => {
    const rect = target.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
  });
  target.addEventListener('pointerup', () => { pointer.pressed = false; });

  function takePlayer(p) {
    const taken = {
      left: p.left, right: p.right, block: p.block,
      jump: p.jump, punch: p.punch, kick: p.kick, special: p.special, dash: p.dash,
    };
    p.jump = false; p.punch = false; p.kick = false; p.special = false; p.dash = 0;
    return taken;
  }

  return {
    /** One-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The pointer state (logical canvas coordinates); pressed is one-shot. */
    takePointer() {
      const taken = { ...pointer, pressed: pointerQueued };
      pointerQueued = false;
      return taken;
    },
    pointer() { return pointer; },
    /** -1 left, 1 right, 0 neither or both, for the given player (1 or 2). */
    direction(which) {
      const p = which === 1 ? p1 : p2;
      return (p.right ? 1 : 0) - (p.left ? 1 : 0);
    },
    /** One-shot attack/jump/block state for the given player; consumed on read. */
    takePlayer(which) { return takePlayer(which === 1 ? p1 : p2); },
    /** One-shot direction taps for the given player; consumed on read. */
    takeTaps(which) {
      const p = which === 1 ? p1 : p2;
      const taken = { left: p.taps.left, right: p.taps.right };
      p.taps.left = false;
      p.taps.right = false;
      return taken;
    },
  };
}
