// Synthesised sound effects, made with the Web Audio API at run time: no audio files are
// shipped. Everything is guarded, so a browser with no audio (or a headless screenshot run)
// plays silently instead of throwing.
export function createAudio() {
  let context = null;
  let master = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContextClass) return null;
      context = new AudioContextClass();
      master = context.createGain();
      master.gain.value = 0.22;
      master.connect(context.destination);
    } catch {
      context = null;
    }
    return context;
  }

  function tone({ frequency, endFrequency, duration, type, volume, delay = 0 }) {
    const ctx = ensure();
    if (ctx === null || master === null) return;
    try {
      const start = ctx.currentTime + delay;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      if (endFrequency !== undefined) oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + duration);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      oscillator.connect(gain);
      gain.connect(master);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.05);
    } catch {
      // Audio is decoration: never let it break the game.
    }
  }

  function noise({ duration, volume, lowpass, delay = 0 }) {
    const ctx = ensure();
    if (ctx === null || master === null) return;
    try {
      const start = ctx.currentTime + delay;
      const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start(start);
    } catch {
      // Audio is decoration: never let it break the game.
    }
  }

  return {
    /** Unlock audio on a user gesture; call from a key or pointer handler. */
    unlock() {
      const ctx = ensure();
      if (ctx !== null && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    },
    jab() {
      noise({ duration: 0.07, volume: 0.5, lowpass: 1800 });
      tone({ frequency: 220, endFrequency: 90, duration: 0.08, type: 'sine', volume: 0.5 });
    },
    kick() {
      noise({ duration: 0.1, volume: 0.6, lowpass: 1200 });
      tone({ frequency: 160, endFrequency: 55, duration: 0.12, type: 'sine', volume: 0.65 });
    },
    upper() {
      tone({ frequency: 180, endFrequency: 720, duration: 0.16, type: 'sawtooth', volume: 0.28 });
      noise({ duration: 0.12, volume: 0.5, lowpass: 2400 });
    },
    block() {
      tone({ frequency: 1400, endFrequency: 900, duration: 0.05, type: 'square', volume: 0.14 });
    },
    special() {
      tone({ frequency: 300, endFrequency: 1400, duration: 0.22, type: 'sawtooth', volume: 0.2 });
      noise({ duration: 0.2, volume: 0.3, lowpass: 3200 });
    },
    jump() {
      tone({ frequency: 240, endFrequency: 480, duration: 0.1, type: 'sine', volume: 0.12 });
    },
    round() {
      tone({ frequency: 660, duration: 0.12, type: 'triangle', volume: 0.4 });
      tone({ frequency: 880, duration: 0.18, type: 'triangle', volume: 0.4, delay: 0.12 });
    },
    fight() {
      tone({ frequency: 392, duration: 0.1, type: 'square', volume: 0.25 });
      tone({ frequency: 523, duration: 0.22, type: 'square', volume: 0.25, delay: 0.1 });
    },
    ko() {
      tone({ frequency: 220, endFrequency: 40, duration: 0.7, type: 'sine', volume: 0.8 });
      noise({ duration: 0.6, volume: 0.7, lowpass: 700 });
      tone({ frequency: 55, duration: 0.5, type: 'triangle', volume: 0.5, delay: 0.05 });
    },
  };
}
