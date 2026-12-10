// The top bar, kept slim: date and time, cash, the 👤 overview button,
// energy, health and the three skill levels. Street chips (stash, heat, hurt)
// and the mailbox only show up when they matter. Everything else lives in the
// player overview (playerPanel.ts).
import { formatClock, formatDate, minutesLeft } from '../engine/calendar';
import type { GameData } from '../engine/dataTypes';
import { carrying } from '../engine/dealing';
import { money } from '../engine/text';
import type { GameState } from '../engine/types';
import { timeOfDayIcon } from './town/lighting';

export function renderHud(el: HTMLElement, state: GameState, data: GameData): void {
  const { calendar, clock } = data.balance;
  const cash = state.cash < 0 ? `-$${money(-state.cash)}` : `$${money(state.cash)}`;
  const late = minutesLeft(state.minute, clock) <= (clock.dayEndHour - clock.lateNightHour) * 60;
  const names = data.messages.statNames;
  const tod = timeOfDayIcon(state.minute);
  el.innerHTML = `
    <div class="hud-row">
      <span class="hud-date"><span class="long">${formatDate(state.day, calendar)}</span><span class="short">${shortDate(formatDate(state.day, calendar))}</span></span>
      <span class="hud-time${late ? ' late' : ''}" title="${tod.label}">${tod.icon} ${formatClock(state.minute)}</span>
      <span class="hud-cash${state.cash < 0 ? ' debt' : ''}" data-k="cash">${cash}</span>
      <button type="button" class="hud-me" aria-label="Player overview" title="Player overview">👤</button>
    </div>
    <div class="hud-row">
      ${meter('⚡', 'Energy', state.energy, state.maxEnergy, 'energy')}
      ${meter('❤️', 'Health', state.health, state.maxHealth, 'health')}
      ${skill('strength', '💪', names.strength, state.stats.strength)}
      ${skill('smarts', '📚', names.smarts, state.stats.smarts)}
      ${skill('charm', '😎', names.charm, state.stats.charm)}
      ${alerts(state, data)}
    </div>`;
}

/** "January 12, Year 2" → "Jan 12 · Y2", for narrow screens. */
function shortDate(long: string): string {
  const m = /^(\S+) (\d+), Year (\d+)$/.exec(long);
  return m ? `${m[1]!.slice(0, 3)} ${m[2]} · Y${m[3]}` : long;
}

/** Only what needs attention right now: rent waiting, what you're carrying, heat, being hurt. */
function alerts(state: GameState, data: GameData): string {
  const out: string[] = [];
  const mail = state.manager ? 0 : Object.values(state.properties).reduce((sum, h) => sum + h.mailbox, 0);
  if (mail > 0) out.push(`<span class="hud-alert" title="Rent waiting in your mailboxes">📬 $${money(mail)}</span>`);
  const n = carrying(state);
  if (n > 0) out.push(`<span class="hud-alert" data-k="stash" title="What you're carrying to sell">🎒 ${n}</span>`);
  if (state.heat > 0) {
    const hot = state.heat >= data.balance.dealing.jailHeat ? ' hot' : '';
    out.push(`<span class="hud-alert${hot}" data-k="heat" title="Police heat: cools off ${data.balance.dealing.heatDecay} a night">🚨 ${state.heat}</span>`);
  }
  if (state.health < data.balance.health.workMin) out.push('<span class="hud-alert hot" title="Too hurt to work: sleep, eat, or first aid">🤕</span>');
  return out.join('');
}

/** A skill chip: just the icon and the level. The overview has the XP. */
function skill(key: string, icon: string, name: string, level: number): string {
  return `<span class="skill" data-k="${key}" title="${name} ${level}" aria-label="${name} level ${level}">${icon} <b>${level}</b></span>`;
}

function meter(icon: string, label: string, value: number, max: number, kind: string): string {
  const pct = Math.round((value / max) * 100);
  return `
    <span class="meter ${kind}${pct <= 20 ? ' low' : ''}" data-k="${kind}" role="meter" aria-label="${label}" title="${label} ${value}/${max}"
      aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${value}">
      <span class="meter-label">${icon}</span>
      <span class="meter-bar"><span style="width:${pct}%"></span></span>
      <span class="meter-value">${value}</span>
    </span>`;
}
