import { audioContext } from '../lib/sound';

// Música de duelo compuesta para el juego y sintetizada en el momento con Web Audio:
// no hay ficheros que descargar ni derechos de terceros.
// Bucle de 4 compases en La menor (Am – F – Dm – E) con bajo pulsante, bombo, charles y un arpegio.
// Cuando a alguien le quedan menos de 10 s se acelera y entran palmas.

const BARS = [
  { bass: 45, chord: [57, 60, 64] }, // Am
  { bass: 41, chord: [57, 60, 65] }, // F
  { bass: 38, chord: [57, 62, 65] }, // Dm
  { bass: 40, chord: [56, 59, 64] }, // E
];
const ARP = [0, 1, 2, 1, 0, 2, 1, 2];
const BPM = 118;
const BPM_HOT = 146;
const LOOKAHEAD = 0.12;

const freq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

export class DuelMusic {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private nextTime = 0;
  private hot = false;

  get playing() {
    return this.timer !== null;
  }

  start() {
    if (this.timer) return;
    const ctx = audioContext();
    if (!ctx) return;
    this.ctx = ctx;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + 0.8);
    master.connect(ctx.destination);
    this.master = master;
    if (!this.noise) {
      const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noise = buf;
    }
    this.step = 0;
    this.nextTime = ctx.currentTime + 0.05;
    this.timer = setInterval(() => this.schedule(), 25);
  }

  stop() {
    if (!this.timer) return;
    clearInterval(this.timer);
    this.timer = null;
    const { ctx, master } = this;
    if (ctx && master) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.3);
      setTimeout(() => master.disconnect(), 400);
    }
    this.master = null;
  }

  setHot(hot: boolean) {
    this.hot = hot;
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx) return;
    // Si la pestaña estuvo dormida, no intentamos recuperar los pasos perdidos.
    if (this.nextTime < ctx.currentTime - 0.2) this.nextTime = ctx.currentTime + 0.02;
    while (this.nextTime < ctx.currentTime + LOOKAHEAD) {
      this.playStep(this.step, this.nextTime);
      this.nextTime += 60 / (this.hot ? BPM_HOT : BPM) / 4;
      this.step++;
    }
  }

  private playStep(step: number, t: number) {
    const bar = BARS[Math.floor(step / 16) % BARS.length];
    const s = step % 16;
    if (s % 4 === 0) this.kick(t);
    if (s % 2 === 0) this.bass(freq(bar.bass + (s % 4 === 2 ? 12 : 0)), t);
    if (s % 4 === 2) this.hat(t, 0.16);
    else if (this.hot && s % 2 === 1) this.hat(t, 0.07);
    if (this.hot && (s === 4 || s === 12)) this.clap(t);
    // El arpegio entra a partir del segundo compás
    if (step >= 16) this.lead(freq(bar.chord[ARP[s % ARP.length]] + 12), t);
  }

  private env(t: number, peak: number, dur: number) {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(this.master!);
    return g;
  }

  private kick(t: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    osc.connect(this.env(t, 0.9, 0.2));
    osc.start(t);
    osc.stop(t + 0.22);
  }

  private bass(f: number, t: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f, t);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(this.hot ? 1400 : 700, t);
    filter.Q.value = 6;
    osc.connect(filter).connect(this.env(t, 0.22, 0.13));
    osc.start(t);
    osc.stop(t + 0.15);
  }

  private lead(f: number, t: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(f, t);
    osc.connect(this.env(t, this.hot ? 0.06 : 0.04, 0.09));
    osc.start(t);
    osc.stop(t + 0.1);
  }

  private noiseHit(t: number, type: BiquadFilterType, cutoff: number, peak: number, dur: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = cutoff;
    src.connect(filter).connect(this.env(t, peak, dur));
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  private hat(t: number, peak: number) {
    this.noiseHit(t, 'highpass', 7000, peak, 0.05);
  }

  private clap(t: number) {
    this.noiseHit(t, 'bandpass', 1500, 0.35, 0.14);
  }
}
