import type { GesturePoint, GestureStroke } from '../types/gesture';

// A stroke resampled to a fixed number of points, centered on (0, 0) and scaled to about one unit.
export type Template = GesturePoint[];

export const sampleCount = 3;
const pointCount = 48;
// Average point distance above which two shapes count as different.
const maxDistance = 0.19;
// How much better the best match must be than the runner-up to avoid an ambiguous result.
const minMargin = 0.04;

// Turns a raw stroke into a Template, or null if it is too short or too small to compare.
export function normalize({ points }: GestureStroke): Template | null {
  if (points.length < 2) return null;

  // Running length of the stroke at each recorded point.
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  }
  const total = lengths[lengths.length - 1];
  if (!Number.isFinite(total) || total === 0) return null;

  // Pick pointCount points spaced evenly along the stroke, so drawing speed does not matter.
  const sampled: GesturePoint[] = [];
  let segment = 1;
  for (let i = 0; i < pointCount; i++) {
    const offset = total * (i / (pointCount - 1));
    while (segment < lengths.length - 1 && (lengths[segment] < offset || lengths[segment] === lengths[segment - 1])) segment++;
    const span = lengths[segment] - lengths[segment - 1];
    const fraction = span > 0 ? (offset - lengths[segment - 1]) / span : 0;
    const start = points[segment - 1];
    const end = points[segment];
    sampled.push({ x: start.x + (end.x - start.x) * fraction, y: start.y + (end.y - start.y) * fraction });
  }

  // Center and scale by the longer side, so position and size do not matter but proportions do.
  const xs = sampled.map(({ x }) => x);
  const ys = sampled.map(({ y }) => y);
  const scale = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  if (scale < 10) return null;
  const cx = xs.reduce((sum, x) => sum + x, 0) / pointCount;
  const cy = ys.reduce((sum, y) => sum + y, 0) / pointCount;
  return sampled.map(({ x, y }) => ({ x: (x - cx) / scale, y: (y - cy) / scale }));
}

// Average distance between matching points, trying both drawing directions.
function distance(a: Template, b: Template): number {
  let forward = 0;
  let reverse = 0;
  for (let i = 0; i < pointCount; i++) {
    forward += Math.hypot(a[i].x - b[i].x, a[i].y - b[i].y);
    const opposite = b[pointCount - 1 - i];
    reverse += Math.hypot(a[i].x - opposite.x, a[i].y - opposite.y);
  }
  return Math.min(forward, reverse) / pointCount;
}

type Entry = { samples: Template[] };

export function matchGesture<T extends Entry>(input: Template, entries: T[]) {
  const ranked = entries.map((entry) => ({
    entry,
    score: Math.min(...entry.samples.map((sample) => distance(input, sample))),
  })).sort((a, b) => a.score - b.score);
  const [best, next] = ranked;
  if (!best || best.score > maxDistance) return { kind: 'unknown' } as const;
  if (next && next.score - best.score < minMargin) return { kind: 'ambiguous' } as const;
  return { kind: 'match', entry: best.entry } as const;
}

// Returns a message explaining why a new sample is rejected, or null if it is accepted.
export function validateSample(input: Template, samples: Template[], others: Entry[]): string | null {
  if (samples.some((sample) => distance(input, sample) > maxDistance)) {
    return 'That looks different from your earlier samples. Draw the same shape again.';
  }
  if (others.some((entry) => entry.samples.some((sample) => distance(input, sample) < maxDistance))) {
    return 'That shape is too close to another saved shortcut. Try a more distinct shape.';
  }
  return null;
}
