/**
 * The paper colour around a rectangle on a canvas: the per-channel median of pixels sampled just
 * outside its edges (PRD F10: whiteout matches the page background).
 */
export function samplePaperColor(
  canvas: HTMLCanvasElement,
  box: { x: number; y: number; width: number; height: number },
): string {
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context || canvas.width === 0) return '#ffffff';
  const { width, height } = canvas;
  const pad = Math.max(2, Math.round(width * 0.004));
  const left = Math.max(0, Math.round(box.x * width) - pad);
  const top = Math.max(0, Math.round(box.y * height) - pad);
  const right = Math.min(width - 1, Math.round((box.x + box.width) * width) + pad);
  const bottom = Math.min(height - 1, Math.round((box.y + box.height) * height) + pad);
  const { data } = context.getImageData(left, top, right - left + 1, bottom - top + 1);
  const rowLength = right - left + 1;

  const samples: [number[], number[], number[]] = [[], [], []];
  const take = (x: number, y: number) => {
    const o = ((y - top) * rowLength + (x - left)) * 4;
    for (let c = 0; c < 3; c++) samples[c]?.push(data[o + c] ?? 255);
  };
  for (let x = left; x <= right; x += 2) {
    take(x, top);
    take(x, bottom);
  }
  for (let y = top; y <= bottom; y += 2) {
    take(left, y);
    take(right, y);
  }

  const median = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)] ?? 255;
  };
  return `#${samples.map((values) => median(values).toString(16).padStart(2, '0')).join('')}`;
}
