// Small street spots for the dealer path: a back alley, a lakeside bench,
// a fountain and a phone booth. Each is drawn in its footprint, with a light
// or two for after dark.
import { type Frame, circle, rect, rounded, shade, signBoard } from './kit';

/** Crooked Alley: brick walls, dumpsters, a flickering bulb over a back door. */
export function alley(f: Frame): void {
  const { t, box, ctx } = f;
  rect(f, box, '#3b3644');
  // Walls on both sides.
  rect(f, { x: box.x, y: box.y, w: t * 0.3, h: box.h }, '#6b4038');
  rect(f, { x: box.x + box.w - t * 0.3, y: box.y, w: t * 0.3, h: box.h }, '#6b4038');
  for (let y = box.y + t * 0.1; y < box.y + box.h; y += t * 0.18) {
    rect(f, { x: box.x, y, w: t * 0.3, h: t * 0.03 }, '#57332d');
    rect(f, { x: box.x + box.w - t * 0.3, y, w: t * 0.3, h: t * 0.03 }, '#57332d');
  }
  // Puddles and trash.
  ctx.fillStyle = 'rgba(140, 170, 200, 0.35)';
  ctx.beginPath();
  ctx.ellipse(box.x + box.w * 0.55, box.y + box.h * 0.7, t * 0.35, t * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Dumpsters.
  rounded(f, { x: box.x + t * 0.38, y: box.y + t * 0.25, w: t * 0.62, h: t * 0.45 }, t * 0.05, '#2f6b4f');
  rect(f, { x: box.x + t * 0.38, y: box.y + t * 0.25, w: t * 0.62, h: t * 0.1 }, '#255540');
  rounded(f, { x: box.x + t * 0.38, y: box.y + t * 0.8, w: t * 0.45, h: t * 0.38 }, t * 0.05, '#4a5a6b');
  // A back door and a bare bulb.
  rect(f, { x: box.x + box.w - t * 0.65, y: box.y + t * 0.2, w: t * 0.32, h: t * 0.5 }, '#2a2430');
  circle(ctx, box.x + box.w - t * 0.5, box.y + t * 0.12, t * 0.06, '#ffe38a');
  f.lights.push({ x: (box.x + box.w - t * 0.56) / t, y: (box.y + t * 0.06) / t, w: 0.12, h: 0.12, color: '#ffe38a', glow: 1.1 });
  // A shady figure leaning on the wall.
  ctx.strokeStyle = '#111';
  ctx.lineWidth = Math.max(1, t * 0.05);
  const fx = box.x + box.w - t * 0.45;
  const fy = box.y + box.h * 0.62;
  circle(ctx, fx, fy - t * 0.22, t * 0.08, '#111');
  ctx.beginPath();
  ctx.moveTo(fx, fy - t * 0.14);
  ctx.lineTo(fx, fy + t * 0.12);
  ctx.moveTo(fx, fy + t * 0.12);
  ctx.lineTo(fx - t * 0.08, fy + t * 0.3);
  ctx.moveTo(fx, fy + t * 0.12);
  ctx.lineTo(fx + t * 0.08, fy + t * 0.3);
  ctx.stroke();
  signBoard(f, 'NO LOITERING', box.x + box.w / 2, box.y + box.h - t * 0.18, { bg: '#d8d2c4', fg: '#7a1e1e', size: 0.22 });
}

/** Lakeside Bench: a green bench under a lamp, with a trash can. */
export function bench(f: Frame): void {
  const { t, box, ctx } = f;
  rect(f, box, '#7fae63');
  rounded(f, { x: box.x + t * 0.1, y: box.y + box.h * 0.45, w: box.w - t * 0.2, h: t * 0.14 }, t * 0.03, '#2f5d3a');
  rounded(f, { x: box.x + t * 0.1, y: box.y + box.h * 0.62, w: box.w - t * 0.2, h: t * 0.1 }, t * 0.03, '#3c7048');
  rect(f, { x: box.x + t * 0.16, y: box.y + box.h * 0.72, w: t * 0.05, h: t * 0.12 }, '#222');
  rect(f, { x: box.x + box.w - t * 0.21, y: box.y + box.h * 0.72, w: t * 0.05, h: t * 0.12 }, '#222');
  // Lamp.
  rect(f, { x: box.x + t * 0.06, y: box.y + t * 0.08, w: t * 0.05, h: t * 0.36 }, '#333');
  circle(ctx, box.x + t * 0.085, box.y + t * 0.08, t * 0.07, '#fff1b0');
  f.lights.push({ x: (box.x + t * 0.03) / t, y: (box.y + t * 0.03) / t, w: 0.11, h: 0.11, color: '#fff1b0', glow: 1.3 });
}

/** Fountain Square: a round basin with a spout. */
export function fountain(f: Frame): void {
  const { t, box, ctx } = f;
  rect(f, box, '#d9d2c3');
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const r = Math.min(box.w, box.h) * 0.46;
  circle(ctx, cx, cy, r, '#a8a090');
  circle(ctx, cx, cy, r * 0.82, f.place.color);
  circle(ctx, cx, cy, r * 0.82 * 0.55, shade(f.place.color, 0.25));
  circle(ctx, cx, cy, r * 0.18, '#a8a090');
  circle(ctx, cx, cy, r * 0.08, '#fff');
  // Coins.
  for (const [dx, dy] of [[0.3, 0.2], [-0.25, 0.35], [0.1, -0.4], [-0.35, -0.15]] as const) {
    circle(ctx, cx + dx * r, cy + dy * r, t * 0.025, '#e5c04a');
  }
  f.lights.push({ x: (cx - r * 0.5) / t, y: (cy - r * 0.5) / t, w: r / t, h: r / t, color: '#9fd8ef', glow: 0.8 });
}

/** Bus Plaza Phone Booth: a red booth with a glowing panel. */
export function phoneBooth(f: Frame): void {
  const { t, box, ctx } = f;
  rect(f, box, '#cfc8b8');
  const w = box.w * 0.5;
  const x = box.x + (box.w - w) / 2;
  rounded(f, { x, y: box.y + t * 0.06, w, h: box.h - t * 0.12 }, t * 0.06, f.place.color);
  rect(f, { x: x + t * 0.06, y: box.y + t * 0.22, w: w - t * 0.12, h: box.h * 0.5 }, '#cfe6f0');
  for (let i = 1; i < 3; i++) rect(f, { x: x + t * 0.06, y: box.y + t * 0.22 + (box.h * 0.5 * i) / 3, w: w - t * 0.12, h: t * 0.02 }, f.place.color);
  rect(f, { x: x + t * 0.04, y: box.y + t * 0.09, w: w - t * 0.08, h: t * 0.09 }, '#f7f2e2');
  ctx.fillStyle = '#9b1c1c';
  ctx.font = `bold ${Math.round(t * 0.08)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PHONE', x + w / 2, box.y + t * 0.135);
  f.lights.push({ x: (x + t * 0.06) / t, y: (box.y + t * 0.22) / t, w: (w - t * 0.12) / t, h: (box.h * 0.5) / t, color: '#fff6c8', glow: 0.6 });
}
