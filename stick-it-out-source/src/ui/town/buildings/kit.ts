// Shared drawing kit for building styles. Every building is a footprint split
// into a roof and a facade band on the side that faces its door (the street),
// so each style only has to decorate those two parts.
import type { Building, Place } from '../../../engine/dataTypes';

/** A light that shows after dark, in tile units (drawn over the night tint). */
export interface Light {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  /** Soft halo radius in tiles; 0 for a plain lit pane. */
  glow: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Frame {
  ctx: CanvasRenderingContext2D;
  /** Tile size in canvas pixels. */
  t: number;
  b: Building;
  place: Place;
  /** Footprint, roof and facade in canvas pixels. */
  box: Rect;
  roof: Rect;
  wall: Rect;
  /** 's' when the door is below the building, 'n' when above. */
  side: 'n' | 's';
  /** Center x of the door, in pixels. */
  doorX: number;
  lights: Light[];
}

export function makeFrame(ctx: CanvasRenderingContext2D, b: Building, place: Place, t: number, lights: Light[], depth = 1): Frame {
  const inset = t * 0.08;
  const box = { x: b.x * t + inset, y: b.y * t + inset, w: b.w * t - inset * 2, h: b.h * t - inset * 2 };
  const side = b.door.y < b.y ? 'n' : 's';
  const F = Math.min(box.h * 0.5, t * depth);
  const wall = side === 's' ? { x: box.x, y: box.y + box.h - F, w: box.w, h: F } : { x: box.x, y: box.y, w: box.w, h: F };
  const roof = side === 's' ? { x: box.x, y: box.y, w: box.w, h: box.h - F } : { x: box.x, y: box.y + F, w: box.w, h: box.h - F };
  return { ctx, t, b, place, box, roof, wall, side, doorX: (b.door.x + 0.5) * t, lights };
}

/** Y of the facade edge that touches the street. */
export const streetEdge = (f: Frame): number => (f.side === 's' ? f.wall.y + f.wall.h : f.wall.y);
/** Y of the edge where the facade meets the roof. */
export const roofEdge = (f: Frame): number => (f.side === 's' ? f.wall.y : f.wall.y + f.wall.h);
/** +1 when "toward the street" is down the screen. */
export const outward = (f: Frame): number => (f.side === 's' ? 1 : -1);

export function rect(f: Frame, r: Rect, color: string): void {
  f.ctx.fillStyle = color;
  f.ctx.fillRect(r.x, r.y, r.w, r.h);
}

export function rounded(f: Frame, r: Rect, radius: number, color: string): void {
  f.ctx.fillStyle = color;
  f.ctx.beginPath();
  f.ctx.roundRect(r.x, r.y, r.w, r.h, radius);
  f.ctx.fill();
}

export function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function poly(ctx: CanvasRenderingContext2D, pts: number[], color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(pts[0]!, pts[1]!);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i]!, pts[i + 1]!);
  ctx.closePath();
  ctx.fill();
}

/** Drop shadow under the whole footprint. */
export function shadow(f: Frame): void {
  const o = f.t * 0.12;
  rect(f, { x: f.box.x + o, y: f.box.y + o, w: f.box.w, h: f.box.h }, 'rgba(0, 0, 0, 0.18)');
}

/** A glass pane with a frame; `lit` panes glow at night. */
export function pane(f: Frame, r: Rect, lit: boolean, glass = '#bfe0ef', frame = 'rgba(0,0,0,0.35)', warm = '#ffd77a'): void {
  rect(f, r, frame);
  const p = Math.max(1, f.t * 0.04);
  rect(f, { x: r.x + p, y: r.y + p, w: r.w - p * 2, h: r.h - p * 2 }, glass);
  // A diagonal glint sells "glass" at any size.
  f.ctx.fillStyle = 'rgba(255,255,255,0.45)';
  f.ctx.fillRect(r.x + p * 2, r.y + p * 2, Math.max(1, r.w * 0.18), r.h - p * 4);
  if (lit) f.lights.push({ x: (r.x + p) / f.t, y: (r.y + p) / f.t, w: (r.w - p * 2) / f.t, h: (r.h - p * 2) / f.t, color: warm, glow: 0 });
}

/** `count` evenly spaced windows across the facade, skipping the door. */
export function windowRow(f: Frame, count: number, opts: { w?: number; h?: number; lit?: boolean; glass?: string; y?: number } = {}): void {
  const t = f.t;
  const ww = t * (opts.w ?? 0.42);
  const wh = t * (opts.h ?? 0.4);
  const cy = opts.y ?? f.wall.y + f.wall.h * 0.42;
  const step = f.wall.w / count;
  for (let i = 0; i < count; i++) {
    const cx = f.wall.x + step * (i + 0.5);
    if (Math.abs(cx - f.doorX) < t * 0.5) continue;
    pane(f, { x: cx - ww / 2, y: cy - wh / 2, w: ww, h: wh }, opts.lit ?? true, opts.glass);
  }
}

/** The front door, standing on the street edge of the facade. */
export function door(f: Frame, color = '#5b3a22', width = 0.42, glass = false): void {
  const t = f.t;
  const w = t * width;
  const h = Math.min(f.wall.h * 0.7, t * 0.62);
  const y = f.side === 's' ? streetEdge(f) - h : streetEdge(f);
  rect(f, { x: f.doorX - w / 2, y, w, h }, color);
  if (glass) pane(f, { x: f.doorX - w * 0.35, y: y + h * 0.12, w: w * 0.7, h: h * 0.76 }, true);
  else circle(f.ctx, f.doorX + w * 0.28, y + h * 0.55, Math.max(1, t * 0.035), '#e9c46a');
}

/** A striped awning hanging from the facade toward the street. */
export function awning(f: Frame, x0: number, x1: number, a: string, b: string, depth = 0.34): void {
  const t = f.t;
  const ctx = f.ctx;
  const top = f.side === 's' ? f.wall.y + f.wall.h * 0.08 : streetEdge(f) - t * depth;
  const h = f.side === 's' ? t * depth + f.wall.h * 0.12 : t * depth + f.wall.h * 0.12;
  const stripes = Math.max(3, Math.round((x1 - x0) / (t * 0.22)));
  const sw = (x1 - x0) / stripes;
  for (let i = 0; i < stripes; i++) rect(f, { x: x0 + i * sw, y: top, w: sw + 0.5, h }, i % 2 ? b : a);
  // Scalloped lip on the street side.
  const lipY = f.side === 's' ? top + h : top;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? b : a;
    ctx.beginPath();
    ctx.arc(x0 + (i + 0.5) * sw, lipY, sw / 2, 0, Math.PI, f.side !== 's');
    ctx.fill();
  }
  rect(f, { x: x0, y: f.side === 's' ? top : top + h - t * 0.05, w: x1 - x0, h: t * 0.05 }, 'rgba(0,0,0,0.18)');
}

/** A text sign board; returns nothing, draws at (cx, cy). */
export function signBoard(f: Frame, text: string, cx: number, cy: number, o: { bg: string; fg: string; edge?: string; size?: number; pad?: number; font?: string }): void {
  const ctx = f.ctx;
  const size = Math.round(f.t * (o.size ?? 0.42));
  ctx.font = o.font ?? `800 ${size}px system-ui, sans-serif`;
  const w = ctx.measureText(text).width + f.t * (o.pad ?? 0.3);
  const h = size * 1.35;
  if (o.edge) rounded(f, { x: cx - w / 2 - f.t * 0.05, y: cy - h / 2 - f.t * 0.05, w: w + f.t * 0.1, h: h + f.t * 0.1 }, f.t * 0.12, o.edge);
  rounded(f, { x: cx - w / 2, y: cy - h / 2, w, h }, f.t * 0.09, o.bg);
  ctx.fillStyle = o.fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + size * 0.05);
}

/** Glowing neon text; glows again over the night tint. */
export function neon(f: Frame, text: string, cx: number, cy: number, color: string, size = 0.42): void {
  const ctx = f.ctx;
  const px = Math.round(f.t * size);
  ctx.font = `italic 800 ${px}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = f.t * 0.3;
  ctx.fillStyle = '#fff';
  ctx.fillText(text, cx, cy);
  ctx.restore();
  ctx.lineWidth = Math.max(1, f.t * 0.035);
  ctx.strokeStyle = color;
  ctx.strokeText(text, cx, cy);
  const w = ctx.measureText(text).width;
  f.lights.push({ x: (cx - w / 2) / f.t, y: (cy - px / 2) / f.t, w: w / f.t, h: px / f.t, color, glow: 0.7 });
}

/** A flat roof with a parapet lip and an optional vent box. */
export function flatRoof(f: Frame, color: string, vents = 1): void {
  const r = f.roof;
  rect(f, r, shade(color, -0.12));
  const lip = f.t * 0.1;
  rect(f, { x: r.x + lip, y: r.y + lip, w: r.w - lip * 2, h: r.h - lip * 2 }, color);
  for (let i = 0; i < vents; i++) {
    const vx = r.x + r.w * (0.15 + 0.6 * i) + f.t * 0.05;
    const vy = f.side === 's' ? r.y + lip * 1.8 : r.y + r.h - lip * 1.8 - f.t * 0.3;
    rect(f, { x: vx + f.t * 0.05, y: vy + f.t * 0.05, w: f.t * 0.4, h: f.t * 0.3 }, 'rgba(0,0,0,0.2)');
    rect(f, { x: vx, y: vy, w: f.t * 0.4, h: f.t * 0.3 }, '#c9ccd1');
    rect(f, { x: vx + f.t * 0.06, y: vy + f.t * 0.08, w: f.t * 0.28, h: f.t * 0.04 }, '#8e939a');
  }
}

/** A gabled roof: the ridge runs left to right; the slope nearer the street is darker. */
export function pitchedRoof(f: Frame, color: string): void {
  const r = f.roof;
  const t = f.t;
  const over = t * 0.08;
  const near = shade(color, -0.18);
  const far = shade(color, 0.08);
  const mid = r.y + r.h / 2;
  rect(f, { x: r.x - over, y: r.y - (f.side === 'n' ? 0 : over), w: r.w + over * 2, h: r.h + over }, far);
  if (f.side === 's') rect(f, { x: r.x - over, y: mid, w: r.w + over * 2, h: r.h / 2 + over * 0 }, near);
  else rect(f, { x: r.x - over, y: r.y, w: r.w + over * 2, h: r.h / 2 }, near);
  // Shingle lines.
  f.ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  f.ctx.lineWidth = Math.max(1, t * 0.03);
  f.ctx.beginPath();
  for (let y = r.y + t * 0.22; y < r.y + r.h - t * 0.05; y += t * 0.22) {
    f.ctx.moveTo(r.x, y);
    f.ctx.lineTo(r.x + r.w, y);
  }
  f.ctx.stroke();
  rect(f, { x: r.x - over, y: mid - t * 0.04, w: r.w + over * 2, h: t * 0.08 }, shade(color, -0.35));
}

export function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function shade(hex: string, amount: number): string {
  const [r, g, b] = rgb(hex).map((c) => Math.round(Math.min(255, Math.max(0, c + (amount > 0 ? (255 - c) * amount : c * amount))))) as [number, number, number];
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

export function desaturate(hex: string): string {
  const [r, g, b] = rgb(hex);
  const grey = (r + g + b) / 3;
  const mix = (c: number): number => Math.round(c * 0.4 + grey * 0.6);
  return `#${((1 << 24) | (mix(r) << 16) | (mix(g) << 8) | mix(b)).toString(16).slice(1)}`;
}
