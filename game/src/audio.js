// All sound is synthesised with WebAudio — no audio files, no network. A kick
// is a falling sine, the whistle is two sharp tones, the crowd is filtered
// noise that swells, and the goal horn is a little brass chord. Nothing here
// plays until the user has interacted (the browser's rule), and M toggles mute.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let crowdNode = null;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  /** Call from any user gesture so the browser unlocks sound. */
  function unlock() {
    if (!ensure()) return;
    if (context.state === 'suspended') void context.resume();
  }

  function tone({ type, from, to, seconds, gain, when = 0 }) {
    if (!ensure() || muted) return;
    const start = context.currentTime + when;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    if (to !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + seconds);
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(gain, start + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(amp);
    amp.connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  function noise({ seconds, gain, filterFreq, when = 0, sweepTo }) {
    if (!ensure() || muted) return;
    const start = context.currentTime + when;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, start);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, start + seconds);
    filter.Q.value = 0.8;
    const amp = context.createGain();
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(gain, start + Math.min(0.25, seconds * 0.3));
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    source.connect(filter);
    filter.connect(amp);
    amp.connect(master);
    source.start(start);
    source.stop(start + seconds);
  }

  /** A boot hitting the ball. */
  function kick(power = 1) {
    tone({ type: 'sine', from: 150, to: 55, seconds: 0.12, gain: 0.35 * power });
    noise({ seconds: 0.06, gain: 0.12 * power, filterFreq: 900 });
  }

  /** A pass is a softer kick. */
  function pass() {
    tone({ type: 'sine', from: 120, to: 70, seconds: 0.09, gain: 0.2 });
  }

  /** The referee's whistle: one blast, or two for full time. */
  function whistle(blasts = 1) {
    for (let i = 0; i < blasts; i += 1) {
      tone({ type: 'square', from: 2350, to: 2250, seconds: 0.28, gain: 0.11, when: i * 0.38 });
      tone({ type: 'square', from: 2450, to: 2350, seconds: 0.28, gain: 0.07, when: i * 0.38 });
    }
  }

  /** The crowd roars: noise swells, then settles into a happy murmur. */
  function cheer() {
    noise({ seconds: 2.4, gain: 0.5, filterFreq: 700, sweepTo: 1400 });
    noise({ seconds: 1.6, gain: 0.22, filterFreq: 500, when: 0.4 });
  }

  /** The goal horn: three rising brass notes. */
  function horn() {
    for (const [when, freq] of [[0, 220], [0.16, 277], [0.32, 330]]) {
      tone({ type: 'sawtooth', from: freq, seconds: 0.5, gain: 0.12, when });
      tone({ type: 'sawtooth', from: freq * 1.005, seconds: 0.5, gain: 0.08, when });
    }
  }

  /** A soft UI click. */
  function click() {
    tone({ type: 'sine', from: 660, to: 520, seconds: 0.06, gain: 0.12 });
  }

  /** A low ambient crowd bed under play; call once, it loops quietly. */
  function startCrowdBed() {
    if (!ensure() || muted || crowdNode) return;
    const length = context.sampleRate * 2;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * 0.5;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const amp = context.createGain();
    amp.gain.value = 0.05;
    source.connect(filter);
    filter.connect(amp);
    amp.connect(master);
    source.start();
    crowdNode = { source, amp };
  }

  function setMuted(value) {
    muted = value;
    if (master) master.gain.value = muted ? 0 : 0.5;
    if (muted && crowdNode) {
      try {
        crowdNode.source.stop();
      } catch {
        // Already stopped.
      }
      crowdNode = null;
    }
  }

  function isMuted() {
    return muted;
  }

  return { unlock, kick, pass, whistle, cheer, horn, click, startCrowdBed, setMuted, isMuted };
}
