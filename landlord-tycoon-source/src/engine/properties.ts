// Building properties and market listings from property types and neighborhoods.
import type { GameData, NeighborhoodData, PropertyTypeData } from './dataTypes';
import type { Rng } from './rng';
import type { GameState, Listing } from './types';

export function findType(data: GameData, id: string): PropertyTypeData {
  const type = data.properties.find((t) => t.id === id);
  if (!type) throw new Error(`Unknown property type "${id}" (run validate-data)`);
  return type;
}

export function findNeighborhood(data: GameData, id: string): NeighborhoodData {
  const hood = data.neighborhoods.neighborhoods.find((n) => n.id === id);
  if (!hood) throw new Error(`Unknown neighborhood "${id}" (run validate-data)`);
  return hood;
}

/** Fills a property type's unitLabelTemplate: {letter} → A, B, …; {n} → 1, 2, … */
export function unitLabel(type: PropertyTypeData, index: number): string {
  return type.unitLabelTemplate
    .replaceAll('{letter}', String.fromCharCode('A'.charCodeAt(0) + index))
    .replaceAll('{n}', String(index + 1));
}

export function unitRent(type: PropertyTypeData, hood: NeighborhoodData, bedrooms: number): number {
  return Math.round(bedrooms * type.rentPerBedroom * hood.rentMultiplier);
}

/** Market value of a type in a neighborhood. */
export function marketValue(type: PropertyTypeData, hood: NeighborhoodData): number {
  return Math.round(type.basePrice * hood.valueMultiplier);
}

/** A street address from the type's nameTemplate, avoiding names already in use. */
export function rollPropertyName(type: PropertyTypeData, rng: Rng, data: GameData, used: string[]): string {
  const { streetNumber } = data.balance.property;
  let name = '';
  for (let attempt = 0; attempt <= used.length; attempt++) {
    name = type.nameTemplate
      .replaceAll('{number}', String(rng.int(streetNumber.min, streetNumber.max)))
      .replaceAll('{street}', rng.pick(data.names.streets));
    if (!used.includes(name)) break;
  }
  return name;
}

/** Puts one property of the given type up for sale in a random neighborhood. */
export function generateListing(rng: Rng, data: GameData, state: GameState, typeId: string): Listing {
  const type = findType(data, typeId);
  const hood = rng.pick(data.neighborhoods.neighborhoods);
  const unitCount = rng.int(type.units.min, type.units.max);
  const units = Array.from({ length: unitCount }, (_, i) => {
    const bedrooms = rng.int(type.bedrooms.min, type.bedrooms.max);
    return { label: unitLabel(type, i), bedrooms, rent: unitRent(type, hood, bedrooms) };
  });
  const used = [...state.properties.map((p) => p.name), ...state.market.map((l) => l.name)];
  return {
    id: `l${state.counters.listing + 1}`,
    typeId: type.id,
    name: rollPropertyName(type, rng, data, used),
    location: hood.id,
    price: marketValue(type, hood),
    units,
    listedTurn: state.turn,
  };
}

/** The down payment and loan amount for buying a listing. */
export function purchaseTerms(listing: Listing, data: GameData): { downPayment: number; loan: number } {
  const downPayment = Math.round(listing.price * data.balance.purchase.downPaymentFraction);
  return { downPayment, loan: listing.price - downPayment };
}
