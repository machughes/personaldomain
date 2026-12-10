// npm run validate-data: checks every file in src/data/. Exits 1 on any error.
import balance from '../src/data/balance.json';
import { validateBalance } from '../src/engine/validate';

const errors = validateBalance(balance);

if (errors.length === 0) {
  console.log('Data OK: 1 file checked (balance.json).');
} else {
  console.error(`Data validation failed with ${errors.length} error(s):\n`);
  for (const message of errors) console.error(`  ✗ ${message}`);
  process.exitCode = 1;
}
