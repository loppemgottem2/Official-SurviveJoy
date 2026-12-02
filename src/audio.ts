// Original chiptune lobby theme + SFX, synthesized live with WebAudio (no audio files).
const NOTE = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

// Theme "Plaza Bounce" — original composition, 124 BPM, F major, 2 sections x 4 bars, 8th-note grid.
// Melody values are MIDI notes, 0 = rest, -1 = hold previous.
const MEL_A = [
  77, -1, 81, 79, 77, 74, 72, -1,   74, 77, -1, 74, 72, 70, 69, -1,
  70, -1, 74, 72, 70, 69, 67, 69,   72, -1, -1, 0, 76, 77, 79, -1,
];
const MEL_B = [
  81, 79, 81, 84, -1, 81, 79, 77,   79, 77, 79, 82, -1, 79, 77, 74,
  74, 76, 77, 79, 81, -1, 79, 77,   76, 74, 76, 77, -1, -1, 0, 0,
];
// chord roots per bar (MIDI) and chord tones (semitones from root)
const PROG_A: [number, number[]][] = [[53, [0, 4, 7]], [50, [0, 3, 7]], [46, [0, 4, 7]], [48, [0, 4, 7]]];
const PROG_B: [number, number[]][] = [[46, [0, 4, 7]], [48, [0, 4, 7]], [45, [0, 3, 7]], [50, [0, 3, 7]]];

export class Audio {
  ctx: AudioContext | null = null;
  private music!: GainNode; private sfx!: GainNode; private noise!: AudioBuffer;
  musicOn = true; sfxOn = true;
  private step = 0; private nextTime = 0; private timer = 0;
  private readonly spb = 60 / 124 / 2; // seconds per 8th

  constructor() {
    try { this.musicOn = localStorage.getItem('sj.music') !== '0'; this.sfxOn = localStorage.getItem('sj.sfx') !== '0'; } catch { /* */ }
  }

  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctx();
    const master = this.ctx.createGain(); master.gain.value = 0.8; master.connect(this.ctx.destination);
    this.music = this.ctx.createGain(); this.music.gain.value = this.musicOn ? 0.32 : 0; this.music.connect(master);
    this.sfx = this.ctx.createGain(); this.sfx.gain.value = this.sfxOn ? 0.6 : 0; this.sfx.connect(master);
    const len = this.ctx.sampleRate * 0.5;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 50);
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) void this.ctx.suspend(); else { void this.ctx.resume(); this.nextTime = this.ctx.currentTime + 0.05; }
    });
  }

  setMusic(on: boolean) { this.musicOn = on; try { localStorage.setItem('sj.music', on ? '1' : '0'); } catch { /* */ } if (this.music) this.music.gain.setTargetAtTime(on ? 0.32 : 0, this.ctx!.currentTime, 0.1); }
  setSfx(on: boolean) { this.sfxOn = on; try { localStorage.setItem('sj.sfx', on ? '1' : '0'); } catch { /* */ } if (this.sfx) this.sfx.gain.value = on ? 0.6 : 0; }

  private tone(dest: AudioNode, type: OscillatorType, freq: number, t: number, dur: number, vol: number, opts: { slideTo?: number; vib?: boolean; attack?: number } = {}) {
    const c = this.ctx!;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (opts.slideTo) o.frequency.exponentialRampToValueAtTime(opts.slideTo, t + dur);
    if (opts.vib) {
      const l = c.createOscillator(); const lg = c.createGain();
      l.frequency.value = 5.5; lg.gain.value = freq * 0.012;
      l.connect(lg).connect(o.frequency); l.start(t + 0.08); l.stop(t + dur + 0.05);
    }
    const a = opts.attack ?? 0.005;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.02);
  }

  private hit(dest: AudioNode, t: number, dur: number, vol: number, hp: number) {
    const c = this.ctx!;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(dest); s.start(t); s.stop(t + dur);
  }

  private schedule() {
    const c = this.ctx!;
    while (this.nextTime < c.currentTime + 0.25) {
      this.playStep(this.step, this.nextTime);
      this.nextTime += this.spb; this.step = (this.step + 1) % 128;
    }
  }

  private playStep(step: number, t: number) {
    const m = this.music;
    const section = Math.floor(step / 32) % 4;          // A A B A
    const s = step % 32;
    const bar = Math.floor(s / 8), pos = s % 8;
    const useB = section === 2;
    const mel = useB ? MEL_B : MEL_A;
    const [root, tones] = (useB ? PROG_B : PROG_A)[bar];

    // melody (skip on 1st A pass for an intro feel)
    if (section !== 0 || step >= 16) {
      const n = mel[s];
      if (n > 0) {
        let len = 1; while (mel[(s + len) % 32] === -1 && s + len < 32) len++;
        this.tone(m, 'square', NOTE(n), t, len * this.spb * 0.95, 0.09, { vib: len > 1 });
        this.tone(m, 'triangle', NOTE(n + 12), t, len * this.spb * 0.6, 0.03);
      }
    }
    // bass: bouncy root-fifth
    const bn = pos % 4 === 0 ? root - 12 : pos % 4 === 2 ? root - 12 + 7 : 0;
    if (bn) this.tone(m, 'triangle', NOTE(bn), t, this.spb * 1.6, 0.28);
    // off-beat chord stabs
    if (pos % 2 === 1) for (const iv of tones) this.tone(m, 'square', NOTE(root + 12 + iv), t, this.spb * 0.45, 0.022);
    // sparkly arpeggio
    const ar = tones[pos % 3] + 24 + (pos >= 6 ? 12 : 0);
    this.tone(m, 'sine', NOTE(root + ar), t, this.spb * 0.5, 0.025);
    // drums
    if (pos === 0 || pos === 4) this.tone(m, 'sine', 140, t, 0.18, 0.55, { slideTo: 45 });
    if (pos === 2 || pos === 6) this.hit(m, t, 0.12, 0.22, 1800);
    this.hit(m, t, 0.03, 0.06, 7000);
    if (s === 31) this.hit(m, t, 0.25, 0.12, 3000);
  }

  play(name: 'click' | 'jump' | 'land' | 'open' | 'close' | 'pop' | 'coin' | 'join' | 'paint' | 'error') {
    if (!this.ctx || !this.sfxOn) return;
    const t = this.ctx.currentTime, d = this.sfx;
    switch (name) {
      case 'click': this.tone(d, 'square', 880, t, 0.06, 0.12, { slideTo: 1320 }); break;
      case 'jump': this.tone(d, 'square', 300, t, 0.18, 0.12, { slideTo: 720 }); break;
      case 'land': this.hit(d, t, 0.08, 0.2, 400); break;
      case 'open': this.tone(d, 'triangle', 523, t, 0.1, 0.2); this.tone(d, 'triangle', 784, t + 0.07, 0.14, 0.2); break;
      case 'close': this.tone(d, 'triangle', 659, t, 0.08, 0.18); this.tone(d, 'triangle', 440, t + 0.06, 0.1, 0.18); break;
      case 'pop': this.tone(d, 'sine', 600, t, 0.1, 0.3, { slideTo: 1200 }); break;
      case 'coin': this.tone(d, 'square', 988, t, 0.08, 0.1); this.tone(d, 'square', 1319, t + 0.08, 0.2, 0.1); break;
      case 'join': [523, 659, 784, 1047].forEach((f, i) => this.tone(d, 'triangle', f, t + i * 0.07, 0.15, 0.15)); break;
      case 'paint': this.tone(d, 'sine', 1400 + Math.random() * 300, t, 0.04, 0.08); break;
      case 'error': this.tone(d, 'square', 200, t, 0.15, 0.12, { slideTo: 140 }); break;
    }
  }

  stop() { clearInterval(this.timer); }
}
