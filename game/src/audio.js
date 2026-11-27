// All sound is synthesized with WebAudio: no audio files, no network requests. Short
// oscillator and filtered-noise envelopes make the gobbles, whooshes, dings and thuds.
// The context is created on the first user gesture (browsers block audio before that),
// and every call is a no-op while muted or before that first gesture.
export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context !== null) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return true;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.4;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone({ frequency, endFrequency = null, type = 'sine', at = 0, length = 0.12, volume = 0.5 }) {
    if (!context || muted) return;
    const start = context.currentTime + at;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (endFrequency !== null) oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + length);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(start);
    oscillator.stop(start + length + 0.05);
  }

  function noise({ at = 0, length = 0.15, volume = 0.3, from = 2400, to = 300 }) {
    if (!context || muted) return;
    const start = context.currentTime + at;
    const size = Math.max(1, Math.floor(context.sampleRate * length));
    const buffer = context.createBuffer(1, size, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i += 1) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + length);
    filter.Q.value = 0.9;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
    source.stop(start + length + 0.05);
  }

  return {
    ensure,
    setMuted(value) {
      muted = value;
    },
    isMuted() {
      return muted;
    },
    click() {
      tone({ frequency: 660, type: 'triangle', length: 0.06, volume: 0.3 });
    },
    jump() {
      noise({ length: 0.16, volume: 0.22, from: 1800, to: 500 });
      tone({ frequency: 300, endFrequency: 520, type: 'sine', length: 0.12, volume: 0.18 });
    },
    flap() {
      noise({ length: 0.1, volume: 0.16, from: 1400, to: 700 });
    },
    corn() {
      tone({ frequency: 880, type: 'triangle', length: 0.09, volume: 0.35 });
      tone({ frequency: 1318, type: 'triangle', at: 0.07, length: 0.12, volume: 0.3 });
    },
    feather() {
      tone({ frequency: 523, type: 'triangle', length: 0.1, volume: 0.3 });
      tone({ frequency: 784, type: 'triangle', at: 0.08, length: 0.1, volume: 0.3 });
      tone({ frequency: 1046, type: 'triangle', at: 0.16, length: 0.16, volume: 0.3 });
    },
    hit() {
      noise({ length: 0.22, volume: 0.5, from: 900, to: 120 });
      tone({ frequency: 160, endFrequency: 55, type: 'sawtooth', length: 0.25, volume: 0.4 });
    },
    gobble() {
      // The turkey's own greeting: a burst of quick low "gob-gob-gob" blips.
      const notes = [392, 330, 392, 311, 392, 262];
      notes.forEach((frequency, index) => {
        tone({ frequency, endFrequency: frequency * 0.82, type: 'square', at: index * 0.085, length: 0.09, volume: 0.16 });
      });
    },
    escape() {
      [523, 659, 784, 1046, 1318].forEach((frequency, index) => {
        tone({ frequency, type: 'triangle', at: index * 0.11, length: 0.22, volume: 0.35 });
      });
      noise({ at: 0.1, length: 0.5, volume: 0.08, from: 3000, to: 5000 });
    },
    caught() {
      [392, 370, 349, 311].forEach((frequency, index) => {
        tone({ frequency, type: 'sawtooth', at: index * 0.22, length: 0.24, volume: 0.22 });
      });
      tone({ frequency: 98, endFrequency: 49, type: 'sawtooth', at: 0.9, length: 0.5, volume: 0.3 });
    },
  };
}
