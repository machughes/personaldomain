// Text helpers shared by the engine and UI.

/** Fills {placeholders} in data-file text. Unknown placeholders are left as-is so a typo shows on screen. */
export function fillTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => (key in vars ? String(vars[key]) : whole));
}

/** "$1,375" — whole dollars for display; the engine keeps cents internally. */
export function formatMoney(amount: number): string {
  const sign = amount < 0 ? '−' : '';
  return `${sign}$${Math.round(Math.abs(amount)).toLocaleString('en-US')}`;
}
