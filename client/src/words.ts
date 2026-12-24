export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const whole = new Intl.NumberFormat("en-US");
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export const count = (n: number) => whole.format(Math.round(n));
export const money = (n: number) => dollars.format(n);
export const price = (n: number) => exact.format(n);

/** $12.9 million, $843,000, $9,120 */
export function about(n: number) {
  if (n >= 1e6) return `$${(n / 1e6).toFixed(n >= 1e7 ? 1 : 2)} million`;
  return money(n >= 1e5 ? Math.round(n / 1000) * 1000 : n);
}
/** $12.9M, $843k, $912 */
export function short(n: number) {
  if (n >= 1e6) return `$${(n / 1e6).toFixed(n >= 1e7 ? 1 : 2)}M`;
  return n >= 1000 ? `$${Math.round(n / 1000)}k` : `$${Math.round(n)}`;
}
export const percent = (part: number, all: number) => (all ? Math.round((100 * part) / all) : 0);
export function day(iso: string, year = false) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC", ...(year && { year: "numeric" }) });
}
export const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
