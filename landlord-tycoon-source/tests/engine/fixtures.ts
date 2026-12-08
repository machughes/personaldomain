import { rawData } from '../../src/engine/rawData';
import { loadGameData } from '../../src/engine/validate';

const loaded = loadGameData(rawData);
if (!loaded.ok) throw new Error(`Shipped data invalid:\n${loaded.errors.join('\n')}`);

/** The shipped, validated game data. */
export const data = loaded.data;
