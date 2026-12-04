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
