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

// Theme "Adventure Road" (RPG map) — original, 100 BPM, C major, calm and wandering.
const MAP_A = [
  72, -1, 76, -1, 79, -1, 77, 76,   74, -1, -1, 72, 74, 76, -1, 0,
  72, -1, 76, 79, 84, -1, 83, 81,   79, -1, -1, -1, 0, 0, 76, 77,
];
const MAP_B = [
  81, -1, 79, 77, 76, -1, 74, 72,   74, -1, 76, 77, 79, -1, -1, 0,
  77, -1, 76, 74, 72, -1, 74, 76,   72, -1, -1, -1, 0, 0, 0, 0,
];
const MAJ = [0, 4, 7], MIN = [0, 3, 7];
const MAP_PA: [number, number[]][] = [[48, MAJ], [45, MIN], [53, MAJ], [55, MAJ]];
const MAP_PB: [number, number[]][] = [[53, MAJ], [52, MIN], [50, MIN], [55, MAJ]];
// Theme "Clash of Crates" (RPG battle) — original, 150 BPM, A minor, driving.
const BAT_A = [
  69, -1, 72, 69, 76, -1, 74, 72,   71, -1, 72, 74, 71, -1, 67, -1,
  69, -1, 72, 69, 76, -1, 79, 77,   76, 74, 72, 71, 69, -1, -1, 0,
];
const BAT_B = [
  77, -1, 76, 74, 72, -1, 74, 76,   79, -1, 77, 76, 74, -1, 71, -1,
  72, 74, 76, 77, 79, -1, 81, -1,   80, -1, -1, 76, -1, -1, 0, 0,
];
const BAT_PA: [number, number[]][] = [[45, MIN], [43, MAJ], [41, MAJ], [40, MAJ]];
const BAT_PB: [number, number[]][] = [[41, MAJ], [43, MAJ], [45, MIN], [40, MAJ]];

// Theme "Doom Bell" (boss battle) — original, 132 BPM, D Phrygian with a raised 7th: low, heavy and ominous.
const BOSS_A = [
  62, -1, -1, 63, 62, -1, 58, -1,   57, -1, -1, -1, 0, 0, 62, 63,
  65, -1, 63, 62, 63, -1, 61, -1,   62, -1, -1, -1, 0, 0, 0, 0,
];
const BOSS_B = [
  69, -1, 70, 69, 67, -1, 65, -1,   63, -1, 65, 67, 68, -1, -1, -1,
  70, -1, 69, 68, 67, -1, 65, 63,   62, -1, -1, -1, -1, -1, 0, 0,
];
const DIM = [0, 3, 6];
const BOSS_PA: [number, number[]][] = [[50, MIN], [51, MAJ], [50, MIN], [49, DIM]];
const BOSS_PB: [number, number[]][] = [[46, MAJ], [44, MAJ], [43, MIN], [45, MAJ]];

// Theme "Paint Studio" (skin editor) — original, 96 BPM, G major, mellow music-box feel.
const ED_A = [
  79, -1, 83, -1, 81, 79, 76, -1,   74, -1, 76, 79, -1, -1, 0, 0,
  79, -1, 83, 86, 84, -1, 83, 81,   83, -1, -1, -1, 0, 0, 0, 0,
];
const ED_B = [
  76, -1, 79, 81, 83, -1, 81, 79,   78, -1, 76, 74, -1, 76, 78, -1,
  79, -1, 76, -1, 74, -1, 71, 74,   79, -1, -1, -1, 0, 0, 0, 0,
];
const ED_PA: [number, number[]][] = [[55, MAJ], [52, MIN], [48, MAJ], [50, MAJ]];
const ED_PB: [number, number[]][] = [[48, MAJ], [47, MIN], [45, MIN], [50, MAJ]];

export type Track = 'lobby' | 'map' | 'battle' | 'boss' | 'editor';
interface Song { bpm: number; a: number[]; b: number[]; pa: [number, number[]][]; pb: [number, number[]][]; }
const SONGS: Record<Track, Song> = {
  lobby: { bpm: 124, a: MEL_A, b: MEL_B, pa: PROG_A, pb: PROG_B },
  map: { bpm: 100, a: MAP_A, b: MAP_B, pa: MAP_PA, pb: MAP_PB },
  battle: { bpm: 150, a: BAT_A, b: BAT_B, pa: BAT_PA, pb: BAT_PB },
  boss: { bpm: 132, a: BOSS_A, b: BOSS_B, pa: BOSS_PA, pb: BOSS_PB },
  editor: { bpm: 96, a: ED_A, b: ED_B, pa: ED_PA, pb: ED_PB },
};

export type SfxName = 'prize' | 'click' | 'jump' | 'land' | 'open' | 'close' | 'pop' | 'coin' | 'join' | 'paint' | 'error'
  | 'punch' | 'slash' | 'claw' | 'bite' | 'bone' | 'shoot' | 'arrow' | 'crossbow' | 'bolt' | 'cast' | 'magic' | 'holy'
  | 'miss' | 'crit' | 'block' | 'armor' | 'heal' | 'weaken' | 'rally' | 'ko' | 'bless' | 'stab' | 'pierce'
  | 'arrr' | 'yoho' | 'harhar' | 'plunder' | 'growl';

export class Audio {
  ctx: AudioContext | null = null;
  private music!: GainNode; private sfx!: GainNode; private noise!: AudioBuffer;
  musicOn = true; sfxOn = true;
  private step = 0; private nextTime = 0; private timer = 0;
  private track: Track | null = 'lobby';
  private get spb() { return 60 / SONGS[this.track ?? 'lobby'].bpm / 2; } // seconds per 8th

  /** Switch the background music (null = silence, e.g. while a jingle plays). Starts from the top. */
  setTrack(t: Track | null) {
    if (t === this.track) return;
    this.track = t; this.step = 0;
    if (this.ctx) this.nextTime = Math.max(this.nextTime, this.ctx.currentTime + 0.12);
  }

  /** Short one-off tunes on the music channel: a fanfare for winning, a sad slide for losing. */
  jingle(kind: 'win' | 'lose') {
    if (!this.ctx) return;
    this.setTrack(null);
    const t = this.ctx.currentTime + 0.05, m = this.music;
    if (kind === 'win') {
      const mel: [number, number, number][] = [[72, 0, 0.12], [76, 0.12, 0.12], [79, 0.24, 0.12], [84, 0.36, 0.42], [79, 0.84, 0.12], [84, 0.96, 0.12], [88, 1.08, 0.9]];
      for (const [n, at, d] of mel) { this.tone(m, 'square', NOTE(n), t + at, d, 0.11, { vib: d > 0.3 }); this.tone(m, 'triangle', NOTE(n - 12), t + at, d, 0.08); }
      for (const [r, at] of [[48, 0], [53, 0.36], [55, 0.84], [48, 1.08]] as const) for (const iv of MAJ) this.tone(m, 'triangle', NOTE(r + iv), t + at, 0.5, 0.06);
      this.tone(m, 'sine', 140, t + 0.36, 0.2, 0.5, { slideTo: 45 }); this.tone(m, 'sine', 140, t + 1.08, 0.3, 0.5, { slideTo: 45 });
      this.hit(m, t + 1.08, 0.5, 0.12, 3000);
    } else {
      const mel: [number, number, number][] = [[72, 0, 0.3], [71, 0.32, 0.3], [70, 0.64, 0.3], [69, 0.96, 1.1]];
      for (const [n, at, d] of mel) { this.tone(m, 'square', NOTE(n), t + at, d, 0.09, { vib: d > 0.5 }); this.tone(m, 'triangle', NOTE(n - 24), t + at, d, 0.14); }
      this.tone(m, 'triangle', NOTE(57), t + 0.96, 1.2, 0.1, { slideTo: NOTE(45) });
    }
  }

  constructor() {
    try {
      this.musicOn = localStorage.getItem('sj.music') !== '0'; this.sfxOn = localStorage.getItem('sj.sfx') !== '0';
      // the old 150% / 50% defaults are gone: everyone starts back at the volumes from before the sliders
      if (localStorage.getItem('sj.volReset') !== '1') { localStorage.removeItem('sj.musicVol'); localStorage.removeItem('sj.sfxVol'); localStorage.setItem('sj.volReset', '1'); }
      const mv = localStorage.getItem('sj.musicVol'), sv = localStorage.getItem('sj.sfxVol');
      if (mv !== null && isFinite(+mv)) this.musicVol = Math.max(0, Math.min(2, +mv));
      if (sv !== null && isFinite(+sv)) this.sfxVol = Math.max(0, Math.min(2, +sv));
    } catch { /* */ }
  }
  /** Volume sliders, 1 = how loud it was before the sliders (both start at 100%). */
  musicVol = 1; sfxVol = 1;
  private get musicGain() { return this.musicOn ? 0.32 * this.musicVol : 0; }
  private get sfxGain() { return this.sfxOn ? 0.6 * this.sfxVol : 0; }
  setMusicVol(v: number) { this.musicVol = v; try { localStorage.setItem('sj.musicVol', String(v)); } catch { /* */ } if (this.music) { const g = this.music.gain; const t = this.ctx!.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(this.musicGain, t + 0.015); } } // right away (a tiny ramp, a jump clicks), so the tick plays at the new volume
  setSfxVol(v: number) { this.sfxVol = v; try { localStorage.setItem('sj.sfxVol', String(v)); } catch { /* */ } if (this.sfx) this.ramp(this.sfx.gain, this.sfxGain); }
  /** Gain changes glide over a few ms: setting .value straight jumps the wave and clicks. */
  private ramp(p: AudioParam, v: number) { const t = this.ctx!.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(v, t + 0.015); }

  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctx();
    // a limiter at the end: loud moments (kick + bass + chords + sound effects together) went over full scale and
    // clipped, which is the crackle; this squeezes just those peaks instead
    const lim = this.ctx.createDynamicsCompressor();
    lim.threshold.value = -6; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.15;
    lim.connect(this.ctx.destination);
    const master = this.ctx.createGain(); master.gain.value = 0.8; master.connect(lim);
    this.music = this.ctx.createGain(); this.music.gain.value = this.musicGain; this.music.connect(master);
    this.sfx = this.ctx.createGain(); this.sfx.gain.value = this.sfxGain; this.sfx.connect(master);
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

  setMusic(on: boolean) { this.musicOn = on; try { localStorage.setItem('sj.music', on ? '1' : '0'); } catch { /* */ } if (this.music) this.music.gain.setTargetAtTime(this.musicGain, this.ctx!.currentTime, 0.1); }
  setSfx(on: boolean) { this.sfxOn = on; try { localStorage.setItem('sj.sfx', on ? '1' : '0'); } catch { /* */ } if (this.sfx) this.ramp(this.sfx.gain, this.sfxGain); }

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

  /** An angry shouted voice: a few rough, slightly out-of-tune saws and a high edge, run through a distortion and an
   *  open "AH" vowel, shaken fast so it rasps like a strained throat, with breathy noise on top. Pitch goes f0 -> f1. */
  private yell(dest: AudioNode, f0: number, f1: number, t: number, dur: number, vol: number) {
    const c = this.ctx!;
    const sh = c.createWaveShaper(); const k = 28, n = 1024, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i * 2) / n - 1; curve[i] = ((1 + k) * x) / (1 + k * Math.abs(x)); }
    sh.curve = curve;
    const vowel = c.createBiquadFilter(); vowel.type = 'bandpass'; vowel.frequency.setValueAtTime(1100, t); vowel.frequency.linearRampToValueAtTime(1600, t + dur * 0.3); vowel.Q.value = 1.1;
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.03); g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    const rasp = c.createGain(); rasp.gain.value = 0.7; // shaken fast: the strained, gravelly throat
    const lfo = c.createOscillator(); const lg = c.createGain(); lfo.frequency.value = 31; lg.gain.value = 0.3; lfo.connect(lg).connect(rasp.gain); lfo.start(t); lfo.stop(t + dur + 0.05);
    sh.connect(vowel).connect(rasp).connect(g).connect(dest);
    for (const [type, m, v] of [['sawtooth', 1, 0.5], ['sawtooth', 1.018, 0.4], ['sawtooth', 0.982, 0.4], ['square', 2, 0.2]] as [OscillatorType, number, number][]) {
      const o = c.createOscillator(); const og = c.createGain(); o.type = type;
      o.frequency.setValueAtTime(f0 * m, t); o.frequency.exponentialRampToValueAtTime(f1 * m, t + dur);
      og.gain.value = v; o.connect(og).connect(sh); o.start(t); o.stop(t + dur + 0.02);
    }
    const s = c.createBufferSource(); s.buffer = this.noise; // breath pushed through the shout
    const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 1800; nf.Q.value = 0.8;
    const ng = c.createGain(); ng.gain.setValueAtTime(vol * 0.5, t); ng.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(nf).connect(ng).connect(dest); s.start(t); s.stop(t + dur);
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
    // the page stalled (loading, a heavy frame) and the clock ran past us: start again from now instead of
    // firing all the missed notes at once in a burst
    if (this.nextTime < c.currentTime) this.nextTime = c.currentTime + 0.03;
    while (this.nextTime < c.currentTime + 0.25) {
      if (this.track && this.musicGain > 0) this.playStep(this.step, this.nextTime); // (music off or at 0: no notes made at all, it just keeps time)
      this.nextTime += this.spb; this.step = (this.step + 1) % 128;
    }
    // the Shell Dance's boss music, on top of the background music, as loud as the nearest dancer is close
    const d = this.dance;
    if (d) {
      const spb = 60 / SONGS.boss.bpm / 2;
      if (d.next < c.currentTime) d.next = c.currentTime + 0.05;
      while (d.next < c.currentTime + 0.25) { this.playStep(d.step, d.next, 'boss', d.gain, spb); d.next += spb; d.step = (d.step + 1) % 128; }
      if (d.vol <= 0 && c.currentTime - d.quietAt > 0.6) { const g = d.gain; setTimeout(() => g.disconnect(), 3000); this.dance = null; }
    }
  }

  private dance: { gain: GainNode; step: number; next: number; vol: number; quietAt: number } | null = null;
  /** Boss music coming from someone doing the Shell Dance: 0 = nobody near (it fades out and stops), up to 1 right
   *  next to them. It's an emote's sound, so it goes through the sound effects channel: the SFX volume and on/off apply. */
  setDanceMusic(vol: number) {
    const c = this.ctx; if (!c) return;
    if (vol <= 0 && !this.dance) return;
    if (!this.dance) { const g = c.createGain(); g.gain.value = 0; g.connect(this.sfx); this.dance = { gain: g, step: 0, next: c.currentTime + 0.05, vol: 0, quietAt: 0 }; }
    const d = this.dance;
    if (vol <= 0 && d.vol > 0) d.quietAt = c.currentTime;
    d.vol = vol; d.gain.gain.setTargetAtTime(vol, c.currentTime, 0.15);
  }

  private playStep(step: number, t: number, kind: Track = this.track ?? 'lobby', m: AudioNode = this.music, spb = this.spb) {
    const song = SONGS[kind];
    const section = Math.floor(step / 32) % 4;          // A A B A
    const s = step % 32;
    const bar = Math.floor(s / 8), pos = s % 8;
    const useB = section === 2;
    const mel = useB ? song.b : song.a;
    const [root, tones] = (useB ? song.pb : song.pa)[bar];

    // melody (skip on 1st A pass for an intro feel)
    if (section !== 0 || step >= 16) {
      const n = mel[s];
      if (n > 0) {
        let len = 1; while (mel[(s + len) % 32] === -1 && s + len < 32) len++;
        if (kind === 'editor') { // music-box lead: bright sine with a soft octave shimmer
          this.tone(m, 'sine', NOTE(n), t, len * spb * 1.1, 0.17, { attack: 0.005 });
          this.tone(m, 'triangle', NOTE(n + 12), t, spb * 0.5, 0.035);
        } else if (kind === 'boss') { // a dark organ: sawtooth lead doubled an octave down, slow vibrato on held notes
          this.tone(m, 'sawtooth', NOTE(n), t, len * spb * 0.95, 0.06, { vib: len > 1, attack: 0.02 });
          this.tone(m, 'square', NOTE(n - 12), t, len * spb * 0.95, 0.05, { attack: 0.02 });
        } else if (kind === 'map') { // soft flute-like lead
          this.tone(m, 'triangle', NOTE(n), t, len * spb * 0.95, 0.16, { vib: len > 1, attack: 0.03 });
          this.tone(m, 'sine', NOTE(n + 12), t, len * spb * 0.7, 0.03);
        } else {
          this.tone(m, 'square', NOTE(n), t, len * spb * 0.95, kind === 'battle' ? 0.1 : 0.09, { vib: len > 1 });
          this.tone(m, 'triangle', NOTE(n + 12), t, len * spb * 0.6, 0.03);
        }
      }
    }
    if (kind === 'battle') {
      // pumping 8th-note bass, power-chord stabs, kick/snare/hats
      this.tone(m, 'sawtooth', NOTE(root - 12 + (pos % 2 ? 12 : 0)), t, spb * 0.8, 0.07);
      this.tone(m, 'triangle', NOTE(root - 12), t, spb * 0.9, 0.16);
      if (pos === 0 || pos === 3 || pos === 6) for (const iv of [0, 7, 12]) this.tone(m, 'square', NOTE(root + 12 + iv), t, spb * 0.5, 0.02);
      if (pos % 4 === 0 || pos === 7) this.tone(m, 'sine', 150, t, 0.16, 0.6, { slideTo: 45 });
      if (pos === 2 || pos === 6) this.hit(m, t, 0.14, 0.26, 1500);
      this.hit(m, t, 0.03, 0.07, 7000);
      if (s === 31) this.hit(m, t, 0.3, 0.14, 2500);
      return;
    }
    if (kind === 'boss') {
      // a tolling low bell at the top of every section, a held choir-like chord, a galloping low bass,
      // double kicks, a heavy snare and tom rolls into the next phrase
      if (s === 0) { this.tone(m, 'sine', NOTE(root - 24), t, spb * 14, 0.35); this.tone(m, 'triangle', NOTE(root - 12) * 2.76, t, spb * 10, 0.05); this.hit(m, t, 0.8, 0.08, 400); }
      if (pos === 0) for (const iv of tones) { this.tone(m, 'sawtooth', NOTE(root + iv) * 1.003, t, spb * 7.5, 0.016, { attack: 0.25 }); this.tone(m, 'triangle', NOTE(root + iv), t, spb * 7.5, 0.03, { attack: 0.25 }); }
      const gallop = pos % 4 === 3 ? 0 : 1; // da-da-dum
      if (gallop) this.tone(m, 'sawtooth', NOTE(root - 24 + (pos === 6 ? 1 : 0)), t, spb * 0.7, 0.09);
      this.tone(m, 'triangle', NOTE(root - 24), t, spb * 0.9, 0.14);
      if (pos % 2 === 0 || pos === 7) this.tone(m, 'sine', 130, t, 0.18, 0.7, { slideTo: 40 });
      if (pos === 4) { this.hit(m, t, 0.22, 0.3, 900); this.thud(m, t, 0.25, 0.25, 700); }
      if (pos % 2 === 1) this.hit(m, t, 0.02, 0.05, 8000);
      if (s >= 28) this.tone(m, 'sine', [220, 180, 150, 120][s - 28], t, 0.2, 0.4, { slideTo: 70 });
      return;
    }
    if (kind === 'editor') {
      // soft plucked bass on the beat, broken-chord plucks, a quiet brush on the off-beats
      if (pos % 4 === 0) this.tone(m, 'triangle', NOTE(root - 12), t, spb * 3, 0.2);
      if (pos % 4 === 2) this.tone(m, 'triangle', NOTE(root - 12 + 7), t, spb * 1.5, 0.12);
      this.tone(m, 'triangle', NOTE(root + 12 + tones[[0, 2, 1, 2][pos % 4]]), t, spb * 0.8, 0.045);
      if (pos === 0) this.tone(m, 'sine', 110, t, 0.15, 0.18, { slideTo: 55 });
      if (pos % 4 === 2) this.hit(m, t, 0.06, 0.04, 5000);
      return;
    }
    if (kind === 'map') {
      // gentle walking bass, rolling arpeggio, light shaker
      if (pos % 2 === 0) this.tone(m, 'triangle', NOTE(root - 12 + (pos === 4 ? 7 : 0)), t, spb * 1.8, 0.22);
      this.tone(m, 'sine', NOTE(root + 12 + tones[pos % 3] + (pos >= 4 ? 12 : 0)), t, spb * 0.9, 0.05);
      if (pos === 0) this.tone(m, 'sine', 120, t, 0.2, 0.3, { slideTo: 50 });
      if (pos % 2 === 1) this.hit(m, t, 0.04, 0.05, 6000);
      return;
    }
    // bass: bouncy root-fifth
    const bn = pos % 4 === 0 ? root - 12 : pos % 4 === 2 ? root - 12 + 7 : 0;
    if (bn) this.tone(m, 'triangle', NOTE(bn), t, spb * 1.6, 0.28);
    // off-beat chord stabs
    if (pos % 2 === 1) for (const iv of tones) this.tone(m, 'square', NOTE(root + 12 + iv), t, spb * 0.45, 0.022);
    // sparkly arpeggio
    const ar = tones[pos % 3] + 24 + (pos >= 6 ? 12 : 0);
    this.tone(m, 'sine', NOTE(root + ar), t, spb * 0.5, 0.025);
    // drums
    if (pos === 0 || pos === 4) this.tone(m, 'sine', 140, t, 0.18, 0.55, { slideTo: 45 });
    if (pos === 2 || pos === 6) this.hit(m, t, 0.12, 0.22, 1800);
    this.hit(m, t, 0.03, 0.06, 7000);
    if (s === 31) this.hit(m, t, 0.25, 0.12, 3000);
  }

  /** Low thump: band-passed noise, for punches, bites and explosions. */
  private thud(dest: AudioNode, t: number, dur: number, vol: number, freq: number) {
    const c = this.ctx!;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.3), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(dest); s.start(t); s.stop(t + dur);
  }

  /** A short tick for each step of a volume slider, through that channel, so it's exactly as loud as the
   *  slider is set (always the same note, so only the loudness changes). */
  volTick(channel: 'music' | 'sfx') {
    if (!this.ctx) return;
    const on = channel === 'music' ? this.musicOn : this.sfxOn;
    if (!on) return;
    const t = this.ctx.currentTime;
    this.tone(channel === 'music' ? this.music : this.sfx, 'triangle', 780, t, 0.07, 0.35);
  }

  play(name: SfxName) {
    if (!this.ctx || !this.sfxOn) return;
    const t = this.ctx.currentTime, d = this.sfx;
    switch (name) {
      case 'click': this.tone(d, 'square', 880, t, 0.06, 0.12, { slideTo: 1320 }); break;
      case 'jump': this.tone(d, 'square', 300, t, 0.18, 0.066, { slideTo: 720 }); break;
      case 'land': this.hit(d, t, 0.08, 0.11, 400); break;
      case 'open': this.tone(d, 'triangle', 523, t, 0.1, 0.2); this.tone(d, 'triangle', 784, t + 0.07, 0.14, 0.2); break;
      case 'close': this.tone(d, 'triangle', 659, t, 0.08, 0.18); this.tone(d, 'triangle', 440, t + 0.06, 0.1, 0.18); break;
      case 'pop': this.tone(d, 'sine', 600, t, 0.1, 0.3, { slideTo: 1200 }); break;
      case 'prize': // a shiny treasure fanfare: a quick rising sparkle, a bright chord, then twinkles
        [784, 988, 1175, 1568, 1976].forEach((f, i) => this.tone(d, 'triangle', f, t + i * 0.06, 0.18, 0.16));
        [1047, 1319, 1568, 2093].forEach((f) => this.tone(d, 'sine', f, t + 0.34, 1.1, 0.12, { vib: true }));
        [2637, 3136, 2794, 3520, 3136].forEach((f, i) => this.tone(d, 'sine', f, t + 0.5 + i * 0.11, 0.12, 0.07));
        break;
      case 'coin': this.tone(d, 'square', 988, t, 0.08, 0.1); this.tone(d, 'square', 1319, t + 0.08, 0.2, 0.1); break;
      case 'join': [523, 659, 784, 1047].forEach((f, i) => this.tone(d, 'triangle', f, t + i * 0.07, 0.15, 0.15)); break;
      case 'paint': this.tone(d, 'sine', 1400 + Math.random() * 300, t, 0.04, 0.08); break;
      case 'error': this.tone(d, 'square', 200, t, 0.15, 0.12, { slideTo: 140 }); break;
      // ---- battle: one per attack style ----
      case 'punch': this.thud(d, t, 0.14, 0.7, 900); this.tone(d, 'sine', 160, t, 0.12, 0.3, { slideTo: 70 }); break;
      case 'slash': this.hit(d, t, 0.16, 0.35, 2500); this.tone(d, 'sawtooth', 1800, t, 0.12, 0.05, { slideTo: 500 }); break;
      case 'claw': [0, 0.05, 0.1].forEach(k => this.hit(d, t + k, 0.08, 0.3, 3200)); this.tone(d, 'sawtooth', 220, t, 0.18, 0.08, { slideTo: 110 }); break;
      case 'bite': this.thud(d, t, 0.1, 0.6, 1500); this.thud(d, t + 0.09, 0.12, 0.6, 1100); this.tone(d, 'square', 140, t + 0.09, 0.1, 0.08, { slideTo: 80 }); break;
      case 'bone': [0, 0.04, 0.08].forEach((k, i) => this.tone(d, 'square', 900 - i * 150, t + k, 0.05, 0.08)); this.hit(d, t, 0.06, 0.25, 4000); break;
      case 'shoot': this.hit(d, t, 0.18, 0.18, 5000); this.tone(d, 'triangle', 1200, t, 0.15, 0.08, { slideTo: 400 }); break;
      case 'arrow': this.thud(d, t, 0.08, 0.5, 2000); this.tone(d, 'square', 300, t, 0.05, 0.06); break;
      case 'crossbow': this.hit(d, t, 0.04, 0.35, 3000); this.tone(d, 'square', 220, t, 0.04, 0.1); this.hit(d, t + 0.03, 0.12, 0.22, 5500); this.tone(d, 'triangle', 900, t + 0.03, 0.12, 0.08, { slideTo: 250 }); break; // click of the trigger, then a hard twang
      case 'bolt': this.thud(d, t, 0.1, 0.65, 1600); this.hit(d, t, 0.05, 0.3, 2800); this.tone(d, 'square', 240, t, 0.06, 0.08, { slideTo: 150 }); break; // heavier thunk than an arrow
      case 'cast': this.tone(d, 'sine', 500, t, 0.25, 0.12, { slideTo: 1500, vib: true }); this.tone(d, 'triangle', 750, t + 0.03, 0.22, 0.06, { slideTo: 2200 }); break;
      case 'magic': [1047, 1319, 1568].forEach((f, i) => this.tone(d, 'triangle', f, t + i * 0.035, 0.18, 0.08)); this.thud(d, t, 0.1, 0.35, 1200); break;
      case 'holy': [784, 988, 1175, 1568].forEach((f, i) => this.tone(d, 'sine', f, t + i * 0.05, 0.35, 0.09)); this.hit(d, t, 0.2, 0.08, 6000); break;
      // ---- battle: outcomes ----
      case 'miss': this.hit(d, t, 0.22, 0.12, 3500); this.tone(d, 'sine', 700, t, 0.2, 0.05, { slideTo: 350 }); break;
      case 'crit': this.thud(d, t, 0.45, 0.9, 1400); this.tone(d, 'square', 220, t, 0.3, 0.12, { slideTo: 55 }); this.hit(d, t, 0.3, 0.2, 2000); this.tone(d, 'square', 1319, t + 0.02, 0.12, 0.06); break;
      case 'block': this.tone(d, 'square', 1500, t, 0.09, 0.08); this.tone(d, 'triangle', 2400, t, 0.25, 0.07); this.hit(d, t, 0.05, 0.2, 5000); break;
      case 'armor': this.tone(d, 'triangle', 1100, t, 0.16, 0.07); this.tone(d, 'triangle', 1650, t, 0.14, 0.04); break;
      case 'heal': [659, 880, 1175].forEach((f, i) => this.tone(d, 'sine', f, t + i * 0.06, 0.2, 0.1)); break;
      case 'weaken': this.tone(d, 'sawtooth', 500, t, 0.4, 0.07, { slideTo: 120, vib: true }); this.tone(d, 'sine', 300, t + 0.05, 0.35, 0.08, { slideTo: 90 }); break;
      case 'rally': [392, 523, 659, 784].forEach((f, i) => this.tone(d, 'square', f, t + i * 0.08, i === 3 ? 0.3 : 0.1, 0.07)); break;
      case 'bless': [1047, 1319, 1568, 2093].forEach((f, i) => this.tone(d, 'sine', f, t + i * 0.04, 0.5, 0.07, { vib: true })); this.tone(d, 'triangle', 523, t, 0.5, 0.06); break;
      case 'stab': this.hit(d, t, 0.07, 0.4, 3500); this.thud(d, t + 0.02, 0.1, 0.45, 1300); this.tone(d, 'square', 700, t, 0.06, 0.06, { slideTo: 300 }); break;
      // pirate battle cries: gruff growly voices made of a buzzy low note with a wobble and a breathy rasp
      case 'arrr': this.yell(d, 360, 280, t, 0.8, 0.2); break; // a long, furious, high "ARRRR!"
      case 'yoho': this.yell(d, 380, 420, t, 0.2, 0.18); this.yell(d, 520, 340, t + 0.22, 0.5, 0.2); break; // a sharp, angry "yo-HOOO!"
      case 'harhar': [0, 0.17, 0.34].forEach((k, i) => this.yell(d, 420 - i * 20, 330 - i * 15, t + k, 0.14, 0.19)); break; // barked "HAR! HAR! HAR!"
      case 'plunder': this.yell(d, 300, 400, t, 0.22, 0.16); this.yell(d, 480, 330, t + 0.22, 0.6, 0.21); this.hit(d, t + 0.22, 0.3, 0.1, 2500); break; // a snarl into a screaming yell
      case 'pierce': this.tone(d, 'square', 2200, t, 0.05, 0.06); this.tone(d, 'triangle', 1400, t + 0.03, 0.12, 0.06, { slideTo: 2800 }); this.hit(d, t, 0.05, 0.15, 6000); break;
      // Enemy Coins won: a low, rotten zombie growl with a wet crunch on top
      case 'growl': this.yell(d, 140, 95, t, 0.7, 0.22); this.tone(d, 'sawtooth', 70, t, 0.6, 0.12, { slideTo: 50, vib: true }); this.thud(d, t + 0.12, 0.12, 0.5, 900); this.hit(d, t + 0.14, 0.18, 0.22, 1800); this.thud(d, t + 0.3, 0.1, 0.4, 700); break;
      case 'ko': this.thud(d, t, 0.35, 0.6, 600); this.tone(d, 'square', 400, t, 0.4, 0.08, { slideTo: 80 }); break;
    }
  }

  stop() { clearInterval(this.timer); }
}
