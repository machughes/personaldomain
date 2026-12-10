// Checks goals.json: unique ids, text, a known check with its numbers, and a reward.
import { EFFECT_KEYS, GOAL_TYPES, ITEM_SLOTS, STAT_IDS } from './dataTypes';
import { Checker, itemLabel } from './validateSchema';

/** The extra fields each check type needs. */
const CHECK_FIELDS: Record<(typeof GOAL_TYPES)[number], string[]> = {
  hired: [], topRank: [], gig: [], manager: [],
  cash: ['amount'], netWorth: ['amount'],
  stat: ['stat', 'level'], anyStat: ['level'], allStats: ['level'],
  rank: ['rank'], slot: ['slot'], homeGear: ['count'], properties: ['count'], renovated: ['count'], fightsWon: ['count'], vicBeaten: ['count'],
};

export function validateGoals(raw: unknown): string[] {
  const c = new Checker('goals.json');
  const list = c.arr(raw, '', 1);
  if (!list) return c.errors;
  c.ids(list);
  list.forEach((item, i) => {
    const path = itemLabel(item, i);
    const o = c.obj(item, path);
    if (!o) return;
    c.onlyKeys(o, path, ['id', 'title', 'hint', 'check', 'reward'], 'field');
    c.str(o.title, `${path}.title`);
    c.str(o.hint, `${path}.hint`);
    const check = c.obj(o.check, `${path}.check`);
    if (check) {
      const type = c.oneOf(check.type, `${path}.check.type`, [...GOAL_TYPES], 'check type');
      if (type) {
        const fields = CHECK_FIELDS[type as keyof typeof CHECK_FIELDS];
        c.onlyKeys(check, `${path}.check`, ['type', ...fields], 'field');
        for (const f of ['amount', 'level', 'rank', 'count']) {
          if (fields.includes(f)) c.num(check[f], `${path}.check.${f}`, { min: f === 'rank' ? 1 : 0, integer: true });
        }
        if (fields.includes('stat')) c.oneOf(check.stat, `${path}.check.stat`, [...STAT_IDS], 'stat');
        if (fields.includes('slot')) c.oneOf(check.slot, `${path}.check.slot`, [...ITEM_SLOTS], 'slot');
      }
    }
    const reward = c.obj(o.reward, `${path}.reward`);
    if (reward) {
      c.onlyKeys(reward, `${path}.reward`, [...EFFECT_KEYS], 'effect');
      for (const [k, v] of Object.entries(reward)) c.num(v, `${path}.reward.${k}`, { integer: true });
    }
  });
  return c.errors;
}
