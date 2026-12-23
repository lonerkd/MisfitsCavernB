// Integrated loudness of decoded sound, as ITU-R BS.1770-4 measures it (the "LUFS" / "LKFS" a broadcast spec quotes): K-weighting,
// 400 ms blocks at 75 % overlap, a gate at -70 and another 10 below the first pass. Also the sample peak, and the true peak (the
// peak between samples, which is what a converter actually plays): BS.1770-4 Annex 2 reads it at four times the sample rate. Pure: it
// takes the decoded channels, so the browser decodes and this measures. For 5.1 the LFE (fourth channel) is left out of the loudness
// and the surrounds weigh 1.41.

type Coeffs = { b: [number, number, number]; a: [number, number] };

function kWeighting(fs: number): [Coeffs, Coeffs] {
  const f1 = 1681.974450955533, g = 3.999843853973347, q1 = 0.7071752369554196;
  let k = Math.tan((Math.PI * f1) / fs);
  const vh = 10 ** (g / 20), vb = vh ** 0.4996667741545416;
  let a0 = 1 + k / q1 + k * k;
  const shelf: Coeffs = { b: [(vh + (vb * k) / q1 + k * k) / a0, (2 * (k * k - vh)) / a0, (vh - (vb * k) / q1 + k * k) / a0], a: [(2 * (k * k - 1)) / a0, (1 - k / q1 + k * k) / a0] };
  const f2 = 38.13547087602444, q2 = 0.5003270373238773;
  k = Math.tan((Math.PI * f2) / fs);
  a0 = 1 + k / q2 + k * k;
  const high: Coeffs = { b: [1, -2, 1], a: [(2 * (k * k - 1)) / a0, (1 - k / q2 + k * k) / a0] };
  return [shelf, high];
}

function biquad(x: Float32Array, c: Coeffs): Float64Array {
  const y = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = c.b[0] * x[i] + c.b[1] * x1 + c.b[2] * x2 - c.a[0] * y1 - c.a[1] * y2;
    y[i] = v; x2 = x1; x1 = x[i]; y2 = y1; y1 = v;
  }
  return y;
}

export interface Loudness { lufs: number | null; peakDb: number | null; /** dBTP; null where there is no sound to read. Left out by older callers. */ truePeakDb?: number | null }

// The 4× interpolator: for each of the three points between two samples, a 12-tap windowed-sinc filter (Hann window over ±6
// samples), each phase normalised to unit gain. Within about 0.2 dB of the reference filter on programme material, which is the
// accuracy the measure is quoted to.
const TAPS = 12, HALF = TAPS / 2;
const PHASES: Float64Array[] = [1, 2, 3].map((p) => {
  const h = new Float64Array(TAPS);
  let sum = 0;
  for (let j = 0; j < TAPS; j++) {
    const d = j - (HALF - 1) - p / 4; // distance from sample n - (HALF-1) + j to the point n + p/4
    const x = Math.PI * d;
    const w = 0.5 * (1 + Math.cos((Math.PI * d) / HALF));
    h[j] = (Math.abs(d) < 1e-12 ? 1 : Math.sin(x) / x) * w;
    sum += h[j];
  }
  for (let j = 0; j < TAPS; j++) h[j] /= sum;
  return h;
});

/**
 * The largest absolute value of the signal at four times its sample rate. Only the stretches whose neighbouring samples come within
 * 6 dB of the peak found so far are interpolated: a point between two samples cannot rise further above them than that on real
 * programme, so the rest is skipped and a long file stays quick.
 */
export function truePeak(ch: Float32Array): number {
  let peak = 0;
  for (let i = 0; i < ch.length; i++) { const a = Math.abs(ch[i]); if (a > peak) peak = a; }
  const n = ch.length;
  for (let i = 0; i + 1 < n; i++) {
    const near = Math.max(Math.abs(ch[i]), Math.abs(ch[i + 1]));
    if (near < peak * 0.5 || near === 0) continue;
    for (const h of PHASES) {
      let v = 0;
      for (let j = 0; j < TAPS; j++) {
        const k = i - (HALF - 1) + j;
        if (k >= 0 && k < n) v += h[j] * ch[k];
      }
      const a = Math.abs(v);
      if (a > peak) peak = a;
    }
  }
  return peak;
}

const BLOCK_S = 0.4, STEP_S = 0.1;

export function measureLoudness(channels: Float32Array[], sampleRate: number): Loudness {
  if (channels.length === 0 || !(sampleRate > 0)) return { lufs: null, peakDb: null, truePeakDb: null };
  let peak = 0;
  for (const ch of channels) for (let i = 0; i < ch.length; i++) { const a = Math.abs(ch[i]); if (a > peak) peak = a; }
  const peakDb = peak > 0 ? 20 * Math.log10(peak) : null;
  let tp = 0;
  for (const ch of channels) { const t = truePeak(ch); if (t > tp) tp = t; }
  const truePeakDb = tp > 0 ? Math.round(20 * Math.log10(tp) * 10) / 10 : null;

  const [shelf, high] = kWeighting(sampleRate);
  const weights = channels.map((_, i) => (channels.length >= 6 && i === 3 ? 0 : channels.length >= 5 && i >= 4 ? 1.41 : 1));
  // Prefix sums of the squared, weighted signal, so each block's mean square is two reads.
  const n = channels[0].length;
  const sums = channels.map((ch) => {
    const f = biquad(biquad(ch, shelf) as unknown as Float32Array, high);
    const p = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) p[i + 1] = p[i] + f[i] * f[i];
    return p;
  });
  const block = Math.round(BLOCK_S * sampleRate), step = Math.round(STEP_S * sampleRate);
  if (n < block) return { lufs: null, peakDb, truePeakDb };
  const energies: number[] = [];
  for (let s = 0; s + block <= n; s += step) {
    let e = 0;
    for (let c = 0; c < sums.length; c++) e += weights[c] * ((sums[c][s + block] - sums[c][s]) / block);
    energies.push(e);
  }
  const lufs = (e: number) => -0.691 + 10 * Math.log10(e);
  const gated = energies.filter((e) => e > 0 && lufs(e) > -70);
  if (gated.length === 0) return { lufs: null, peakDb, truePeakDb };
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const relative = lufs(mean(gated)) - 10;
  const kept = gated.filter((e) => lufs(e) > relative);
  return { lufs: kept.length ? Math.round(lufs(mean(kept)) * 10) / 10 : null, peakDb: peakDb === null ? null : Math.round(peakDb * 10) / 10, truePeakDb };
}
