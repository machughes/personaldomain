// One unit: the person living in it (with what they owe, if anything), or the applicants for it.
import { formatMoney } from '../../engine/text';
import type { GameState, Property, Unit } from '../../engine/types';
import type { Controller } from '../app';
import { button, el } from '../dom';
import { avatar, personLine, renderVacancy } from './applicants';

function owesBlock(tenantId: string, owed: number, turnsLate: number, controller: Controller): HTMLElement {
  const name = el('strong', '', `Missed rent · owes ${formatMoney(owed)}`);
  const seasons = turnsLate > 1 ? ` (${turnsLate} seasons in a row)` : '';
  if (controller.waiting(tenantId)) {
    return el('div', 'owes', name, el('p', 'small', `You're giving them until next season${seasons}.`));
  }
  const wait = button('Wait a season', 'secondary', () => controller.wait(tenantId));
  wait.dataset.action = 'wait';
  const evict = button(`Evict · ${formatMoney(controller.data.balance.eviction.legalFee)}`, 'danger', () => controller.evict(tenantId));
  evict.dataset.action = 'evict';
  return el('div', 'owes', name, el('p', 'small', `They may catch up${seasons}. What do you want to do?`), el('div', 'owes-buttons', wait, evict));
}

export function renderUnitCard(state: GameState, property: Property, unit: Unit, controller: Controller): HTMLElement {
  const { data } = controller;
  const tenant = unit.tenantId ? state.tenants[unit.tenantId] : undefined;
  const head = el(
    'div',
    'unit-head',
    el('strong', '', unit.label),
    el('span', 'muted', `${unit.bedrooms} bed · ${formatMoney(unit.rent)}/season`),
  );
  const card = el('article', `unit-card${tenant ? '' : ' vacant'}${tenant && tenant.owed > 0 ? ' owing' : ''}`, head);
  card.dataset.unitCard = unit.id;
  if (!tenant) {
    card.append(renderVacancy(state, property, unit, controller));
    return card;
  }

  const archetype = data.archetypes.find((a) => a.id === tenant.archetypeId);
  const movingIn = tenant.moveInTurn > state.turn;
  const left = unit.leaseEndsTurn === null ? null : unit.leaseEndsTurn - state.turn;
  const lease = movingIn
    ? 'Moves in next season. No rent until then.'
    : left === null
      ? 'No lease'
      : left <= 1
        ? 'Lease up for renewal this season'
        : `Lease: ${left} seasons left`;

  const parts: (HTMLElement | false | undefined)[] = [
    el(
      'div',
      'tenant',
      avatar(tenant.name),
      el('div', 'tenant-info', el('strong', 'tenant-name', tenant.name), el('span', 'muted small', personLine(tenant)), el('span', 'tag', archetype?.name ?? tenant.archetypeId)),
    ),
    archetype && el('p', 'flavor', archetype.description),
    el('p', 'small', el('span', 'tag', tenant.quirk)),
    tenant.owed > 0 && owesBlock(tenant.id, tenant.owed, tenant.turnsLate, controller),
    el('p', 'muted small', lease),
  ];
  for (const part of parts) if (part) card.append(part);
  return card;
}
