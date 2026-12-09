// One unit and the person living in it. Traits stay hidden until Milestone 4.
import type { GameData } from '../../engine/dataTypes';
import { initials } from '../../engine/tenants';
import { formatMoney } from '../../engine/text';
import type { GameState, Unit } from '../../engine/types';
import { avatarSlot, el } from '../dom';

export function renderUnitCard(state: GameState, unit: Unit, data: GameData): HTMLElement {
  const tenant = unit.tenantId ? state.tenants[unit.tenantId] : undefined;
  const head = el(
    'div',
    'unit-head',
    el('strong', '', unit.label),
    el('span', 'muted', `${unit.bedrooms} bed · ${formatMoney(unit.rent)}/season`),
  );
  if (!tenant) return el('article', 'unit-card vacant', head, el('p', 'muted', 'Vacant'));
  const card = (...children: Parameters<typeof el>[2][]) => {
    const node = el('article', 'unit-card', ...children);
    node.dataset.unitCard = unit.id;
    return node;
  };

  const archetype = data.archetypes.find((a) => a.id === tenant.archetypeId);
  const left = unit.leaseEndsTurn === null ? null : unit.leaseEndsTurn - state.turn;
  const lease = left === null ? 'No lease' : left <= 1 ? 'Lease up for renewal this season' : `Lease: ${left} seasons left`;

  const avatar = el('div', `avatar avatar-${avatarSlot(tenant.name)}`, initials(tenant.name));
  avatar.setAttribute('aria-hidden', 'true');

  return card(
    head,
    el(
      'div',
      'tenant',
      avatar,
      el('div', 'tenant-info', el('strong', 'tenant-name', tenant.name), el('span', 'tag', archetype?.name ?? tenant.archetypeId)),
    ),
    archetype && el('p', 'flavor', archetype.description),
    el('p', 'muted small', lease),
  );
}
