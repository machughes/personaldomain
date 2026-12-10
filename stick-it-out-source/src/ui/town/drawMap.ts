// Draws the static town (tiles and buildings) once into an offscreen canvas.
// The view copies the visible part of it every frame.
import type { Place, Town } from '../../engine/dataTypes';
import { drawBuilding, type Light } from './buildings';
import { drawLampPosts } from './lighting';

const COLORS = {
  grass: '#9cc97a',
  grassAlt: '#94c272',
  road: '#6e6e75',
  roadLine: '#f2d14b',
  path: '#d9c39a',
  pathEdge: '#c9b086',
  water: '#5aa7d6',
  waterLine: '#8cc7ea',
  treeTop: '#3f8a4a',
  treeDark: '#2f6e39',
  trunk: '#7a5232',
  sidewalk: '#c9c6bd',
  curb: '#a9a59b',
  zebra: '#ecebe6',
};

export interface TownMap {
  canvas: HTMLCanvasElement;
  /** Windows and signs that light up after dark, in tile units. */
  lights: Light[];
}

export function drawMap(town: Town, places: Place[], tile: number): TownMap {
  const canvas = document.createElement('canvas');
  const lights: Light[] = [];
  canvas.width = town.width * tile;
  canvas.height = town.height * tile;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { canvas, lights };

  for (let y = 0; y < town.height; y++) {
    for (let x = 0; x < town.width; x++) drawTile(ctx, town, x, y, tile);
  }
  drawLampPosts(ctx, town, tile);
  const byId = new Map(places.map((p) => [p.id, p]));
  for (const b of town.buildings) {
    const place = byId.get(b.place);
    if (place) drawBuilding(ctx, b, place, tile, lights);
  }
  return { canvas, lights };
}

function at(town: Town, x: number, y: number): string {
  return town.tiles[y]?.[x] ?? 'T';
}

function drawTile(ctx: CanvasRenderingContext2D, town: Town, x: number, y: number, t: number): void {
  const px = x * t;
  const py = y * t;
  const ch = at(town, x, y);
  ctx.fillStyle = (x + y) % 2 === 0 ? COLORS.grass : COLORS.grassAlt;
  ctx.fillRect(px, py, t, t);

  if (ch === '#') {
    ctx.fillStyle = COLORS.road;
    ctx.fillRect(px, py, t, t);
    if (!drawCrosswalk(ctx, town, x, y, t)) drawLaneLines(ctx, town, x, y, t);
    drawSidewalks(ctx, town, x, y, t);
  } else if (ch === ':') {
    ctx.fillStyle = COLORS.path;
    ctx.fillRect(px, py, t, t);
    ctx.fillStyle = COLORS.pathEdge;
    ctx.fillRect(px + t * 0.45, py + t * 0.45, t * 0.1, t * 0.1);
  } else if (ch === '~') {
    ctx.fillStyle = COLORS.water;
    ctx.fillRect(px, py, t, t);
    ctx.strokeStyle = COLORS.waterLine;
    ctx.lineWidth = Math.max(1, t / 16);
    ctx.beginPath();
    ctx.moveTo(px + t * 0.2, py + t * 0.4);
    ctx.quadraticCurveTo(px + t * 0.35, py + t * 0.3, px + t * 0.5, py + t * 0.4);
    ctx.moveTo(px + t * 0.45, py + t * 0.7);
    ctx.quadraticCurveTo(px + t * 0.6, py + t * 0.6, px + t * 0.75, py + t * 0.7);
    ctx.stroke();
  } else if (ch === 'T') {
    ctx.fillStyle = COLORS.trunk;
    ctx.fillRect(px + t * 0.44, py + t * 0.55, t * 0.12, t * 0.35);
    ctx.fillStyle = COLORS.treeDark;
    circle(ctx, px + t * 0.5, py + t * 0.45, t * 0.38);
    ctx.fillStyle = COLORS.treeTop;
    circle(ctx, px + t * 0.45, py + t * 0.4, t * 0.3);
  }
}

/** Length of the run of road through (x, y) along one axis. */
function run(town: Town, x: number, y: number, dx: number, dy: number): number {
  let n = 1;
  for (let i = 1; at(town, x + dx * i, y + dy * i) === '#'; i++) n++;
  for (let i = 1; at(town, x - dx * i, y - dy * i) === '#'; i++) n++;
  return n;
}

const isCrossing = (town: Town, x: number, y: number): boolean =>
  at(town, x, y) === '#' && run(town, x, y, 1, 0) > 2 && run(town, x, y, 0, 1) > 2;

/** Zebra stripes on road tiles next to a crossing. Returns true if drawn. */
function drawCrosswalk(ctx: CanvasRenderingContext2D, town: Town, x: number, y: number, t: number): boolean {
  if (isCrossing(town, x, y)) return true; // keep the junction itself clean
  ctx.fillStyle = COLORS.zebra;
  const bar = t * 0.12;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    if (!isCrossing(town, x + dx, y + dy)) continue;
    // Stripes run along the road, in the half of the tile nearest the junction.
    const near = (v: number, d: number): number => (d > 0 ? v + t * 0.45 : v + t * 0.05);
    for (let i = 0; i < 4; i++) {
      const o = t * 0.08 + i * t * 0.24;
      if (dx !== 0) ctx.fillRect(near(x * t, dx), y * t + o, t * 0.5, bar);
      else ctx.fillRect(x * t + o, near(y * t, dy), bar, t * 0.5);
    }
    return true;
  }
  return false;
}

/** A pale sidewalk with a curb wherever road meets something else. */
function drawSidewalks(ctx: CanvasRenderingContext2D, town: Town, x: number, y: number, t: number): void {
  const w = t * 0.16;
  const c = Math.max(1, t * 0.04);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    if (at(town, x + dx, y + dy) === '#') continue;
    const sx = dx > 0 ? (x + 1) * t - w : x * t;
    const sy = dy > 0 ? (y + 1) * t - w : y * t;
    const horiz = dy !== 0;
    ctx.fillStyle = COLORS.sidewalk;
    ctx.fillRect(horiz ? x * t : sx, horiz ? sy : y * t, horiz ? t : w, horiz ? w : t);
    ctx.fillStyle = COLORS.curb;
    if (horiz) ctx.fillRect(x * t, dy > 0 ? sy - c : sy + w, t, c);
    else ctx.fillRect(dx > 0 ? sx - c : sx + w, y * t, c, t);
  }
}

/** Dashed center lines on two-lane roads; nothing at crossings. */
function drawLaneLines(ctx: CanvasRenderingContext2D, town: Town, x: number, y: number, t: number): void {
  const road = (dx: number, dy: number): boolean => at(town, x + dx, y + dy) === '#';
  const horizontal = road(-1, 0) && road(1, 0);
  const vertical = road(0, -1) && road(0, 1);
  ctx.fillStyle = COLORS.roadLine;
  const dash = t * 0.4;
  const thick = Math.max(2, t / 12);
  if (horizontal && !vertical && road(0, 1) && !road(0, -1)) {
    ctx.fillRect(x * t + (t - dash) / 2, (y + 1) * t - thick / 2, dash, thick);
  }
  if (vertical && !horizontal && road(1, 0) && !road(-1, 0)) {
    ctx.fillRect((x + 1) * t - thick / 2, y * t + (t - dash) / 2, thick, dash);
  }
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

