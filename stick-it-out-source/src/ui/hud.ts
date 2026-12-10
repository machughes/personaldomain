// The top bar: date and time, cash, energy, health and stats.
import { formatClock, formatDate, minutesLeft } from '../engine/calendar';
import type { GameData } from '../engine/dataTypes';
import { currentRank } from '../engine/jobs';
import { money } from '../engine/text';
import type { GameState } from '../engine/types';

export function renderHud(el: HTMLElement, state: GameState, data: GameData): void {
  const { calendar, clock } = data.balance;
  const cash = state.cash < 0 ? `-$${money(-state.cash)}` : `$${money(state.cash)}`;
  const late = minutesLeft(state.minute, clock) <= (clock.dayEndHour - clock.lateNightHour) * 60;
  const names = data.messages.statNames;
  const rank = state.job ? currentRank(data, state.job) : undefined;
  el.innerHTML = `
    <div class="hud-row">
      <span class="hud-date">${formatDate(state.day, calendar)}</span>
      <span class="hud-time${late ? ' late' : ''}">${formatClock(state.minute)}</span>
      <span class="hud-cash${state.cash < 0 ? ' debt' : ''}">${cash}</span>
    </div>
    <div class="hud-row">
      ${meter('Energy', state.energy, state.maxEnergy, 'energy')}
      ${meter('Health', state.health, state.maxHealth, 'health')}
    </div>
    <div class="hud-row stats">
      <span title="${names.strength}">💪 ${state.stats.strength}</span>
      <span title="${names.smarts}">📚 ${state.stats.smarts}</span>
      <span title="${names.charm}">😎 ${state.stats.charm}</span>
      <span title="${names.karma}">☯ ${state.karma}</span>
      <span class="hud-job">👔 ${rank ? rank.title : 'Unemployed'}</span>
    </div>`;
}

function meter(label: string, value: number, max: number, kind: string): string {
  const pct = Math.round((value / max) * 100);
  return `
    <span class="meter ${kind}${pct <= 20 ? ' low' : ''}" role="meter" aria-label="${label}"
      aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${value}">
      <span class="meter-label">${label}</span>
      <span class="meter-bar"><span style="width:${pct}%"></span></span>
      <span class="meter-value">${value}</span>
    </span>`;
}
