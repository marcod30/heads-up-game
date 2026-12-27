// Piezas comunes para sintetizar la música y los efectos de Cara a Cara con Web Audio.

export const midiFreq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/** Volumen que sube deprisa y se apaga solo: para golpes y notas cortas. */
export function envelope(ctx: BaseAudioContext, dest: AudioNode, t: number, peak: number, dur: number, attack = 0.004) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(dest);
  return g;
}

export function filter(ctx: BaseAudioContext, type: BiquadFilterType, freq: number, q = 1, gain = 0) {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  f.gain.value = gain;
  return f;
}

let noiseBuffer: AudioBuffer | null = null;

/** Ruido blanco (en bucle, para que pueda durar lo que haga falta). */
export function noise(ctx: BaseAudioContext, t: number, dur: number): AudioBufferSourceNode {
  if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  src.start(t, Math.random() * 0.9);
  src.stop(t + dur);
  return src;
}

/** Tambor grave, con un golpe de parche en medios para que se oiga también en el altavoz del móvil. */
export function drum(ctx: BaseAudioContext, out: AudioNode, t: number, strength: number, dur = 0.45) {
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
  const skin = filter(ctx, 'lowpass', 1400);
  skin.connect(envelope(ctx, out, t, 0.3 * strength, 0.07, 0.002));
  noise(ctx, t, 0.1).connect(skin);
}
