import type { HallLayout } from "./passageLayout";

// Houses along the upper western river bend align strictly parallel to the
// curving riverbank (~1.17 rad / 67° NW-SE), facing across the riverside
// street rather than sitting rigidly vertical to the scroll frame.
const BANK_ANGLE = 1.17;
export const WEST_STREET_HOUSES: Record<number, Partial<HallLayout>> = {
  // West street wall (parallel to the river and facing ENE across the street)
  34: { s: -45.9, d: -15.7, width: 6.2, depth: 4.4, angle: BANK_ANGLE - Math.PI },
  33: { s: -43.1, d: -9.4, width: 6.2, depth: 4.4, angle: BANK_ANGLE - Math.PI },
  29: { s: -40.5, d: -2.8, width: 5.4, depth: 4.4, angle: BANK_ANGLE - Math.PI },
  // East street wall (backs hugging the curving west riverbank at uniform setback)
  31: { s: -35.2, d: -17.8, width: 6.0, depth: 4.0, angle: BANK_ANGLE },
  23: { s: -32.4, d: -11.5, width: 6.0, depth: 4.0, angle: BANK_ANGLE },
  7: { s: -29.8, d: -4.9, width: 5.8, depth: 4.0, angle: BANK_ANGLE },
  // South frontage of the E-W street (flush on d = 12.2, angle = 0)
  19: { s: -42.0, d: 12.2, width: 6.8, depth: 4.4, angle: 0 },
  30: { s: -49.8, d: 12.2, width: 6.6, depth: 4.4, angle: 0 },
  10: { s: -30.8, d: 12.2, width: 6.2, depth: 4.4, angle: 0 },
  // South foreground row flanking the crossroads exit (aligned horizontally)
  28: { s: -42.0, d: 18.8, width: 6.8, depth: 4.4, angle: 0 },
  32: { s: -30.8, d: 18.8, width: 6.4, depth: 4.4, angle: 0 },
};

export function applyWestStreetLayout(halls: HallLayout[]) {
  for (const [index, placement] of Object.entries(WEST_STREET_HOUSES))
    Object.assign(halls[Number(index)], placement);
}
