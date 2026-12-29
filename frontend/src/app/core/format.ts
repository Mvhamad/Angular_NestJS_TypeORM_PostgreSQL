/** "14:32:07" → seconds since midnight. */
export const hms = (s: string) => s.split(':').map(Number).reduce((a, b) => a * 60 + b, 0);

/** Seconds since midnight (or a duration) → "14:32" or "14:32:07". */
export const clock = (t: number, seconds = true) => {
  t = ((t % 86400) + 86400) % 86400; // wraps times shifted across midnight
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');
  return `${pad(t / 3600)}:${pad((t % 3600) / 60)}${seconds ? ':' + pad(t % 60) : ''}`;
};

/** The machine's current time as seconds since midnight. */
export const secondsNow = () => {
  const d = new Date();
  return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
};

/** Duration in seconds → "mm:ss". */
export const mmss = (s: number) => clock(s).slice(3);

export const fr = (v: number, decimals = 0) =>
  v.toLocaleString('fr-FR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
