import type { HallLayout } from "./passageLayout";

// Every crossroads house sits strictly parallel or perpendicular to the N-S
// street (s = -37.2) and E-W street (d = 7.6), forming crisp continuous street
// walls with no arbitrary crooked angles.
export const WEST_STREET_HOUSES: Record<number, Partial<HallLayout>> = {
  // West street wall of the N-S street (facing straight east, frontage at s = -40.0)
  34: { s: -42.2, d: -16.6, width: 6.4, depth: 4.4, angle: -Math.PI / 2 },
  33: { s: -42.2, d: -9.6, width: 6.4, depth: 4.4, angle: -Math.PI / 2 },
  29: { s: -42.2, d: -2.8, width: 5.4, depth: 4.4, angle: -Math.PI / 2 },
  // East street wall of the N-S street (facing straight west, frontage at s = -34.2)
  31: { s: -32.2, d: -16.2, width: 6.0, depth: 4.0, angle: Math.PI / 2 },
  23: { s: -32.2, d: -9.4, width: 6.0, depth: 4.0, angle: Math.PI / 2 },
  7: { s: -32.2, d: -2.8, width: 5.4, depth: 4.0, angle: Math.PI / 2 },
  // South frontage of the E-W street (flush on d = 12.2, angle = 0 so joined wings project south/east)
  19: { s: -43.0, d: 12.2, width: 6.8, depth: 4.4, angle: 0 },
  30: { s: -50.6, d: 12.2, width: 6.6, depth: 4.4, angle: 0 },
  10: { s: -31.2, d: 12.2, width: 6.6, depth: 4.4, angle: 0 },
  // South continuation of the N-S street walls (facing inward onto s = -37.2)
  28: { s: -42.4, d: 19.2, width: 6.8, depth: 4.4, angle: -Math.PI / 2 },
  32: { s: -31.8, d: 19.2, width: 6.8, depth: 4.4, angle: Math.PI / 2 },
};

export function applyWestStreetLayout(halls: HallLayout[]) {
  for (const [index, placement] of Object.entries(WEST_STREET_HOUSES))
    Object.assign(halls[Number(index)], placement);
}
