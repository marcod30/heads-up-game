import { audioContext } from '../lib/sound';

// Música de duelo compuesta para el juego y sintetizada en el momento con Web Audio:
// no hay ficheros que descargar ni derechos de terceros.
//
// Ambiente de suspense de concurso: bajo pulsante en La menor con giro frigio (Am – Am – B♭ – E),
// un reloj que hace tic-tac, latidos de corazón, un colchón oscuro y notas disonantes (segundas menores).
// Cuando a alguien le quedan menos de 10 s todo se acelera, el bajo pasa a semicorcheas,
// el corazón late en cada pulso y entra un redoble que crece.

interface Bar {
  bass: number;
  pad: number[];
  stab: number;
}

const BARS: Bar[] = [
  { bass: 45, pad: [57, 60, 64], stab: 76 }, // Am
  { bass: 45, pad: [57, 60, 64], stab: 72 }, // Am
  { bass: 46, pad: [58, 62, 65], stab: 77 }, // B♭ (segunda menor: la más inquietante)
  { bass: 40, pad: [56, 59, 64], stab: 80 }, // E (con sol sostenido: pide volver a La menor)
];
const BPM = 96;
const BPM_HOT = 126;
const LOOKAHEAD = 0.12;

const freq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

export class DuelMusic {
  private ctx: BaseAudioContext | null = null;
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
    this.attach(ctx, ctx.destination);
    this.master!.gain.exponentialRampToValueAtTime(0.55, ctx.currentTime + 1.2);
    this.step = 0;
    this.nextTime = ctx.currentTime + 0.05;
    this.timer = setInterval(() => this.schedule(), 25);
  }

  /** Prepara la salida de audio (también la usa la grabación de prueba). */
  attach(ctx: BaseAudioContext, destination: AudioNode) {
    this.ctx = ctx;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.connect(destination);
    this.master = master;
    if (!this.noise) {
      const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noise = buf;
    }
    return master;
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

  /** Duración de una semicorchea con el tempo actual. */
  stepSeconds() {
    return 60 / (this.hot ? BPM_HOT : BPM) / 4;
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx) return;
    // Si la pestaña estuvo dormida, no intentamos recuperar los pasos perdidos.
    if (this.nextTime < ctx.currentTime - 0.2) this.nextTime = ctx.currentTime + 0.02;
    while (this.nextTime < ctx.currentTime + LOOKAHEAD) {
      this.playStep(this.step, this.nextTime);
      this.nextTime += this.stepSeconds();
      this.step++;
    }
  }

  playStep(step: number, t: number) {
    const bar = BARS[Math.floor(step / 16) % BARS.length];
    const s = step % 16;
    const hot = this.hot;
    const barLen = this.stepSeconds() * 16;

    // Colchón oscuro que dura todo el compás
    if (s === 0) for (const n of bar.pad) this.pad(freq(n), t, barLen);

    // Bajo pulsante: corcheas (semicorcheas con poco tiempo)
    if (hot || s % 2 === 0) this.bass(freq(bar.bass), t, hot);

    // Tic-tac del reloj en cada corchea
    if (s % 2 === 0) this.tick(s % 4 === 0 ? 2300 : 1650, t);

    // Latido: «pum-pum» dos veces por compás (en cada pulso con poco tiempo)
    if (hot ? s % 4 === 0 : s === 0 || s === 8) this.heart(t, 1);
    if (hot ? s % 4 === 1 : s === 3 || s === 11) this.heart(t, 0.6);

    // Nota disonante (segunda menor) al empezar los compases pares
    if (s === 0 && (hot || Math.floor(step / 16) % 2 === 1)) this.stab(freq(bar.stab), t);

    // Redoble que crece durante cada compás cuando queda poco tiempo
    if (hot) this.snare(t, 0.04 + (s / 15) * 0.16);
  }

  private env(t: number, peak: number, dur: number, attack = 0.006) {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(this.master!);
    return g;
  }

  private osc(type: OscillatorType, f: number, t: number, dur: number, out: AudioNode, detune = 0) {
    const o = this.ctx!.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.detune.value = detune;
    o.connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  }

  private filter(type: BiquadFilterType, f: number, q = 1) {
    const flt = this.ctx!.createBiquadFilter();
    flt.type = type;
    flt.frequency.value = f;
    flt.Q.value = q;
    return flt;
  }

  private bass(f: number, t: number, hot: boolean) {
    const flt = this.filter('lowpass', hot ? 1100 : 750, 9);
    flt.connect(this.env(t, hot ? 0.2 : 0.24, 0.12));
    this.osc('sawtooth', f, t, 0.12, flt);
    this.osc('square', f / 2, t, 0.12, flt);
  }

  private pad(f: number, t: number, len: number) {
    const flt = this.filter('lowpass', 650, 2);
    flt.connect(this.env(t, 0.035, len, len * 0.4));
    this.osc('sawtooth', f, t, len, flt, -8);
    this.osc('sawtooth', f, t, len, flt, 8);
  }

  private tick(f: number, t: number) {
    const flt = this.filter('bandpass', f, 6);
    flt.connect(this.env(t, 0.22, 0.035, 0.002));
    this.osc('square', f, t, 0.04, flt);
  }

  private heart(t: number, strength: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.14);
    o.connect(this.env(t, 0.85 * strength, 0.22, 0.004));
    o.start(t);
    o.stop(t + 0.25);
    // Un poco de «golpe» para que se oiga en altavoces pequeños
    const click = this.filter('lowpass', 900, 1);
    click.connect(this.env(t, 0.12 * strength, 0.05, 0.002));
    this.noiseSource(t, 0.06).connect(click);
  }

  private stab(f: number, t: number) {
    // Dos notas a un semitono: el choque crea inquietud.
    for (const [mult, detune] of [
      [1, 0],
      [Math.pow(2, 1 / 12), 6],
    ] as const) {
      const flt = this.filter('lowpass', 2600, 1);
      flt.connect(this.env(t, 0.045, 1.4, 0.03));
      this.osc('sawtooth', f * mult, t, 1.4, flt, detune);
    }
  }

  private snare(t: number, peak: number) {
    const flt = this.filter('bandpass', 1800, 0.8);
    flt.connect(this.env(t, peak, 0.08, 0.002));
    this.noiseSource(t, 0.1).connect(flt);
  }

  private noiseSource(t: number, dur: number) {
    const src = this.ctx!.createBufferSource();
    src.buffer = this.noise;
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur);
    return src;
  }
}
