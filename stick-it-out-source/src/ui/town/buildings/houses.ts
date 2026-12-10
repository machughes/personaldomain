// Houses for sale or rent. Seen from above: a roof (gabled, flat or split),
// a door on whichever side faces the door tile, and a number plaque.
import type { Building } from '../../../engine/dataTypes';
import { type Frame, circle, rect, rounded, shade } from './kit';

type Roof = 'gable' | 'flat' | 'duplex' | 'cottage';

const LOOKS: Record<string, { roof: Roof; roofColor: string; chimneys: number; flowers?: boolean }> = {
  brick_9: { roof: 'gable', roofColor: '#8b3f32', chimneys: 1 },
  pond_3: { roof: 'cottage', roofColor: '#6f8f5a', chimneys: 1, flowers: true },
  elm_18: { roof: 'gable', roofColor: '#5f6b7a', chimneys: 0, flowers: true },
  fourth_25: { roof: 'duplex', roofColor: '#6d5a87', chimneys: 2 },
  brick_7: { roof: 'flat', roofColor: '#7d4b3d', chimneys: 0 },
  fourth_30: { roof: 'flat', roofColor: '#5b708a', chimneys: 0 },
};

export function house(f: Frame): void {
  const look = LOOKS[f.b.place] ?? { roof: 'gable' as Roof, roofColor: shade(f.place.color, -0.3), chimneys: 1 };
  const { t, box, ctx } = f;
  const r = box;
  // Walls peek out as a band under the eaves, on the street side.
  const north = f.b.door.y < f.b.y;
  const wallY = north ? r.y : r.y + r.h - t * 0.3;
  const winY = north ? r.y + t * 0.07 : r.y + r.h - t * 0.25;
  rect(f, r, f.place.color);
  rect(f, { x: r.x, y: wallY, w: r.w, h: t * 0.3 }, shade(f.place.color, -0.12));
  const roof = { x: r.x - t * 0.06, y: north ? r.y + t * 0.28 : r.y - t * 0.06, w: r.w + t * 0.12, h: r.h - t * 0.22 };
  if (look.roof === 'flat') {
    rect(f, roof, shade(look.roofColor, -0.15));
    rect(f, { x: roof.x + t * 0.1, y: roof.y + t * 0.1, w: roof.w - t * 0.2, h: roof.h - t * 0.2 }, look.roofColor);
    // Stair bulkhead and a water tank.
    rect(f, { x: roof.x + t * 0.25, y: roof.y + t * 0.25, w: t * 0.45, h: t * 0.4 }, shade(look.roofColor, 0.25));
    circle(ctx, roof.x + roof.w - t * 0.45, roof.y + t * 0.45, t * 0.22, '#8a6a4a');
    circle(ctx, roof.x + roof.w - t * 0.45, roof.y + t * 0.45, t * 0.14, '#a5835e');
    // Rows of windows on the street wall.
    const n = Math.max(2, Math.round(r.w / (t * 0.5)));
    for (let i = 0; i < n; i++) {
      const wx = r.x + (r.w * (i + 0.5)) / n - t * 0.11;
      rect(f, { x: wx, y: winY, w: t * 0.22, h: t * 0.18 }, '#bfe0ef');
      f.lights.push({ x: wx / t, y: winY / t, w: 0.22, h: 0.18, color: '#ffd77a', glow: 0 });
    }
  } else {
    const mid = roof.y + roof.h / 2;
    const rounding = look.roof === 'cottage' ? t * 0.35 : 0;
    rounded(f, roof, rounding, shade(look.roofColor, 0.12));
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(roof.x, roof.y, roof.w, roof.h, rounding);
    ctx.clip();
    rect(f, { x: roof.x, y: mid, w: roof.w, h: roof.h / 2 }, look.roofColor);
    if (look.roof === 'duplex') rect(f, { x: roof.x + roof.w / 2 - t * 0.03, y: roof.y, w: t * 0.06, h: roof.h }, shade(look.roofColor, -0.35));
    ctx.restore();
    rect(f, { x: roof.x + rounding * 0.5, y: mid - t * 0.03, w: roof.w - rounding, h: t * 0.06 }, shade(look.roofColor, -0.3));
    // Two lit windows on the front wall.
    for (const along of [0.25, 0.75]) {
      const wx = r.x + r.w * along - t * 0.12;
      rect(f, { x: wx, y: winY, w: t * 0.24, h: t * 0.18 }, '#bfe0ef');
      f.lights.push({ x: wx / t, y: winY / t, w: 0.24, h: 0.18, color: '#ffd77a', glow: 0 });
    }
  }
  for (let i = 0; i < look.chimneys; i++) {
    const cx = roof.x + roof.w * (look.chimneys === 2 ? 0.25 + i * 0.5 : 0.75) - t * 0.1;
    rect(f, { x: cx, y: roof.y + t * 0.12, w: t * 0.22, h: t * 0.3 }, '#8b4a3a');
    rect(f, { x: cx - t * 0.02, y: roof.y + t * 0.1, w: t * 0.26, h: t * 0.07 }, '#6b3a2e');
  }
  if (look.flowers) {
    for (let i = 0; i < 4; i++) circle(ctx, (north ? r.x + r.w * 0.5 : r.x) + t * 0.15 + i * t * 0.18, (north ? r.y - t * 0.1 : r.y + r.h + t * 0.1), t * 0.07, i % 2 ? '#ff7aa2' : '#ffd23f');
  }
  sideDoor(f, f.b);
  // House number plaque.
  const px = r.x + r.w / 2;
  const py = roof.y + roof.h * 0.48;
  rounded(f, { x: px - t * 0.3, y: py - t * 0.22, w: t * 0.6, h: t * 0.44 }, t * 0.1, '#fffaf0');
  ctx.fillStyle = '#3a2f28';
  ctx.font = `800 ${Math.round(t * 0.34)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(f.place.sign, px, py + t * 0.02);
}

/** A door on the wall that faces the door tile (any side). */
export function sideDoor(f: Frame, b: Building): void {
  const { t } = f;
  const { x, y } = b.door;
  const dw = t * 0.42;
  const dd = t * 0.2;
  const color = '#5b3a22';
  if (y >= b.y + b.h) rect(f, { x: x * t + (t - dw) / 2, y: y * t - dd, w: dw, h: dd }, color);
  else if (y < b.y) rect(f, { x: x * t + (t - dw) / 2, y: (y + 1) * t - t * 0.08, w: dw, h: dd }, color);
  else if (x < b.x) rect(f, { x: (x + 1) * t - t * 0.08, y: y * t + (t - dw) / 2, w: dd, h: dw }, color);
  else rect(f, { x: x * t - dd + t * 0.08, y: y * t + (t - dw) / 2, w: dd, h: dw }, color);
}
