/** How busy each hour is, from 0 (dead of night) to 1 (midday). */
const DAY: [number, number][] = [[0, 0.08], [1, 0], [4.5, 0], [6, 0.35], [8, 0.85], [10, 1], [17, 1], [20, 0.7], [22, 0.3], [24, 0.08]]
export function busyness(hour: number) { const h = ((hour % 24) + 24) % 24, i = DAY.findIndex(([t]) => t > h), [a, x] = DAY[i - 1], [b, y] = DAY[i]; return x + ((y - x) * (h - a)) / (b - a) }
/** Arrivals per real second, and as many departures. Level 10 brings ten times the traffic of level 1; the quietest hour has 40% of midday's. */
export const volume = (level: number, hour: number) => (level * 0.01) * (0.4 + 0.6 * busyness(hour))
/** Seconds between arrivals. */
export const gap = (level: number, hour: number) => Math.round(1 / volume(level, hour))
