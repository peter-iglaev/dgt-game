/**
 * Real sanctions used by the game. Source: LSV (RDL 6/2015) Annex II and Annex IV,
 * consolidated text of 26 Jun 2026 (sources/LSV-BOE-A-2015-11722.txt).
 */

const LIMITS = [20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130];
// Lower bound of each band, per limit column (Annex IV table).
const BAND_2PTS = [41, 51, 61, 71, 91, 101, 111, 121, 131, 141, 151, 151];
const BAND_4PTS = [51, 61, 71, 81, 111, 121, 131, 141, 151, 161, 171, 171];
const BAND_6PTS = [61, 71, 81, 91, 121, 131, 141, 151, 161, 171, 181, 181];
const BAND_VERY = [71, 81, 91, 101, 131, 141, 151, 161, 171, 181, 191, 191];

export interface SpeedSanction {
  fine: number;
  points: number;
  label: "none" | "grave" | "muy grave";
}

/** Sanction for a speed measured by a radar, per LSV Annex IV. */
export function speedSanction(limit: number, measured: number): SpeedSanction {
  const i = LIMITS.indexOf(limit);
  if (i < 0) throw new Error(`No Annex IV column for limit ${limit}`);
  const v = Math.floor(measured);
  if (v <= limit) return { fine: 0, points: 0, label: "none" };
  if (v >= BAND_VERY[i]) return { fine: 600, points: 6, label: "muy grave" };
  if (v >= BAND_6PTS[i]) return { fine: 500, points: 6, label: "grave" };
  if (v >= BAND_4PTS[i]) return { fine: 400, points: 4, label: "grave" };
  if (v >= BAND_2PTS[i]) return { fine: 300, points: 2, label: "grave" };
  return { fine: 100, points: 0, label: "grave" };
}

/** LSV Annex II.10 — priority, STOP, give way and red lights. */
export const PRIORITY_POINTS = 4;
/** LSV art. 63.2 — novice licence credit. */
export const NOVICE_POINTS = 8;
