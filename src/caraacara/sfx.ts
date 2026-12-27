import { audioContext } from '../lib/sound';

// Efectos propios de Cara a Cara, sintetizados con Web Audio (sin archivos).
// Se les puede pasar otro contexto y salida para grabar una muestra.

function envelope(ctx: BaseAudioContext, dest: AudioNode, t: number, peak: number, dur: number, attack = 0.004) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(dest);
  return g;
}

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

let noiseBuffer: AudioBuffer | null = null;

function noise(ctx: BaseAudioContext, t: number, dur: number): AudioBufferSourceNode {
  if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  src.start(t);
  src.stop(t + dur);
  return src;
}

/** Tambor grave, con un golpe de parche en medios para que se oiga también en el altavoz del móvil. */
function drum(ctx: BaseAudioContext, out: AudioNode, t: number, strength: number, dur = 0.45) {
  for (const [from, to, gain, len] of [
    [135, 46, 0.6, dur],
    [330, 150, 0.2, 0.14],
  ]) {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + 0.12);
    o.connect(envelope(ctx, out, t, gain * strength, len, 0.003));
    o.start(t);
    o.stop(t + len + 0.05);
  }
  const skin = ctx.createBiquadFilter();
  skin.type = 'lowpass';
  skin.frequency.value = 1400;
  skin.connect(envelope(ctx, out, t, 0.3 * strength, 0.07, 0.002));
  noise(ctx, t, 0.1).connect(skin);
}

const midiFreq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/** Por cada segundo: notas entre las que suben las cuerdas y golpes de tambor [momento, fuerza]. */
const COUNTDOWN: Record<number, { from: number; to: number; level: number; hits: [at: number, strength: number][] }> = {
  3: { from: 64, to: 66, level: 0.05, hits: [[0, 0.8], [0.5, 0.3]] },
  2: { from: 66, to: 67, level: 0.07, hits: [[0, 0.9], [0.5, 0.45]] },
  1: { from: 67, to: 68, level: 0.095, hits: [[0, 1], [0.25, 0.4], [0.5, 0.55], [0.75, 0.7]] },
};

/**
 * Un segundo de la cuenta atrás (3, 2 o 1): tambores cada vez más seguidos y cuerdas en trémolo que
 * suben hasta sol sostenido, la nota que pide resolver en el La menor con el que arranca la música.
 */
export function countdownBeat(secs: number, ctx: BaseAudioContext | null = audioContext(), dest?: AudioNode, at?: number): void {
  const beat = COUNTDOWN[secs];
  if (!ctx || !beat) return;
  const out = dest ?? ctx.destination;
  const t = at ?? ctx.currentTime + 0.01;
  for (const [offset, strength] of beat.hits) drum(ctx, out, t + offset, strength);

  const len = 1;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(beat.level * 0.7, t + 0.03);
  g.gain.linearRampToValueAtTime(beat.level, t + len - 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.02);
  g.connect(out);
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 3200;
  lowpass.connect(g);

  // El trémolo: el arco va y viene muy rápido sobre la cuerda
  const bow = ctx.createGain();
  bow.gain.value = 0.65;
  bow.connect(lowpass);
  const lfo = ctx.createOscillator();
  lfo.type = 'triangle';
  lfo.frequency.value = 14;
  const depth = ctx.createGain();
  depth.gain.value = 0.35;
  lfo.connect(depth).connect(bow.gain);
  lfo.start(t);
  lfo.stop(t + len + 0.05);

  // La nota, su octava y un roce de semitono, con dos arcos un poco desafinados en cada una
  for (const interval of [0, 1, 12]) {
    for (const detune of [-9, 9]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.detune.value = detune;
      o.frequency.setValueAtTime(midiFreq(beat.from + interval), t);
      o.frequency.exponentialRampToValueAtTime(midiFreq(beat.to + interval), t + len);
      o.connect(bow);
      o.start(t);
      o.stop(t + len + 0.05);
    }
  }
}

/** Final de la cuenta atrás: golpe de tambor y acorde seco de cuerdas en La menor. */
export function countdownGo(ctx: BaseAudioContext | null = audioContext(), dest?: AudioNode, at?: number): void {
  if (!ctx) return;
  const out = dest ?? ctx.destination;
  const t = at ?? ctx.currentTime + 0.01;
  drum(ctx, out, t, 1.1, 0.8);
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.setValueAtTime(4500, t);
  lowpass.frequency.exponentialRampToValueAtTime(700, t + 0.6);
  lowpass.connect(envelope(ctx, out, t, 0.09, 0.7, 0.008));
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
