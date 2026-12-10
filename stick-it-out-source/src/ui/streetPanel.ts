// Place-panel sections for the rough side of town: picking fights and
// challenging Vic at the bar, buying from Nickels in the alley, and selling
// at the spots.
import type { Action } from '../engine/actions';
import type { GameData } from '../engine/dataTypes';
import { buyStashBlocker, carrying, contactBlocker, sellBlocker, sellPrice, spotAt } from '../engine/dealing';
import { BAR, barFightBlocker, vicBlocker } from '../engine/fights';
import { money } from '../engine/text';
import type { GameState } from '../engine/types';
import { actionButton } from './widgets';

type Run = (a: Action) => void;

export function streetSection(placeId: string, state: GameState, data: GameData, run: Run): HTMLElement[] {
  if (placeId === BAR) return barSection(state, data, run);
  if (placeId === data.dealing.contact) return contactSection(state, data, run);
  if (spotAt(data, placeId)) return spotSection(placeId, state, data, run);
  return [];
}

function note(text: string): HTMLElement {
  const p = document.createElement('p');
  p.className = 'panel-note';
  p.textContent = text;
  return p;
}

function barSection(state: GameState, data: GameData, run: Run): HTMLElement[] {
  const f = data.balance.fights;
  const out = [
    actionButton('Pick a fight', `👊 someone about your size · win cash and Strength XP · ${f.barKarma} karma`, barFightBlocker(state, data), () =>
      run({ type: 'barFight' }),
    ),
  ];
  if (state.vic.active) {
    const vic = actionButton(
      'Challenge Vic Rentmore',
      `🎩 needs Strength ${data.balance.vic.fightLevel} · beat him and he lays off the housing market for a month`,
      vicBlocker(state, data),
      () => run({ type: 'challengeVic' }),
    );
    out.push(vic);
  }
  return out;
}

function contactSection(state: GameState, data: GameData, run: Run): HTMLElement[] {
  const d = data.balance.dealing;
  const room = d.carry - carrying(state);
  const out: HTMLElement[] = [note(`🎒 Pockets: ${carrying(state)}/${d.carry} · 🚨 Heat: ${state.heat}`)];
  const blocked = contactBlocker(state, data);
  if (blocked) {
    out.push(note(blocked));
    return out;
  }
  for (const p of data.dealing.products) {
    const qty = Math.max(1, Math.min(room, Math.floor(Math.max(0, state.cash) / p.cost)));
    const detail = `$${money(p.cost)} each · sells for about $${money(p.street)} · 🚨 +${p.heat} heat each`;
    const b = actionButton(`Buy ${qty} × ${p.name}: $${money(p.cost * qty)}`, detail, buyStashBlocker(state, data, p, qty), () =>
      run({ type: 'buyStash', product: p.id, qty }),
    );
    b.title = p.blurb;
    out.push(b);
  }
  out.push(note('Each sale costs karma and adds heat. Heat cools off overnight. Too much and the cops come looking.'));
  return out;
}

function spotSection(placeId: string, state: GameState, data: GameData, run: Run): HTMLElement[] {
  const spot = spotAt(data, placeId)!;
  const prices = data.dealing.products.map((p) => {
    const each = sellPrice(state, data, spot, p);
    const vs = each / p.street;
    const tag = vs >= 1.15 ? '🔥' : vs <= 0.9 ? '🧊' : '';
    return { p, each, line: `${p.name} $${money(each)}${tag}` };
  });
  const out: HTMLElement[] = [note(`Today here: ${prices.map((x) => x.line).join(' · ')}`)];
  let any = false;
  for (const { p, each } of prices) {
    const qty = state.stash[p.id] ?? 0;
    if (qty <= 0) continue;
    any = true;
    const b = actionButton(
      `Sell ${qty} × ${p.name}: $${money(each * qty)}`,
      `$${money(each)} each · 🚨 +${p.heat * qty} heat · ${data.balance.dealing.karmaPerSale} karma`,
      sellBlocker(state, data, placeId, p),
      () => run({ type: 'sellStash', product: p.id }),
    );
    b.classList.add('primary');
    out.push(b);
  }
  if (!any) out.push(note('You have nothing to sell. Nickels in Crooked Alley deals after dark.'));
  return out;
}
