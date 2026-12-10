// The simulator's dealer habits (with --dealer): after the day's shift, buy a
// pocketful from the alley contact, then sell at whichever spot pays most today.
// A cautious bot: it stops while the heat is high.
import type { Action } from '../src/engine/actions';
import { buyStashBlocker, carrying, sellBlocker, sellPrice } from '../src/engine/dealing';
import type { GameData } from '../src/engine/dataTypes';
import type { GameState } from '../src/engine/types';

type Fits = (placeId: string, minutes: number, energy: number) => boolean;
type At = (s: GameState, placeId: string) => GameState;
type Step = { place: string; action: Action } | null;

/** Heat the bot won't deal above; a bust is likely past this. */
const MAX_HEAT = 40;

export function dealingStep(s: GameState, data: GameData, fits: Fits, at: At, reserve: number): Step {
  const d = data.balance.dealing;
  if (s.heat > MAX_HEAT) return null;
  if (carrying(s) > 0) {
    let best: Step = null;
    let bestCash = 0;
    for (const spot of data.dealing.spots) {
      for (const p of data.dealing.products) {
        const qty = s.stash[p.id] ?? 0;
        if (qty <= 0 || !fits(spot.place, d.sellMinutes, 0)) continue;
        if (sellBlocker(at(s, spot.place), data, spot.place, p) !== null) continue;
        const cash = sellPrice(s, data, spot, p) * qty;
        if (cash > bestCash) {
          bestCash = cash;
          best = { place: spot.place, action: { type: 'sellStash', product: p.id } };
        }
      }
    }
    return best;
  }
  const contact = data.dealing.contact;
  if (s.minute < d.contactHour * 60 || !fits(contact, d.buyMinutes, 0)) return null;
  // The priciest product the bot can fill its pockets with and still keep its reserve.
  for (const p of [...data.dealing.products].sort((a, b) => b.cost - a.cost)) {
    const qty = Math.min(d.carry, Math.floor((s.cash - reserve) / p.cost));
    if (qty < 3) continue;
    if (buyStashBlocker(at(s, contact), data, p, qty) === null) return { place: contact, action: { type: 'buyStash', product: p.id, qty } };
  }
  return null;
}
