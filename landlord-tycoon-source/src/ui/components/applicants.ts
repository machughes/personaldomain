// An empty unit: pick the rent level, then read the applicants and accept one.
import { canAfford, rentAtLevel, rentShare } from '../../engine/applicants';
import { initials } from '../../engine/tenants';
import { formatMoney } from '../../engine/text';
import type { Applicant, GameState, Property, Tenant, Unit } from '../../engine/types';
import type { Controller } from '../app';
import { avatarSlot, button, el } from '../dom';

const GENDER_LABELS: Record<Tenant['gender'], string> = { woman: 'Woman', man: 'Man', nonbinary: 'Nonbinary' };

/** "Woman, 34 · Paralegal" */
export function personLine(t: Tenant): string {
  return `${GENDER_LABELS[t.gender]}, ${t.age} · ${t.job}`;
}

export function avatar(name: string): HTMLElement {
  const a = el('div', `avatar avatar-${avatarSlot(name)}`, initials(name));
  a.setAttribute('aria-hidden', 'true');
  return a;
}

function rentLevels(property: Property, unit: Unit, controller: Controller): HTMLElement {
  const { data } = controller;
  const group = el('div', 'rent-levels');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', `Rent for ${unit.label}`);
  for (const level of data.balance.rentLevels) {
    const amount = rentAtLevel(property, unit, level.id, data);
    const b = button('', `rent-level${unit.rentLevel === level.id ? ' selected' : ''}`, () => controller.setRent(unit.id, level.id));
    b.append(el('span', 'rent-level-name', level.name), el('span', 'rent-level-amount', formatMoney(amount)));
    b.setAttribute('aria-pressed', String(unit.rentLevel === level.id));
    b.dataset.action = 'rent-level';
    b.dataset.level = level.id;
    group.append(b);
  }
  return group;
}

function applicantCard(a: Applicant, unit: Unit, controller: Controller, moveInText: string): HTMLElement {
  const { data } = controller;
  const t = a.tenant;
  const share = rentShare(unit.rent, t);
  const affordable = canAfford(unit.rent, t, data);
  const pct = Math.round(share * 100);
  const shareClass = !affordable ? 'negative' : share <= data.balance.rent.comfortableShare ? 'positive' : 'warn';
  const shareText = affordable ? `Rent would be ${pct}% of their income` : `Can't afford this rent (${pct}% of their income)`;

  const accept = button(affordable ? `Accept ${t.name.split(' ')[0]}` : "Can't afford it", 'primary small-button', () => controller.accept(a.id));
  accept.disabled = !affordable;
  accept.dataset.action = 'accept';
  accept.title = moveInText;

  const card = el(
    'article',
    `applicant${affordable ? '' : ' unaffordable'}`,
    el('div', 'tenant', avatar(t.name), el('div', 'tenant-info', el('strong', 'tenant-name', t.name), el('span', 'muted small', personLine(t)))),
    el('p', 'small', `Earns ${formatMoney(t.income)}/season · `, el('span', shareClass, shareText)),
    el('p', 'history', `“${a.history}”`),
    el('p', 'small', el('span', 'tag', t.quirk)),
    accept,
  );
  card.dataset.applicant = a.id;
  return card;
}

/** The body of an empty unit's card. */
export function renderVacancy(state: GameState, property: Property, unit: Unit, controller: Controller): HTMLElement {
  const applicants = state.applicants.filter((a) => a.unitId === unit.id);
  const setup = state.phase === 'setup';
  const moveInText = setup ? 'Moves in for the first season.' : 'Moves in next season.';
  return el(
    'div',
    'vacancy',
    el('p', setup ? 'small' : 'negative small', setup ? 'Empty. Set the rent, then pick a tenant.' : 'Empty: no rent from this unit until someone moves in. Whoever you accept moves in next season.'),
    el('h3', '', 'Rent'),
    rentLevels(property, unit, controller),
    el('h3', '', `Applicants (${applicants.length})`),
    el('div', 'applicants', ...applicants.map((a) => applicantCard(a, unit, controller, moveInText))),
  );
}
