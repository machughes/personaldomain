import { describe, expect, it } from 'vitest';
import { validateGameData } from '../../src/engine/validate';
import { rawCopy } from './fixtures';

const errorsAfter = (change: (raw: Record<string, any>) => void): string => {
  const raw = rawCopy();
  change(raw);
  return validateGameData(raw).join('\n');
};

describe('validateGameData', () => {
  it('accepts the shipped data', () => {
    expect(validateGameData(rawCopy())).toEqual([]);
  });

  it('reports a missing stat with its file and path', () => {
    expect(errorsAfter((r) => delete r.balance.start.strength)).toContain('balance.json › start.strength');
  });

  it('rejects a day that ends before it starts, and a late hour outside the day', () => {
    expect(errorsAfter((r) => (r.balance.clock.dayEndHour = 5))).toContain('dayEndHour must be after');
    expect(errorsAfter((r) => (r.balance.clock.lateNightHour = 3))).toContain('clock.lateNightHour');
  });

  it('rejects starting karma outside the range and unknown sections', () => {
    const errors = errorsAfter((r) => {
      r.balance.start.karma = 500;
      r.balance.extra = {};
    });
    expect(errors).toContain('start.karma');
    expect(errors).toContain('unknown section "extra"');
  });

  it('rejects an empty calendar', () => {
    expect(errorsAfter((r) => (r.balance.calendar.months = []))).toContain('calendar.months');
  });

  it('checks activities: place references, stat names and duplicate ids', () => {
    const errors = errorsAfter((r) => {
      r.activities[0].place = 'moon';
      r.activities[1].gains = { luck: 1 };
      r.activities[2].id = r.activities[3].id;
    });
    expect(errors).toContain('unknown place "moon"');
    expect(errors).toContain('unknown stat "luck"');
    expect(errors).toContain('duplicate id');
  });

  it('requires every message the engine uses', () => {
    expect(errorsAfter((r) => delete r.messages.text.rentPaid)).toContain('messages.json › text.rentPaid');
    expect(errorsAfter((r) => delete r.messages.statNames.charm)).toContain('statNames.charm');
  });

  it('checks places: colors and the open flag', () => {
    const errors = errorsAfter((r) => {
      r.places[0].color = 'brown';
      delete r.places[1].open;
    });
    expect(errors).toContain('is not a #rrggbb color');
    expect(errors).toContain('places.json › diner.open');
  });

  it('checks town rows and tiles', () => {
    expect(errorsAfter((r) => (r.town.tiles[3] = r.town.tiles[3].slice(1)))).toContain('tiles[3]: has 31 tiles');
    expect(errorsAfter((r) => (r.town.tiles[3] = 'X' + r.town.tiles[3].slice(1)))).toContain('unknown tile "X"');
  });

  it('checks buildings: overlap, doors, and every place has one', () => {
    expect(errorsAfter((r) => (r.town.buildings[1].x = 3))).toContain('overlaps');
    expect(errorsAfter((r) => (r.town.buildings[0].door = { x: 10, y: 10 }))).toContain('right next to the building');
    expect(errorsAfter((r) => r.town.buildings.pop())).toContain('has no building');
  });

  it('rejects a door you cannot reach on foot', () => {
    const errors = errorsAfter((r) => {
      // Wall the home door in with trees.
      const rows = r.town.tiles.map((row: string) => row.split(''));
      rows[5][2] = 'T';
      rows[5][4] = 'T';
      rows[6][3] = 'T';
      r.town.tiles = rows.map((row: string[]) => row.join(''));
    });
    expect(errors).toContain("home.door: can't be reached on foot");
  });

  it('rejects a start on a blocked tile', () => {
    expect(errorsAfter((r) => (r.town.start = { x: 0, y: 0 }))).toContain('start: is not a walkable tile');
  });

  it('checks careers: rising pay and a top rank that stops', () => {
    const errors = errorsAfter((r) => {
      r.careers[0].ranks[1].pay = 10;
      r.careers[0].ranks.at(-1).shiftsToPromote = 5;
      r.careers[1].place = 'moon';
    });
    expect(errors).toContain('diner.ranks[1].pay: should pay more than the rank below');
    expect(errors).toContain('the top rank has nowhere to go');
    expect(errors).toContain('unknown place "moon"');
  });

  it('checks work events: careers, effects and choices', () => {
    const errors = errorsAfter((r) => {
      r.workEvents[0].careers = ['astronaut'];
      r.workEvents[1].effects = { luck: 3 };
      r.workEvents[3].effects = { cash: 1 };
    });
    expect(errors).toContain('unknown career "astronaut"');
    expect(errors).toContain('unknown effect "luck"');
    expect(errors).toContain('grease_fire: needs either "effects" or "choices", not both');
  });

  it('needs one choice without a skill check, and checks goals', () => {
    const errors = errorsAfter((r) => {
      const fire = r.workEvents.find((e: { id: string }) => e.id === 'grease_fire');
      for (const c of fire.choices) c.requires = { smarts: 2 };
      r.goals[0].check = { type: 'fly' };
      r.goals[1].reward = { luck: 1 };
      r.goals[2].check = { type: 'stat', stat: 'magic', level: 3 };
    });
    expect(errors).toContain('needs at least one choice without a skill check');
    expect(errors).toContain('goals.json › first_job.check.type');
    expect(errors).toContain('unknown effect "luck"');
    expect(errors).toContain('goals.json › book_smart.check.stat');
  });
});
