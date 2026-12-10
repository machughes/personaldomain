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
  calendar: { seasons: string[]; daysPerSeason: number };
  home: { rentPerSeason: number; healthPerSleep: number };
  karma: { min: number; max: number };
}

export interface Place {
  id: string;
  name: string;
  blurb: string;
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
  'sleepWell', 'sleepLate', 'newSeason', 'newYear', 'rentPaid', 'rentShort',
  'unknownActivity', 'needStat', 'needCash', 'tooTired', 'tooLate',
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
}

/** Data file names, by key of GameData. */
export const DATA_FILES: Record<keyof GameData, string> = {
  balance: 'balance.json',
  messages: 'messages.json',
  places: 'places.json',
  activities: 'activities.json',
};
