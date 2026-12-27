import { audioContext } from '../lib/sound';
import { drum, envelope, filter, midiFreq, noise } from './synth';

// Música de duelo compuesta para el juego y sintetizada en el momento con Web Audio:
// no hay ficheros que descargar ni derechos de terceros.
//
// Pieza para cuerdas y tambores en La menor, con giro frigio (Si bemol) y acentos cruzados (3+3+4+3+3).
// Tiene cuatro partes que van sumando instrumentos sin cambiar de tempo:
//  - calm: chelos sueltos sobre una nota tenida, un latido y un tic-tac muy suave
//  - tense: los chelos tocan sin parar, entran contrabajos, tambores y un violín agudo
//  - intense: violines a la octava, acordes en trémolo y percusión continua
//  - climax: todo sube de semitono en semitono; dura lo que los últimos segundos del reloj
// Y 'hush': silencio (queda solo la sala) justo antes del golpe final.

export type Mood = 'calm' | 'tense' | 'intense' | 'climax' | 'hush';

interface Bar {
  /** Notas del ostinato de chelo, de grave a aguda. */
  cello: [number, number, number, number];
  /** Acorde tenido o en trémolo. */
  chord: number[];
  /** Nota larga del violín agudo. */
  line: number;
}

const BARS: Bar[] = [
  { cello: [45, 52, 57, 60], chord: [57, 60, 64], line: 76 }, // Am
  { cello: [48, 52, 57, 60], chord: [57, 60, 64], line: 76 }, // Am/C
  { cello: [46, 53, 58, 62], chord: [58, 62, 65], line: 77 }, // B♭
  { cello: [40, 52, 56, 59], chord: [56, 59, 64], line: 76 }, // E
  { cello: [45, 52, 57, 60], chord: [57, 60, 64], line: 81 }, // Am
  { cello: [50, 53, 57, 62], chord: [57, 62, 65], line: 81 }, // Dm
  { cello: [46, 53, 58, 62], chord: [58, 62, 65], line: 82 }, // B♭
  { cello: [40, 50, 56, 59], chord: [56, 62, 64], line: 80 }, // E7
];

/** Orden en que el ostinato recorre las notas del compás, en semicorcheas. */
const OSTINATO = [0, 2, 1, 0, 3, 2, 0, 1, 2, 3, 0, 2, 1, 0, 3, 2];
/** Acentos 3+3+4+3+3: [semicorchea]: fuerza del tambor. */
const ACCENTS: Record<number, number> = { 0: 1, 3: 0.45, 6: 0.6, 10: 0.85, 13: 0.5 };

const BPM = 96;
const STEP = 60 / BPM / 4;
const BAR = STEP * 16;
const LOOKAHEAD = 0.12;
const VOLUME = 0.9;

interface Graph {
  ctx: BaseAudioContext;
  /** Salida final: aquí se hace el fundido al parar. */
  master: GainNode;
  /** Todos los instrumentos, antes de la reverberación: aquí se hace el silencio previo al golpe. */
  mix: GainNode;
  low: AudioNode;
  high: AudioNode;
  sustain: GainNode;
  tremolo: AudioNode;
  vibrato: AudioNode;
  lfos: OscillatorNode[];
}

export class DuelMusic {
  private g: Graph | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private nextTime = 0;
  /** Parte pedida y parte que está sonando: se cambia al llegar a medio compás para no romper el ritmo. */
  private mood: Mood = 'calm';
  private current: Mood = 'calm';
  private climaxStep = 0;

  get playing() {
    return this.timer !== null;
  }

  start() {
    if (this.timer) return;
    const ctx = audioContext();
    if (!ctx) return;
    this.attach(ctx, ctx.destination);
    this.nextTime = ctx.currentTime + 0.05;
    this.timer = setInterval(() => this.schedule(), 25);
  }

  /** Monta los instrumentos y la sala (también lo usa la grabación de prueba). */
  attach(ctx: BaseAudioContext, destination: AudioNode) {
    // Evita que la suma de capas sature el altavoz.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.18;
    const master = ctx.createGain();
    // Entra casi de golpe: la cuenta atrás ya ha preparado el ambiente.
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(VOLUME, ctx.currentTime + 0.15);
    limiter.connect(master).connect(destination);

    const mix = ctx.createGain();
    mix.connect(limiter);
    const room = ctx.createConvolver();
    room.buffer = roomImpulse(ctx);
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    mix.connect(room).connect(wet).connect(limiter);

    const lfos: OscillatorNode[] = [];
    const lfo = (freq: number, amount: number, type: OscillatorType = 'sine') => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      const depth = ctx.createGain();
      depth.gain.value = amount;
      o.connect(depth);
      o.start();
      lfos.push(o);
      return depth;
    };

    const sustain = ctx.createGain();
    sustain.connect(stringBody(ctx, mix, 0));
    // Trémolo en fusas: el arco va y viene muy rápido sobre la cuerda
    const tremolo = ctx.createGain();
    tremolo.gain.value = 0.6;
    lfo(2 / STEP, 0.4, 'triangle').connect(tremolo.gain);
    tremolo.connect(stringBody(ctx, mix, -0.15));

    this.g = {
      ctx,
      master,
      mix,
      low: stringBody(ctx, mix, 0.3),
      high: stringBody(ctx, mix, -0.35),
      sustain,
      tremolo,
      vibrato: lfo(5.4, 9),
      lfos,
    };
    this.step = 0;
    this.climaxStep = 0;
    this.current = this.mood;
  }

  stop() {
    if (!this.timer) return;
    clearInterval(this.timer);
    this.timer = null;
    const g = this.g;
    this.g = null;
    if (!g) return;
    const t = g.ctx.currentTime;
    g.master.gain.cancelScheduledValues(t);
    g.master.gain.setValueAtTime(g.master.gain.value, t);
    g.master.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    for (const o of g.lfos) o.stop(t + 0.35);
    setTimeout(() => g.master.disconnect(), 400);
  }

  setMood(mood: Mood) {
    this.mood = mood;
  }

  /** Duración de una semicorchea. */
  stepSeconds() {
    return STEP;
  }

  private schedule() {
    const ctx = this.g?.ctx;
    if (!ctx) return;
    // Si la pestaña estuvo dormida, no intentamos recuperar los pasos perdidos.
    if (this.nextTime < ctx.currentTime - 0.2) this.nextTime = ctx.currentTime + 0.02;
    while (this.nextTime < ctx.currentTime + LOOKAHEAD) {
      this.playStep(this.step, this.nextTime);
      this.nextTime += STEP;
      this.step++;
    }
  }

  playStep(step: number, t: number) {
    if (!this.g) return;
    const s = step % 16;
    const bar = BARS[Math.floor(step / 16) % BARS.length];
    const changed = this.changeMood(s, t);
    if (this.current === 'hush') return;
    if (this.current === 'climax') {
      this.climax(this.climaxStep++, t);
      return;
    }
    this.drone(bar, s, t, changed);
    this.ostinato(bar, s, t);
    this.percussion(s, t);
  }

  /** El clímax y el silencio van con el reloj, así que entran y salen al momento; el resto espera a medio compás. */
  private changeMood(s: number, t: number): boolean {
    const from = this.current;
    const to = this.mood;
    if (from === to) return false;
    const urgent = [from, to].some((m) => m === 'climax' || m === 'hush');
    if (!urgent && s % 8 !== 0) return false;
    this.current = to;
    const { mix, sustain } = this.g!;
    if (to === 'climax' && from !== 'hush') this.climaxStep = 0;
    if (to === 'hush') mix.gain.setTargetAtTime(0, t, 0.03);
    else if (from === 'hush') mix.gain.setTargetAtTime(1, t, 0.02);
    // Lo que quede sonando del acorde anterior deja sitio al clímax.
    if (to === 'climax' || to === 'hush') sustain.gain.setTargetAtTime(0.15, t, 0.1);
    else if (urgent) sustain.gain.setTargetAtTime(1, t, 0.05);
    return true;
  }

  /** Notas largas. Si se cambia de parte a medio compás, el acorde nuevo entra ya con lo que quede. */
  private drone(bar: Bar, s: number, t: number, changed: boolean) {
    if (s !== 0 && !changed) return;
    const { sustain, tremolo } = this.g!;
    const len = BAR - s * STEP + 0.15;
    const root = bar.cello[0];
    if (this.current === 'calm') {
      this.bowed(sustain, root, t, len, 0.055, 700);
      this.bowed(sustain, root + 7 > 56 ? root : root + 12, t, len, 0.03, 900);
      this.bowed(sustain, bar.chord[1], t, len, 0.016, 1100);
      return;
    }
    if (this.current === 'tense') {
      this.bowed(sustain, root, t, len, 0.05, 800);
      this.bowed(sustain, bar.line, t, len, 0.022, 3200);
      return;
    }
    this.bowed(sustain, bar.line, t, len, 0.022, 4200);
    this.bowed(sustain, bar.line - 12, t, len, 0.022, 3200);
    for (const n of bar.chord) this.bowed(tremolo, n, t, len, 0.05, 2600);
  }

  /** Notas cortas y saltadas: el motor de la pieza. */
  private ostinato(bar: Bar, s: number, t: number) {
    const { low, high } = this.g!;
    const accent = ACCENTS[s];
    const note = bar.cello[OSTINATO[s]];
    if (this.current === 'calm') {
      if (accent) this.plucked(low, note, t, 0.11 + accent * 0.05, 0.26);
      return;
    }
    const hard = this.current === 'intense';
    this.plucked(low, note, t, accent ? 0.2 + accent * 0.06 : 0.1, accent ? 0.2 : 0.13);
    // Contrabajos en los acentos
    if (accent) this.plucked(low, bar.cello[0] - 12, t, hard ? 0.26 : 0.2, 0.32);
    if (hard) this.plucked(high, note + 12, t, accent ? 0.17 : 0.09, accent ? 0.17 : 0.12);
  }

  private percussion(s: number, t: number) {
    const { ctx, mix } = this.g!;
    const accent = ACCENTS[s];
    if (this.current === 'calm') {
      if (s === 0 || s === 10) drum(ctx, mix, t, s === 0 ? 0.4 : 0.25);
    } else if (this.current === 'tense') {
      if (accent) drum(ctx, mix, t, accent * 0.55);
    } else {
      drum(ctx, mix, t, accent ? accent * 0.75 : 0.12, accent ? 0.45 : 0.15);
      if (s % 2 === 0) this.shaker(t, s % 4 === 0 ? 0.05 : 0.03);
    }
    // El reloj, muy de fondo; en la parte más intensa desaparece
    if (this.current !== 'intense' && s % 4 === 0) this.tick(s % 8 === 0 ? 2300 : 1650, t);
  }

  /** Acorde disminuido que sube un semitono en cada pulso sobre un pedal de Mi, con el tambor cada vez más seguido. */
  private climax(k: number, t: number) {
    const { ctx, mix, low, high, tremolo } = this.g!;
    const beat = Math.min(Math.floor(k / 4), 11);
    const grow = Math.min(k / 32, 1);
    if (k % 4 === 0) {
      for (const interval of [0, 3, 6, 9]) {
        this.bowed(tremolo, 64 + beat + interval, t, STEP * 4 + 0.08, 0.04 + grow * 0.045, 2600 + grow * 2600, 0.05);
      }
      this.bowed(tremolo, 76 + beat, t, STEP * 4 + 0.08, 0.03 + grow * 0.03, 5000, 0.05);
    }
    this.plucked(low, k % 2 === 0 ? 40 : 41, t, 0.2 + grow * 0.1, 0.16);
    this.plucked(high, 52 + beat + (k % 2 === 0 ? 0 : 12), t, 0.12 + grow * 0.08, 0.13);
    if (k % 4 === 0) this.plucked(low, 28, t, 0.3, 0.4);
    if (k % 2 === 0 || k >= 16) drum(ctx, mix, t, (k % 4 === 0 ? 0.75 : 0.35) + grow * 0.2, 0.3);
    this.shaker(t, 0.03 + grow * 0.05);
  }

  /** Nota tenida de una sección de cuerda: tres arcos algo desafinados, con vibrato. */
  private bowed(out: AudioNode, midi: number, t: number, len: number, level: number, bright: number, attack = 0.35) {
    const { ctx, vibrato } = this.g!;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(level, t + Math.min(attack, len * 0.4));
    env.gain.setValueAtTime(level, t + len - 0.12);
    env.gain.linearRampToValueAtTime(0, t + len);
    env.connect(out);
    const tone = filter(ctx, 'lowpass', bright, 0.6);
    tone.connect(env);
    for (const detune of [-8, 1, 9]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = midiFreq(midi);
      o.detune.value = detune + (Math.random() - 0.5) * 4;
      vibrato.connect(o.detune);
      o.connect(tone);
      o.start(t);
      o.stop(t + len + 0.02);
      o.onended = () => vibrato.disconnect(o.detune);
    }
  }

  /** Nota corta con el arco saltado: ataque áspero que se apaga y se oscurece enseguida. */
  private plucked(out: AudioNode, midi: number, t: number, level: number, dur: number) {
    const { ctx } = this.g!;
    // Nadie toca clavado: unos milisegundos y una pizca de fuerza de diferencia
    const at = t + Math.random() * 0.007;
    const peak = level * (0.92 + Math.random() * 0.16);
    const tone = filter(ctx, 'lowpass', 900, 0.8);
    tone.frequency.setValueAtTime(1400 + peak * 14000, at);
    tone.frequency.exponentialRampToValueAtTime(700, at + dur);
    tone.connect(envelope(ctx, out, at, peak, dur, 0.011));
    // Las notas suaves van con un solo arco y sin roce: no se nota y gasta bastante menos
    const soft = level <= 0.1;
    for (const detune of soft ? [0] : [-6, 7]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = midiFreq(midi);
      o.detune.value = detune;
      o.connect(tone);
      o.start(at);
      o.stop(at + dur + 0.02);
    }
    if (soft) return;
    // Roce del arco al morder la cuerda
    const bite = filter(ctx, 'bandpass', 2600, 0.8);
    bite.connect(envelope(ctx, out, at, peak * 0.35, 0.035, 0.003));
    noise(ctx, at, 0.05).connect(bite);
  }

  private shaker(t: number, level: number) {
    const { ctx, mix } = this.g!;
    const flt = filter(ctx, 'highpass', 5200, 0.7);
    flt.connect(envelope(ctx, mix, t, level, 0.05, 0.004));
    noise(ctx, t, 0.07).connect(flt);
  }

  private tick(f: number, t: number) {
    const { ctx, mix } = this.g!;
    const flt = filter(ctx, 'bandpass', f, 6);
    flt.connect(envelope(ctx, mix, t, 0.045, 0.035, 0.002));
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = f;
    o.connect(flt);
    o.start(t);
    o.stop(t + 0.06);
  }
}

/** La caja del instrumento: resonancias de madera y agudos suavizados; `pan` lo coloca en la sala. */
function stringBody(ctx: BaseAudioContext, out: AudioNode, pan: number): AudioNode {
  const wood = filter(ctx, 'peaking', 290, 1.1, 4);
  const nose = filter(ctx, 'peaking', 1150, 1.4, -4);
  const bridge = filter(ctx, 'peaking', 2700, 1.2, 3.5);
  const air = filter(ctx, 'highshelf', 5500, 0.7, -9);
  const place = ctx.createStereoPanner();
  place.pan.value = pan;
  wood.connect(nose).connect(bridge).connect(air).connect(place).connect(out);
  return wood;
}

let impulse: AudioBuffer | null = null;

/** Respuesta de una sala mediana: ruido que se apaga y se oscurece, distinto en cada oído. */
function roomImpulse(ctx: BaseAudioContext): AudioBuffer {
  if (impulse && impulse.sampleRate === ctx.sampleRate) return impulse;
  const len = Math.floor(ctx.sampleRate * 1.6);
  impulse = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let smooth = 0;
    for (let i = 0; i < len; i++) {
      const x = i / len;
      smooth += (Math.random() * 2 - 1 - smooth) * (0.55 - 0.45 * x);
      data[i] = smooth * Math.pow(1 - x, 3.2);
    }
  }
  return impulse;
}
