// Player actions. The UI changes state only through these; each returns a new state.
import { canAfford, emptyUnitIds, refreshApplicants, rentAtLevel } from './applicants';
import type { GameData } from './dataTypes';
import { makeMortgage, roundMoney } from './finance';
import { emptyUnits, findNeighborhood, findType, purchaseTerms } from './properties';
import { Rng } from './rng';
import type { GameState, Property, Tenant, Unit } from './types';

export type ActionError =
  | 'invalidAmount'
  | 'notEnoughCash'
  | 'moreThanOwed'
  | 'unknownLoan'
  | 'unknownListing'
  | 'unknownUnit'
  | 'unknownApplicant'
  | 'unknownRentLevel'
  | 'unknownTenant'
  | 'unitOccupied'
  | 'cantAfford'
  | 'unitsEmpty'
  | 'alreadyStarted'
  | 'notBehind';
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
 * Buys a listing: pays the down payment and takes a mortgage for the rest.
 * The units start empty, with applicants waiting; whoever is accepted moves in next season.
 */
export function buyProperty(state: GameState, data: GameData, listingId: string): ActionResult {
  const listing = state.market.find((l) => l.id === listingId);
  if (!listing) return { ok: false, error: 'unknownListing' };
  const { downPayment, loan } = purchaseTerms(listing, data);
  if (downPayment > state.player.cash) return { ok: false, error: 'notEnoughCash' };

  const rng = new Rng(state.rngState);
  const type = findType(data, listing.typeId);
  const hood = findNeighborhood(data, listing.location);
  const propertyId = `p${state.counters.property + 1}`;
  const property: Property = {
    id: propertyId,
    typeId: type.id,
    name: listing.name,
    location: listing.location,
    condition: data.balance.start.propertyCondition,
    purchasePrice: listing.price,
    currentValue: listing.price,
    services: [],
    units: emptyUnits(data, type, hood, propertyId, listing.units.map((u) => u.bedrooms)),
  };
  const loanId = `loan${state.counters.loan + 1}`;
  const mortgage = makeMortgage(loanId, propertyId, loan, data.balance.purchase.termYears, data);

  const bought: GameState = {
    ...state,
    player: {
      ...state.player,
      cash: roundMoney(state.player.cash - downPayment),
      loans: [...state.player.loans, mortgage],
    },
    properties: [...state.properties, property],
    market: state.market.filter((l) => l.id !== listingId),
    counters: { ...state.counters, property: state.counters.property + 1, loan: state.counters.loan + 1 },
  };
  const next = refreshApplicants(bought, data, rng, property.units.map((u) => u.id));
  return { ok: true, state: { ...next, rngState: rng.getState() } };
}

function findUnit(state: GameState, unitId: string): { property: Property; unit: Unit } | null {
  for (const property of state.properties) {
    const unit = property.units.find((u) => u.id === unitId);
    if (unit) return { property, unit };
  }
  return null;
}

function replaceUnit(state: GameState, unitId: string, change: (u: Unit) => Unit): Property[] {
  return state.properties.map((p) =>
    p.units.some((u) => u.id === unitId) ? { ...p, units: p.units.map((u) => (u.id === unitId ? change(u) : u)) } : p,
  );
}

/** Sets the rent level (Low, Market, High) of an empty unit. Applicants stay; what they can afford changes. */
export function setRentLevel(state: GameState, data: GameData, unitId: string, levelId: string): ActionResult {
  const found = findUnit(state, unitId);
  if (!found) return { ok: false, error: 'unknownUnit' };
  if (found.unit.tenantId) return { ok: false, error: 'unitOccupied' };
  if (!data.balance.rentLevels.some((l) => l.id === levelId)) return { ok: false, error: 'unknownRentLevel' };
  const rent = rentAtLevel(found.property, found.unit, levelId, data);
  return { ok: true, state: { ...state, properties: replaceUnit(state, unitId, (u) => ({ ...u, rentLevel: levelId, rent })) } };
}

/**
 * Accepts an applicant into their empty unit at its current rent. On move-in day
 * they pay from the first season; later, they move in (and pay) from next season.
 */
export function acceptApplicant(state: GameState, data: GameData, applicantId: string): ActionResult {
  const applicant = state.applicants.find((a) => a.id === applicantId);
  if (!applicant) return { ok: false, error: 'unknownApplicant' };
  const found = findUnit(state, applicant.unitId);
  if (!found) return { ok: false, error: 'unknownUnit' };
  if (found.unit.tenantId) return { ok: false, error: 'unitOccupied' };
  if (!canAfford(found.unit.rent, applicant.tenant, data)) return { ok: false, error: 'cantAfford' };

  const tenantId = `t${state.counters.tenant + 1}`;
  const moveInTurn = state.phase === 'setup' ? state.turn : state.turn + 1;
  const tenant: Tenant = { ...applicant.tenant, id: tenantId, moveInTurn };
  const leaseEndsTurn = moveInTurn + data.balance.lease.defaultTurns;
  return {
    ok: true,
    state: {
      ...state,
      tenants: { ...state.tenants, [tenantId]: tenant },
      applicants: state.applicants.filter((a) => a.unitId !== applicant.unitId),
      properties: replaceUnit(state, applicant.unitId, (u) => ({ ...u, tenantId, leaseEndsTurn, listed: false })),
      counters: { ...state.counters, tenant: state.counters.tenant + 1 },
    },
  };
}

/** Ends move-in day. Every unit needs a tenant first. */
export function startGame(state: GameState): ActionResult {
  if (state.phase !== 'setup') return { ok: false, error: 'alreadyStarted' };
  if (emptyUnitIds(state).length > 0) return { ok: false, error: 'unitsEmpty' };
  return { ok: true, state: { ...state, phase: 'playing' } };
}

/**
 * Evicts a tenant who owes rent: pays the legal fee, loses reputation and the
 * unpaid rent, and opens the unit to a fresh set of applicants.
 */
export function evictTenant(state: GameState, data: GameData, tenantId: string): ActionResult {
  const tenant = state.tenants[tenantId];
  const unit = state.properties.flatMap((p) => p.units).find((u) => u.tenantId === tenantId);
  if (!tenant || !unit) return { ok: false, error: 'unknownTenant' };
  if (tenant.owed <= 0) return { ok: false, error: 'notBehind' };
  const { legalFee, reputationLoss } = data.balance.eviction;
  if (legalFee > state.player.cash) return { ok: false, error: 'notEnoughCash' };

  const rng = new Rng(state.rngState);
  const tenants = { ...state.tenants };
  delete tenants[tenantId];
  const evicted: GameState = {
    ...state,
    player: {
      ...state.player,
      cash: roundMoney(state.player.cash - legalFee),
      reputation: Math.max(data.balance.limits.statMin, state.player.reputation - reputationLoss),
    },
    tenants,
    properties: replaceUnit(state, unit.id, (u) => ({ ...u, tenantId: null, leaseEndsTurn: null, listed: true })),
    stats: { ...state.stats, evictions: state.stats.evictions + 1 },
  };
  const next = refreshApplicants(evicted, data, rng, [unit.id]);
  return { ok: true, state: { ...next, rngState: rng.getState() } };
}
