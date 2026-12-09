// Player actions. The UI changes state only through these; each returns a new state.
import type { GameData } from './dataTypes';
import { makeMortgage, roundMoney } from './finance';
import { findType, purchaseTerms } from './properties';
import { Rng } from './rng';
import { generateTenant, pickArchetype } from './tenants';
import type { GameState, Property, Tenant } from './types';

export type ActionError = 'invalidAmount' | 'notEnoughCash' | 'moreThanOwed' | 'unknownLoan' | 'unknownListing';
export type ActionResult = { ok: true; state: GameState } | { ok: false; error: ActionError };

/** Pays `amount` straight off a loan's balance. Shortens the loan; the payment per season stays the same. */
export function payExtraOnMortgage(state: GameState, loanId: string, amount: number): ActionResult {
  const loan = state.player.loans.find((l) => l.id === loanId);
  if (!loan) return { ok: false, error: 'unknownLoan' };
  const pay = roundMoney(amount);
  if (!Number.isFinite(pay) || pay <= 0) return { ok: false, error: 'invalidAmount' };
  if (pay > state.player.cash) return { ok: false, error: 'notEnoughCash' };
  if (pay > loan.balance) return { ok: false, error: 'moreThanOwed' };

  return {
    ok: true,
    state: {
      ...state,
      player: {
        ...state.player,
        cash: roundMoney(state.player.cash - pay),
        loans: state.player.loans.map((l) => (l.id === loanId ? { ...l, balance: roundMoney(l.balance - pay) } : l)),
      },
    },
  };
}

/**
 * Buys a listing: pays the down payment, takes a mortgage for the rest, and
 * moves in one tenant per unit (applicants and vacancies arrive in Milestone 4).
 */
export function buyProperty(state: GameState, data: GameData, listingId: string): ActionResult {
  const listing = state.market.find((l) => l.id === listingId);
  if (!listing) return { ok: false, error: 'unknownListing' };
  const { downPayment, loan } = purchaseTerms(listing, data);
  if (downPayment > state.player.cash) return { ok: false, error: 'notEnoughCash' };

  const rng = new Rng(state.rngState);
  const type = findType(data, listing.typeId);
  const propertyId = `p${state.counters.property + 1}`;
  const tenants: Record<string, Tenant> = { ...state.tenants };
  let tenantCount = state.counters.tenant;

  const units = listing.units.map((u, i) => {
    tenantCount++;
    const tenant = generateTenant(rng, data, {
      id: `t${tenantCount}`,
      archetypeId: pickArchetype(rng, data, type.tier, listing.location),
      moveInTurn: state.turn,
      usedNames: Object.values(tenants).map((t) => t.name),
    });
    tenants[tenant.id] = tenant;
    return {
      id: `${propertyId}-u${i + 1}`,
      label: u.label,
      bedrooms: u.bedrooms,
      condition: data.balance.start.propertyCondition,
      rent: u.rent,
      tenantId: tenant.id,
      listed: false,
      leaseEndsTurn: state.turn + data.balance.lease.defaultTurns,
    };
  });

  const property: Property = {
    id: propertyId,
    typeId: type.id,
    name: listing.name,
    location: listing.location,
    condition: data.balance.start.propertyCondition,
    purchasePrice: listing.price,
    currentValue: listing.price,
    services: [],
    units,
  };
  const loanId = `loan${state.counters.loan + 1}`;
  const mortgage = makeMortgage(loanId, propertyId, loan, data.balance.purchase.termYears, data);

  return {
    ok: true,
    state: {
      ...state,
      rngState: rng.getState(),
      player: {
        ...state.player,
        cash: roundMoney(state.player.cash - downPayment),
        loans: [...state.player.loans, mortgage],
      },
      properties: [...state.properties, property],
      market: state.market.filter((l) => l.id !== listingId),
      tenants,
      counters: {
        ...state.counters,
        property: state.counters.property + 1,
        tenant: tenantCount,
        loan: state.counters.loan + 1,
      },
    },
  };
}
