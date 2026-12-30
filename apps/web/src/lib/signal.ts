/**
 * The sound analysis behind the listening visual. Written for NJC+: it turns the
 * samples being heard into 48 levels, low notes first, plus the shape of the wave.
 */
export const signalBands = 48;
export const signalSize = 2048;

/** Radix-2 transform, in place. Lengths must be a power of two. */
export function transform(real: Float32Array, imaginary: Float32Array) {
  const size = real.length;
  for (let index = 1, other = 0; index < size; index += 1) {
    let bit = size >> 1;
    for (; other & bit; bit >>= 1) other ^= bit;
    other ^= bit;
    if (index < other) {
      [real[index], real[other]] = [real[other]!, real[index]!];
      [imaginary[index], imaginary[other]] = [imaginary[other]!, imaginary[index]!];
    }
  }
  for (let span = 2; span <= size; span <<= 1) {
    const half = span >> 1, angle = (-2 * Math.PI) / span, stepReal = Math.cos(angle), stepImaginary = Math.sin(angle);
    for (let start = 0; start < size; start += span) {
      let turnReal = 1, turnImaginary = 0;
      for (let offset = start; offset < start + half; offset += 1) {
        const far = offset + half;
        const farReal = real[far]! * turnReal - imaginary[far]! * turnImaginary, farImaginary = real[far]! * turnImaginary + imaginary[far]! * turnReal;
        real[far] = real[offset]! - farReal; imaginary[far] = imaginary[offset]! - farImaginary;
        real[offset] = real[offset]! + farReal; imaginary[offset] = imaginary[offset]! + farImaginary;
        const nextReal = turnReal * stepReal - turnImaginary * stepImaginary;
        turnImaginary = turnReal * stepImaginary + turnImaginary * stepReal; turnReal = nextReal;
      }
    }
  }
}

/** Measures one moment of sound. Reuses its memory, so it can run on every frame. */
export function createAnalyser(sampleRate: number, bands = signalBands, size = signalSize) {
  const real = new Float32Array(size), imaginary = new Float32Array(size), levels = new Float32Array(bands);
  const window = Float32Array.from({ length: size }, (_, index) => 0.5 - 0.5 * Math.cos((2 * Math.PI * index) / (size - 1)));
  const low = 45, high = Math.min(11_000, sampleRate * 0.46), width = sampleRate / size;
  // Even steps of pitch, not of frequency, which is how pitch is heard.
  const edges = Array.from({ length: bands + 1 }, (_, index) => (low * (high / low) ** (index / bands)) / width);
  return function measure(samples: Float32Array) {
    for (let index = 0; index < size; index += 1) { real[index] = (samples[index] ?? 0) * window[index]!; imaginary[index] = 0; }
    transform(real, imaginary);
    for (let band = 0; band < bands; band += 1) {
      const from = Math.max(1, Math.floor(edges[band]!)), to = Math.min(size / 2 - 1, Math.max(from, Math.ceil(edges[band + 1]!) - 1));
      let peak = 0;
      for (let bin = from; bin <= to; bin += 1) peak = Math.max(peak, Math.hypot(real[bin]!, imaginary[bin]!));
      const loudness = 20 * Math.log10((peak * 4) / size + 1e-7);
      // High notes carry far less energy, so they are lifted to be seen as they are heard.
      levels[band] = Math.min(1, Math.max(0, (loudness + 62 + (band / bands) * 16) / 62));
    }
    return levels;
  };
}

/** Rises at once and settles slowly, the way a meter needle does. */
export function settle(previous: number, next: number, seconds: number) {
  return next > previous ? previous + (next - previous) * Math.min(1, seconds * 28) : previous + (next - previous) * Math.min(1, seconds * 7);
}
