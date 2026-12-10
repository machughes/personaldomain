// Little signs drawn over the map each frame: a For Sale board on houses on
// the market, a key on houses you own, and a raised mailbox flag when rent is
// waiting. They change with the game, so they aren't part of the static map.
import type { GameData } from '../../engine/dataTypes';
import { isListed } from '../../engine/properties';
import type { GameState } from '../../engine/types';

export interface Mark {
  /** Building top-left and width, in tiles. */
  x: number;
  y: number;
  w: number;
  /** 'vic': Vic Rentmore is sitting on it. A 'sale' he is flipping says so on the sign. */
  kind: 'sale' | 'owned' | 'vic';
  label?: string;
  mail: boolean;
}

export function propertyMarks(state: GameState, data: GameData): Mark[] {
  const marks: Mark[] = [];
  for (const property of data.properties) {
    const b = data.town.buildings.find((bb) => bb.place === property.id);
    if (!b) continue;
    const holding = state.properties[property.id];
    if (holding) marks.push({ x: b.x, y: b.y, w: b.w, kind: 'owned', mail: holding.mailbox > 0 && !state.manager });
    else if (isListed(state, data, property)) {
      marks.push({ x: b.x, y: b.y, w: b.w, kind: 'sale', mail: false, label: state.vic.houses[property.id] !== undefined ? `VIC +${Math.round((data.balance.vic.markup - 1) * 100)}%` : undefined });
    } else if (state.vic.houses[property.id] !== undefined) marks.push({ x: b.x, y: b.y, w: b.w, kind: 'vic', mail: false });
  }
  return marks;
}

/** Draws marks; `toScreen` maps tile units to canvas pixels; `t` is the tile size in canvas pixels. */
export function drawMarks(ctx: CanvasRenderingContext2D, marks: Mark[], toScreen: (x: number, y: number) => { x: number; y: number }, t: number): void {
  for (const m of marks) {
    const p = toScreen(m.x + m.w / 2, m.y);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (m.kind === 'sale') {
      const w = t * 1.5;
      const h = t * 0.42;
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#b3261e';
      ctx.lineWidth = Math.max(1.5, t / 16);
      ctx.beginPath();
      ctx.roundRect(p.x - w / 2, p.y - h * 0.3, w, h, t * 0.08);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#b3261e';
      ctx.font = `800 ${Math.round(t * 0.26)}px system-ui, sans-serif`;
      ctx.fillText(m.label ?? 'FOR SALE', p.x, p.y - h * 0.3 + h / 2 + 1);
    } else if (m.kind === 'vic') {
      ctx.font = `${Math.round(t * 0.5)}px system-ui, sans-serif`;
      ctx.fillText('🎩', p.x, p.y + t * 0.05);
    } else {
      ctx.font = `${Math.round(t * 0.45)}px system-ui, sans-serif`;
      ctx.fillText('🔑', p.x - (m.mail ? t * 0.3 : 0), p.y + t * 0.05);
      if (m.mail) ctx.fillText('📬', p.x + t * 0.3, p.y + t * 0.05);
    }
    ctx.restore();
  }
}
