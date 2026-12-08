// npm run simulate: plays many seeded games with a simple bot and reports
// balance stats. Use it to tune balance.json.
//
// Milestone 2 version: the engine has rent and expenses only, so the bot just
// ends months ("never pay extra"). Tier, bankruptcy and cash-curve stats grow
// with the engine (Milestones 4-7).
//
// Options: --games N (default 1000), --months N (default 24)
import { netWorth } from '../src/engine/finance';
import { rawData } from '../src/engine/rawData';
import { createNewGame } from '../src/engine/state';
import { formatMoney } from '../src/engine/text';
import { endTurn } from '../src/engine/turn';
import { loadGameData } from '../src/engine/validate';

function arg(name: string, fallback: number): number {
  const i = process.argv.indexOf(`--${name}`);
  const value = i >= 0 ? Number(process.argv[i + 1]) : fallback;
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}

const loaded = loadGameData(rawData);
if (!loaded.ok) {
  console.error('Data is invalid; run npm run validate-data.');
  process.exit(1);
}
const data = loaded.data;
const games = arg('games', 1000);
const months = arg('months', 24);
const checkpoints = [6, 12, 24, 60, 120].filter((m) => m <= months);
if (!checkpoints.includes(months)) checkpoints.push(months);

const cash = new Map<number, number[]>(checkpoints.map((m) => [m, []]));
const worth = new Map<number, number[]>(checkpoints.map((m) => [m, []]));
let negativeCashGames = 0;

for (let seed = 1; seed <= games; seed++) {
  let state = createNewGame(data, { seed });
  let wentNegative = false;
  for (let m = 1; m <= months; m++) {
    state = endTurn(state, data).state;
    if (state.player.cash < 0) wentNegative = true;
    cash.get(m)?.push(state.player.cash);
    worth.get(m)?.push(netWorth(state));
  }
  if (wentNegative) negativeCashGames++;
}

function stats(values: number[]): string {
  const sorted = [...values].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
  return `min ${formatMoney(sorted[0] ?? 0).padStart(10)}  median ${formatMoney(median).padStart(10)}  max ${formatMoney(sorted.at(-1) ?? 0).padStart(10)}`;
}

console.log(`Simulated ${games} games × ${months} months (bot: end month, never pay extra)\n`);
console.log('Cash');
for (const m of checkpoints) console.log(`  month ${String(m).padStart(3)}: ${stats(cash.get(m)!)}`);
console.log('Net worth');
for (const m of checkpoints) console.log(`  month ${String(m).padStart(3)}: ${stats(worth.get(m)!)}`);
console.log(`\nGames that ever went below $0 cash: ${negativeCashGames} (${((negativeCashGames / games) * 100).toFixed(1)}%)`);

const tier2 = data.properties.find((p) => p.tier === 2);
if (tier2) console.log(`Tier 2 (${tier2.name}) unlocks at ${formatMoney(tier2.unlock.netWorth)} net worth.`);
