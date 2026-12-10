import { describe, expect, it } from 'vitest';
import { buyProperty, payExtraOnMortgage } from '../../src/engine/actions';
import { purchaseTerms } from '../../src/engine/properties';
import { endTurn } from '../../src/engine/turn';
import type { GameState } from '../../src/engine/types';
import { data, fillUnits, reliableTenants, startedGame } from './fixtures';

describe('payExtraOnMortgage', () => {
  const state = startedGame(1);
  const loan = state.player.loans[0]!;

  it('lowers cash and the loan balance by the same amount', () => {
    const r = payExtraOnMortgage(state, loan.id, 2500);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.player.cash).toBe(state.player.cash - 2500);
    expect(r.state.player.loans[0]!.balance).toBeCloseTo(loan.balance - 2500, 2);
    expect(r.state.player.loans[0]!.paymentPerTurn).toBe(loan.paymentPerTurn);
  });

  it('never mutates the input state', () => {
    const copy = structuredClone(state);
    payExtraOnMortgage(state, loan.id, 1000);
    expect(state).toEqual(copy);
  });

  it('refuses bad amounts', () => {
    expect(payExtraOnMortgage(state, loan.id, 0)).toEqual({ ok: false, error: 'invalidAmount' });
    expect(payExtraOnMortgage(state, loan.id, -5)).toEqual({ ok: false, error: 'invalidAmount' });
    expect(payExtraOnMortgage(state, loan.id, Number.NaN)).toEqual({ ok: false, error: 'invalidAmount' });
    expect(payExtraOnMortgage(state, loan.id, state.player.cash + 1)).toEqual({ ok: false, error: 'notEnoughCash' });
    expect(payExtraOnMortgage(state, 'nope', 100)).toEqual({ ok: false, error: 'unknownLoan' });
    const rich = { ...state, player: { ...state.player, cash: 1e7 } };
    expect(payExtraOnMortgage(rich, loan.id, loan.balance + 1)).toEqual({ ok: false, error: 'moreThanOwed' });
  });

  it('can pay the loan off entirely', () => {
    const rich = { ...state, player: { ...state.player, cash: 1e7 } };
    const r = payExtraOnMortgage(rich, loan.id, loan.balance);
    expect(r.ok && r.state.player.loans[0]!.balance).toBe(0);
  });
});

describe('buyProperty', () => {
  /** A game where the condo has just unlocked and been listed. */
  function withListing(cash: number): GameState {
    const s = reliableTenants(startedGame(8));
    const unlocked = endTurn({ ...s, player: { ...s.player, cash: 200000 } }, data).state;
    expect(unlocked.market).toHaveLength(1);
    return { ...unlocked, player: { ...unlocked.player, cash } };
  }

  it('pays the down payment and adds the mortgage, property and tenant', () => {
    const state = withListing(100000);
    const listing = state.market[0]!;
    const { downPayment, loan } = purchaseTerms(listing, data);
    expect(downPayment).toBeCloseTo(listing.price * data.balance.purchase.downPaymentFraction, 2);

    const r = buyProperty(state, data, listing.id);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const next = r.state;
    expect(next.player.cash).toBeCloseTo(state.player.cash - downPayment, 2);
    expect(next.market).toEqual([]);

    const property = next.properties.at(-1)!;
    expect(next.properties).toHaveLength(2);
    expect(property).toMatchObject({ id: 'p2', name: listing.name, typeId: listing.typeId, location: listing.location });
    expect(property.currentValue).toBe(listing.price);
    expect(property.units.map((u) => u.rent)).toEqual(listing.units.map((u) => u.rent));
    expect(property.units.map((u) => u.bedrooms)).toEqual(listing.units.map((u) => u.bedrooms));

    const mortgage = next.player.loans.at(-1)!;
    expect(next.player.loans).toHaveLength(2);
    expect(mortgage).toMatchObject({ id: 'loan2', propertyId: 'p2', balance: loan });
    expect(mortgage.termTurns).toBe(data.balance.purchase.termYears * data.seasons.length);

    // The units start empty, with applicants; whoever is accepted moves in next season.
    for (const u of property.units) {
      expect(u.tenantId).toBeNull();
      expect(next.applicants.filter((a) => a.unitId === u.id)).toHaveLength(data.balance.applicants.perUnit);
    }
    expect(Object.keys(next.tenants)).toHaveLength(2);
    expect(next.counters).toMatchObject({ property: 2, loan: 2, tenant: 2 });

    const filled = reliableTenants(fillUnits(next));
    const tenant = filled.tenants[filled.properties[1]!.units[0]!.tenantId!]!;
    expect(tenant.moveInTurn).toBe(state.turn + 1);
    const first = endTurn(filled, data).report;
    expect(first.lines.some((l) => l.kind === 'rent' && l.label.includes(tenant.name))).toBe(false);
    expect(first.lines.some((l) => l.kind === 'maintenance' && l.label.includes(property.name))).toBe(true);
    const second = endTurn(endTurn(filled, data).state, data).report;
    expect(second.lines.some((l) => l.kind === 'rent' && l.label.includes(tenant.name))).toBe(true);
  });

  it('refuses when the player cannot afford the down payment, or the listing is gone', () => {
    const state = withListing(1000);
    expect(buyProperty(state, data, state.market[0]!.id)).toEqual({ ok: false, error: 'notEnoughCash' });
    expect(buyProperty(state, data, 'l99')).toEqual({ ok: false, error: 'unknownListing' });
  });

  it('never mutates the input state', () => {
    const state = withListing(100000);
    const copy = structuredClone(state);
    buyProperty(state, data, state.market[0]!.id);
    expect(state).toEqual(copy);
  });
});
