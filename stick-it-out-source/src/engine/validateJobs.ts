// Checks careers.json and workEvents.json.
import { STAT_IDS, WORK_EFFECT_KEYS } from './dataTypes';
import { Checker, itemLabel, type Obj } from './validateSchema';

export function validateCareers(
  raw: unknown,
  placeIds: ReadonlySet<string>,
  careerIds: Set<string>,
  itemIds: ReadonlySet<string>,
  dayEndMinute = 26 * 60,
): string[] {
  const c = new Checker('careers.json');
  const list = c.arr(raw, '', 1);
  if (!list) return c.errors;
  for (const id of c.ids(list)) careerIds.add(id);
  list.forEach((item, i) => {
    const path = itemLabel(item, i);
    const o = c.obj(item, path);
    if (!o) return;
    c.onlyKeys(o, path, ['id', 'place', 'name', 'minutes', 'energy', 'tipsPerCharm', 'startHour', 'lateHour', 'needsItem', 'shiftText', 'ranks'], 'field');
    c.oneOf(o.place, `${path}.place`, [...placeIds], 'place');
    c.str(o.name, `${path}.name`);
    c.str(o.shiftText, `${path}.shiftText`);
    c.num(o.minutes, `${path}.minutes`, { min: 30, max: 16 * 60, integer: true });
    c.num(o.energy, `${path}.energy`, { min: 0, integer: true });
    const startHour = c.num(o.startHour, `${path}.startHour`, { min: 0, max: 26, integer: true });
    const lateHour = c.num(o.lateHour, `${path}.lateHour`, { min: 0, max: 26, integer: true });
    if (startHour !== null && lateHour !== null && lateHour < startHour) c.fail(`${path}.lateHour`, 'is before startHour');
    if (lateHour !== null && typeof o.minutes === 'number' && lateHour * 60 + o.minutes > dayEndMinute) {
      c.fail(`${path}.lateHour`, 'a shift started then would run past the end of the day');
    }
    if (o.needsItem !== undefined) c.oneOf(o.needsItem, `${path}.needsItem`, [...itemIds], 'item');
    if (o.tipsPerCharm !== undefined) c.num(o.tipsPerCharm, `${path}.tipsPerCharm`, { min: 0 });
    const ranks = c.arr(o.ranks, `${path}.ranks`, 1) ?? [];
    let lastPay = -Infinity;
    ranks.forEach((r, j) => {
      const rp = `${path}.ranks[${j}]`;
      const rank = c.obj(r, rp);
      if (!rank) return;
      c.onlyKeys(rank, rp, ['title', 'pay', 'requires', 'xp', 'shiftsToPromote', 'needsItem'], 'field');
      c.str(rank.title, `${rp}.title`);
      if (rank.needsItem !== undefined) c.oneOf(rank.needsItem, `${rp}.needsItem`, [...itemIds], 'item');
      const pay = c.num(rank.pay, `${rp}.pay`, { min: 0, integer: true });
      if (pay !== null && pay <= lastPay) c.fail(`${rp}.pay`, 'should pay more than the rank below');
      if (pay !== null) lastPay = pay;
      const req = c.obj(rank.requires, `${rp}.requires`);
      if (req) statNumbers(c, req, `${rp}.requires`, STAT_IDS, 0);
      const xp = c.obj(rank.xp, `${rp}.xp`);
      if (xp) statNumbers(c, xp, `${rp}.xp`, STAT_IDS, 0);
      const shifts = c.num(rank.shiftsToPromote, `${rp}.shiftsToPromote`, { min: 0, integer: true });
      const top = j === ranks.length - 1;
      if (shifts !== null && top && shifts !== 0) c.fail(`${rp}.shiftsToPromote`, 'the top rank has nowhere to go: use 0');
      if (shifts !== null && !top && shifts === 0) c.fail(`${rp}.shiftsToPromote`, 'must be at least 1 below the top rank');
    });
  });
  return c.errors;
}

export function validateWorkEvents(raw: unknown, careerIds: ReadonlySet<string>, opponentIds: ReadonlySet<string> = new Set()): string[] {
  const c = new Checker('workEvents.json');
  const list = c.arr(raw, '', 1);
  if (!list) return c.errors;
  c.ids(list);
  list.forEach((item, i) => {
    const path = itemLabel(item, i);
    const o = c.obj(item, path);
    if (!o) return;
    c.onlyKeys(o, path, ['id', 'careers', 'weight', 'text', 'effects', 'choices'], 'field');
    const careers = c.arr(o.careers, `${path}.careers`);
    careers?.forEach((id, j) => c.oneOf(id, `${path}.careers[${j}]`, [...careerIds], 'career'));
    c.num(o.weight, `${path}.weight`, { min: 0 });
    c.str(o.text, `${path}.text`);
    if ((o.effects === undefined) === (o.choices === undefined)) {
      c.fail(path, 'needs either "effects" or "choices", not both');
    }
    if (o.effects !== undefined) workEffects(c, o.effects, `${path}.effects`);
    if (o.choices !== undefined) {
      const choices = c.arr(o.choices, `${path}.choices`, 2, 4);
      if (choices && choices.every((ch) => (ch as Obj | null)?.requires !== undefined)) {
        c.fail(`${path}.choices`, 'needs at least one choice without a skill check');
      }
      choices?.forEach((ch, j) => {
        const cp = `${path}.choices[${j}]`;
        const choice = c.obj(ch, cp);
        if (!choice) return;
        c.onlyKeys(choice, cp, ['label', 'text', 'effects', 'requires', 'fight'], 'field');
        if (choice.fight !== undefined) c.oneOf(choice.fight, `${cp}.fight`, [...opponentIds], 'opponent');
        c.str(choice.label, `${cp}.label`);
        if (choice.requires !== undefined) {
          const req = c.obj(choice.requires, `${cp}.requires`);
          if (req) statNumbers(c, req, `${cp}.requires`, STAT_IDS, 1);
        }
        c.str(choice.text, `${cp}.text`);
        workEffects(c, choice.effects, `${cp}.effects`);
      });
    }
  });
  return c.errors;
}

function workEffects(c: Checker, raw: unknown, path: string): void {
  const o = c.obj(raw, path);
  if (!o) return;
  c.onlyKeys(o, path, WORK_EFFECT_KEYS, 'effect');
  for (const [key, v] of Object.entries(o)) {
    if (key === 'raise') c.num(v, `${path}.raise`, { min: 0, max: 1 });
    else if (key === 'warning' || key === 'promotionProgress') c.num(v, `${path}.${key}`, { min: 0, integer: true });
    else c.num(v, `${path}.${key}`, { integer: true });
  }
}

function statNumbers(c: Checker, o: Obj, path: string, keys: readonly string[], min: number): void {
  c.onlyKeys(o, path, keys, 'stat');
  for (const [key, v] of Object.entries(o)) c.num(v, `${path}.${key}`, { min, integer: true });
}
