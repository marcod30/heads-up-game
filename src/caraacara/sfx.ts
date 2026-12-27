import { audioContext } from '../lib/sound';
import { drum, envelope, filter, midiFreq, noise } from './synth';

// Efectos propios de Cara a Cara, sintetizados con Web Audio (sin archivos).
// Se les puede pasar otro contexto y salida para grabar una muestra.

/** ¡Ding! de campanilla al acertar: parciales inarmónicos que se apagan a distinto ritmo, como una campana. */
export function ding(ctx: BaseAudioContext | null = audioContext(), dest?: AudioNode, at?: number): void {
  if (!ctx) return;
  const out = dest ?? ctx.destination;
  const t = at ?? ctx.currentTime + 0.01;
  const base = 1318.5; // Mi6
  const partials: [ratio: number, gain: number, decay: number][] = [
    [0.5, 0.1, 1.3],
    [1, 0.32, 1.5],
    [2, 0.12, 0.9],
    [2.76, 0.1, 0.6],
    [3.76, 0.05, 0.4],
    [5.4, 0.03, 0.25],
  ];
  for (const [ratio, gain, decay] of partials) {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(base * ratio, t);
    o.connect(envelope(ctx, out, t, gain, decay, 0.002));
    o.start(t);
    o.stop(t + decay + 0.05);
  }
}

/** Zumbador de concurso al pasar o fallar: grave, áspero y seco. */
export function buzzer(ctx: BaseAudioContext | null = audioContext(), dest?: AudioNode, at?: number): void {
  if (!ctx) return;
  const out = dest ?? ctx.destination;
  const t = at ?? ctx.currentTime + 0.01;
  const len = 0.55;

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.22, t + 0.01);
  g.gain.setValueAtTime(0.22, t + len - 0.06);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  g.connect(out);

  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 2200;
  lowpass.connect(g);

  // Vibración rápida del volumen: le da el «brrr» de zumbador
  const trem = ctx.createGain();
  trem.gain.value = 0.7;
  trem.connect(lowpass);
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 38;
  const depth = ctx.createGain();
  depth.gain.value = 0.3;
  lfo.connect(depth).connect(trem.gain);
  lfo.start(t);
  lfo.stop(t + len + 0.05);

  for (const [type, f] of [
    ['sawtooth', 98],
    ['sawtooth', 103.8],
    ['square', 49],
  ] as const) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.connect(trem);
    o.start(t);
    o.stop(t + len + 0.05);
  }
}

/** Nota seca y casi pura, como un sónar, con un golpe sordo debajo. */
function ping(ctx: BaseAudioContext, out: AudioNode, t: number, midi: number, gain: number) {
  for (const [ratio, level, decay] of [
    [1, 1, 0.75],
    [2.01, 0.16, 0.3],
    [3.9, 0.07, 0.09],
  ]) {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(midiFreq(midi) * ratio, t);
    o.connect(envelope(ctx, out, t, gain * level, decay, 0.003));
    o.start(t);
    o.stop(t + decay + 0.05);
  }
}

/** Por cada segundo: notas, fuerza del golpe y barrido de ruido [volumen y brillo al empezar y al acabar]. */
const COUNTDOWN: Record<number, { notes: number[]; hit: number; sweep: [v0: number, v1: number, f0: number, f1: number] }> = {
  3: { notes: [76], hit: 0.45, sweep: [0.01, 0.03, 180, 260] },
  2: { notes: [64], hit: 0.65, sweep: [0.03, 0.08, 260, 600] },
  1: { notes: [76, 77], hit: 0.85, sweep: [0.08, 0.34, 600, 5200] }, // Mi y Fa a la vez: el roce que pide salir de ahí
};

/** Un segundo de la cuenta atrás (3, 2 o 1): una nota seca y, por debajo, un barrido que crece hasta la salida. */
export function countdownBeat(secs: number, ctx: BaseAudioContext | null = audioContext(), dest?: AudioNode, at?: number): void {
  const beat = COUNTDOWN[secs];
  if (!ctx || !beat) return;
  const out = dest ?? ctx.destination;
  const t = at ?? ctx.currentTime + 0.01;
  for (const midi of beat.notes) ping(ctx, out, t, midi, 0.34 / Math.sqrt(beat.notes.length));
  drum(ctx, out, t, beat.hit);

  const [v0, v1, f0, f1] = beat.sweep;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v0, t + 0.03);
  g.gain.exponentialRampToValueAtTime(v1, t + 0.97);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.03);
  g.connect(out);
  const lowpass = filter(ctx, 'lowpass', f0, 2);
  lowpass.frequency.setValueAtTime(f0, t);
  lowpass.frequency.exponentialRampToValueAtTime(f1, t + 1);
  lowpass.connect(g);
  noise(ctx, t, 1.05).connect(lowpass);
}

/** Final de la cuenta atrás: golpe de tambor y acorde seco de cuerdas en La menor. */
export function countdownGo(ctx: BaseAudioContext | null = audioContext(), dest?: AudioNode, at?: number): void {
  if (!ctx) return;
  const out = dest ?? ctx.destination;
  const t = at ?? ctx.currentTime + 0.01;
  drum(ctx, out, t, 1, 0.8);
  const lowpass = filter(ctx, 'lowpass', 4500);
  lowpass.frequency.setValueAtTime(4500, t);
  lowpass.frequency.exponentialRampToValueAtTime(700, t + 0.6);
  lowpass.connect(envelope(ctx, out, t, 0.08, 0.7, 0.008));
  for (const midi of [57, 64, 69, 72, 76]) {
    for (const detune of [-8, 8]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.detune.value = detune;
      o.frequency.setValueAtTime(midiFreq(midi), t);
      o.connect(lowpass);
      o.start(t);
      o.stop(t + 0.75);
    }
  }
}

/** Se acabó el tiempo: un golpe de tambor enorme que se queda retumbando. */
export function finalHit(ctx: BaseAudioContext | null = audioContext(), dest?: AudioNode, at?: number): void {
  if (!ctx) return;
  const t = at ?? ctx.currentTime + 0.01;
  const out = ctx.createGain();
  out.gain.value = 0.85;
  out.connect(dest ?? ctx.destination);
  // Saturación suave: engorda el golpe sin que se pase de volumen, y se oye mejor en altavoces pequeños
  const fat = ctx.createWaveShaper();
  fat.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 3));
  fat.connect(out);

  drum(ctx, fat, t, 0.95, 2);
  // Segundo parche, un poco después: suena a varios tambores a la vez
  drum(ctx, fat, t + 0.018, 0.4, 1.2);
  const rumble = filter(ctx, 'lowpass', 5000);
  rumble.frequency.setValueAtTime(5000, t);
  rumble.frequency.exponentialRampToValueAtTime(160, t + 1.5);
  rumble.connect(envelope(ctx, fat, t, 0.45, 2, 0.004));
  noise(ctx, t, 2.1).connect(rumble);
}
