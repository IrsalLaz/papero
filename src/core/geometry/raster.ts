/** RGBA pixels, row by row. Structurally compatible with ImageData, but usable in any thread or test. */
export interface Raster {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export function createRaster(width: number, height: number, fill = 255): Raster {
  const data = new Uint8ClampedArray(width * height * 4);
  data.fill(fill);
  return { width, height, data };
}

/** Rec. 709 luma per pixel, 0..255. */
export function toGray(raster: Raster): Float32Array {
  const { width, height, data } = raster;
  const gray = new Float32Array(width * height);
  for (let i = 0; i < gray.length; i++) {
    const o = i * 4;
    gray[i] = 0.2126 * (data[o] ?? 0) + 0.7152 * (data[o + 1] ?? 0) + 0.0722 * (data[o + 2] ?? 0);
  }
  return gray;
}

/** Area-averaging downscale of a gray image so its longer side is at most `maxSide`. */
export function downscaleGray(
  gray: Float32Array,
  width: number,
  height: number,
  maxSide: number,
): { gray: Float32Array; width: number; height: number } {
  const factor = Math.max(1, Math.ceil(Math.max(width, height) / maxSide));
  if (factor === 1) return { gray, width, height };
  const w = Math.floor(width / factor);
  const h = Math.floor(height / factor);
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let dy = 0; dy < factor; dy++) {
        const row = (y * factor + dy) * width;
        for (let dx = 0; dx < factor; dx++) sum += gray[row + x * factor + dx] ?? 0;
      }
      out[y * w + x] = sum / (factor * factor);
    }
  }
  return { gray: out, width: w, height: h };
}

/** Separable box blur with clamped edges, repeated `passes` times (three passes ≈ Gaussian). */
export function boxBlur(
  values: Float32Array,
  width: number,
  height: number,
  radius: number,
  passes = 3,
): Float32Array {
  if (radius < 1) return values;
  const size = radius * 2 + 1;
  const at = (array: Float32Array, index: number) => array[index] ?? 0;
  let src = values;

  for (let pass = 0; pass < passes; pass++) {
    const tmp = new Float32Array(src.length);
    const dst = new Float32Array(src.length);

    for (let y = 0; y < height; y++) {
      const row = y * width;
      let sum = 0;
      for (let k = -radius; k <= radius; k++)
        sum += at(src, row + Math.min(width - 1, Math.max(0, k)));
      for (let x = 0; x < width; x++) {
        tmp[row + x] = sum / size;
        sum +=
          at(src, row + Math.min(width - 1, x + radius + 1)) -
          at(src, row + Math.max(0, x - radius));
      }
    }

    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++)
        sum += at(tmp, Math.min(height - 1, Math.max(0, k)) * width + x);
      for (let y = 0; y < height; y++) {
        dst[y * width + x] = sum / size;
        sum +=
          at(tmp, Math.min(height - 1, y + radius + 1) * width + x) -
          at(tmp, Math.max(0, y - radius) * width + x);
      }
    }

    src = dst;
  }
  return src;
}
