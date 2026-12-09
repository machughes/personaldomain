// Phase 1 of a turn: each tenant who has moved in rolls to pay rent.
// The roll reads only reliability, income stability, income and rent. Gender and age never enter it.
import type { GameData } from './dataTypes';
import { line, roundMoney } from './finance';
import type { Rng } from './rng';
import { fillTemplate, formatMoney } from './text';
import type { GameState, ReportLine, Tenant } from './types';

/** Chance a tenant pays this season's rent. `rough` = their income dipped this season. */
export function payChance(tenant: Tenant, rent: number, data: GameData, rough = false): number {
  const r = data.balance.rent;
  const income = tenant.income * (rough ? r.roughSeasonIncome : 1);
  const share = income > 0 ? rent / income : Infinity;
  const reliability = (tenant.traits.reliability ?? 0) / 100;
  const base = r.minPayChance + (r.maxPayChance - r.minPayChance) * reliability;
  const p = base - r.sharePenalty * Math.max(0, share - r.comfortableShare);
  return Math.min(1, Math.max(0, p));
}

/** Chance this season is a rough one for the tenant (their income dips). */
export function roughSeasonChance(tenant: Tenant, data: GameData): number {
  return data.balance.rent.roughSeasonChance * (1 - (tenant.traits.incomeStability ?? 0) / 100);
}

export interface RentResult {
  lines: ReportLine[];
  tenants: Record<string, Tenant>;
  notes: string[];
  missed: number; // tenants who didn't pay this season
}

/** Rolls rent for every tenant who has moved in (moveInTurn <= state.turn). */
export function collectRent(state: GameState, data: GameData, rng: Rng): RentResult {
  const lines: ReportLine[] = [];
  const notes: string[] = [];
  const tenants = { ...state.tenants };
  let missed = 0;

  for (const property of state.properties) {
    for (const unit of property.units) {
      const tenant = unit.tenantId ? tenants[unit.tenantId] : undefined;
      if (!tenant || tenant.moveInTurn > state.turn) continue;
      // Both rolls are always drawn, so one tenant's outcome never shifts another's.
      const rough = rng.chance(roughSeasonChance(tenant, data));
      const pays = rng.chance(payChance(tenant, unit.rent, data, rough));

      if (!pays) {
        missed++;
        const owed = roundMoney(tenant.owed + unit.rent);
        tenants[tenant.id] = { ...tenant, owed, turnsLate: tenant.turnsLate + 1 };
        notes.push(fillTemplate(rng.pick(data.reports.notes.missedRent), { tenant: tenant.name, owed: formatMoney(owed) }));
        continue;
      }

      lines.push(line(data, 'rent', unit.rent, { unit: unit.label, tenant: tenant.name }));
      let owed = tenant.owed;
      const catchUp = data.balance.rent.catchUpChance * ((tenant.traits.reliability ?? 0) / 100);
      if (owed > 0 && rng.chance(catchUp)) {
        lines.push(line(data, 'backRent', owed, { tenant: tenant.name }));
        notes.push(fillTemplate(rng.pick(data.reports.notes.caughtUp), { tenant: tenant.name, amount: formatMoney(owed) }));
        owed = 0;
      }
      tenants[tenant.id] = { ...tenant, owed, turnsLate: 0 };
    }
  }
  return { lines, tenants, notes, missed };
}
