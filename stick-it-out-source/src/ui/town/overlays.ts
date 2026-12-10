// Per-frame overlays: lit windows after dark, the tapped route, door hints
// near the player and floating "+$40" text. All cosmetic.
import type { Building, Point } from '../../engine/dataTypes';
import type { Light } from './buildings';

type ToScreen = (x: number, y: number) => Point;

/** Windows and neon over the night tint; `strength` 0 (day) to 1 (night). */
export function drawNightLights(ctx: CanvasRenderingContext2D, lights: Light[], toScreen: ToScreen, t: number, strength: number): void {
  if (strength <= 0.02) return;
  ctx.save();
  for (const l of lights) {
    const p = toScreen(l.x, l.y);
    if (p.x < -t * 2 || p.y < -t * 2 || p.x > ctx.canvas.width + t * 2 || p.y > ctx.canvas.height + t * 2) continue;
    if (l.glow > 0) {
      const cx = p.x + (l.w * t) / 2;
      const cy = p.y + (l.h * t) / 2;
      const r = Math.max(l.w, l.h) * t * 0.5 + l.glow * t;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, withAlpha(l.color, 0.45 * strength));
      g.addColorStop(1, withAlpha(l.color, 0));
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.globalCompositeOperation = 'source-over';
    } else {
      ctx.globalAlpha = (l.w * l.h > 0.5 ? 0.5 : 0.9) * strength;
      ctx.fillStyle = l.color;
      ctx.fillRect(p.x, p.y, l.w * t, l.h * t);
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

/** Dots along the remaining route and a ring on its end. */
export function drawRoute(ctx: CanvasRenderingContext2D, route: Point[], toScreen: ToScreen, t: number, now: number): void {
  if (route.length === 0) return;
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  for (const p of route.slice(0, -1)) {
    const s = toScreen(p.x + 0.5, p.y + 0.5);
    ctx.beginPath();
    ctx.arc(s.x, s.y, t * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
  const end = route[route.length - 1]!;
  const s = toScreen(end.x + 0.5, end.y + 0.5);
  const pulse = 0.5 + 0.5 * Math.sin(now / 180);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = Math.max(2, t * 0.08);
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + t * 0.2, t * (0.3 + pulse * 0.06), t * (0.14 + pulse * 0.03), 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** A soft pulsing glow on door mats within two steps of the player. */
export function drawDoorHints(ctx: CanvasRenderingContext2D, buildings: Building[], player: Point, toScreen: ToScreen, t: number, now: number): void {
  const pulse = 0.5 + 0.5 * Math.sin(now / 300);
  ctx.save();
  for (const b of buildings) {
    const d = Math.abs(b.door.x - player.x) + Math.abs(b.door.y - player.y);
    if (d > 2 || d < 0.5) continue;
    const s = toScreen(b.door.x, b.door.y);
    ctx.strokeStyle = `rgba(255, 236, 150, ${0.45 + 0.4 * pulse})`;
    ctx.lineWidth = Math.max(2, t * 0.07);
    ctx.beginPath();
    ctx.roundRect(s.x + t * 0.16, s.y + t * 0.19, t * 0.68, t * 0.62, t * 0.12);
    ctx.stroke();
  }
  ctx.restore();
}

export interface Floater {
  text: string;
  color: string;
  born: number;
}

export const FLOAT_MS = 1400;

/** Text that rises and fades above the figure's head. */
export function drawFloaters(ctx: CanvasRenderingContext2D, floaters: Floater[], at: Point, t: number, now: number, still: boolean): void {
  floaters.forEach((f, i) => {
    const k = Math.min(1, (now - f.born) / FLOAT_MS);
    const rise = still ? 0 : k * t * 0.9;
    const y = at.y - t * 0.9 - rise - i * t * 0.4;
    ctx.save();
    ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    ctx.font = `900 ${Math.round(t * 0.46)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(3, t * 0.12);
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.strokeText(f.text, at.x, y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, at.x, y);
    ctx.restore();
  });
}

function withAlpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
