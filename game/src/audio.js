// All sound is synthesised with WebAudio: no audio files, no network.
// Short effects (hit, block, jump, KO) plus a quiet looping battle theme
// built from a pentatonic arpeggio. Audio starts only after a user gesture.
export function createAudio() {
  let ctx = null;
  let master = null;
  let musicTimer = null;
  let musicStep = 0;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') void ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo, delay = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol, lowFreq, delay = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  // Pentatonic riff: A C D E G, two bars, bass on the beat.
  const RIFF = [220, 261.63, 293.66, 329.63, 392, 329.63, 293.66, 261.63, 220, 261.63, 329.63, 392, 440, 392, 329.63, 261.63];
  const BASS = [110, 110, 130.81, 98];

  function startMusic() {
    if (!ensure() || musicTimer) return;
    musicTimer = window.setInterval(() => {
      if (muted || !ctx) return;
      const note = RIFF[musicStep % RIFF.length];
      tone(note, 0.22, 'triangle', 0.1);
      if (musicStep % 4 === 0) tone(BASS[(musicStep / 4 | 0) % BASS.length], 0.5, 'sine', 0.14);
      if (musicStep % 8 === 4) tone(note * 2, 0.12, 'sine', 0.05);
      musicStep += 1;
    }, 190);
  }

  function stopMusic() {
    if (musicTimer) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  return {
    unlock() { ensure(); },
    startMusic,
    stopMusic,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() { return muted; },
    punch() { noise(0.09, 0.5, 900); tone(160, 0.1, 'square', 0.25, 70); },
    kick() { noise(0.14, 0.6, 600); tone(110, 0.16, 'square', 0.3, 45); },
    block() { tone(880, 0.06, 'square', 0.18, 660); noise(0.05, 0.2, 3000); },
    jump() { tone(280, 0.14, 'sine', 0.18, 560); },
    dash() { noise(0.12, 0.3, 2400); },
    special() { tone(440, 0.3, 'sawtooth', 0.22, 1320); noise(0.25, 0.3, 1800); },
    hit() { noise(0.08, 0.45, 1200); tone(200, 0.08, 'square', 0.2, 90); },
    ko() { noise(0.5, 0.8, 400); tone(90, 0.6, 'sine', 0.5, 30); tone(55, 0.7, 'square', 0.25, 28, 0.05); },
    round() { tone(660, 0.18, 'triangle', 0.3); tone(660, 0.3, 'triangle', 0.3, undefined, 0.2); },
    select() { tone(520, 0.07, 'triangle', 0.22); tone(780, 0.09, 'triangle', 0.22, undefined, 0.07); },
    confirm() { tone(523, 0.1, 'triangle', 0.25); tone(784, 0.16, 'triangle', 0.25, undefined, 0.1); },
  };
}
