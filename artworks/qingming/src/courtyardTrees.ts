import type { Crown } from "./referenceTrees";

// Composed in small, staggered groups in the yards beyond the traced eaves.
// Coordinates are in scroll space. Leave gaps across the two street axes
// and let the outermost crowns run into the shared silk feather.
const plantings: [number, number, number, Crown][] = [
  // North bank west of the bridge.
  [-8.1, -20.2, 1.12, "elm"],
  [-5.6, -21.5, 0.74, "blossom"],
  [-2.1, -19.6, 1.34, "willow"],
  [-0.4, -23.4, 1.02, "elm"],
  [3.9, -20, 0.81, "elm"],
  [5.75, -22.2, 0.59, "blossom"],
  // Upstream workshops.
  [13.5, -21.7, 1.27, "elm"],
  [15.7, -19.45, 0.81, "blossom"],
  [19.6, -21.8, 1.09, "willow"],
  [23.2, -19.4, 0.72, "elm"],
  [28.7, -17.3, 1.35, "elm"],
  [31.7, -15.2, 0.93, "willow"],
  [33.4, -20.6, 1.17, "elm"],
  [35.9, -15.6, 0.72, "blossom"],
  // Outer curve of the western street.
  [-53.2, -19.8, 1.22, "elm"],
  [-50.4, -18.3, 0.84, "willow"],
  [-52.4, -8.2, 0.81, "blossom"],
  [-54.6, -4.2, 1.26, "elm"],
  [-51.9, 0, 0.63, "elm"],
  // Southern garden walls.
  [-53.6, 17, 0.86, "blossom"],
  [-50.3, 18.7, 1.06, "elm"],
  [-47.4, 16.8, 0.68, "willow"],
  [-44.5, 23.6, 1.03, "elm"],
  [-40.8, 24.6, 0.69, "elm"],
  [-32.8, 23.5, 0.86, "elm"],
  [-28.4, 24.9, 1.2, "willow"],
  [-24.4, 20.4, 0.82, "elm"],
  [-22.5, 22.7, 0.65, "blossom"],
  [-15.4, 21.7, 1.02, "elm"],
  [-12.9, 24.4, 0.69, "elm"],
  [-6.3, 21.3, 0.88, "willow"],
  [-4.7, 18.9, 0.64, "blossom"],
  [2.9, 22.6, 0.81, "elm"],
  // East of Bridge Avenue.
  [15.2, 24.2, 0.93, "elm"],
  [20.9, 19.3, 0.75, "willow"],
  [23.6, 21.1, 0.96, "elm"],
  [26.3, 22.9, 0.65, "blossom"],
  [31.7, 19.2, 1, "elm"],
  [34.7, 18.2, 0.82, "willow"],
];

export const COURTYARD_TREES = plantings.map(([s, d, size, crown]) => ({
  s,
  d,
  size,
  crown,
  form: size < 0.86 ? ("sapling" as const) : ("pollard" as const),
  id: `garden-${s}-${d}`,
}));
