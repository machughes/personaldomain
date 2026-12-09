// Choose your first property: the fixed start options from balance.json, side by side.
import { makeMortgage } from '../../engine/finance';
import { startTerms } from '../../engine/properties';
import { createNewGame } from '../../engine/state';
import { fillTemplate, formatMoney } from '../../engine/text';
import type { Controller } from '../app';
import { figure } from '../components/mortgagePanel';
import { button, el } from '../dom';
import { createScene } from '../scene/houseScene';

function optionCard(controller: Controller, startId: string): HTMLElement {
  const { data } = controller;
  const { option, hood, price, loan, rents } = startTerms(data, startId);
  const payment = makeMortgage('preview', '', loan, data.balance.start.mortgageTermYears, data).paymentPerTurn;
  const rent = rents.reduce((s, r) => s + r, 0);

  // A preview game gives the picture its building, empty windows and season.
  const preview = createNewGame(data, { seed: 1, startId });
  const scene = createScene(preview.properties[0]!, () => {}, `preview-${startId}`);
  scene.update(preview, data);

  const choose = button(`Buy ${option.name.replace(/^The /, 'the ')}`, 'primary', () => controller.newGame(startId));
  choose.dataset.action = 'choose-start';
  choose.dataset.start = startId;
  const beds = option.unitBedrooms.map((b) => `${b} bed`).join(' + ');

  return el(
    'article',
    'panel start-option',
    scene.el,
    el('h2', '', option.name),
    el('p', 'muted', `Duplex in ${hood.name} · ${beds}`),
    el('p', 'flavor', hood.description),
    el('div', 'figures',
      figure('Price', formatMoney(price)),
      figure('Down payment', formatMoney(price - loan)),
      figure('Mortgage', `${formatMoney(payment)}/season`),
      figure('Rent if full', `${formatMoney(rent)}/season`),
    ),
    el('p', 'small', el('strong', '', 'Who applies: '), option.tenantHint),
    choose,
  );
}

export function renderChooseProperty(controller: Controller): HTMLElement {
  const { data } = controller;
  const back = button('← Back', 'link', () => controller.backToTitle());
  return el(
    'main',
    'choose-screen',
    el('div', 'choose-head',
      back,
      el('h1', '', 'Choose your first property'),
      el('p', 'intro', fillTemplate(data.reports.story.chooseProperty, { city: data.neighborhoods.city.name })),
      el('p', 'muted small', `You have ${formatMoney(data.balance.start.cash)} in the bank after the down payment. The bank lends the rest over ${data.balance.start.mortgageTermYears} years.`),
    ),
    el('div', 'start-options', ...data.balance.startOptions.map((o) => optionCard(controller, o.id))),
  );
}
