// Time-of-day lighting for the town: a tint that follows the clock (amber
// dawn, plain daylight, golden hour, sunset, night) and street lamps that
// switch on at dusk and light up the dark. Purely cosmetic.
import type { Point, Town } from '../../engine/dataTypes';

interface Key {
  hour: number;
  rgb: [number, number, number];
  alpha: number;
}

/** Tint keyframes by hour (hours past midnight count up: 26 is 2am). */
const KEYS: Key[] = [
  { hour: 6, rgb: [255, 140, 70], alpha: 0.3 },
  { hour: 8, rgb: [255, 200, 120], alpha: 0.12 },
  { hour: 10, rgb: [255, 255, 255], alpha: 0 },
  { hour: 15, rgb: [255, 255, 255], alpha: 0 },
  { hour: 17, rgb: [255, 175, 70], alpha: 0.16 },
  { hour: 19, rgb: [200, 80, 90], alpha: 0.3 },
  { hour: 20.5, rgb: [40, 40, 110], alpha: 0.5 },
  { hour: 23, rgb: [14, 18, 58], alpha: 0.64 },
  { hour: 26, rgb: [8, 10, 38], alpha: 0.7 },
];

export interface Daylight {
  rgb: [number, number, number];
  alpha: number;
  /** How bright the street lamps are, 0 (off) to 1. */
  lamps: number;
}

export function daylight(minute: number): Daylight {
  const hour = minute / 60;
  let a = KEYS[0]!;
  let b = KEYS[KEYS.length - 1]!;
  for (let i = 0; i < KEYS.length - 1; i++) {
    if (hour >= KEYS[i]!.hour && hour <= KEYS[i + 1]!.hour) {
      a = KEYS[i]!;
      b = KEYS[i + 1]!;
      break;
    }
  }
  const t = hour <= a.hour ? 0 : hour >= b.hour ? 1 : (hour - a.hour) / (b.hour - a.hour);
  const mix = (x: number, y: number): number => Math.round(x + (y - x) * t);
  const lampsOn = smooth((hour - 18.5) / 1.5); // dusk: on between 6:30 and 8pm
  const lampsOff = 1 - smooth((hour - 6) / 1); // dawn: off by 7am
  return {
    rgb: [mix(a.rgb[0], b.rgb[0]), mix(a.rgb[1], b.rgb[1]), mix(a.rgb[2], b.rgb[2])],
    alpha: a.alpha + (b.alpha - a.alpha) * t,
    lamps: Math.max(lampsOn, hour < 8 ? lampsOff : 0),
  };
}

/** 🌅 ☀️ 🌇 🌙 for the HUD. */
export function timeOfDayIcon(minute: number): { icon: string; label: string } {
  const hour = minute / 60;
  if (hour < 9) return { icon: '🌅', label: 'Morning' };
  if (hour < 17) return { icon: '☀️', label: 'Daytime' };
  if (hour < 20) return { icon: '🌇', label: 'Evening' };
  return { icon: '🌙', label: 'Night' };
}

function smooth(x: number): number {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
}

/** Lamp spots: grass beside a road, evenly spaced, never on a door or building. */
export function lampSpots(town: Town): Point[] {
  const tile = (x: number, y: number): string => town.tiles[y]?.[x] ?? 'T';
  const blocked = new Set<string>();
  for (const b of town.buildings) {
    blocked.add(`${b.door.x},${b.door.y}`);
    for (let y = b.y - 1; y < b.y + b.h + 1; y++) for (let x = b.x; x < b.x + b.w; x++) blocked.add(`${x},${y}`);
  }
  const spots: Point[] = [];
  for (let y = 0; y < town.height; y++) {
    for (let x = 0; x < town.width; x++) {
      if (tile(x, y) !== '.' || blocked.has(`${x},${y}`)) continue;
      const nextToRoad = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => tile(x + dx!, y + dy!) === '#');
      if (!nextToRoad) continue;
      if (spots.every((p) => Math.abs(p.x - x) + Math.abs(p.y - y) >= 6)) spots.push({ x, y });
    }
  }
  return spots;
}

/** Where on its tile the lamp head sits (toward the road), in tile units. */
export function lampHead(town: Town, p: Point): Point {
  const road = (dx: number, dy: number): boolean => town.tiles[p.y + dy]?.[p.x + dx] === '#';
  const dx = road(1, 0) ? 0.3 : road(-1, 0) ? -0.3 : 0;
  const dy = road(0, 1) ? 0.3 : road(0, -1) ? -0.3 : 0;
  return { x: p.x + 0.5 + dx, y: p.y + 0.5 + dy - 0.35 };
}

/** Draws the lamp posts into the static map (the light comes later). */
export function drawLampPosts(ctx: CanvasRenderingContext2D, town: Town, t: number): void {
  for (const spot of lampSpots(town)) {
    const head = lampHead(town, spot);
    const baseY = (head.y + 0.4) * t;
    ctx.strokeStyle = '#3b3b40';
    ctx.lineWidth = Math.max(1.5, t / 14);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(head.x * t, baseY);
    ctx.lineTo(head.x * t, head.y * t);
    ctx.stroke();
    ctx.fillStyle = '#3b3b40';
    ctx.beginPath();
    ctx.arc(head.x * t, head.y * t, t * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Tints `ctx` (already showing the town) for the time of day. `toScreen`
 * turns a point in tile units into canvas pixels; `scratch` is a reusable
 * canvas the size of ctx's.
 */
export function drawDaylight(
  ctx: CanvasRenderingContext2D,
  scratch: HTMLCanvasElement,
  light: Daylight,
  lamps: Point[],
  toScreen: (p: Point) => Point,
  tile: number,
): void {
  if (light.alpha <= 0.01 && light.lamps <= 0.01) return;
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  if (scratch.width !== w || scratch.height !== h) {
    scratch.width = w;
    scratch.height = h;
  }
  const s = scratch.getContext('2d');
  if (!s) return;
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.globalCompositeOperation = 'source-over';
  s.clearRect(0, 0, w, h);
  s.fillStyle = `rgba(${light.rgb.join(', ')}, ${light.alpha})`;
  s.fillRect(0, 0, w, h);

  const radius = tile * 2.4;
  if (light.lamps > 0.01) {
    // Lamps cut holes in the darkness...
    s.globalCompositeOperation = 'destination-out';
    for (const lamp of lamps) {
      const p = toScreen(lamp);
      if (p.x < -radius || p.y < -radius || p.x > w + radius || p.y > h + radius) continue;
      const g = s.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
      g.addColorStop(0, `rgba(0, 0, 0, ${0.85 * light.lamps})`);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      s.fillStyle = g;
      s.fillRect(p.x - radius, p.y - radius, radius * 2, radius * 2);
    }
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(scratch, 0, 0);
  if (light.lamps > 0.01) {
    // ...and add a warm glow plus a bright bulb.
    ctx.globalCompositeOperation = 'lighter';
    for (const lamp of lamps) {
      const p = toScreen(lamp);
      if (p.x < -radius || p.y < -radius || p.x > w + radius || p.y > h + radius) continue;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius * 0.9);
      g.addColorStop(0, `rgba(255, 190, 90, ${0.32 * light.lamps})`);
      g.addColorStop(1, 'rgba(255, 190, 90, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(p.x - radius, p.y - radius, radius * 2, radius * 2);
      ctx.fillStyle = `rgba(255, 236, 170, ${light.lamps})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, tile * 0.11, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
