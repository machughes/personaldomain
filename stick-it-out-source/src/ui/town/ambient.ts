// Cosmetic town life: cars on the roads, people on the sidewalks, ducks on
// the pond. None of it touches game state; it only makes Brickton feel lived in.
// Cars stop rather than drive through the player.
import type { Point, Town } from '../../engine/dataTypes';

interface Lane {
  /** 'h' lanes run along x at a fixed y; 'v' lanes along y at a fixed x (tile units, centre line). */
  axis: 'h' | 'v';
  fixed: number;
  from: number;
  to: number;
  dir: 1 | -1;
}

interface Mover {
  lane: Lane;
  pos: number;
  speed: number;
  color: string;
  /** Walkers only: phase of the leg swing. */
  step: number;
  night: boolean;
}

export interface Ambient {
  cars: Mover[];
  walkers: Mover[];
  ducks: Point[];
}

const CAR_COLORS = ['#e74c3c', '#3a8fb7', '#f2c230', '#ecf0f1', '#2ecc71', '#9b59b6', '#e67e22', '#34495e'];
const SHIRTS = ['#e0573e', '#3a8fb7', '#4f9d69', '#9b59b6', '#e8b04a', '#d35d8f'];

/** Finds two-lane roads that cross the whole town and puts traffic on them. */
export function makeAmbient(town: Town): Ambient {
  const road = (x: number, y: number): boolean => town.tiles[y]?.[x] === '#';
  const rows: number[] = [];
  const cols: number[] = [];
  for (let y = 0; y < town.height; y++) if ([...Array(town.width).keys()].filter((x) => road(x, y)).length > town.width * 0.8) rows.push(y);
  for (let x = 0; x < town.width; x++) if ([...Array(town.height).keys()].filter((y) => road(x, y)).length > town.height * 0.8) cols.push(x);
  const lanes: Lane[] = [];
  const walks: Lane[] = [];
  const span = (n: number): [number, number] => [1, n - 1];
  for (let i = 0; i + 1 < rows.length; i += 2) {
    const [a, b] = span(town.width);
    lanes.push({ axis: 'h', fixed: rows[i]! + 0.5, from: a, to: b, dir: -1 });
    lanes.push({ axis: 'h', fixed: rows[i + 1]! + 0.5, from: a, to: b, dir: 1 });
    walks.push({ axis: 'h', fixed: rows[i]! + 0.1, from: a, to: b, dir: 1 });
    walks.push({ axis: 'h', fixed: rows[i + 1]! + 0.95, from: a, to: b, dir: -1 });
  }
  for (let i = 0; i + 1 < cols.length; i += 2) {
    const [a, b] = span(town.height);
    lanes.push({ axis: 'v', fixed: cols[i]! + 0.5, from: a, to: b, dir: 1 });
    lanes.push({ axis: 'v', fixed: cols[i + 1]! + 0.5, from: a, to: b, dir: -1 });
  }
  const cars = lanes.map((lane, i) => ({
    lane, pos: lane.from + ((i * 7.3) % (lane.to - lane.from)), speed: 1.6 + (i % 3) * 0.45,
    color: CAR_COLORS[i % CAR_COLORS.length]!, step: 0, night: i % 2 === 0,
  }));
  const walkers = walks.flatMap((lane, i) => [0, 1].map((k) => ({
    lane: { ...lane, dir: (k ? -lane.dir : lane.dir) as 1 | -1 }, pos: lane.from + ((i * 5.1 + k * 13.7) % (lane.to - lane.from)),
    speed: 0.55 + ((i + k) % 3) * 0.15, color: SHIRTS[(i * 2 + k) % SHIRTS.length]!, step: i + k, night: k === 0 && i === 0,
  })));
  const pond = [] as Point[];
  town.tiles.forEach((row, y) => [...row].forEach((c, x) => c === '~' && pond.push({ x: x + 0.5, y: y + 0.5 })));
  const mid = pond.length ? pond[Math.floor(pond.length / 2)]! : null;
  return { cars, walkers, ducks: mid ? [mid, { x: mid.x - 1.2, y: mid.y + 0.4 }] : [] };
}

const at = (m: Mover): Point => (m.lane.axis === 'h' ? { x: m.pos, y: m.lane.fixed } : { x: m.lane.fixed, y: m.pos });

/** Advance everything by `dt` seconds; cars wait if the player is just ahead. */
export function stepAmbient(a: Ambient, dt: number, player: Point): void {
  for (const c of a.cars) {
    const p = at(c);
    const ahead = c.lane.axis === 'h' ? (player.x + 0.5 - p.x) * c.lane.dir : (player.y + 0.5 - p.y) * c.lane.dir;
    const across = c.lane.axis === 'h' ? Math.abs(player.y + 0.5 - p.y) : Math.abs(player.x + 0.5 - p.x);
    if (ahead > 0 && ahead < 1.3 && across < 0.8) continue;
    c.pos += c.speed * c.lane.dir * dt;
    const len = c.lane.to - c.lane.from + 2;
    if (c.pos > c.lane.to + 1) c.pos -= len;
    if (c.pos < c.lane.from - 1) c.pos += len;
  }
  for (const w of a.walkers) {
    w.pos += w.speed * w.lane.dir * dt;
    w.step += dt * 9;
    if (w.pos > w.lane.to - 0.3 || w.pos < w.lane.from + 0.3) w.lane = { ...w.lane, dir: (-w.lane.dir) as 1 | -1 };
  }
}

type ToScreen = (x: number, y: number) => Point;

/** Draws cars, walkers and ducks (before the daylight tint). `night` is 0..1. */
export function drawAmbient(ctx: CanvasRenderingContext2D, a: Ambient, toScreen: ToScreen, t: number, night: number, now: number, size: Point): void {
  // Keep traffic inside the ring of border trees.
  const tl = toScreen(1, 1);
  ctx.save();
  ctx.beginPath();
  ctx.rect(tl.x, tl.y, (size.x - 2) * t, (size.y - 2) * t);
  ctx.clip();
  for (const d of a.ducks) drawDuck(ctx, toScreen(d.x + Math.cos(now / 2600) * 0.5, d.y + Math.sin(now / 2600) * 0.3), t, -Math.sin(now / 2600));
  for (const c of a.cars) if (night < 0.5 || c.night) drawCar(ctx, c, toScreen, t);
  for (const w of a.walkers) if (night < 0.5 || w.night) drawWalker(ctx, w, toScreen, t);
  ctx.restore();
}

/** Headlight beams, drawn over the night tint. */
export function drawHeadlights(ctx: CanvasRenderingContext2D, a: Ambient, toScreen: ToScreen, t: number, night: number): void {
  if (night <= 0.05) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const c of a.cars) {
    if (!c.night || c.pos < c.lane.from || c.pos > c.lane.to) continue;
    const p = toScreen(at(c).x, at(c).y);
    const h = c.lane.axis === 'h';
    const fx = h ? c.lane.dir : 0;
    const fy = h ? 0 : c.lane.dir;
    const g = ctx.createRadialGradient(p.x + fx * t * 0.4, p.y + fy * t * 0.4, 0, p.x + fx * t * 0.9, p.y + fy * t * 0.9, t * 0.9);
    g.addColorStop(0, `rgba(255, 240, 180, ${0.55 * night})`);
    g.addColorStop(1, 'rgba(255, 240, 180, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x + fx * t * 0.9, p.y + fy * t * 0.9, t * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCar(ctx: CanvasRenderingContext2D, c: Mover, toScreen: ToScreen, t: number): void {
  const p = toScreen(at(c).x, at(c).y);
  ctx.save();
  ctx.translate(p.x, p.y);
  if (c.lane.axis === 'v') ctx.rotate(Math.PI / 2);
  if (c.lane.dir < 0) ctx.rotate(Math.PI);
  const L = t * 0.86;
  const W = t * 0.48;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.roundRect(-L / 2 + t * 0.05, -W / 2 + t * 0.07, L, W, t * 0.14);
  ctx.fill();
  ctx.fillStyle = c.color;
  ctx.beginPath();
  ctx.roundRect(-L / 2, -W / 2, L, W, t * 0.14);
  ctx.fill();
  // Windshield (front, +x), rear window and roof.
  ctx.fillStyle = '#2b3a4a';
  ctx.fillRect(L * 0.08, -W * 0.36, L * 0.16, W * 0.72);
  ctx.fillRect(-L * 0.34, -W * 0.32, L * 0.1, W * 0.64);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(-L * 0.22, -W * 0.36, L * 0.28, W * 0.72);
  ctx.fillStyle = '#fff6c8';
  ctx.fillRect(L / 2 - t * 0.06, -W * 0.42, t * 0.05, W * 0.2);
  ctx.fillRect(L / 2 - t * 0.06, W * 0.22, t * 0.05, W * 0.2);
  ctx.restore();
}

function drawWalker(ctx: CanvasRenderingContext2D, w: Mover, toScreen: ToScreen, t: number): void {
  const p = toScreen(at(w).x, at(w).y);
  const s = t / 32 * 0.78;
  const swing = Math.sin(w.step) * 0.5;
  const foot = p.y;
  const hip = foot - 10 * s;
  const neck = hip - 9 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.ellipse(p.x, foot + s, 5 * s, 1.6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.2, 2.2 * s);
  ctx.strokeStyle = '#4a4a50';
  ctx.beginPath();
  for (const a of [swing, -swing]) {
    ctx.moveTo(p.x, hip);
    ctx.lineTo(p.x + Math.sin(a) * 10 * s, hip + Math.cos(a) * 10 * s);
    ctx.moveTo(p.x, neck + 2 * s);
    ctx.lineTo(p.x - Math.sin(a) * 8 * s, neck + 2 * s + Math.cos(a) * 8 * s);
  }
  ctx.stroke();
  ctx.strokeStyle = w.color; // shirt
  ctx.lineWidth = Math.max(2, 3.4 * s);
  ctx.beginPath();
  ctx.moveTo(p.x, hip);
  ctx.lineTo(p.x, neck);
  ctx.stroke();
  ctx.fillStyle = '#f4efe6';
  ctx.strokeStyle = '#4a4a50';
  ctx.lineWidth = Math.max(1, 1.8 * s);
  ctx.beginPath();
  ctx.arc(p.x, neck - 4.5 * s, 4.2 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawDuck(ctx: CanvasRenderingContext2D, p: Point, t: number, facing: number): void {
  const d = facing >= 0 ? 1 : -1;
  ctx.fillStyle = '#fdfdf8';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, t * 0.16, t * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2f7d4a';
  ctx.beginPath();
  ctx.arc(p.x + d * t * 0.13, p.y - t * 0.08, t * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2a33a';
  ctx.fillRect(p.x + d * t * 0.18 - (d < 0 ? t * 0.07 : 0), p.y - t * 0.08, t * 0.07, t * 0.035);
}
