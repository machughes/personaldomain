// Picks an architecture for each place and draws it into the static map.
// Lights (lit windows, neon) are collected so the view can glow them at night.
import type { Building, Place } from '../../../engine/dataTypes';
import { bank, busStation, home, library, office } from './civic';
import { house } from './houses';
import { type Frame, type Light, desaturate, door, flatRoof, makeFrame, rect, shadow, signBoard, windowRow } from './kit';
import { alley, bench, fountain, phoneBooth } from './street';
import { bar, bikeShop, cafe, diner, electronics, gym, homeGoods, realty } from './shops';

export type { Light } from './kit';

interface Style {
  draw: (f: Frame) => void;
  /** Facade depth in tiles. */
  depth?: number;
}

const STYLES: Record<string, Style> = {
  home: { draw: home },
  diner: { draw: diner },
  gym: { draw: gym },
  cafe: { draw: cafe },
  library: { draw: library, depth: 1.25 },
  bank: { draw: bank },
  bar: { draw: bar },
  store: { draw: homeGoods },
  bus_station: { draw: busStation },
  realty: { draw: realty },
  electronics: { draw: electronics },
  bike_shop: { draw: bikeShop },
  office: { draw: office, depth: 1.3 },
  alley: { draw: alley },
  lakeside: { draw: bench },
  fountain: { draw: fountain },
  bus_plaza: { draw: phoneBooth },
};

/** Fallback for places without a style: flat roof, windows, a sign. */
function plain(f: Frame): void {
  flatRoof(f, f.place.color, 1);
  rect(f, f.wall, '#efe7da');
  windowRow(f, 3);
  door(f);
  signBoard(f, f.place.sign, f.box.x + f.box.w / 2, f.roof.y + f.roof.h / 2, { bg: '#fff', fg: '#333', size: 0.4 });
}

export function drawBuilding(ctx: CanvasRenderingContext2D, b: Building, place: Place, t: number, lights: Light[]): void {
  const style = STYLES[place.id];
  const shown = place.open ? place : { ...place, color: desaturate(place.color) };
  const f = makeFrame(ctx, b, shown, t, place.open ? lights : [], style?.depth ?? 1);
  shadow(f);
  drawMat(ctx, b, t);
  if (style) style.draw(f);
  else if (b.w <= 3 && b.h <= 2 || b.door.x < b.x || b.door.x >= b.x + b.w) house(f);
  else plain(f);
}

/** The welcome mat on the door tile: the hint that you can walk in here. */
function drawMat(ctx: CanvasRenderingContext2D, b: Building, t: number): void {
  const { x, y } = b.door;
  ctx.fillStyle = 'rgba(181, 83, 60, 0.5)';
  ctx.beginPath();
  ctx.roundRect(x * t + t * 0.22, y * t + t * 0.25, t * 0.56, t * 0.5, t * 0.08);
  ctx.fill();
}
