// Draws the static town (tiles and buildings) once into an offscreen canvas.
// The view copies the visible part of it every frame.
import type { Building, Place, Town } from '../../engine/dataTypes';
import { drawLampPosts } from './lighting';

const COLORS = {
  grass: '#9cc97a',
  grassAlt: '#94c272',
  road: '#6e6e75',
  roadLine: '#f2d14b',
  curb: '#5d5d63',
  path: '#d9c39a',
  pathEdge: '#c9b086',
  water: '#5aa7d6',
  waterLine: '#8cc7ea',
  treeTop: '#3f8a4a',
  treeDark: '#2f6e39',
  trunk: '#7a5232',
  shadow: 'rgba(0, 0, 0, 0.18)',
  door: '#5b3a22',
  mat: '#b5533c',
};

export function drawMap(town: Town, places: Place[], tile: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = town.width * tile;
  canvas.height = town.height * tile;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  for (let y = 0; y < town.height; y++) {
    for (let x = 0; x < town.width; x++) drawTile(ctx, town, x, y, tile);
  }
  drawLampPosts(ctx, town, tile);
  const byId = new Map(places.map((p) => [p.id, p]));
  for (const b of town.buildings) {
    const place = byId.get(b.place);
    if (place) drawBuilding(ctx, b, place, tile);
  }
  return canvas;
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
    drawLaneLines(ctx, town, x, y, t);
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

function drawBuilding(ctx: CanvasRenderingContext2D, b: Building, place: Place, t: number): void {
  const x = b.x * t;
  const y = b.y * t;
  const w = b.w * t;
  const h = b.h * t;
  const inset = t * 0.08;

  ctx.fillStyle = COLORS.shadow;
  ctx.fillRect(x + inset * 2, y + inset * 2, w - inset, h - inset);
  ctx.fillStyle = shade(place.color, -0.25);
  ctx.fillRect(x + inset, y + inset, w - inset * 2, h - inset * 2);
  ctx.fillStyle = place.open ? place.color : desaturate(place.color);
  ctx.fillRect(x + inset, y + inset, w - inset * 2, h - inset * 2 - t * 0.35);

  drawDoor(ctx, b, t);

  const cx = x + w / 2;
  const cy = y + h / 2 - t * 0.2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(t * 0.48)}px system-ui, sans-serif`;
  ctx.lineWidth = Math.max(2, t / 10);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.strokeText(place.sign, cx, cy);
  ctx.fillStyle = '#fff';
  ctx.fillText(place.sign, cx, cy);
  if (!place.open) {
    ctx.font = `600 ${Math.round(t * 0.3)}px system-ui, sans-serif`;
    ctx.fillStyle = '#fff6d6';
    ctx.fillText('SOON', cx, cy + t * 0.5);
  }
}

/** A door on the wall that faces the door tile, plus a mat on the tile. */
function drawDoor(ctx: CanvasRenderingContext2D, b: Building, t: number): void {
  const { x, y } = b.door;
  const dw = t * 0.5;
  const dd = t * 0.18;
  ctx.fillStyle = COLORS.door;
  if (y >= b.y + b.h) ctx.fillRect(x * t + (t - dw) / 2, y * t - dd, dw, dd);
  else if (y < b.y) ctx.fillRect(x * t + (t - dw) / 2, (y + 1) * t, dw, dd);
  else if (x < b.x) ctx.fillRect((x + 1) * t, y * t + (t - dw) / 2, dd, dw);
  else ctx.fillRect(x * t - dd, y * t + (t - dw) / 2, dd, dw);
  ctx.fillStyle = COLORS.mat;
  ctx.globalAlpha = 0.55;
  ctx.fillRect(x * t + t * 0.2, y * t + t * 0.2, t * 0.6, t * 0.6);
  ctx.globalAlpha = 1;
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function shade(hex: string, amount: number): string {
  const [r, g, b] = rgb(hex).map((c) => Math.round(Math.min(255, Math.max(0, c + c * amount)))) as [number, number, number];
  return `rgb(${r}, ${g}, ${b})`;
}

function desaturate(hex: string): string {
  const [r, g, b] = rgb(hex);
  const grey = (r + g + b) / 3;
  const mix = (c: number): number => Math.round(c * 0.4 + grey * 0.6);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}
