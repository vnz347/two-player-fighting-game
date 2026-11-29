// All canvas drawing: the sunset arena, the four fighters (each drawn from
// code, distinct in silhouette and colour), the HUD, particles, and every
// screen (title, character select, fight, pause, match end). One logical
// 1280x720 field, scaled to the canvas.
import { FIELD, FIGHTERS, FONT, PALETTE, ROUND_SECONDS } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END } from './combat.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_SELECT = 'select';
export const SCREEN_FIGHT = 'fight';
export const SCREEN_PAUSED = 'paused';

const W = FIELD.width;
const H = FIELD.height;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    const scale = Math.min(canvas.width / W, canvas.height / H);
    ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  }

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(str, x, y, size, color, align = 'center', weight = 700) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function drawStage(match, t) {
    // Sunset sky.
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, FIELD.groundY + 2);
    // Sun.
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(640, 330, 92, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,210,122,0.25)';
    ctx.beginPath();
    ctx.arc(640, 330, 118, 0, Math.PI * 2);
    ctx.fill();
    // Mountains.
    ctx.fillStyle = PALETTE.mountainFar;
    ctx.beginPath();
    ctx.moveTo(0, 470);
    ctx.lineTo(180, 330); ctx.lineTo(330, 470); ctx.lineTo(520, 360);
    ctx.lineTo(700, 470); ctx.lineTo(900, 320); ctx.lineTo(1080, 470);
    ctx.lineTo(1280, 380); ctx.lineTo(1280, 470);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.mountainNear;
    ctx.beginPath();
    ctx.moveTo(0, 500);
    ctx.lineTo(240, 400); ctx.lineTo(480, 500); ctx.lineTo(760, 410);
    ctx.lineTo(1000, 500); ctx.lineTo(1280, 430); ctx.lineTo(1280, 500);
    ctx.closePath(); ctx.fill();
    // Arena platform.
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, FIELD.groundY, W, H - FIELD.groundY);
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(0, FIELD.groundY, W, 10);
    ctx.fillStyle = PALETTE.platform;
    ctx.fillRect(60, FIELD.groundY - 14, W - 120, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(60, FIELD.groundY - 14, W - 120, 3);
    // Lantern posts.
    for (const lx of [90, 1190]) {
      ctx.fillStyle = '#2a1e3f';
      ctx.fillRect(lx - 4, 380, 8, FIELD.groundY - 380);
      ctx.fillStyle = '#ff5a3c';
      rr(lx - 20, 396, 40, 52, 8); ctx.fill();
      ctx.fillStyle = '#ffd23c';
      rr(lx - 14, 404, 28, 36, 6); ctx.fill();
      ctx.fillStyle = 'rgba(255,210,60,0.35)';
      ctx.beginPath(); ctx.arc(lx, 422, 34 + Math.sin(t * 2 + lx) * 3, 0, Math.PI * 2); ctx.fill();
    }
    // Drifting embers.
    if (match) {
      for (const e of match.embers) {
        ctx.globalAlpha = e.a;
        ctx.fillStyle = '#ffb347';
        ctx.beginPath(); ctx.arc(e.x, e.y, e.s, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  // ---- fighters ---------------------------------------------------------
  // Drawn in local space: origin at the feet, facing right, 132 tall.
  function drawFighter(f, t) {
    const d = f.def;
    const bob = f.state === 'idle' ? Math.sin(t * 3 + f.x) * 2 : 0;
    const walkSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 10 : 0;
    ctx.save();
    ctx.translate(f.x, f.y - bob);
    if (f.facing === -1) ctx.scale(-1, 1);
    if (f.state === 'ko') {
      ctx.rotate(-Math.PI / 2 * 0.94);
      ctx.translate(0, 0);
    }
    if (f.flash > 0) ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 40);
    const body = d.color;
    const dark = d.dark;
    const accent = d.accent;

    // Legs.
    const legSpread = f.state === 'walk' ? walkSwing : 0;
    const jumpTuck = f.state === 'jump' ? -14 : 0;
    ctx.fillStyle = dark;
    ctx.fillRect(-16 + legSpread * 0.5, -46 + jumpTuck, 13, 46 - jumpTuck);
    ctx.fillRect(4 - legSpread * 0.5, -46 + jumpTuck, 13, 46 - jumpTuck);
    // Tail / extra silhouette per fighter.
    if (d.id === 'ember') {
      ctx.fillStyle = '#ff9a4d';
      ctx.beginPath();
      ctx.moveTo(-14, -58); ctx.quadraticCurveTo(-52, -66, -58, -34);
      ctx.quadraticCurveTo(-34, -30, -14, -38); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath(); ctx.moveTo(-50, -44); ctx.quadraticCurveTo(-58, -34, -46, -36); ctx.closePath(); ctx.fill();
    } else if (d.id === 'zephyr') {
      ctx.fillStyle = '#8fd8ff';
      ctx.beginPath();
      ctx.moveTo(-12, -96); ctx.quadraticCurveTo(-58, -110, -64, -70);
      ctx.quadraticCurveTo(-34, -72, -12, -66); ctx.closePath(); ctx.fill();
    } else if (d.id === 'volt') {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-12, -60); ctx.quadraticCurveTo(-44, -52, -40, -26);
      ctx.quadraticCurveTo(-24, -34, -12, -36); ctx.closePath(); ctx.fill();
    }

    // Torso.
    const lean = f.state === 'hit' ? -0.22 : f.state === 'attack' ? 0.14 : 0;
    ctx.save();
    ctx.translate(0, -46);
    ctx.rotate(lean);
    ctx.fillStyle = body;
    rr(-24, -58, 48, 60, 14); ctx.fill();
    // Belt / chest mark.
    ctx.fillStyle = accent;
    ctx.fillRect(-24, -14, 48, 7);
    if (d.id === 'boulder') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(-24, -58, 48, 10);
      ctx.fillRect(-24, -30, 10, 30);
      ctx.fillRect(14, -30, 10, 30);
    }
    // Arms.
    const attacking = f.state === 'attack';
    const attackKind = f.attackKind;
    if (attacking && attackKind === 'jab') {
      // Extended punch arm.
      ctx.fillStyle = body;
      ctx.fillRect(8, -52, 46, 13);
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(56, -45, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = dark;
      ctx.fillRect(-26, -50, 12, 30);
    } else if (attacking && attackKind === 'kick') {
      ctx.fillStyle = body;
      ctx.fillRect(10, -26, 52, 13);
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(64, -19, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = dark;
      ctx.fillRect(-26, -50, 12, 30);
    } else if (attacking && attackKind === 'special') {
      ctx.fillStyle = body;
      ctx.fillRect(6, -56, 40, 13);
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(48, -49, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = dark;
      ctx.fillRect(-26, -50, 12, 30);
    } else if (f.state === 'block') {
      ctx.fillStyle = dark;
      ctx.fillRect(-30, -58, 12, 44);
      ctx.fillRect(16, -58, 12, 44);
      ctx.fillStyle = 'rgba(159,216,255,0.5)';
      rr(-38, -64, 76, 56, 10); ctx.fill();
    } else if (f.state === 'win') {
      ctx.fillStyle = body;
      ctx.save(); ctx.translate(-16, -58); ctx.rotate(-2.4); ctx.fillRect(-6, -34, 12, 36); ctx.restore();
      ctx.save(); ctx.translate(16, -58); ctx.rotate(2.4); ctx.fillRect(-6, -34, 12, 36); ctx.restore();
    } else {
      const swing = f.state === 'walk' ? walkSwing * 0.6 : Math.sin(t * 3 + f.x) * 3;
      ctx.fillStyle = body;
      ctx.fillRect(-30, -54 + swing * 0.3, 12, 34);
      ctx.fillRect(18, -54 - swing * 0.3, 12, 34);
    }
    // Head.
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.arc(2, -76, 22, 0, Math.PI * 2); ctx.fill();
    if (d.id === 'ember') {
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.moveTo(-14, -90); ctx.lineTo(-20, -114); ctx.lineTo(-2, -96); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(10, -94); ctx.lineTo(18, -116); ctx.lineTo(24, -92); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath(); ctx.moveTo(-14, -92); ctx.lineTo(-17, -106); ctx.lineTo(-6, -95); ctx.closePath(); ctx.fill();
      // Snout.
      ctx.fillStyle = '#ffd9a8';
      ctx.beginPath(); ctx.moveTo(14, -78); ctx.lineTo(32, -72); ctx.lineTo(14, -66); ctx.closePath(); ctx.fill();
    } else if (d.id === 'boulder') {
      ctx.fillStyle = dark;
      ctx.fillRect(-20, -100, 44, 12);
      ctx.fillStyle = accent;
      ctx.fillRect(-8, -100, 8, 12); ctx.fillRect(6, -100, 8, 12);
      ctx.fillStyle = '#3a4152';
      ctx.beginPath(); ctx.moveTo(-2, -62); ctx.lineTo(14, -62); ctx.lineTo(6, -52); ctx.closePath(); ctx.fill();
    } else if (d.id === 'zephyr') {
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.moveTo(-6, -96); ctx.lineTo(-2, -116); ctx.lineTo(6, -96); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(4, -96); ctx.lineTo(10, -114); ctx.lineTo(14, -95); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffcf5c';
      ctx.beginPath(); ctx.moveTo(16, -80); ctx.lineTo(34, -74); ctx.lineTo(16, -68); ctx.closePath(); ctx.fill();
    } else if (d.id === 'volt') {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-6, -96); ctx.lineTo(-12, -112); ctx.lineTo(-4, -108); ctx.lineTo(-10, -122); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8, -96); ctx.lineTo(14, -112); ctx.lineTo(6, -108); ctx.lineTo(12, -122); ctx.stroke();
      ctx.fillStyle = '#d9c8ff';
      ctx.beginPath(); ctx.arc(2, -72, 8, 0, Math.PI * 2); ctx.fill();
    }
    // Eyes (always face forward).
    ctx.fillStyle = '#1a1226';
    if (f.state === 'ko') {
      ctx.fillRect(6, -82, 10, 2);
      ctx.fillRect(6, -74, 10, 2);
    } else {
      ctx.beginPath(); ctx.arc(10, -80, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(19, -79, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  function drawProjectiles(match) {
    for (const p of match.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.kind === 'shockwave') {
        ctx.fillStyle = '#8a6d3b';
        rr(-p.w / 2, -p.h / 2, p.w, p.h, 8); ctx.fill();
        ctx.fillStyle = '#c9a86a';
        rr(-p.w / 2 + 6, -p.h / 2 + 6, p.w - 12, 10, 5); ctx.fill();
      } else {
        const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, p.w / 2);
        const col = p.def === undefined ? '#ffd23c' : (p.owner === 0 ? '#ff7a2f' : '#b388ff');
        grad.addColorStop(0, '#fff6c9');
        grad.addColorStop(0.5, col);
        grad.addColorStop(1, 'rgba(255,90,40,0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(0, 0, p.w / 5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawSparks(match) {
    for (const s of match.sparks) {
      ctx.globalAlpha = Math.max(0, s.life / s.max);
      ctx.fillStyle = s.color;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function healthBar(x, y, w, h, frac, color, flip) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(x, y, w, h, 6); ctx.fill();
    const fw = Math.max(0, (w - 4) * frac);
    ctx.fillStyle = frac < 0.25 ? PALETTE.healthLow : PALETTE.health;
    if (flip) { rr(x + w - 2 - fw, y + 2, fw, h - 4, 4); ctx.fill(); }
    else { rr(x + 2, y + 2, fw, h - 4, 4); ctx.fill(); }
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    rr(x, y, w, h, 6); ctx.stroke();
  }

  function meterBar(x, y, w, h, frac, color) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(x, y, w, h, 5); ctx.fill();
    ctx.fillStyle = frac >= 0.5 ? PALETTE.meter : '#8a7a3a';
    rr(x + 2, y + 2, Math.max(0, (w - 4) * frac), h - 4, 3); ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    rr(x, y, w, h, 5); ctx.stroke();
  }

  function drawHud(match) {
    const [a, b] = match.fighters;
    // Health bars.
    healthBar(40, 28, 480, 26, a.health / 100, PALETTE.p1, false);
    healthBar(760, 28, 480, 26, b.health / 100, PALETTE.p2, true);
    text(a.def.name, 40, 76, 20, a.def.color, 'left');
    text(b.def.name, 1240, 76, 20, b.def.color, 'right');
    // Round pips.
    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = a.roundsWon > i ? PALETTE.meter : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(52 + i * 26, 96, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = b.roundsWon > i ? PALETTE.meter : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(1228 - i * 26, 96, 8, 0, Math.PI * 2); ctx.fill();
    }
    // Timer.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(600, 20, 80, 56, 10); ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2;
    rr(600, 20, 80, 56, 10); ctx.stroke();
    text(String(Math.ceil(match.timer)), 640, 50, 32, PALETTE.text);
    text(`ROUND ${match.round}`, 640, 92, 15, PALETTE.muted, 'center', 600);
    // Meters.
    meterBar(40, 660, 300, 16, a.meter / 100, PALETTE.meter);
    meterBar(940, 660, 300, 16, b.meter / 100, PALETTE.meter);
    text('SPECIAL — H', 40, 692, 13, a.meter >= 50 ? PALETTE.meter : PALETTE.muted, 'left', 600);
    text('SPECIAL — /', 1240, 692, 13, b.meter >= 50 ? PALETTE.meter : PALETTE.muted, 'right', 600);
    if (a.meter >= 50) text('READY!', 350, 668, 14, PALETTE.meter, 'left');
    if (b.meter >= 50) text('READY!', 930, 668, 14, PALETTE.meter, 'right');
  }

  function banner(main, sub, color) {
    ctx.fillStyle = 'rgba(10,6,20,0.55)';
    ctx.fillRect(0, 250, W, 130);
    text(main, 640, 300, 64, color || PALETTE.text);
    if (sub) text(sub, 640, 352, 22, PALETTE.muted);
  }

  function drawTitle(record) {
    text('EMBER CLASH', 640, 190, 96, PALETTE.sun);
    text('ARENA OF THE FOUR WINDS', 640, 252, 26, PALETTE.accent || '#ffd23c');
    text('A two-player fighting game — same keyboard, same screen', 640, 300, 20, PALETTE.muted, 'center', 500);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    rr(340, 350, 600, 170, 14); ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2;
    rr(340, 350, 600, 170, 14); ctx.stroke();
    text('PLAYER 1', 400, 382, 18, PALETTE.p1, 'left');
    text('A / D move · W jump · S block · F punch · G kick · H special', 400, 410, 16, PALETTE.text, 'left', 500);
    text('Double-tap A or D to dash', 400, 436, 16, PALETTE.text, 'left', 500);
    text('PLAYER 2', 400, 466, 18, PALETTE.p2, 'left');
    text('← → move · ↑ jump · ↓ block · , punch · . kick · / special', 400, 494, 16, PALETTE.text, 'left', 500);
    text('Press SPACE or click to start', 640, 570, 26, PALETTE.text);
    if (record && (record.matches > 0)) {
      text(`Record: ${record.p1Wins} – ${record.p2Wins} across ${record.matches} matches`, 640, 612, 16, PALETTE.muted, 'center', 500);
    }
    text('M mute · P pause', 640, 648, 14, PALETTE.muted, 'center', 500);
  }

  function drawSelect(sel) {
    text('CHOOSE YOUR FIGHTER', 640, 84, 44, PALETTE.text);
    text('P1: A / D to pick, F to lock in — P2: ← / → to pick, , to lock in — or click a card', 640, 126, 17, PALETTE.muted, 'center', 500);
    const cw = 260, ch = 420, gap = 24;
    const x0 = (W - (cw * 4 + gap * 3)) / 2;
    for (let i = 0; i < FIGHTERS.length; i += 1) {
      const d = FIGHTERS[i];
      const x = x0 + i * (cw + gap);
      const y = 150;
      const p1Here = sel.p1 === i;
      const p2Here = sel.p2 === i;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      rr(x, y, cw, ch, 16); ctx.fill();
      ctx.strokeStyle = p1Here || p2Here ? (p1Here ? PALETTE.p1 : PALETTE.p2) : PALETTE.panelEdge;
      ctx.lineWidth = p1Here || p2Here ? 4 : 2;
      rr(x, y, cw, ch, 16); ctx.stroke();
      // P1 / P2 badges in the top corners.
      if (p1Here) {
        ctx.fillStyle = PALETTE.p1;
        rr(x + 10, y + 10, 44, 26, 6); ctx.fill();
        text('P1', x + 32, y + 24, 16, '#fff');
      }
      if (p2Here) {
        ctx.fillStyle = PALETTE.p2;
        rr(x + cw - 54, y + 10, 44, 26, 6); ctx.fill();
        text('P2', x + cw - 32, y + 24, 16, '#fff');
      }
      text(d.name, x + cw / 2, y + 46, 30, d.color);
      text(d.title, x + cw / 2, y + 76, 13, PALETTE.muted, 'center', 600);
      // Portrait: the fighter standing on the card, drawn by the same code as in a fight.
      ctx.save();
      ctx.translate(x + cw / 2, y + 295);
      ctx.scale(1.15, 1.15);
      drawFighter({ def: d, x: 0, y: 0, facing: 1, state: 'idle', walkPhase: 0, flash: 0 }, 0);
      ctx.restore();
      text(`★ ${d.special.name}`, x + cw / 2, y + 316, 17, d.accent);
      ctx.font = `500 14px ${FONT}`;
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'center';
      wrapText(d.blurb, x + 18, y + 336, cw - 36, 20);
      barRow(x + 24, y + 374, 'SPD', d.speed / 1.3, d.color);
      barRow(x + 24, y + 396, 'PWR', d.power / 1.5, d.color);
      if (sel.p1Locked && p1Here) text('P1 LOCKED', x + cw / 2, y + ch - 10, 14, PALETTE.p1);
      else if (sel.p2Locked && p2Here) text('P2 LOCKED', x + cw / 2, y + ch - 10, 14, PALETTE.p2);
    }
    if (sel.p1Locked && sel.p2Locked) {
      text('Both fighters locked — press SPACE to FIGHT!', 640, 610, 24, PALETTE.meter);
    } else {
      text('Pick a fighter each, then lock in', 640, 610, 18, PALETTE.muted, 'center', 500);
    }
  }

  function barRow(x, y, label, frac, color) {
    text(label, x, y, 12, PALETTE.muted, 'left', 600);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    rr(x + 44, y - 6, 160, 12, 6); ctx.fill();
    ctx.fillStyle = color;
    rr(x + 44, y - 6, Math.max(4, 160 * Math.min(1, frac)), 12, 6); ctx.fill();
  }

  function wrapText(str, x, y, maxW, lineH) {
    const words = str.split(' ');
    let line = '';
    let cy = y;
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x + maxW / 2, cy);
        line = w;
        cy += lineH;
      } else line = test;
    }
    if (line) ctx.fillText(line, x + maxW / 2, cy);
  }

  function drawMatchEnd(match, record) {
    const winner = match.fighters[match.winner];
    text(`${winner.def.name} WINS THE MATCH!`, 640, 220, 52, winner.def.color);
    text(`${winner.def.title} takes it ${winner.roundsWon} – ${match.fighters[1 - match.winner].roundsWon}`, 640, 280, 22, PALETTE.muted, 'center', 500);
    if (record) text(`Record: ${record.p1Wins} – ${record.p2Wins} across ${record.matches} matches`, 640, 330, 17, PALETTE.muted, 'center', 500);
    text('Press SPACE or click for a rematch — R to change fighters', 640, 400, 22, PALETTE.text);
  }

  return {
    fit,
    /**
     * Paint one frame. `view` is { screen, match, sel, record, muted, t }.
     * `screen` is one of SCREEN_TITLE / SCREEN_SELECT / SCREEN_FIGHT / SCREEN_PAUSED.
     */
    draw(view) {
      fit();
      const t = view.t;
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      if (view.match && view.match.shake > 0) {
        ctx.translate((Math.random() - 0.5) * view.match.shake, (Math.random() - 0.5) * view.match.shake);
      }
      drawStage(view.match, t);
      if (view.screen === SCREEN_TITLE) {
        // Two fighters sparring behind the title.
        if (view.match) {
          for (const f of view.match.fighters) drawFighter(f, t);
          drawProjectiles(view.match);
          drawSparks(view.match);
        }
        drawTitle(view.record);
      } else if (view.screen === SCREEN_SELECT) {
        drawSelect(view.sel);
      } else {
        const match = view.match;
        for (const f of match.fighters) drawFighter(f, t);
        drawProjectiles(match);
        drawSparks(match);
        drawHud(match);
        if (match.phase === PHASE_INTRO) {
          banner(`ROUND ${match.round}`, match.round === 1 ? 'First to win 2 rounds takes the match' : '', PALETTE.text);
        } else if (match.phase === PHASE_ROUND_END) {
          const w = match.fighters[match.roundWinner];
          banner('K.O.!', `${w.def.name} takes round ${match.round}`, w.def.color);
        } else if (match.phase === PHASE_MATCH_END) {
          drawMatchEnd(match, view.record);
        }
        if (view.screen === SCREEN_PAUSED) {
          ctx.fillStyle = 'rgba(8,4,18,0.7)';
          ctx.fillRect(0, 0, W, H);
          text('PAUSED', 640, 320, 56, PALETTE.text);
          text('P / Esc to resume — R to restart the match', 640, 380, 20, PALETTE.muted, 'center', 500);
        }
      }
      ctx.restore();
      if (view.muted) text('MUTED', 1230, 700, 13, PALETTE.muted, 'right', 600);
    },
    /** Card rectangles for the select screen, for mouse picking.
     * Returned in CSS pixels relative to the canvas, matching input.js. */
    selectCards() {
      const cw = 260, ch = 420, gap = 24;
      const x0 = (W - (cw * 4 + gap * 3)) / 2;
      const rect = canvas.getBoundingClientRect();
      const s = Math.min(rect.width / W, rect.height / H);
      const ox = (rect.width - W * s) / 2;
      const oy = (rect.height - H * s) / 2;
      return FIGHTERS.map((d, i) => ({
        index: i,
        x: ox + (x0 + i * (cw + gap)) * s,
        y: oy + 150 * s,
        w: cw * s, h: ch * s,
      }));
    },
  };
}
