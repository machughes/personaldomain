// Data shapes for Milestone 7: fights, the dealer path and Vic Rentmore.
// Kept apart from dataTypes.ts so that file stays a readable size.

/** Someone you can fight. */
export interface Opponent {
  id: string;
  name: string;
  /** What you see when the fight starts. */
  intro: string;
  /** Their Strength level, used for running away. */
  strength: number;
  health: number;
  /** Damage per hit before luck. */
  power: number;
  /** Cash they drop when you win: [min, max]. */
  cash: [number, number];
  /** Strength XP for winning. */
  xp: number;
  /** Where they turn up: bar brawls, the street (deals gone wrong), or only when called by id. */
  where: 'bar' | 'street' | 'special';
  /** Your Strength level range they're matched with, for bar and street fights. */
  level: [number, number];
}

/** Something the alley contact sells and the street buys. Invented, cartoonish, never instructional. */
export interface Product {
  id: string;
  name: string;
  /** One line of silly flavor text. */
  blurb: string;
  /** Price at the alley. */
  cost: number;
  /** Street price before the day's market and your Charm. */
  street: number;
  /** Heat added per unit sold. */
  heat: number;
}

/** A street corner that buys. Prices there are base × the spot's bias × a daily roll. */
export interface Spot {
  /** A place id with a building in town.json. */
  place: string;
  /** Long-run price multiplier per product id (missing means 1). */
  bias: Record<string, number>;
}

export interface Dealing {
  /** The place where the contact sells. */
  contact: string;
  products: Product[];
  spots: Spot[];
}

export interface FightBalance {
  /** Your damage per punch: base + Strength level × perStrength, times luck. */
  punchBase: number;
  punchPerStrength: number;
  /** Luck spread: damage is multiplied by 1 ± this. */
  luck: number;
  /** Share of a hit you still take while blocking. */
  blockTaken: number;
  /** Chance a block sets up a free counterpunch. */
  counterChance: number;
  /** Running: base chance, plus this per Strength level above theirs. */
  runBase: number;
  runPerLevel: number;
  /** Each round costs time and energy. */
  roundMinutes: number;
  roundEnergy: number;
  /** Losing: share of cash they take (capped), the clinic bill, lost time, health on waking. */
  loseCashShare: number;
  loseCashMax: number;
  clinicBill: number;
  loseMinutes: number;
  wakeHealth: number;
  /** Winning too hard: chance of the "too far" karma hit when the last punch overkills by this much. */
  overkill: number;
  tooFarChance: number;
  tooFarKarma: number;
  /** Starting a bar fight costs karma and takes this long to find a taker. */
  barKarma: number;
  barMinutes: number;
}

export interface HealthBalance {
  /** Below this you're too banged up to work a shift. */
  workMin: number;
}

export interface DealingBalance {
  /** Units you can carry in total. */
  carry: number;
  /** The contact only shows up from this hour. */
  contactHour: number;
  /** The contact won't deal with you above this karma. */
  maxKarma: number;
  /** Karma lost per sale (one action, any number of units). */
  karmaPerSale: number;
  /** Daily market roll: each spot × product price multiplied by 1 ± this. */
  marketSwing: number;
  /** Your Charm adds this much per level to street prices, up to charmCap. */
  charmPerLevel: number;
  charmCap: number;
  /** Heat lost each night. */
  heatDecay: number;
  /** Chance of a bust on a sale is heat × this (heat runs 0–100). */
  bustPerHeat: number;
  /** A bust: a fine of fineBase + heat × finePerHeat, the stash is taken, heat drops to heatAfterBust. */
  fineBase: number;
  finePerHeat: number;
  heatAfterBust: number;
  /** At or above this heat, a bust also means a night in jail. */
  jailHeat: number;
  /** Chance a sale goes wrong and someone jumps you. */
  muggingChance: number;
  sellMinutes: number;
  buyMinutes: number;
}

export interface VicBalance {
  /** Each month, the chance Vic buys each listed house you don't own. */
  buyChance: number;
  /** Days before Vic puts a house he bought back on the market. */
  resaleDays: number;
  /** His asking price, as a multiple of the house's price. */
  markup: number;
  /** Strength level Vic waits for before he'll fight you. */
  fightLevel: number;
  /** Days between fights with Vic. */
  rematchDays: number;
}
