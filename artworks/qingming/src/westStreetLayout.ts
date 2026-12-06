import type { HallLayout } from "./passageLayout";

// The crossroads crop shows a curving NE-SW market street meeting an east-west
// lane beside the riverbend teahouse and well, framed by interlocking Song
// courtyard roofs at natural angles rather than a rigid barracks grid.
export const WEST_STREET_HOUSES: Record<number, Partial<HallLayout>> = {
  // Upper-west side of the diagonal NE street
  34: { s: -36.5, d: -13.5, width: 5.2, depth: 3.6, angle: -1.25 },
  33: { s: -37.2, d: -6.5, width: 5.6, depth: 3.6, angle: -1.10 },
  // Far-west open shop behind the great willow tree
  29: { s: -44.8, d: 3.8, width: 5.0, depth: 3.2, angle: 0.05 },
  // East side of the diagonal street, hugging the upper river bend and well
  31: { s: -29.6, d: -13.5, width: 4.4, depth: 3.0, angle: 1.38 },
  23: { s: -29.5, d: -7.2, width: 4.5, depth: 3.0, angle: 1.10 },
  7: { s: -31.0, d: 1.7, width: 4.2, depth: 2.5, angle: 0.92 },
  // SW diagonal foreground shops framing the covered ox-cart lane
  19: { s: -42.8, d: 13.1, width: 6.6, depth: 4.2, angle: -0.40 },
  30: { s: -50.0, d: 14.4, width: 6.0, depth: 4.0, angle: -0.35 },
  28: { s: -46.8, d: 20.1, width: 6.4, depth: 4.4, angle: -0.45 },
  // SE foreground interlocking courtyard roofs
  10: { s: -31.9, d: 13.5, width: 5.75, depth: 4.1, angle: -0.35 },
  32: { s: -33.0, d: 19.6, width: 7.0, depth: 4.4, angle: -0.15 },
};

export function applyWestStreetLayout(halls: HallLayout[]) {
  for (const [index, placement] of Object.entries(WEST_STREET_HOUSES))
    Object.assign(halls[Number(index)], placement);
}
