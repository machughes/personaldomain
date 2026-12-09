// npm run simulate: plays many seeded games with a simple bot and reports
// balance stats. Use it to tune balance.json.
//
// Bot: ends seasons, never pays extra on mortgages, and buys the cheapest
// listing as soon as cash covers the down payment plus the next tax bill.
// Options: --games N (default 1000), --turns N (default 40, i.e. 10 years)
import { buyProperty } from '../src/engine/actions';
import { netWorth, totalPropertyTax } from '../src/engine/finance';
import { findType, purchaseTerms } from '../src/engine/properties';
import { rawData } from '../src/engine/rawData';
import { createNewGame } from '../src/engine/state';
import { formatMoney } from '../src/engine/text';
import { endTurn } from '../src/engine/turn';
import type { GameState } from '../src/engine/types';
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
const turns = arg('turns', 40);
const perYear = data.seasons.length;
const checkpoints = [4, 8, 12, 20, 40, 80].filter((t) => t <= turns);

const cash = new Map<number, number[]>(checkpoints.map((t) => [t, []]));
const worth = new Map<number, number[]>(checkpoints.map((t) => [t, []]));
const unlockTurn = new Map<number, number[]>(); // tier → turn reached
const firstBuy: number[] = [];
let lateFeeGames = 0;
let negativeGames = 0;

function maybeBuy(state: GameState): GameState {
  const listing = [...state.market].sort((a, b) => a.price - b.price)[0];
  if (!listing) return state;
  const reserve = totalPropertyTax(state, data) * 1.5;
  if (state.player.cash < purchaseTerms(listing, data).downPayment + reserve) return state;
  const result = buyProperty(state, data, listing.id);
  return result.ok ? result.state : state;
}

for (let seed = 1; seed <= games; seed++) {
  let state = createNewGame(data, { seed });
  let late = false;
  let negative = false;
  let bought = false;
  for (let t = 1; t <= turns; t++) {
    const before = state.player.unlockedTiers.length;
    const result = endTurn(state, data);
    state = result.state;
    if (result.report.lines.some((l) => l.kind === 'lateFee')) late = true;
    if (state.player.cash < 0) negative = true;
    if (state.player.unlockedTiers.length > before) {
      for (const tier of state.player.unlockedTiers) {
        if (!unlockTurn.has(tier)) unlockTurn.set(tier, []);
        const list = unlockTurn.get(tier)!;
        if (list.length < seed) list.push(t);
      }
    }
    const owned = state.properties.length;
    state = maybeBuy(state);
    if (!bought && state.properties.length > owned) {
      bought = true;
      firstBuy.push(t);
    }
    cash.get(t)?.push(state.player.cash);
    worth.get(t)?.push(netWorth(state));
  }
  if (late) lateFeeGames++;
  if (negative) negativeGames++;
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
const pct = (n: number) => `${((n / games) * 100).toFixed(1)}%`;
const when = (t: number) => `season ${t} (year ${Math.ceil(t / perYear)})`;
function stats(values: number[]): string {
  const sorted = [...values].sort((a, b) => a - b);
  return `min ${formatMoney(sorted[0] ?? 0).padStart(10)}  median ${formatMoney(median(values)).padStart(10)}  max ${formatMoney(sorted.at(-1) ?? 0).padStart(10)}`;
}

console.log(`Simulated ${games} games × ${turns} seasons. Bot: never pays extra, buys the cheapest listing once it can.\n`);
console.log('Cash');
for (const t of checkpoints) console.log(`  season ${String(t).padStart(3)}: ${stats(cash.get(t)!)}`);
console.log('Net worth');
for (const t of checkpoints) console.log(`  season ${String(t).padStart(3)}: ${stats(worth.get(t)!)}`);
console.log('\nProgress');
for (const p of data.properties) {
  const reached = unlockTurn.get(p.tier) ?? [];
  if (p.tier === findType(data, data.balance.start.propertyTypeId).tier) continue;
  console.log(`  ${p.name} unlocked: ${reached.length > 0 ? `median ${when(median(reached))}, in ${pct(reached.length)} of games` : 'never'}`);
}
console.log(`  First purchase: ${firstBuy.length > 0 ? `median ${when(median(firstBuy))}, in ${pct(firstBuy.length)} of games` : 'never'}`);
console.log(`\nGames with a property-tax late fee: ${lateFeeGames} (${pct(lateFeeGames)})`);
console.log(`Games that ever went below $0 cash: ${negativeGames} (${pct(negativeGames)})`);
