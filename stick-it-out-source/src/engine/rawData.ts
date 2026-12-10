// The one place that imports the JSON files. Everything else gets data
// through loadGameData() in validate.ts, which checks it first.
import activities from '../data/activities.json';
import balance from '../data/balance.json';
import messages from '../data/messages.json';
import places from '../data/places.json';
import town from '../data/town.json';

export const rawData: Record<string, unknown> = { balance, messages, places, activities, town };
