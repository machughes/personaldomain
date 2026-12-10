// The top bar: date and time, cash, energy, health and stats.
import { formatClock, formatDate, minutesLeft } from '../engine/calendar';
import type { GameData } from '../engine/dataTypes';
import { currentRank } from '../engine/jobs';
import { levelProgress, xpToNext } from '../engine/skills';
import { money } from '../engine/text';
import { moveCost } from '../engine/travel';
import { timeOfDayIcon } from './town/lighting';
import { propertyChip } from './propertyPanel';
import { goalChip } from './goalsPanel';
import type { GameState } from '../engine/types';
import { carrying } from '../engine/dealing';

export function renderHud(el: HTMLElement, state: GameState, data: GameData): void {
  const { calendar, clock } = data.balance;
  const cash = state.cash < 0 ? `-$${money(-state.cash)}` : `$${money(state.cash)}`;
  const late = minutesLeft(state.minute, clock) <= (clock.dayEndHour - clock.lateNightHour) * 60;
  const names = data.messages.statNames;
  const rank = state.job ? currentRank(data, state.job) : undefined;
  const tod = timeOfDayIcon(state.minute);
  el.innerHTML = `
    <div class="hud-row">
      <span class="hud-date">${formatDate(state.day, calendar)}</span>
      <span class="hud-time${late ? ' late' : ''}" title="${tod.label}">${tod.icon} ${formatClock(state.minute)}</span>
      <span class="hud-cash${state.cash < 0 ? ' debt' : ''}" data-k="cash">${cash}</span>
      ${perks(state, data)}
    </div>
    <div class="hud-row">
      ${meter('Energy', state.energy, state.maxEnergy, 'energy')}
      ${meter('Health', state.health, state.maxHealth, 'health')}
    </div>
    <div class="hud-row stats">
      ${skill('strength', '💪', names.strength, state.stats.strength, state.xp.strength, data)}
      ${skill('smarts', '📚', names.smarts, state.stats.smarts, state.xp.smarts, data)}
      ${skill('charm', '😎', names.charm, state.stats.charm, state.xp.charm, data)}
      <span title="${names.karma}">☯ ${state.karma}</span>
      <span class="hud-job">👔 ${rank ? rank.title : 'Unemployed'}</span>
      ${propertyChip(state)}
      ${streetChips(state, data)}
    </div>
    <div class="hud-row">${goalChip(state, data)}</div>`;
}

/** Heat and stash, only once you're in that line of work; a hurt warning when you can't work. */
function streetChips(state: GameState, data: GameData): string {
  const out: string[] = [];
  const n = carrying(state);
  if (n > 0) out.push(`<span class="hud-street" data-k="stash" title="What you're carrying">🎒 ${n}/${data.balance.dealing.carry}</span>`);
  if (state.heat > 0) {
    const hot = state.heat >= data.balance.dealing.jailHeat ? ' hot' : '';
    out.push(`<span class="hud-street${hot}" data-k="heat" title="Police heat: cools off ${data.balance.dealing.heatDecay} a night">🚨 ${state.heat}</span>`);
  }
  if (state.health < data.balance.health.workMin) out.push('<span class="hud-street hot" title="Too hurt to work: sleep, eat, or first aid">🤕 hurt</span>');
  return out.join('');
}

/** Little badges for today's coffee and the vehicle you ride. */
function perks(state: GameState, data: GameData): string {
  const badges: string[] = [];
  if (state.coffeeCups > 0) badges.push('<span class="perk" title="Caffeinated: faster on foot today">☕</span>');
  const vehicle = moveCost(state, data, 'walk').vehicle;
  if (vehicle) {
    const icon = vehicle.id === 'bike' ? '🚲' : vehicle.id === 'scooter' ? '🛴' : '🛹';
    badges.push(`<span class="perk" title="Riding: ${vehicle.name}">${icon}</span>`);
  }
  return badges.join('');
}

/** A skill chip: icon, level, and a thin bar of XP toward the next level. */
function skill(key: string, icon: string, name: string, level: number, xp: number, data: GameData): string {
  const pct = Math.round(levelProgress(data, level, xp) * 100);
  const label = `${name} level ${level}: ${xp} of ${xpToNext(data, level)} XP to level ${level + 1}`;
  return `
    <span class="skill" data-k="${key}" title="${label}" aria-label="${label}">
      <span>${icon} <b>${level}</b> <small class="skill-xp">${xp}/${xpToNext(data, level)}</small></span>
      <span class="skill-bar"><span style="width:${pct}%"></span></span>
    </span>`;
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
