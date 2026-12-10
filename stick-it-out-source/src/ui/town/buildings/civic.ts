// Civic and big buildings: library, bank, office tower, bus station, and the
// player's rooming house.
import { type Frame, circle, door, flatRoof, pane, pitchedRoof, poly, rect, roofEdge, rounded, shade, signBoard, streetEdge, windowRow } from './kit';

const STONE = '#ece3cf';
const STONE_DARK = '#c9bc9e';

/** A row of classical columns across `span`, skipping the door gap. */
function columns(f: Frame, x0: number, x1: number, n: number, top: number, bottom: number): void {
  const t = f.t;
  const cw = t * 0.16;
  for (let i = 0; i < n; i++) {
    const cx = x0 + ((x1 - x0) * (i + 0.5)) / n;
    if (Math.abs(cx - f.doorX) < t * 0.28) continue;
    rect(f, { x: cx - cw / 2 + t * 0.04, y: top, w: cw, h: bottom - top }, 'rgba(0,0,0,0.18)');
    rect(f, { x: cx - cw / 2, y: top, w: cw, h: bottom - top }, '#fbf7ee');
    rect(f, { x: cx - cw / 2 - t * 0.04, y: top, w: cw + t * 0.08, h: t * 0.07 }, '#fffdf7');
    rect(f, { x: cx - cw / 2 - t * 0.04, y: bottom - t * 0.07, w: cw + t * 0.08, h: t * 0.07 }, '#fffdf7');
  }
}

/** Steps spilling from the facade onto the street, widest at the bottom. */
function steps(f: Frame, width: number, count: number): void {
  const t = f.t;
  const cx = f.box.x + f.box.w / 2;
  const edge = streetEdge(f);
  for (let i = 0; i < count; i++) {
    const w = width + i * t * 0.25;
    const h = t * 0.1;
    const y = f.side === 's' ? edge - h * (count - i) + h * 1.5 : edge + h * (count - i) - h * 2.5;
    rect(f, { x: cx - w / 2, y, w, h }, i % 2 ? '#d8d2c4' : '#e8e3d6');
  }
}

export function library(f: Frame): void {
  const { t, wall, box } = f;
  pitchedRoof(f, f.place.color);
  rect(f, wall, STONE_DARK);
  // Dark loggia behind the columns, then the door.
  rect(f, { x: wall.x + t * 0.2, y: wall.y + t * 0.22, w: wall.w - t * 0.4, h: wall.h - t * 0.3 }, '#8d8169');
  door(f, '#3b2a1c', 0.4);
  columns(f, wall.x + t * 0.15, wall.x + wall.w - t * 0.15, 6, wall.y + t * 0.18, wall.y + wall.h - t * 0.06);
  rect(f, { x: wall.x - t * 0.05, y: wall.y, w: wall.w + t * 0.1, h: t * 0.18 }, STONE);
  // Pediment rising over the roof, with a round window.
  const base = roofEdge(f);
  const cx = box.x + box.w / 2;
  poly(f.ctx, [wall.x - t * 0.08, base + 1, wall.x + wall.w + t * 0.08, base + 1, cx, base - t * 0.7], STONE_DARK);
  poly(f.ctx, [wall.x + t * 0.12, base - t * 0.02, wall.x + wall.w - t * 0.12, base - t * 0.02, cx, base - t * 0.6], STONE);
  circle(f.ctx, cx, base - t * 0.2, t * 0.11, '#8d8169');
  steps(f, wall.w * 0.55, 3);
  signBoard(f, f.place.sign, cx, f.roof.y + f.roof.h * 0.32, { bg: '#22365e', fg: '#f3d27a', edge: '#f3d27a', size: 0.4 });
}

export function bank(f: Frame): void {
  const { t, wall, box, roof } = f;
  flatRoof(f, '#a7b0b3', 0);
  // Copper dome over the vault hall.
  const cx = box.x + box.w / 2;
  const cy = roof.y + roof.h * 0.42;
  circle(f.ctx, cx + t * 0.06, cy + t * 0.06, t * 0.62, 'rgba(0,0,0,0.2)');
  circle(f.ctx, cx, cy, t * 0.62, '#4f8f80');
  circle(f.ctx, cx - t * 0.12, cy - t * 0.12, t * 0.42, '#6fb0a0');
  circle(f.ctx, cx - t * 0.2, cy - t * 0.2, t * 0.16, '#9fd3c6');
  circle(f.ctx, cx, cy, t * 0.08, '#e9c46a');
  rect(f, wall, STONE_DARK);
  rect(f, { x: wall.x + t * 0.15, y: wall.y + t * 0.2, w: wall.w - t * 0.3, h: wall.h - t * 0.25 }, '#7a7466');
  door(f, '#4a4a4a', 0.46);
  columns(f, wall.x + t * 0.1, wall.x + wall.w - t * 0.1, 4, wall.y + t * 0.18, wall.y + wall.h - t * 0.04);
  rect(f, { x: wall.x - t * 0.04, y: wall.y, w: wall.w + t * 0.08, h: t * 0.2 }, STONE);
  signBoard(f, f.place.sign, cx, roofEdge(f) - t * 0.05, { bg: '#2f3b3a', fg: '#f3d27a', size: 0.36 });
  if (!f.place.open) {
    // Hazard tape across the closed doors, and an "opening soon" tag.
    f.ctx.save();
    f.ctx.translate(f.doorX, streetEdge(f) - t * 0.3);
    f.ctx.rotate(-0.25);
    rect(f, { x: -t * 0.5, y: -t * 0.06, w: t, h: t * 0.12 }, '#f2c230');
    for (let i = 0; i < 5; i++) rect(f, { x: -t * 0.5 + i * t * 0.22, y: -t * 0.06, w: t * 0.08, h: t * 0.12 }, '#222');
    f.ctx.restore();
    signBoard(f, 'SOON', cx, roof.y + t * 0.25, { bg: '#f2c230', fg: '#222', size: 0.22, pad: 0.15 });
  }
}

/** Deterministic "random" so the same windows are lit every night. */
function hash(a: number, b: number): number {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function office(f: Frame): void {
  const { t, wall, roof, box } = f;
  // Roof: dark deck with a helipad and an antenna mast.
  rect(f, roof, '#4b5563');
  rect(f, { x: roof.x + t * 0.08, y: roof.y + t * 0.08, w: roof.w - t * 0.16, h: roof.h - t * 0.16 }, '#5f6b7a');
  const hx = box.x + box.w * 0.78;
  const hy = roof.y + roof.h / 2;
  circle(f.ctx, hx, hy, t * 0.55, '#3d4550');
  circle(f.ctx, hx, hy, t * 0.47, '#e8b04a');
  circle(f.ctx, hx, hy, t * 0.41, '#3d4550');
  f.ctx.fillStyle = '#f5f5f5';
  f.ctx.font = `900 ${Math.round(t * 0.5)}px system-ui, sans-serif`;
  f.ctx.textAlign = 'center';
  f.ctx.textBaseline = 'middle';
  f.ctx.fillText('H', hx, hy + t * 0.03);
  rect(f, { x: box.x + t * 0.3, y: roof.y + t * 0.3, w: t * 0.08, h: roof.h - t * 0.6 }, '#c0c6cf');
  circle(f.ctx, box.x + t * 0.34, roof.y + t * 0.3, t * 0.07, '#e74c3c');
  // Curtain wall: a grid of glass, some panes lit.
  rect(f, wall, '#2c3e50');
  const cols = Math.round(wall.w / (t * 0.34));
  const rows = 2;
  const cw = wall.w / cols;
  const rh = (wall.h - t * 0.1) / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = wall.x + c * cw + t * 0.03;
      const y = wall.y + t * 0.05 + r * rh + t * 0.03;
      const cx = x + cw / 2;
      if (r === rows - 1 && Math.abs(cx - f.doorX) < t * 0.4) continue;
      const lit = hash(f.b.x + c, r) > 0.45;
      pane(f, { x, y, w: cw - t * 0.06, h: rh - t * 0.06 }, lit, r % 2 ? '#8fc1dc' : '#a9d3e8', '#1f2a36', '#fff2b0');
    }
  }
  door(f, '#1f2a36', 0.6, true);
  signBoard(f, f.place.sign, box.x + box.w * 0.38, roof.y + roof.h / 2, { bg: '#1f2a36', fg: '#9fe1ff', edge: '#9fe1ff', size: 0.38 });
}

export function busStation(f: Frame): void {
  const { t, wall, roof, box } = f;
  // Long sawtooth canopy roof.
  rect(f, roof, '#7d8894');
  const teeth = 5;
  for (let i = 0; i < teeth; i++) {
    const x = roof.x + (roof.w * i) / teeth;
    rect(f, { x, y: roof.y, w: roof.w / teeth / 2, h: roof.h }, '#aab4bf');
  }
  // Glass waiting room with a bench and timetable.
  rect(f, wall, '#5d6670');
  pane(f, { x: wall.x + t * 0.15, y: wall.y + t * 0.12, w: wall.w - t * 0.3, h: wall.h * 0.62 }, true, '#cfe8f3', '#46505a');
  rect(f, { x: wall.x + t * 0.5, y: wall.y + wall.h * 0.55, w: t * 1.1, h: t * 0.12 }, '#7a5232');
  rect(f, { x: wall.x + wall.w - t * 1.2, y: wall.y + t * 0.2, w: t * 0.6, h: t * 0.3 }, '#1d1d1f');
  rect(f, { x: wall.x + wall.w - t * 1.14, y: wall.y + t * 0.26, w: t * 0.48, h: t * 0.05 }, '#f2c230');
  rect(f, { x: wall.x + wall.w - t * 1.14, y: wall.y + t * 0.36, w: t * 0.36, h: t * 0.05 }, '#f2c230');
  door(f, '#46505a', 0.55, true);
  // Canopy reaching over the bus bay, on posts.
  const edge = streetEdge(f);
  rect(f, { x: box.x - t * 0.1, y: edge - t * 0.12, w: box.w + t * 0.2, h: t * 0.3 }, '#e0573e');
  rect(f, { x: box.x - t * 0.1, y: edge + t * 0.14, w: box.w + t * 0.2, h: t * 0.05 }, 'rgba(0,0,0,0.25)');
  // Bus roundel sign on the roof.
  const cx = box.x + box.w / 2;
  const cy = roof.y + roof.h / 2;
  circle(f.ctx, cx, cy, t * 0.55, '#fff');
  circle(f.ctx, cx, cy, t * 0.47, '#e0573e');
  rect(f, { x: cx - t * 0.7, y: cy - t * 0.17, w: t * 1.4, h: t * 0.34 }, '#1f3a68');
  f.ctx.fillStyle = '#fff';
  f.ctx.font = `800 ${Math.round(t * 0.28)}px system-ui, sans-serif`;
  f.ctx.textAlign = 'center';
  f.ctx.textBaseline = 'middle';
  f.ctx.fillText(f.place.sign.toUpperCase(), cx, cy + t * 0.02);
}

export function home(f: Frame): void {
  const { t, wall, box, roof } = f;
  pitchedRoof(f, '#7b6a5d');
  // A patched shingle and a crooked TV antenna.
  rect(f, { x: roof.x + roof.w * 0.62, y: roof.y + roof.h * 0.2, w: t * 0.35, h: t * 0.25 }, '#9c8b6a');
  f.ctx.strokeStyle = '#2f2f33';
  f.ctx.lineWidth = Math.max(1, t * 0.04);
  f.ctx.beginPath();
  f.ctx.moveTo(roof.x + t * 0.5, roof.y + roof.h * 0.5);
  f.ctx.lineTo(roof.x + t * 0.62, roof.y + t * 0.05);
  f.ctx.moveTo(roof.x + t * 0.35, roof.y + t * 0.2);
  f.ctx.lineTo(roof.x + t * 0.85, roof.y + t * 0.12);
  f.ctx.stroke();
  // Brick front.
  rect(f, wall, f.place.color);
  f.ctx.strokeStyle = shade(f.place.color, -0.2);
  f.ctx.lineWidth = Math.max(1, t * 0.025);
  f.ctx.beginPath();
  for (let y = wall.y + t * 0.15; y < wall.y + wall.h; y += t * 0.15) {
    f.ctx.moveTo(wall.x, y);
    f.ctx.lineTo(wall.x + wall.w, y);
  }
  f.ctx.stroke();
  windowRow(f, 3, { w: 0.4, h: 0.34 });
  door(f, '#5b3a22');
  signBoard(f, f.place.sign, box.x + box.w / 2, roof.y + roof.h * 0.72, { bg: '#fff6e0', fg: '#5b3a22', size: 0.36 });
  rounded(f, { x: box.x + box.w - t * 0.5, y: roof.y + t * 0.05, w: t * 0.28, h: t * 0.4 }, t * 0.04, '#8b4a3a');
}
