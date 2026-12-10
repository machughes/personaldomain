// The list of message keys, split out of dataTypes.ts to keep it short.
/** Every message key the engine uses; validate.ts checks each one exists. */
export const MESSAGE_KEYS = [
  'gain', 'loss', 'paid', 'spent',
  'sleepWell', 'sleepLate', 'wakeAfterPassOut', 'newMonth', 'newYear', 'rentPaid', 'rentShort',
  'unknownActivity', 'needStat', 'needCash', 'tooTired', 'tooLate',
  'notHere', 'closed', 'mustBeHome', 'blocked', 'tooTiredToSprint', 'gettingLate', 'passedOut', 'passOutRobbed',
  'arrival',
  'welcomeBack',
  'hired', 'quit', 'alreadyHired', 'notHired', 'needForJob', 'paycheck', 'tips', 'promoted', 'promotionNudge',
  'warning', 'fired', 'raise', 'promotionProgress', 'shiftNotYet', 'lateForShift', 'noNeedToWait', 'waitedForShift', 'goalDone', 'eventPending', 'unknownChoice', 'shiftDone', 'warningCleared',
  'xpGain', 'levelUp',
  'needItem', 'tooJittery', 'buzzed', 'bought', 'replaced', 'alreadyOwn', 'unknownItem', 'gearTrains',
  'gigTooEarly', 'doneToday', 'gigDone',
  'propertyBought', 'propertyOwned', 'propertyNotListed', 'notYourProperty', 'mailboxEmpty', 'rentCollected',
  'renovated', 'alreadyRenovated', 'managerHired', 'managerAlready', 'needProperty', 'rentToMailboxes', 'rentFromManager',
  'inFight', 'noFight', 'tooHurt', 'tooHurtToWork', 'youHit', 'theyHit', 'youBlock', 'counter', 'ranAway', 'runFailed', 'fightWon', 'vicBeaten', 'wentTooFar', 'fightLost', 'fightRobbed', 'stashTaken', 'clinicBill', 'vicNotHere', 'vicTooStrong', 'vicRematch', 'vicArrives', 'vicBought', 'vicLyingLow', 'vicHolding', 'boughtFromVic', 'contactNotYet', 'contactRefuses', 'pocketsFull', 'stashBought', 'notASpot', 'nothingToSell', 'stashSold', 'busted', 'stashSeized', 'jailed',
] as const;
export type MessageKey = (typeof MESSAGE_KEYS)[number];
