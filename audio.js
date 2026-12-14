// Procedural Web Audio SFX (no external audio files needed)
const SFX = (() => {
  let ctx = null;
  let enabled = true;

  function getCtx() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, duration, type = 'sine', gainVal = 0.12, delay = 0) {
    const c = getCtx();
    if (!c) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime + delay);
    gain.gain.setValueAtTime(gainVal, c.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + delay + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(c.currentTime + delay);
    osc.stop(c.currentTime + delay + duration);
  }

  return {
    toggle() {
      enabled = !enabled;
      return enabled;
    },
    isEnabled() { return enabled; },
    click() { tone(520, 0.05, 'triangle', 0.08); },
    lidOpen() {
      tone(220, 0.08, 'square', 0.07, 0);
      tone(340, 0.12, 'triangle', 0.08, 0.06);
    },
    switchFlip(on) {
      tone(on ? 480 : 300, 0.06, 'square', 0.1);
      tone(on ? 680 : 220, 0.05, 'triangle', 0.08, 0.03);
    },
    beepOk() {
      tone(1200, 0.09, 'sine', 0.1);
    },
    beepFault() {
      tone(320, 0.14, 'sawtooth', 0.09, 0);
      tone(240, 0.16, 'sawtooth', 0.09, 0.12);
    },
    screw() {
      tone(700, 0.04, 'sawtooth', 0.06, 0);
      tone(820, 0.04, 'sawtooth', 0.06, 0.05);
      tone(640, 0.05, 'sawtooth', 0.06, 0.10);
    },
    wire() {
      tone(380, 0.06, 'triangle', 0.09);
    },
    install() {
      tone(400, 0.06, 'triangle', 0.1, 0);
      tone(620, 0.1, 'triangle', 0.1, 0.06);
    },
    shock() {
      for (let i = 0; i < 6; i++) {
        tone(120 + Math.random() * 400, 0.05, 'sawtooth', 0.14, i * 0.04);
      }
    },
    cash() {
      tone(880, 0.08, 'sine', 0.11, 0);
      tone(1320, 0.18, 'sine', 0.12, 0.08);
    },
    bad() {
      tone(260, 0.15, 'sawtooth', 0.1, 0);
      tone(190, 0.25, 'sawtooth', 0.1, 0.14);
    },
    meow() {
      const c = getCtx();
      if (!c) return;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(620, c.currentTime);
      osc.frequency.exponentialRampToValueAtTime(920, c.currentTime + 0.12);
      osc.frequency.exponentialRampToValueAtTime(520, c.currentTime + 0.32);
      gain.gain.setValueAtTime(0.1, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.34);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(c.currentTime);
      osc.stop(c.currentTime + 0.34);
    }
  };
})();
