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
  gains: Partial<Stats> & { karma?: number; health?: number };
  /** Minimum stats needed, if any. */
  requires?: Partial<Stats>;
  doneText: string;
}

/** Every message key the engine uses; validate.ts checks each one exists. */
export const MESSAGE_KEYS = [
  'gain', 'loss', 'paid', 'spent',
  'sleepWell', 'sleepLate', 'newMonth', 'newYear', 'rentPaid', 'rentShort',
  'unknownActivity', 'needStat', 'needCash', 'tooTired', 'tooLate',
  'notHere', 'closed', 'mustBeHome', 'blocked', 'tooTiredToSprint', 'gettingLate', 'passedOut', 'passOutRobbed',
  'arrival',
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
}

/** Data file names, by key of GameData. */
export const DATA_FILES: Record<keyof GameData, string> = {
  balance: 'balance.json',
  messages: 'messages.json',
  places: 'places.json',
  activities: 'activities.json',
  town: 'town.json',
};
