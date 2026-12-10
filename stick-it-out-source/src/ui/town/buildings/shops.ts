// Storefronts: diner, gym, café, bar, home goods, realty, electronics, bikes.
import { type Frame, awning, circle, door, flatRoof, neon, outward, pane, pitchedRoof, poly, rect, roofEdge, rounded, shade, signBoard, streetEdge, windowRow } from './kit';

/** Centre of the roof, nudged toward the facade where signs read best. */
function signSpot(f: Frame, along = 0.5): { x: number; y: number } {
  return { x: f.box.x + f.box.w * along, y: roofEdge(f) - outward(f) * f.t * 0.45 };
}

export function diner(f: Frame): void {
  const { t, wall, roof, box } = f;
  // Rounded chrome-trimmed roof.
  rounded(f, { x: roof.x, y: roof.y, w: roof.w, h: roof.h + t * 0.2 }, t * 0.45, '#c3c8cf');
  rounded(f, { x: roof.x + t * 0.08, y: roof.y + t * 0.08, w: roof.w - t * 0.16, h: roof.h + t * 0.04 }, t * 0.4, f.place.color);
  rect(f, wall, '#fff4dc');
  // Red racing stripe and a ribbon of windows.
  rect(f, { x: wall.x, y: wall.y + wall.h * 0.72, w: wall.w, h: t * 0.12 }, '#c8312f');
  rect(f, { x: wall.x, y: wall.y + t * 0.04, w: wall.w, h: t * 0.06 }, '#c3c8cf');
  windowRow(f, 6, { w: 0.42, h: 0.36, y: wall.y + wall.h * 0.42 });
  door(f, '#c8312f', 0.42, true);
  const s = signSpot(f, 0.6);
  // Pill-shaped neon sign with an arrow toward the door.
  rounded(f, { x: s.x - t * 1.05, y: s.y - t * 0.33, w: t * 2.1, h: t * 0.66 }, t * 0.33, '#2b1d1d');
  neon(f, f.place.sign, s.x, s.y, '#ff5a52', 0.42);
  poly(f.ctx, [f.doorX - t * 0.15, s.y + t * 0.2, f.doorX + t * 0.15, s.y + t * 0.2, f.doorX, s.y + t * 0.48], '#ffcf4a');
  circle(f.ctx, box.x + t * 0.45, roof.y + t * 0.4, t * 0.14, '#fff4dc');
}

export function gym(f: Frame): void {
  const { t, wall, roof, box } = f;
  flatRoof(f, f.place.color, 0);
  // Giant rooftop dumbbell: the landmark.
  const cy = roof.y + roof.h * 0.42;
  const cx = box.x + box.w / 2;
  rect(f, { x: cx - t * 1.3 + t * 0.07, y: cy - t * 0.07 + t * 0.07, w: t * 2.6, h: t * 0.14 }, 'rgba(0,0,0,0.25)');
  rect(f, { x: cx - t * 1.3, y: cy - t * 0.07, w: t * 2.6, h: t * 0.14 }, '#c0c6cf');
  for (const dir of [-1, 1]) {
    for (const [off, h, c] of [[0.95, 0.9, '#1d1d1f'], [1.18, 0.7, '#2f2f33']] as const) {
      const px = cx + dir * t * off;
      rounded(f, { x: px - t * 0.11, y: cy - (t * h) / 2, w: t * 0.22, h: t * h }, t * 0.05, c);
    }
  }
  // Big glass front with a stripe.
  rect(f, wall, '#2f2f33');
  const gap = t * 0.1;
  const n = 3;
  const pw = (wall.w - gap * (n + 1)) / n;
  for (let i = 0; i < n; i++) {
    pane(f, { x: wall.x + gap + i * (pw + gap), y: wall.y + t * 0.12, w: pw, h: wall.h - t * 0.28 }, true, '#9fc6dd', '#1d1d1f', '#fff1c4');
  }
  door(f, '#1d1d1f', 0.42, true);
  rect(f, { x: wall.x, y: roofEdge(f) - (f.side === 's' ? 0 : t * 0.1), w: wall.w, h: t * 0.1 }, '#f2c230');
  signBoard(f, f.place.sign.toUpperCase(), cx, roof.y + roof.h * 0.82, { bg: '#1d1d1f', fg: '#f2c230', size: 0.34, pad: 0.4 });
}

export function cafe(f: Frame): void {
  const { t, wall, roof, box } = f;
  pitchedRoof(f, '#6e4630');
  rect(f, wall, '#f3e6cf');
  windowRow(f, 4, { w: 0.5, h: 0.42, y: wall.y + wall.h * 0.56 });
  door(f, '#3f6b4a', 0.42, true);
  awning(f, wall.x - t * 0.05, wall.x + wall.w + t * 0.05, '#3f6b4a', '#f3e6cf', 0.2);
  // Round cup sign hanging over the roof edge.
  const s = { x: box.x + box.w * 0.72, y: roof.y + roof.h * 0.45 };
  circle(f.ctx, s.x, s.y, t * 0.46, '#3f6b4a');
  circle(f.ctx, s.x, s.y, t * 0.38, '#f3e6cf');
  rounded(f, { x: s.x - t * 0.18, y: s.y - t * 0.08, w: t * 0.3, h: t * 0.26 }, t * 0.06, '#6e4630');
  f.ctx.strokeStyle = '#6e4630';
  f.ctx.lineWidth = Math.max(1, t * 0.05);
  f.ctx.beginPath();
  f.ctx.arc(s.x + t * 0.14, s.y + t * 0.04, t * 0.07, -Math.PI / 2, Math.PI / 2);
  f.ctx.moveTo(s.x - t * 0.06, s.y - t * 0.14);
  f.ctx.quadraticCurveTo(s.x - t * 0.12, s.y - t * 0.22, s.x - t * 0.04, s.y - t * 0.28);
  f.ctx.moveTo(s.x + t * 0.06, s.y - t * 0.14);
  f.ctx.quadraticCurveTo(s.x, s.y - t * 0.22, s.x + t * 0.08, s.y - t * 0.28);
  f.ctx.stroke();
  signBoard(f, f.place.sign, box.x + box.w * 0.3, roof.y + roof.h * 0.45, { bg: '#3f6b4a', fg: '#f3e6cf', size: 0.38 });
  // A sidewalk table with a parasol by the door.
  const tx = f.doorX + t * 1.6;
  const ty = streetEdge(f) + t * 0.45;
  circle(f.ctx, tx + t * 0.05, ty + t * 0.05, t * 0.3, 'rgba(0,0,0,0.18)');
  circle(f.ctx, tx, ty, t * 0.3, '#f3e6cf');
  for (let i = 0; i < 8; i += 2) {
    const a0 = (i * Math.PI) / 4;
    const a1 = ((i + 1) * Math.PI) / 4;
    poly(f.ctx, [tx, ty, tx + Math.cos(a0) * t * 0.3, ty + Math.sin(a0) * t * 0.3, tx + Math.cos(a1) * t * 0.3, ty + Math.sin(a1) * t * 0.3], '#3f6b4a');
  }
  circle(f.ctx, tx, ty, t * 0.05, '#6e4630');
}

export function bar(f: Frame): void {
  const { t, wall, roof, box } = f;
  flatRoof(f, '#3a2d3d', 0);
  // Kegs on the roof.
  for (const [dx, dy] of [[0.7, 0.5], [1.05, 0.75]] as const) {
    circle(f.ctx, roof.x + roof.w - t * dx, roof.y + roof.h - t * dy, t * 0.2, '#7a5232');
    circle(f.ctx, roof.x + roof.w - t * dx, roof.y + roof.h - t * dy, t * 0.12, '#5b3a22');
  }
  rect(f, wall, '#231a26');
  // Porthole windows with a warm glow.
  for (const along of [0.2, 0.62, 0.82]) {
    const x = wall.x + wall.w * along;
    circle(f.ctx, x, wall.y + wall.h * 0.5, t * 0.17, '#5b3a22');
    circle(f.ctx, x, wall.y + wall.h * 0.5, t * 0.12, '#f0a64a');
    f.lights.push({ x: (x - t * 0.12) / t, y: (wall.y + wall.h * 0.5 - t * 0.12) / t, w: 0.24, h: 0.24, color: '#ffb35c', glow: 0.35 });
  }
  door(f, '#6b3f6e', 0.4);
  const s = signSpot(f, 0.45);
  rounded(f, { x: s.x - t * 0.95, y: s.y - t * 0.32, w: t * 1.9, h: t * 0.64 }, t * 0.1, '#140e16');
  neon(f, f.place.sign, s.x - t * 0.18, s.y, '#ff4fd8', 0.44);
  // Neon cocktail glass beside the word.
  const gx = s.x + t * 0.55;
  f.ctx.strokeStyle = '#5ff2ff';
  f.ctx.lineWidth = Math.max(1, t * 0.05);
  f.ctx.beginPath();
  f.ctx.moveTo(gx - t * 0.17, s.y - t * 0.17);
  f.ctx.lineTo(gx + t * 0.17, s.y - t * 0.17);
  f.ctx.lineTo(gx, s.y + t * 0.02);
  f.ctx.closePath();
  f.ctx.moveTo(gx, s.y + t * 0.02);
  f.ctx.lineTo(gx, s.y + t * 0.18);
  f.ctx.stroke();
  f.lights.push({ x: (gx - t * 0.17) / t, y: (s.y - t * 0.17) / t, w: 0.34, h: 0.35, color: '#5ff2ff', glow: 0.5 });
  rect(f, { x: box.x, y: roofEdge(f) - t * 0.03, w: box.w, h: t * 0.06 }, '#ff4fd8');
}

export function homeGoods(f: Frame): void {
  const { t, wall, roof, box } = f;
  // Ribbed warehouse roof.
  rect(f, roof, f.place.color);
  for (let x = roof.x + t * 0.12; x < roof.x + roof.w; x += t * 0.3) rect(f, { x, y: roof.y, w: Math.max(1, t * 0.04), h: roof.h }, shade(f.place.color, -0.18));
  rect(f, wall, '#eef3ea');
  // Display window with an armchair and a floor lamp.
  const win = { x: wall.x + t * 0.95, y: wall.y + t * 0.2, w: wall.w - t * 1.1, h: wall.h - t * 0.35 };
  pane(f, win, true, '#dff0f5');
  rounded(f, { x: win.x + win.w * 0.2, y: win.y + win.h * 0.45, w: win.w * 0.45, h: win.h * 0.4 }, t * 0.06, '#c8573e');
  rect(f, { x: win.x + win.w * 0.78, y: win.y + win.h * 0.25, w: t * 0.04, h: win.h * 0.6 }, '#444');
  poly(f.ctx, [win.x + win.w * 0.7, win.y + win.h * 0.32, win.x + win.w * 0.86, win.y + win.h * 0.32, win.x + win.w * 0.82, win.y + win.h * 0.12, win.x + win.w * 0.74, win.y + win.h * 0.12], '#f2c230');
  door(f, '#2f6e45', 0.44, true);
  awning(f, wall.x, wall.x + wall.w, f.place.color, '#ffffff', 0.22);
  signBoard(f, f.place.sign, box.x + box.w / 2, signSpot(f).y + outward(f) * -t * 0.15, { bg: '#ffffff', fg: '#2f6e45', edge: '#2f6e45', size: 0.38 });
}

export function realty(f: Frame): void {
  const { t, wall, roof, box } = f;
  pitchedRoof(f, '#8a5a3c');
  rect(f, wall, '#f4ead8');
  // Windows plastered with house flyers.
  for (const along of [0.18, 0.62, 0.84]) {
    const x = wall.x + wall.w * along - t * 0.25;
    const win = { x, y: wall.y + t * 0.2, w: t * 0.5, h: t * 0.48 };
    pane(f, win, true);
    for (let i = 0; i < 2; i++) {
      const fx = win.x + t * 0.08 + i * t * 0.2;
      rect(f, { x: fx, y: win.y + t * 0.18, w: t * 0.14, h: t * 0.18 }, '#ffffff');
      poly(f.ctx, [fx, win.y + t * 0.22, fx + t * 0.07, win.y + t * 0.15, fx + t * 0.14, win.y + t * 0.22], '#c0392b');
    }
  }
  door(f, '#7a4a2a');
  // House-shaped sign with a key.
  const s = { x: box.x + box.w * 0.55, y: roof.y + roof.h * 0.5 };
  poly(f.ctx, [s.x - t * 1.0, s.y - t * 0.05, s.x, s.y - t * 0.55, s.x + t * 1.0, s.y - t * 0.05, s.x + t * 0.9, s.y + t * 0.35, s.x - t * 0.9, s.y + t * 0.35], '#ffffff');
  f.ctx.fillStyle = f.place.color;
  f.ctx.font = `800 ${Math.round(t * 0.36)}px system-ui, sans-serif`;
  f.ctx.textAlign = 'center';
  f.ctx.textBaseline = 'middle';
  f.ctx.fillText(f.place.sign, s.x, s.y + t * 0.12);
  circle(f.ctx, s.x, s.y - t * 0.28, t * 0.08, '#e9c46a');
}

export function electronics(f: Frame): void {
  const { t, wall, roof, box } = f;
  flatRoof(f, f.place.color, 0);
  // Satellite dish and antenna.
  const dx = roof.x + roof.w * 0.84;
  const dy = roof.y + roof.h * (f.side === 'n' ? 0.74 : 0.26);
  circle(f.ctx, dx + t * 0.05, dy + t * 0.05, t * 0.26, 'rgba(0,0,0,0.2)');
  circle(f.ctx, dx, dy, t * 0.26, '#e9eef2');
  circle(f.ctx, dx - t * 0.05, dy - t * 0.05, t * 0.16, '#ffffff');
  circle(f.ctx, dx, dy, t * 0.05, '#555');
  // Dark front with glowing screens.
  rect(f, wall, '#1c2733');
  const screens = ['#5ff2ff', '#ff6fb1', '#9cff7a'];
  let i = 0;
  for (const along of [0.17, 0.66, 0.86]) {
    const x = wall.x + wall.w * along - t * 0.2;
    const r = { x, y: wall.y + t * 0.25, w: t * 0.4, h: t * 0.3 };
    rect(f, { x: r.x - t * 0.03, y: r.y - t * 0.03, w: r.w + t * 0.06, h: r.h + t * 0.06 }, '#0d1218');
    rect(f, r, screens[i % 3]!);
    f.lights.push({ x: r.x / t, y: r.y / t, w: r.w / t, h: r.h / t, color: screens[i % 3]!, glow: 0.3 });
    i++;
  }
  door(f, '#0d1218', 0.44, true);
  const s = { x: box.x + box.w * 0.36, y: roof.y + roof.h * (f.side === 'n' ? 0.36 : 0.64) };
  signBoard(f, f.place.sign, s.x, s.y, { bg: '#0d1218', fg: '#5ff2ff', edge: '#5ff2ff', size: 0.38 });
  s.x += f.ctx.measureText(f.place.sign).width / 2 + t * 0.05;
  poly(f.ctx, [s.x + t * 0.5, s.y - t * 0.3, s.x + t * 0.36, s.y + t * 0.02, s.x + t * 0.5, s.y + t * 0.02, s.x + t * 0.4, s.y + t * 0.32, s.x + t * 0.66, s.y - t * 0.06, s.x + t * 0.52, s.y - t * 0.06], '#f2c230');
}

export function bikeShop(f: Frame): void {
  const { t, wall, roof, box } = f;
  flatRoof(f, '#e9e4da', 0);
  // Giant spoked wheel painted on the roof.
  const cx = box.x + box.w * 0.72;
  const cy = roof.y + roof.h * 0.5;
  const ctx = f.ctx;
  ctx.strokeStyle = '#1d1d1f';
  ctx.lineWidth = Math.max(2, t * 0.12);
  ctx.beginPath();
  ctx.arc(cx, cy, t * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = Math.max(1, t * 0.03);
  ctx.beginPath();
  for (let a = 0; a < Math.PI; a += Math.PI / 6) {
    ctx.moveTo(cx + Math.cos(a) * t * 0.5, cy + Math.sin(a) * t * 0.5);
    ctx.lineTo(cx - Math.cos(a) * t * 0.5, cy - Math.sin(a) * t * 0.5);
  }
  ctx.stroke();
  circle(ctx, cx, cy, t * 0.1, f.place.color);
  rect(f, wall, f.place.color);
  windowRow(f, 4, { w: 0.55, h: 0.42 });
  door(f, '#5b2f14', 0.42, true);
  // Bikes racked on the street side.
  const ry = streetEdge(f) + outward(f) * t * 0.35;
  for (const off of [1.2, 1.9]) {
    const bx = f.doorX + t * off;
    ctx.strokeStyle = '#1d1d1f';
    ctx.lineWidth = Math.max(1, t * 0.045);
    ctx.beginPath();
    ctx.arc(bx - t * 0.18, ry, t * 0.13, 0, Math.PI * 2);
    ctx.moveTo(bx + t * 0.31, ry);
    ctx.arc(bx + t * 0.18, ry, t * 0.13, 0, Math.PI * 2);
    ctx.moveTo(bx - t * 0.18, ry);
    ctx.lineTo(bx, ry - t * 0.15);
    ctx.lineTo(bx + t * 0.18, ry);
    ctx.stroke();
  }
  signBoard(f, f.place.sign, box.x + box.w * 0.3, cy, { bg: f.place.color, fg: '#fff', edge: '#1d1d1f', size: 0.4 });
}
