export interface ExtractedPalette {
  primary: string;
  palette: string[];
}

function toHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0'))
      .join('')
  );
}

function colorDistSq(a: [number, number, number], b: [number, number, number]): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return dr * dr + dg * dg + db * db;
}

/**
 * Sample an uploaded image or URL on a small offscreen canvas and extract its dominant
 * brand color plus up to 5 distinct palette swatches. Works offline on local Files cleanly.
 */
export async function extractLogoColors(source: File | string): Promise<ExtractedPalette | null> {
  if (!source) return null;
  const isFile = source instanceof File;
  const src = isFile ? URL.createObjectURL(source) : source;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      if (!isFile) el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image'));
      el.src = src;
    });

    const size = 48;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, size, size);

    const { data } = ctx.getImageData(0, 0, size, size);
    const buckets = new Map<string, { r: number; g: number; b: number; count: number; score: number }>();

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i]!;
      const g = data[i + 1]!;
      const b = data[i + 2]!;
      const a = data[i + 3]!;
      if (a < 140) continue;

      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const sat = max === 0 ? 0 : (max - min) / max;

      // Skip near-white backgrounds and near-black outlines when looking for brand colors.
      if (lum > 0.93 || (lum < 0.08 && sat < 0.25)) continue;

      const qr = Math.round(r / 16) * 16;
      const qg = Math.round(g / 16) * 16;
      const qb = Math.round(b / 16) * 16;
      const key = `${qr},${qg},${qb}`;
      const prev = buckets.get(key);
      // Prefer vivid brand hues over neutral gray anti-aliased edge pixels.
      const weight = 0.35 + sat * 1.65;
      if (prev) {
        prev.r += r;
        prev.g += g;
        prev.b += b;
        prev.count += 1;
        prev.score += weight;
      } else {
        buckets.set(key, { r, g, b, count: 1, score: weight });
      }
    }

    if (buckets.size === 0) return null;

    const sorted = [...buckets.values()].sort((a, b) => b.score - a.score);
    const chosen: [number, number, number][] = [];
    for (const bucket of sorted) {
      const avg: [number, number, number] = [
        bucket.r / bucket.count,
        bucket.g / bucket.count,
        bucket.b / bucket.count,
      ];
      if (chosen.every((existing) => colorDistSq(existing, avg) > 42 * 42)) {
        chosen.push(avg);
        if (chosen.length >= 5) break;
      }
    }

    const palette = chosen.map(([r, g, b]) => toHex(r, g, b));
    return palette[0] ? { primary: palette[0], palette } : null;
  } catch {
    return null;
  } finally {
    if (isFile) URL.revokeObjectURL(src);
  }
}
