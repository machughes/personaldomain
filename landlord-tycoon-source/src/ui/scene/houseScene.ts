// An animated 2D picture of one property: its building in the current season,
// with each tenant as a person in a window. The scene element is created once
// per property and updated each render, so season colors can transition.
import { seasonOf } from '../../engine/calendar';
import type { GameData } from '../../engine/dataTypes';
import { initials } from '../../engine/tenants';
import type { GameState, Property } from '../../engine/types';
import { avatarSlot } from '../dom';
import { VIEW, backdropBehind, backdropFront } from './backdrop';
import { type BuildingDrawing, type WindowSlot, drawApartments, drawDuplex } from './buildings';
import { svg } from './svg';

export interface SceneHandle {
  el: HTMLElement;
  update(state: GameState, data: GameData): void;
}

const SKIN_TONES = 4;

function drawBuilding(property: Property): BuildingDrawing {
  return property.typeId === 'duplex' && property.units.length === 2 ? drawDuplex() : drawApartments(property.units.length);
}

function windowFrame(slot: WindowSlot, clipId: string): SVGGElement {
  const { x, y, w, h } = slot;
  return svg(
    'g',
    { class: slot.unitIndex === null ? 'window neighbor' : 'window' },
    svg('defs', {}, svg('clipPath', { id: clipId }, svg('rect', { x, y, width: w, height: h }))),
    svg('rect', { class: 'glass', x, y, width: w, height: h }),
    svg('rect', { class: 'frame', x, y, width: w, height: h, fill: 'none' }),
    svg('rect', { class: 'sill', x: x - 3, y: y + h, width: w + 6, height: 3 }),
  );
}

function person(slot: WindowSlot, name: string, unitId: string, delay: number): SVGGElement {
  const { x, y, w, h } = slot;
  const cx = x + w / 2;
  const bottom = y + h;
  const scale = h / 40;
  const slotColor = avatarSlot(name);
  // The outer group places the figure; the inner one animates (a CSS animation would replace a transform attribute).
  const figure = svg(
    'g',
    { transform: `translate(${cx} ${bottom}) scale(${scale})` },
    svg(
      'g',
      { class: 'bob', style: `animation-delay:-${delay}s` },
      svg('rect', { class: `arm shirt-${slotColor}`, x: 11, y: -20, width: 4, height: 14, rx: 2, style: `animation-delay:-${(delay * 2.3).toFixed(1)}s` }),
      svg('ellipse', { class: `shirt shirt-${slotColor}`, cx: 0, cy: 2, rx: 15, ry: 14 }),
      svg('circle', { class: `head skin-${slotColor % SKIN_TONES}`, cx: 0, cy: -19, r: 7.5 }),
      svg('text', { class: 'initials', x: 0, y: -1, 'text-anchor': 'middle' }, initials(name)),
    ),
  );
  const g = svg('g', { class: 'person', tabindex: 0, role: 'button', 'data-unit-id': unitId }, svg('title', {}, name), figure);
  return g;
}

function curtains(slot: WindowSlot): SVGGElement {
  const { x, y, w, h } = slot;
  return svg(
    'g',
    { class: 'curtains' },
    svg('rect', { x, y, width: w / 2 - 1, height: h }),
    svg('rect', { x: x + w / 2 + 1, y, width: w / 2 - 1, height: h }),
  );
}

export function createScene(property: Property, onPersonClick: (unitId: string) => void): SceneHandle {
  const building = drawBuilding(property);
  const windowLayer = svg('g', { class: 'windows' });
  building.windows.forEach((slot, i) => windowLayer.append(windowFrame(slot, `${property.id}-clip-${i}`)));
  let people = svg('g', { class: 'people' });

  const root = svg(
    'svg',
    { viewBox: `0 0 ${VIEW.width} ${VIEW.height}`, role: 'img', preserveAspectRatio: 'xMidYMid slice' },
    backdropBehind(),
    building.group,
    windowLayer,
    people,
    backdropFront(),
  );

  const el = document.createElement('div');
  el.className = 'scene';
  el.append(root);

  const activate = (target: EventTarget | null) => {
    const unitId = (target as Element | null)?.closest?.('.person')?.getAttribute('data-unit-id');
    if (unitId) onPersonClick(unitId);
  };
  root.addEventListener('click', (e) => activate(e.target));
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      activate(e.target);
    }
  });

  return {
    el,
    update(state, data) {
      const current = state.properties.find((p) => p.id === property.id) ?? property;
      const season = seasonOf(state.date, data);
      el.className = `scene ${season.id}`;
      root.setAttribute('aria-label', `${current.name} in ${season.name.toLowerCase()}`);

      const next = svg('g', { class: 'people' });
      building.windows.forEach((slot, i) => {
        if (slot.unitIndex === null) return;
        const unit = current.units[slot.unitIndex];
        const tenant = unit?.tenantId ? state.tenants[unit.tenantId] : undefined;
        const layer = svg('g', { 'clip-path': `url(#${property.id}-clip-${i})` });
        layer.append(tenant && unit ? person(slot, tenant.name, unit.id, i * 0.9) : curtains(slot));
        next.append(layer);
      });
      people.replaceWith(next);
      people = next;
    },
  };
}
