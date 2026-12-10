// The one place that imports the JSON files. Everything else gets data
// through loadGameData() in validate.ts, which checks it first.
import activities from '../data/activities.json';
import balance from '../data/balance.json';
import careers from '../data/careers.json';
import goals from '../data/goals.json';
import dealing from '../data/dealing.json';
import opponents from '../data/fights.json';
import items from '../data/items.json';
import messages from '../data/messages.json';
import places from '../data/places.json';
import properties from '../data/properties.json';
import town from '../data/town.json';
import workEvents from '../data/workEvents.json';

export const rawData: Record<string, unknown> = { balance, messages, places, activities, town, careers, workEvents, items, properties, goals, opponents, dealing };
