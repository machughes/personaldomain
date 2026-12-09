// Player-facing text for engine action errors.
import type { ActionError } from '../engine/actions';

export const ACTION_ERRORS: Record<ActionError, string> = {
  invalidAmount: 'Enter an amount above zero.',
  notEnoughCash: "You don't have that much cash.",
  moreThanOwed: "That's more than you owe.",
  unknownLoan: 'That loan no longer exists.',
  unknownListing: 'That listing is gone.',
  unknownUnit: 'That unit no longer exists.',
  unknownApplicant: 'That applicant found somewhere else.',
  unknownRentLevel: 'That rent level is not available.',
  unknownTenant: 'That tenant has already moved out.',
  unitOccupied: 'Someone already lives there.',
  cantAfford: "They can't afford that rent.",
  unitsEmpty: 'Every unit needs a tenant first.',
  alreadyStarted: 'The game has already started.',
  notBehind: "They don't owe you anything.",
};
