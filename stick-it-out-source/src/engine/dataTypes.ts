// Shapes of the JSON files in src/data/, after validation.

export const STAT_IDS = ['strength', 'smarts', 'charm'] as const;
export type StatId = (typeof STAT_IDS)[number];
export type Stats = Record<StatId, number>;

export interface Balance {
  start: Stats & { cash: number; karma: number; maxEnergy: number; maxHealth: number };
  clock: {
    /** Hour the day starts after sleep (6 = 6am). */
    dayStartHour: number;
    /** Hour you must be in bed by, counted past midnight (26 = 2am). */
    dayEndHour: number;
    /** Going to bed at or after this hour restores less energy. */
    lateNightHour: number;
    /** Share of max energy restored after a late night (0–1). */
    lateSleepEnergy: number;
  };
  calendar: { months: string[]; daysPerMonth: number };
  home: { rentPerMonth: number; healthPerSleep: number };
  karma: { min: number; max: number };
  /** Cost of one tile of movement, per way of moving. */
  movement: Record<MoveMode, { minutesPerTile: number; energyPerTile: number }>;
  /** Staying out until bedtime: you wake up at home, minus up to this much cash. */
  passOut: { cashLost: number };
  /** Skill levels: going from level L to L+1 takes xpBase × L^xpPower XP. */
  skills: { xpBase: number; xpPower: number };
  jobs: {
    /** Time it takes to get hired. */
    interviewMinutes: number;
    /** Warnings before you're fired. */
    maxWarnings: number;
    /** Clean shifts in a row that wipe away one warning. */
    shiftsToClearWarning: number;
    /** Chance of a work event after a shift (0–1). */
    eventChance: number;
    /** Tips vary by up to this share either way (0–1). */
    tipsVariance: number;
    /** Pay bonus per stat level above what your rank requires (0.01 = 1%). */
    performancePerLevel: number;
    /** The most performance pay can add (0.6 = 60%). */
    performanceCap: number;
  };
  /** Coffee at the café: a few cups a day, each speeding up walking until bedtime. */
  coffee: { maxCupsPerDay: number; footSpeedup: number };
  shopping: { buyMinutes: number };
  /** Freelance gigs (activities marked gig): evenings only, one a day. */
  gigs: { startHour: number };
  properties: {
    buyMinutes: number;
    collectMinutes: number;
    renovateMinutes: number;
    /** One manager for all your properties: a signing fee, then a cut of every rent day. */
    manager: { fee: number; cut: number; hireMinutes: number };
  };
}

export const MOVE_MODES = ['walk', 'sprint'] as const;
export type MoveMode = (typeof MOVE_MODES)[number];

export interface Place {
  id: string;
  name: string;
  /** Short name painted on the roof. */
  sign: string;
  /** Roof color, as #rrggbb. */
  color: string;
  /** Closed places show their blurb and "opening soon". */
  open: boolean;
  blurb: string;
}

export interface Point {
  x: number;
  y: number;
}

export interface Building {
  place: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** The walkable tile in front of the building; standing on it means you're there. */
  door: Point;
}

/** Map tile letters. Buildings sit on top of grass and block movement. */
export const TILES = {
  '.': { name: 'grass', walkable: true },
  '#': { name: 'road', walkable: true },
  ':': { name: 'path', walkable: true },
  T: { name: 'tree', walkable: false },
  '~': { name: 'water', walkable: false },
} as const;
export type TileChar = keyof typeof TILES;

export interface Town {
  width: number;
  height: number;
  /** Where you step off the bus on day one. */
  start: Point;
  /** One string per row, one letter per tile (see TILES). */
  tiles: string[];
  buildings: Building[];
}

export interface Activity {
  id: string;
  place: string;
  name: string;
  minutes: number;
  /** Energy spent; a negative number restores energy. */
  energy: number;
  /** Cash change; negative is a cost, positive is pay. */
  cash: number;
  /** Stat amounts are XP. */
  gains: Partial<Stats> & { karma?: number; health?: number };
  /** Minimum stats needed, if any. */
  requires?: Partial<Stats>;
  /** An item you must own (or a better one in the same slot). */
  needsItem?: string;
  /** Counts as a cup of coffee: limited per day, makes you walk faster. */
  coffee?: boolean;
  /** A freelance side gig: only from balance.gigs.startHour, and one per day. */
  gig?: boolean;
  /** Only once a day (gambles, mostly). */
  oncePerDay?: boolean;
  /** A gamble: one outcome is picked by weight and pays its cash back. */
  outcomes?: Outcome[];
  doneText: string;
}

export interface Outcome {
  weight: number;
  cash: number;
  text: string;
}

/** Each slot holds one item: buying a better one replaces the old. */
export const ITEM_SLOTS = ['vehicle', 'bed', 'strength', 'smarts', 'charm', 'computer'] as const;
export type ItemSlot = (typeof ITEM_SLOTS)[number];

export interface Item {
  id: string;
  name: string;
  /** The shop that sells it. */
  place: string;
  slot: ItemSlot;
  /** Higher is better within a slot. */
  tier: number;
  price: number;
  blurb: string;
  requires?: Partial<Stats>;
  /** Vehicles: minutes per tile when riding. */
  minutesPerTile?: number;
  /** Beds: extra max energy. */
  maxEnergy?: number;
  /** Home gear: skill XP each night you go to bed at home. */
  sleepXp?: Partial<Stats>;
}

/** Changes to the player. Strength, Smarts and Charm amounts are XP; karma, health, energy and cash add directly. */
export type Effects = Partial<Stats> & { karma?: number; health?: number; energy?: number; cash?: number };

/** What finishes a goal. */
export type GoalCheck =
  | { type: 'hired' }
  | { type: 'cash'; amount: number }
  | { type: 'netWorth'; amount: number }
  | { type: 'stat'; stat: StatId; level: number }
  | { type: 'anyStat'; level: number }
  | { type: 'allStats'; level: number }
  | { type: 'rank'; rank: number }
  | { type: 'topRank' }
  | { type: 'slot'; slot: ItemSlot }
  | { type: 'homeGear'; count: number }
  | { type: 'gig' }
  | { type: 'properties'; count: number }
  | { type: 'renovated'; count: number }
  | { type: 'manager' };
export const GOAL_TYPES = [
  'hired', 'cash', 'netWorth', 'stat', 'anyStat', 'allStats', 'rank', 'topRank', 'slot', 'homeGear', 'gig', 'properties', 'renovated', 'manager',
] as const;

export interface Goal {
  id: string;
  title: string;
  hint: string;
  check: GoalCheck;
  /** Paid once when the goal is done: cash, skill XP, karma... */
  reward: Effects;
}

/** What a work event can do: Effects plus job changes. */
export type WorkEffects = Effects & {
  /** Adds to your pay multiplier: 0.1 is a 10% raise. */
  raise?: number;
  /** Counts as this many extra shifts toward promotion. */
  promotionProgress?: number;
  warning?: number;
};

export const EFFECT_KEYS = [...STAT_IDS, 'karma', 'health', 'energy', 'cash'] as const;
export const WORK_EFFECT_KEYS = [...EFFECT_KEYS, 'raise', 'promotionProgress', 'warning'] as const;

/** A house for sale. Its id is also its place id, with a building in town.json. */
export interface Property {
  id: string;
  price: number;
  /** Rent per month. */
  rent: number;
  /** Listed (For Sale sign up) once your cash has ever reached this much. */
  listAt: number;
  /** One renovation per property: costs cash, adds rent. */
  renovation: { cost: number; rent: number; text: string };
}

export interface Rank {
  title: string;
  pay: number;
  requires: Partial<Stats>;
  /** Skill XP earned each shift at this rank. */
  xp: Partial<Stats>;
  /** Shifts at this rank before promotion; 0 for the top rank. */
  shiftsToPromote: number;
  /** An item needed to be promoted to this rank. */
  needsItem?: string;
}

export interface Career {
  id: string;
  place: string;
  name: string;
  minutes: number;
  energy: number;
  /** Tips per point of Charm per shift, if this job gets tips. */
  tipsPerCharm?: number;
  /** Earliest hour a shift can start. */
  startHour: number;
  /** Start after this hour and you're late: a warning. */
  lateHour: number;
  /** An item needed to take and work this job (e.g. a computer). */
  needsItem?: string;
  shiftText: string;
  ranks: Rank[];
}

export interface WorkChoice {
  label: string;
  text: string;
  effects: WorkEffects;
  /** A skill check: the choice is locked unless you have these levels. */
  requires?: Partial<Stats>;
}

export interface WorkEvent {
  id: string;
  /** Careers it can happen in; empty means any. */
  careers: string[];
  weight: number;
  text: string;
  /** Either effects that happen right away... */
  effects?: WorkEffects;
  /** ...or choices for the player. */
  choices?: WorkChoice[];
}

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
] as const;
export type MessageKey = (typeof MESSAGE_KEYS)[number];

/** Stats and other meters that show up in "+1 Strength" lines. */
export const NAMED_STATS = [...STAT_IDS, 'karma', 'health'] as const;
export type NamedStat = (typeof NAMED_STATS)[number];

export interface Messages {
  statNames: Record<NamedStat, string>;
  text: Record<MessageKey, string>;
}

export interface GameData {
  balance: Balance;
  messages: Messages;
  places: Place[];
  activities: Activity[];
  town: Town;
  careers: Career[];
  workEvents: WorkEvent[];
  items: Item[];
  properties: Property[];
  goals: Goal[];
}

/** Data file names, by key of GameData. */
export const DATA_FILES: Record<keyof GameData, string> = {
  balance: 'balance.json',
  messages: 'messages.json',
  places: 'places.json',
  activities: 'activities.json',
  town: 'town.json',
  careers: 'careers.json',
  workEvents: 'workEvents.json',
  items: 'items.json',
  properties: 'properties.json',
  goals: 'goals.json',
};
