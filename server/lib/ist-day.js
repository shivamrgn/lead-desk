const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function istDayWindow(now = new Date()) {
  const today = new Date(now.getTime() + IST_OFFSET_MS)
    .toISOString()
    .slice(0, 10);

  const start = new Date(`${today}T00:00:00.000+05:30`);

  return {
    start: start.toISOString(),
    end: new Date(start.getTime() + DAY_MS).toISOString(),
  };
}