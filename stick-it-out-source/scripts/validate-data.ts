// npm run validate-data: checks every file in src/data/. Exits 1 on any error.
import { DATA_FILES } from '../src/engine/dataTypes';
import { rawData } from '../src/engine/rawData';
import { validateGameData } from '../src/engine/validate';

const errors = validateGameData(rawData);
const files = Object.values(DATA_FILES);

if (errors.length === 0) {
  console.log(`Data OK: ${files.length} files checked (${files.join(', ')}).`);
} else {
  console.error(`Data validation failed with ${errors.length} error(s):\n`);
  for (const message of errors) console.error(`  ✗ ${message}`);
  process.exitCode = 1;
}
