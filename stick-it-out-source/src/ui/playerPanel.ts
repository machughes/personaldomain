// The player overview: everything the slim HUD leaves out. Opened from the 👤
// button; it shares the goals dialog's sheet.
import { STAT_IDS, type GameData } from '../engine/dataTypes';
import { carrying } from '../engine/dealing';
import { activeGoals, goalStatus, netWorth } from '../engine/goals';
import { findCareer, shiftPay } from '../engine/jobs';
import { findProperty, rentOf } from '../engine/properties';
import { missingList } from '../engine/requirements';
import { levelProgress, xpToNext } from '../engine/skills';
import { money } from '../engine/text';
import { moveCost } from '../engine/travel';
import type { GameState } from '../engine/types';
import { escapeHtml } from './widgets';

const ICONS = { strength: '💪', smarts: '📚', charm: '😎' } as const;

const cash = (n: number): string => (n < 0 ? `-$${money(-n)}` : `$${money(n)}`);
const row = (label: string, value: string): string => `<div class="pv-row"><span>${label}</span><span>${value}</span></div>`;
const bar = (pct: number, cls = ''): string => `<span class="pv-bar ${cls}"><span style="width:${Math.round(pct * 100)}%"></span></span>`;

function karmaWord(k: number): string {
  if (k >= 60) return 'saintly';
  if (k >= 20) return 'good';
  if (k > -20) return 'neutral';
  if (k > -60) return 'shady';
  return 'villainous';
}

function work(state: GameState, data: GameData): string {
  const job = state.job;
  const career = job ? findCareer(data, job.career) : undefined;
  const rank = career?.ranks[job!.rank];
  if (!job || !career || !rank) return row('👔 Job', 'Unemployed');
  const next = career.ranks[job.rank + 1];
  let lines = row('👔 Job', `${escapeHtml(rank.title)} · ${escapeHtml(career.name)}`) + row('Pay', `$${shiftPay(rank, job, state.stats, data)} a shift`);
  if (next) {
    const missing = missingList(state, data, next.requires, next.needsItem);
    const shifts = `${Math.min(job.shiftsAtRank, rank.shiftsToPromote)}/${rank.shiftsToPromote} shifts`;
    lines += row(`Next: ${escapeHtml(next.title)}`, escapeHtml(missing.length > 0 ? `${shifts} · needs ${missing.join(', ')}` : `${shifts} · ✓ qualified`));
  }
  if (job.warnings > 0) lines += row('Warnings', `⚠ ${job.warnings}/${data.balance.jobs.maxWarnings}`);
  return lines;
}

function skills(state: GameState, data: GameData): string {
  return STAT_IDS.map((s) => {
    const level = state.stats[s];
    const need = xpToNext(data, level);
    return `<div class="pv-skill"><span>${ICONS[s]} ${data.messages.statNames[s]} <b>${level}</b></span>
      ${bar(levelProgress(data, level, state.xp[s]))}<small>${state.xp[s]}/${need} XP to ${level + 1}</small></div>`;
  }).join('');
}

function money_(state: GameState, data: GameData): string {
  const owned = Object.keys(state.properties);
  let lines = row('💵 Cash', cash(state.cash)) + row('Net worth', cash(Math.floor(netWorth(state, data))));
  if (owned.length > 0) {
    const monthly = owned.reduce((sum, id) => {
      const p = findProperty(data, id);
      return sum + (p ? rentOf(p, state.properties[id]) : 0);
    }, 0);
    const waiting = owned.reduce((sum, id) => sum + (state.properties[id]?.mailbox ?? 0), 0);
    lines += row('🏠 Houses', `${owned.length} · $${money(monthly)}/month${state.manager ? ' · managed' : ''}`);
    if (waiting > 0) lines += row('📬 Rent waiting', `$${money(waiting)}`);
  }
  return lines;
}

function extras(state: GameState, data: GameData): string {
  let lines = '';
  const vehicle = moveCost(state, data, 'walk').vehicle;
  lines += row('🛹 Getting around', vehicle ? escapeHtml(vehicle.name) : 'On foot');
  if (state.coffeeCups > 0) lines += row('☕ Coffee', `${state.coffeeCups} today · faster on foot`);
  const lean = state.karma >= 0 ? state.karma / data.balance.karma.max : state.karma / data.balance.karma.min;
  const pct = Math.round(Math.abs(lean) * data.balance.karmaPrices * 100);
  const prices = pct === 0 ? 'normal prices' : `${state.karma > 0 ? '−' : '+'}${pct}% shop prices`;
  lines += row('☯ Karma', `${state.karma} · ${karmaWord(state.karma)} · ${prices}`);
  if (state.fightsWon > 0 || state.vic.beaten > 0) {
    lines += row('👊 Fights won', `${state.fightsWon}${state.vic.beaten > 0 ? ` · beat Vic ×${state.vic.beaten}` : ''}`);
  }
  if (state.heat > 0 || carrying(state) > 0) {
    const stash = data.dealing.products.filter((p) => state.stash[p.id]).map((p) => `${state.stash[p.id]} ${p.name}`).join(', ');
    lines += row('🚨 Heat', `${state.heat} · cools ${data.balance.dealing.heatDecay} a night`);
    if (stash) lines += row('🎒 Carrying', escapeHtml(stash));
  }
  return lines;
}

function nextGoal(state: GameState, data: GameData): string {
  const goal = activeGoals(state, data, 1)[0];
  if (!goal) return '<p class="pv-goal">🏆 All goals done</p>';
  const status = goalStatus(state, data, goal.check);
  return `<p class="pv-goal">🎯 Next goal: <b>${escapeHtml(goal.title)}</b>${status.progress ? ` · ${escapeHtml(status.progress)}` : ''}</p>`;
}

export function renderPlayer(
  el: HTMLElement, state: GameState, data: GameData, recent: string[], close: () => void, openGoals: () => void,
): void {
  el.hidden = false;
  el.setAttribute('aria-label', 'Player overview');
  el.innerHTML = `
    <div class="goals-card player-card">
      <div class="panel-head">
        <h2>👤 ${escapeHtml(state.playerName)}</h2>
        <button type="button" class="panel-close" aria-label="Close">✕</button>
      </div>
      <div class="pv-meters">
        <div class="pv-skill"><span>⚡ Energy <b>${state.energy}/${state.maxEnergy}</b></span>${bar(state.energy / state.maxEnergy, 'energy')}</div>
        <div class="pv-skill"><span>❤️ Health <b>${state.health}/${state.maxHealth}</b></span>${bar(state.health / state.maxHealth, 'health')}</div>
      </div>
      <h3>Skills</h3>${skills(state, data)}
      <h3>Work</h3>${work(state, data)}
      <h3>Money</h3>${money_(state, data)}
      <h3>You</h3>${extras(state, data)}
      ${nextGoal(state, data)}
      <button type="button" class="action pv-goals">🎯 See all goals</button>
      ${recent.length > 0 ? `<h3>Recent</h3><ul class="pv-recent">${recent.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>` : ''}
    </div>`;
  el.querySelector('.panel-close')?.addEventListener('click', close);
  el.querySelector('.pv-goals')?.addEventListener('click', openGoals);
  el.onclick = (e) => {
    if (e.target === el) close();
  };
}
