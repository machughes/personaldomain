// One validator per data file. Each returns path-labelled errors.
import { MESSAGE_KEYS, MOVE_MODES, NAMED_STATS, STAT_IDS } from './dataTypes';
import { quarterMinutes } from './validateItems';
import { validatePropertyBalance } from './validateProperties';
import { validateStreetBalance } from './validateStreet';
import { Checker, itemLabel, type Obj } from './validateSchema';

export function validateBalance(raw: unknown): string[] {
  const c = new Checker('balance.json');
  const root = c.obj(raw, '');
  if (!root) return c.errors;
  c.onlyKeys(root, '', ['start', 'clock', 'calendar', 'home', 'karma', 'movement', 'passOut', 'skills', 'jobs', 'coffee', 'shopping', 'gigs', 'properties', 'fights', 'health', 'dealing', 'vic', 'karmaPrices'], 'section');

  const karma = c.range(root.karma, 'karma', { integer: true });

  const start = c.obj(root.start, 'start');
  if (start) {
    c.num(start.cash, 'start.cash', { min: 0, integer: true });
    for (const stat of STAT_IDS) c.num(start[stat], `start.${stat}`, { min: 1, integer: true });
    c.num(start.maxEnergy, 'start.maxEnergy', { min: 1, integer: true });
    c.num(start.maxHealth, 'start.maxHealth', { min: 1, integer: true });
    const k = c.num(start.karma, 'start.karma', { integer: true });
    if (k !== null && karma && (k < karma.min || k > karma.max)) {
      c.fail('start.karma', `${k} is outside karma.min–karma.max`);
    }
  }

  const clock = c.obj(root.clock, 'clock');
  if (clock) {
    const from = c.num(clock.dayStartHour, 'clock.dayStartHour', { min: 0, max: 23, integer: true });
    const to = c.num(clock.dayEndHour, 'clock.dayEndHour', { min: 1, max: 30, integer: true });
    const late = c.num(clock.lateNightHour, 'clock.lateNightHour', { min: 0, max: 30, integer: true });
    if (from !== null && to !== null && to <= from) {
      c.fail('clock', 'dayEndHour must be after dayStartHour (hours past midnight count up: 2am is 26)');
    }
    if (from !== null && to !== null && late !== null && (late <= from || late > to)) {
      c.fail('clock.lateNightHour', 'must fall after dayStartHour and no later than dayEndHour');
    }
    c.num(clock.lateSleepEnergy, 'clock.lateSleepEnergy', { min: 0, max: 1 });
  }

  const cal = c.obj(root.calendar, 'calendar');
  if (cal) {
    const months = c.arr(cal.months, 'calendar.months', 1);
    months?.forEach((s, i) => c.str(s, `calendar.months[${i}]`));
    c.num(cal.daysPerMonth, 'calendar.daysPerMonth', { min: 1, integer: true });
  }

  const home = c.obj(root.home, 'home');
  if (home) {
    c.num(home.rentPerMonth, 'home.rentPerMonth', { min: 0, integer: true });
    c.num(home.healthPerSleep, 'home.healthPerSleep', { min: 0, integer: true });
  }

  const movement = c.obj(root.movement, 'movement');
  if (movement) {
    c.onlyKeys(movement, 'movement', MOVE_MODES, 'way of moving');
    for (const mode of MOVE_MODES) {
      const m = c.obj(movement[mode], `movement.${mode}`);
      if (!m) continue;
      quarterMinutes(c, m.minutesPerTile, `movement.${mode}.minutesPerTile`);
      c.num(m.energyPerTile, `movement.${mode}.energyPerTile`, { min: 0, integer: true });
    }
  }

  const passOut = c.obj(root.passOut, 'passOut');
  if (passOut) c.num(passOut.cashLost, 'passOut.cashLost', { min: 0, integer: true });

  const skills = c.obj(root.skills, 'skills');
  if (skills) {
    c.num(skills.xpBase, 'skills.xpBase', { min: 1 });
    c.num(skills.xpPower, 'skills.xpPower', { min: 0, max: 3 });
  }

  const jobs = c.obj(root.jobs, 'jobs');
  if (jobs) {
    c.num(jobs.interviewMinutes, 'jobs.interviewMinutes', { min: 0, integer: true });
    c.num(jobs.maxWarnings, 'jobs.maxWarnings', { min: 1, integer: true });
    c.num(jobs.shiftsToClearWarning, 'jobs.shiftsToClearWarning', { min: 1, integer: true });
    c.num(jobs.eventChance, 'jobs.eventChance', { min: 0, max: 1 });
    c.num(jobs.tipsVariance, 'jobs.tipsVariance', { min: 0, max: 1 });
    c.num(jobs.performancePerLevel, 'jobs.performancePerLevel', { min: 0, max: 1 });
    c.num(jobs.performanceCap, 'jobs.performanceCap', { min: 0, max: 5 });
  }

  const coffee = c.obj(root.coffee, 'coffee');
  if (coffee) {
    c.num(coffee.maxCupsPerDay, 'coffee.maxCupsPerDay', { min: 1, integer: true });
    // Quarters keep coffee-speed walking on whole quarter-minutes.
    const speedup = c.num(coffee.footSpeedup, 'coffee.footSpeedup', { min: 0, max: 0.75 });
    if (speedup !== null && !Number.isInteger(speedup * 4)) c.fail('coffee.footSpeedup', 'must be 0, 0.25, 0.5 or 0.75');
  }
  const shopping = c.obj(root.shopping, 'shopping');
  if (shopping) c.num(shopping.buyMinutes, 'shopping.buyMinutes', { min: 0, integer: true });
  const gigs = c.obj(root.gigs, 'gigs');
  if (gigs) c.num(gigs.startHour, 'gigs.startHour', { min: 0, max: 30, integer: true });
  validatePropertyBalance(c, root.properties);
  validateStreetBalance(c, root);
  return c.errors;
}

export function validateMessages(raw: unknown): string[] {
  const c = new Checker('messages.json');
  const root = c.obj(raw, '');
  if (!root) return c.errors;
  c.onlyKeys(root, '', ['statNames', 'text'], 'section');
  const names = c.obj(root.statNames, 'statNames');
  if (names) {
    c.onlyKeys(names, 'statNames', NAMED_STATS, 'stat');
    for (const stat of NAMED_STATS) c.str(names[stat], `statNames.${stat}`);
  }
  const text = c.obj(root.text, 'text');
  if (text) {
    c.onlyKeys(text, 'text', MESSAGE_KEYS, 'message');
    for (const key of MESSAGE_KEYS) c.str(text[key], `text.${key}`);
  }
  return c.errors;
}

/** Also fills placeIds with the ids found, for reference checks. */
export function validatePlaces(raw: unknown, placeIds: Set<string>): string[] {
  const c = new Checker('places.json');
  const list = c.arr(raw, '', 1);
  if (!list) return c.errors;
  for (const id of c.ids(list)) placeIds.add(id);
  list.forEach((item, i) => {
    const path = itemLabel(item, i);
    const o = c.obj(item, path);
    if (!o) return;
    c.onlyKeys(o, path, ['id', 'name', 'sign', 'color', 'open', 'blurb'], 'field');
    c.str(o.name, `${path}.name`);
    c.str(o.sign, `${path}.sign`);
    c.str(o.blurb, `${path}.blurb`);
    c.bool(o.open, `${path}.open`);
    const color = c.str(o.color, `${path}.color`);
    if (color !== null && !/^#[0-9a-f]{6}$/i.test(color)) c.fail(`${path}.color`, `"${color}" is not a #rrggbb color`);
  });
  return c.errors;
}


export function validateActivities(raw: unknown, placeIds: ReadonlySet<string>, itemIds: ReadonlySet<string>): string[] {
  const c = new Checker('activities.json');
  const list = c.arr(raw, '', 1);
  if (!list) return c.errors;
  c.ids(list);
  list.forEach((item, i) => {
    const path = itemLabel(item, i);
    const o = c.obj(item, path);
    if (!o) return;
    c.onlyKeys(o, path, ['id', 'place', 'name', 'minutes', 'energy', 'cash', 'gains', 'requires', 'needsItem', 'coffee', 'gig', 'oncePerDay', 'outcomes', 'doneText'], 'field');
    c.oneOf(o.place, `${path}.place`, [...placeIds], 'place');
    c.str(o.name, `${path}.name`);
    c.str(o.doneText, `${path}.doneText`);
    c.num(o.minutes, `${path}.minutes`, { min: 1, max: 20 * 60, integer: true });
    c.num(o.energy, `${path}.energy`, { integer: true });
    c.num(o.cash, `${path}.cash`, { integer: true });
    const gains = c.obj(o.gains, `${path}.gains`);
    if (gains) checkNumbers(c, gains, `${path}.gains`, NAMED_STATS);
    if (o.requires !== undefined) {
      const req = c.obj(o.requires, `${path}.requires`);
      if (req) checkNumbers(c, req, `${path}.requires`, STAT_IDS, 0);
    }
    if (o.needsItem !== undefined) c.oneOf(o.needsItem, `${path}.needsItem`, [...itemIds], 'item');
    if (o.coffee !== undefined) c.bool(o.coffee, `${path}.coffee`);
    if (o.gig !== undefined) c.bool(o.gig, `${path}.gig`);
    if (o.oncePerDay !== undefined) c.bool(o.oncePerDay, `${path}.oncePerDay`);
    if (o.outcomes !== undefined) {
      const outcomes = c.arr(o.outcomes, `${path}.outcomes`, 2);
      outcomes?.forEach((out, j) => {
        const op = `${path}.outcomes[${j}]`;
        const oc = c.obj(out, op);
        if (!oc) return;
        c.onlyKeys(oc, op, ['weight', 'cash', 'text'], 'field');
        c.num(oc.weight, `${op}.weight`, { min: 1 });
        c.num(oc.cash, `${op}.cash`, { min: 0, integer: true });
        c.str(oc.text, `${op}.text`);
      });
    }
  });
  return c.errors;
}

function checkNumbers(c: Checker, o: Obj, path: string, keys: readonly string[], min?: number): void {
  c.onlyKeys(o, path, keys, 'stat');
  for (const [key, v] of Object.entries(o)) {
    c.num(v, `${path}.${key}`, min === undefined ? { integer: true } : { min, integer: true });
  }
}
