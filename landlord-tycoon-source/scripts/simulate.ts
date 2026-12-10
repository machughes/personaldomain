// npm run simulate: plays many seeded games from each start option with a
// simple bot and reports balance stats. Use it to tune balance.json.
//
// Bot: market rent; accepts the affordable applicant whose history line sounds
// best (it reads only what a player sees); evicts after two missed seasons;
// never pays extra on mortgages; buys the cheapest listing once cash covers the
// down payment, the next tax bill and two seasons of mortgage payments.
// Options: --games N per start (default 500), --turns N (default 40, i.e. 10 years)
import { acceptApplicant, buyProperty, evictTenant, startGame } from '../src/engine/actions';
import { canAfford, rentShare } from '../src/engine/applicants';
import type { GameData } from '../src/engine/dataTypes';
import { netWorth, totalPropertyTax } from '../src/engine/finance';
import { purchaseTerms } from '../src/engine/properties';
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
const data: GameData = loaded.data;
const games = arg('games', 500);
const turns = arg('turns', 40);
const perYear = data.seasons.length;
const early = Math.min(turns, perYear * 3); // "first 3 years" window

/** How good an applicant's history line sounds: the band it comes from (0 = best). */
function historyRank(line: string): number {
  const i = data.applicants.historyBands.findIndex((b) => b.lines.includes(line));
  return i < 0 ? data.applicants.historyBands.length : i;
}

/** Fills every empty unit with the best-sounding affordable applicant. */
function fillUnits(state: GameState): GameState {
  let next = state;
  for (const unit of next.properties.flatMap((p) => p.units)) {
    if (unit.tenantId) continue;
    const pick = next.applicants
      .filter((a) => a.unitId === unit.id && canAfford(unit.rent, a.tenant, data))
      .sort((a, b) => historyRank(a.history) - historyRank(b.history) || rentShare(unit.rent, a.tenant) - rentShare(unit.rent, b.tenant))[0];
    if (!pick) continue;
    const r = acceptApplicant(next, data, pick.id);
    if (r.ok) next = r.state;
  }
  return next;
}

function evictLongLate(state: GameState): { state: GameState; evictions: number } {
  let next = state;
  let evictions = 0;
  for (const tenant of Object.values(state.tenants)) {
    if (tenant.turnsLate < 2) continue;
    const r = evictTenant(next, data, tenant.id);
    if (r.ok) {
      next = r.state;
      evictions++;
    }
  }
  return { state: next, evictions };
}

function maybeBuy(state: GameState): GameState {
  const listing = [...state.market].sort((a, b) => a.price - b.price)[0];
  if (!listing) return state;
  // Keeps a cushion: the next tax bill plus two seasons of every mortgage payment.
  const payments = state.player.loans.reduce((sum, l) => sum + l.paymentPerTurn, 0);
  const reserve = totalPropertyTax(state, data) + payments * 2;
  if (state.player.cash < purchaseTerms(listing, data).downPayment + reserve) return state;
  const result = buyProperty(state, data, listing.id);
  return result.ok ? result.state : state;
}

interface Summary {
  condo: number[];
  firstBuy: number[];
  missedEarly: number[];
  evictions: number[];
  late: number;
  lateBeforeBuy: number;
  negative: number;
  worth12: number[];
  worthEnd: number[];
}

function play(startId: string): Summary {
  const s: Summary = { condo: [], firstBuy: [], missedEarly: [], evictions: [], late: 0, lateBeforeBuy: 0, negative: 0, worth12: [], worthEnd: [] };
  for (let seed = 1; seed <= games; seed++) {
    const started = startGame(fillUnits(createNewGame(data, { seed, startId })));
    if (!started.ok) throw new Error(`bot could not fill ${startId} (seed ${seed}): ${started.error}`);
    let state = started.state;
    let late = false;
    let lateBeforeBuy = false;
    let negative = false;
    let missed = 0;
    let evictions = 0;
    let bought = false;
    let condo = false;
    for (let t = 1; t <= turns; t++) {
      const result = endTurn(state, data);
      state = result.state;
      if (t <= early) missed += result.report.missedRent;
      if (result.report.lines.some((l) => l.kind === 'lateFee')) {
        late = true;
        if (!bought) lateBeforeBuy = true;
      }
      if (state.player.cash < 0) negative = true;
      if (!condo && state.player.unlockedTiers.includes(2)) {
        condo = true;
        s.condo.push(t);
      }
      const ev = evictLongLate(state);
      evictions += ev.evictions;
      state = fillUnits(ev.state);
      const owned = state.properties.length;
      state = fillUnits(maybeBuy(state));
      if (!bought && state.properties.length > owned) {
        bought = true;
        s.firstBuy.push(t);
      }
      if (t === Math.min(12, turns)) s.worth12.push(netWorth(state));
    }
    s.worthEnd.push(netWorth(state));
    s.missedEarly.push(missed);
    s.evictions.push(evictions);
    if (late) s.late++;
    if (lateBeforeBuy) s.lateBeforeBuy++;
    if (negative) s.negative++;
  }
  return s;
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / Math.max(1, values.length);
const pct = (n: number) => `${((n / games) * 100).toFixed(1)}%`;
const when = (values: number[]) =>
  values.length === 0 ? 'never' : `median season ${median(values)} (year ${Math.ceil(median(values) / perYear)}), in ${pct(values.length)} of games`;

console.log(`Simulated ${games} games × ${turns} seasons per start. Bot: market rent, best-sounding applicant, evicts after 2 missed seasons.\n`);
for (const option of data.balance.startOptions) {
  const s = play(option.id);
  console.log(`${option.name} (${option.id})`);
  console.log(`  Condo unlocked: ${when(s.condo)}`);
  console.log(`  First purchase: ${when(s.firstBuy)}`);
  console.log(`  Missed rent payments in the first ${early} seasons: mean ${mean(s.missedEarly).toFixed(1)}, games with none ${pct(s.missedEarly.filter((m) => m === 0).length)}`);
  console.log(`  Evictions per game: mean ${mean(s.evictions).toFixed(2)}`);
  console.log(`  Net worth: season 12 median ${formatMoney(median(s.worth12))}, season ${turns} median ${formatMoney(median(s.worthEnd))}`);
  console.log(`  Late fee on property tax: ${pct(s.late)} of games (${pct(s.lateBeforeBuy)} before the first purchase); ever below $0 cash: ${pct(s.negative)}\n`);
}
