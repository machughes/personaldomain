// Building shapes. Each returns its drawing and the window slots tenants appear in.
import { VIEW } from './backdrop';
import { svg } from './svg';

export interface WindowSlot {
  x: number;
  y: number;
  w: number;
  h: number;
  unitIndex: number | null; // null = a neighbor's window (decoration only)
}

export interface BuildingDrawing {
  group: SVGGElement;
  windows: WindowSlot[];
}

function smoke(x: number, y: number): SVGGElement {
  const g = svg('g', { class: 'smoke', 'aria-hidden': 'true' });
  for (let i = 0; i < 3; i++) {
    g.append(svg('circle', { cx: x, cy: y, r: 5 + i, style: `animation-delay:-${i * 1.3}s` }));
  }
  return g;
}

/** Two homes side by side under one roof: one window and one door each. */
export function drawDuplex(): BuildingDrawing {
  const base = VIEW.groundY;
  const left = 104;
  const right = 304;
  const top = 96;
  const mid = (left + right) / 2;
  const group = svg(
    'g',
    { class: 'building duplex' },
    smoke(266, 52),
    svg('rect', { class: 'chimney', x: 258, y: 54, width: 16, height: 34 }),
    svg('rect', { class: 'wall', x: left, y: top, width: right - left, height: base - top }),
    svg('polygon', { class: 'roof', points: `${left - 12},${top + 2} ${mid},${top - 52} ${right + 12},${top + 2}` }),
    svg('polygon', { class: 'snow-cap', points: `${left - 12},${top + 2} ${mid},${top - 52} ${right + 12},${top + 2} ${right + 4},${top - 3} ${mid},${top - 45} ${left - 4},${top - 3}` }),
    svg('line', { class: 'party-wall', x1: mid, y1: top, x2: mid, y2: base }),
    svg('rect', { class: 'door', x: left + 66, y: base - 34, width: 20, height: 34, rx: 2 }),
    svg('rect', { class: 'door', x: mid + 14, y: base - 34, width: 20, height: 34, rx: 2 }),
    svg('circle', { class: 'knob', cx: left + 82, cy: base - 17, r: 1.6 }),
    svg('circle', { class: 'knob', cx: mid + 18, cy: base - 17, r: 1.6 }),
    svg('rect', { class: 'step', x: left + 62, y: base - 3, width: 28, height: 4 }),
    svg('rect', { class: 'step', x: mid + 10, y: base - 3, width: 28, height: 4 }),
  );
  return {
    group,
    windows: [
      { x: left + 12, y: top + 14, w: 50, h: 40, unitIndex: 0 },
      { x: right - 62, y: top + 14, w: 50, h: 40, unitIndex: 1 },
    ],
  };
}

/** A small building with a grid of windows; the player's units are the first slots, the rest are neighbors. */
export function drawApartments(unitCount: number): BuildingDrawing {
  const base = VIEW.groundY;
  const cols = 3;
  const rows = 3;
  const w = 36;
  const h = 30;
  const gapX = 12;
  const gapY = 10;
  const width = cols * w + (cols + 1) * gapX;
  const left = 196 - width / 2;
  const top = base - (rows * h + (rows + 1) * gapY) - 30;

  const group = svg(
    'g',
    { class: 'building apartments' },
    svg('rect', { class: 'wall', x: left, y: top, width, height: base - top }),
    svg('rect', { class: 'roof flat', x: left - 6, y: top - 8, width: width + 12, height: 8 }),
    svg('rect', { class: 'snow-cap', x: left - 6, y: top - 12, width: width + 12, height: 5, rx: 2 }),
    svg('rect', { class: 'awning', x: 196 - 22, y: base - 36, width: 44, height: 6, rx: 2 }),
    svg('rect', { class: 'door', x: 196 - 12, y: base - 30, width: 24, height: 30, rx: 2 }),
  );

  // The player's units take the middle-row windows first, then the rest; others are neighbors.
  const order = [4, 3, 5, 1, 0, 2, 7, 6, 8];
  const windows: WindowSlot[] = [];
  for (let slot = 0; slot < cols * rows; slot++) {
    const index = order.indexOf(slot);
    windows.push({
      x: left + gapX + (slot % cols) * (w + gapX),
      y: top + gapY + Math.floor(slot / cols) * (h + gapY),
      w,
      h,
      unitIndex: index < unitCount ? index : null,
    });
  }
  return { group, windows };
}
