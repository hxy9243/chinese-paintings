import * as THREE from "three";
import { buildReferenceHouse, varyHouseWash } from "./crossroadsArchitecture";
import { buildReferenceCoveredCart } from "./referenceStreetObjects";
import { buildScrollTree } from "./referenceTrees";
import { paintMaterial, createDryInk } from "./paintMaterial";
import { GROUND_Y } from "./passageLayout";
import { shelterInk } from "./livingActions";
import { REFERENCE_AZIMUTH } from "./scrollLayout";

// Registration on the 16000-pixel original: gate x≈2940, moat x≈3600,
// cart junction x≈4390 and existing crossroads x≈5660. Height and hidden
// elevations are interpreted. Keep the street level through the open portal.
export const GATE = {
  s: -89,
  d: 7.8,
  clearWidth: 4.4,
  clearHeight: 3.85,
  moat: -76,
};
const clay = paintMaterial(0xaa916f),
  ash = paintMaterial(0x8f8169),
  rim = paintMaterial(0xc0ac89),
  red = paintMaterial(0x91543d),
  oak = paintMaterial(0x73563c),
  soot = paintMaterial(0x473f34),
  rail = paintMaterial(0xac7952),
  plank = paintMaterial(0x9c845e),
  line = createDryInk(0.36);

type V = [number, number, number];
function block(
  g: THREE.Group,
  m: THREE.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  g.add(b);
  return b;
}
function rod(g: THREE.Group, a: V, b: V, r: number, m = rail) {
  const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r, v.length(), 6),
    m,
  );
  mesh.position.set(...a).addScaledVector(v, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
  g.add(mesh);
}
function ruled(g: THREE.Group, strokes: V[]) {
  const geo = new THREE.BufferGeometry().setAttribute(
    "position",
    new THREE.Float32BufferAttribute(strokes.flat(), 3),
  );
  g.add(new THREE.LineSegments(geo, line));
}
// Battered outer faces, vertical door jambs. Each course recedes inwards.
function course(
  g: THREE.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  m: THREE.Material,
) {
  const mesh = block(g, m, x, y + h / 2, z, w, h, d);
  const p = mesh.geometry.getAttribute("position");
  for (let i = 0; i < p.count; i++)
    p.setX(i, p.getX(i) * (1 - (2 * (p.getY(i) + h / 2) * 0.19) / w));
  mesh.geometry.computeVertexNormals();
}
export function buildGateTower() {
  const g = new THREE.Group();
  g.name = "western-city-gate";
  const hatch: V[] = [],
    j = GATE.clearWidth / 2,
    top = 5.28;
  for (const side of [-1, 1]) {
    // Broad wings continue out of the frame; the projecting piers carry the hall.
    course(g, 0, 0, side * (j + 2.4), 9.6, top, 4.8, clay);
    course(g, 0, 0, side * 19, 6.45, 3.58, 24, ash);
    block(g, rim, 0, 3.63, side * 19, 5.38, 0.15, 24);
    for (const edge of [-1, 1]) {
      block(g, clay, edge * 2.38, 3.96, side * 19, 0.35, 0.62, 24);
      block(g, rim, edge * 2.38, 4.3, side * 19, 0.41, 0.08, 24);
      for (let i = 0; i < 25; i++) {
        const z = side * (7.43 + i * 0.94);
        block(g, clay, edge * 2.38, 4.5, z, 0.34, 0.38, 0.57);
        block(g, rim, edge * 2.38, 4.72, z, 0.39, 0.07, 0.64);
      }
      for (let k = 1; k < 31; k++) {
        const y = k * 0.17,
          x = edge * (4.81 - y * 0.19);
        hatch.push([x, y, side * j], [x, y, side * 7]);
        for (let l = 0; l < 9; l++) {
          const z = side * (j + 0.24 + 0.52 * l + 0.23 * (k % 2));
          if (Math.sin(l * 11 + k * 5) > -0.21)
            hatch.push([x, y, z], [x - edge * 0.032, y + 0.17, z]);
        }
      }
    }
    // Open leaves folded back against the jambs, with bronze studs and hinges.
    block(g, soot, 0, 1.92, side * (j - 0.025), 8.06, 3.84, 0.056);
    for (let k = 0; k < 15; k++) {
      const x = 3.78 - k * 0.245;
      block(
        g,
        k % 3 === 1 ? oak : red,
        x,
        1.86,
        side * (j - 0.08),
        0.234,
        3.71,
        0.08,
      );
      for (let l = 0; l < 6; l++)
        block(
          g,
          rail,
          x,
          0.39 + l * 0.55,
          side * (j - 0.145),
          0.048,
          0.048,
          0.055,
        );
    }
    for (let k = 0; k < 9; k++)
      block(g, oak, k - 4, 1.91, side * (j - 0.16), 0.13, 3.82, 0.15);
  }
  course(
    g,
    0,
    GATE.clearHeight,
    0,
    9.6 - 2 * 0.19 * GATE.clearHeight,
    top - GATE.clearHeight,
    GATE.clearWidth,
    clay,
  );
  for (let i = -4; i <= 4; i++) block(g, soot, i, 3.8, 0, 0.19, 0.22, 4.46);
  for (const side of [-1, 1]) {
    block(g, oak, side * 4.12, 3.89, 0, 0.24, 0.28, 5.18);
    block(g, rim, side * 4.03, 4.13, 0, 0.23, 0.16, 5.65);
    for (let i = -6; i <= 6; i++)
      block(g, rail, side * 4.03, 4.35, i * 0.39, 0.16, 0.24, 0.16);
    block(g, soot, side * 3.98, 4.56, 0, 0.19, 0.25, 1.52);
    for (const edge of [-1, 1]) {
      const z = edge * (j + 0.07);
      rod(g, [side * 4.79, 0, z], [side * 4.05, 3.9, z], 0.098, rim);
    }
  }
  ruled(g, hatch);
  // The great hall is raised above the parapet on a timber veranda.
  block(g, ash, 0, 5.34, 0, 7.85, 0.14, 14.24);
  block(g, rim, 0, 5.48, 0, 8.04, 0.15, 14.36);
  block(g, oak, 0, 5.7, 0, 6.4, 0.31, 10.3);
  const hall = buildReferenceHouse(9.55, 5.34, 2.29, "dwelling", true);
  hall.rotation.y = Math.PI / 2;
  hall.position.y = 5.86;
  g.add(hall);
  for (const sign of [-1, 1]) {
    for (let i = 0; i <= 16; i++) {
      const z = (i - 8) * 0.815;
      block(g, red, sign * 3.76, 5.92, z, 0.1, 0.8, 0.1);
      block(g, rim, sign * 3.76, 6.34, z, 0.15, 0.1, 0.15);
    }
    for (const h of [5.76, 6.14])
      block(g, rail, sign * 3.76, h, 0, 0.09, 0.085, 13.2);
    for (let i = -4; i <= 4; i++) {
      const z = i * 1.18,
        x = sign * 2.8;
      block(g, red, x, 6.96, z, 0.16, 2.21, 0.16);
      for (let k = 0; k < 3; k++)
        block(
          g,
          k === 1 ? rail : oak,
          x,
          7.79 + k * 0.105,
          z,
          0.25 + 0.11 * k,
          0.1,
          0.34 + 0.17 * k,
        );
      if (i === 4) continue;
      block(g, soot, x, 6.98, z + 0.59, 0.06, 1.34, 1.02);
      for (let k = 1; k <= 8; k++)
        block(
          g,
          rail,
          x + sign * 0.05,
          6.98,
          z + k * 0.131,
          0.055,
          1.32,
          0.031,
        );
      for (const y of [6.35, 6.68, 7.34, 7.61])
        block(g, rail, x + sign * 0.05, y, z + 0.59, 0.06, 0.043, 1.07);
    }
    // Side gallery facing down the ramp, framed screens around an open doorway.
    const facade = sign * 4.85;
    for (let k = -2; k <= 2; k++) {
      const x = k * 1.06;
      block(g, red, x - 0.53, 6.96, facade, 0.116, 2.18, 0.13);
      block(
        g,
        soot,
        x,
        k === 0 ? 6.73 : 7.01,
        facade,
        0.91,
        k === 0 ? 1.86 : 1.24,
        0.087,
      );
      if (k !== 0) {
        for (let i = -3; i <= 3; i++)
          block(
            g,
            rail,
            x + i * 0.115,
            7.01,
            facade + 0.061 * sign,
            0.034,
            1.22,
            0.041,
          );
        for (const y of [6.48, 6.85, 7.5])
          block(g, rail, x, y, facade + 0.064 * sign, 0.96, 0.043, 0.053);
      }
    }
    for (const y of [6.12, 7.76, 7.98])
      block(g, oak, 0, y, facade + 0.05 * sign, 5.5, 0.1, 0.11);
    block(g, red, 2.65, 6.96, facade, 0.116, 2.18, 0.13);
    for (const x of [-2.58, 2.58]) {
      rod(
        g,
        [x, 7.54, facade],
        [x * 1.1, 8.08, facade + sign * 0.28],
        0.053,
        red,
      );
    }
    for (let k = 0; k < 14; k++) {
      const z = sign * (7.01 + k * 0.23);
      block(
        g,
        clay,
        0,
        3.7 + k * 0.066,
        sign * (10.13 - k * 0.23),
        2.12,
        0.13 + k * 0.132,
        0.24,
      );
      if (k % 3 === 0)
        for (const x of [-1, 1])
          block(g, oak, x, 5.88 - k * 0.135, z, 0.08, 0.74, 0.08);
    }
    for (const x of [-1, 1])
      rod(g, [x, 6.22, sign * 7], [x, 4.34, sign * 10.2], 0.052, rail);
    for (const x of [-1, 1])
      block(g, red, x * 2, 5.89, sign * 6.91, 2, 0.63, 0.16);
  }
  return g;
}

export function gateDistrict(batch: (group: THREE.Group) => void, carts: ReturnType<typeof buildReferenceCoveredCart>[]) {
  const root = new THREE.Group();
  root.name = "western-gate-approach";
  root.rotation.y = REFERENCE_AZIMUTH;
  root.position.y = GROUND_Y;
  const tower = buildGateTower();
  tower.position.set(GATE.s, 0, GATE.d);
  batch(tower);
  root.add(tower);
  const hamlet = new THREE.Group();
  hamlet.name = "gate-market";
  const houses = [
    [-56.8, 12.6, 6, 4.6, 1.45, 0.02],
    [-63, 13.8, 5.4, 5.2, 1.54, -0.19],
    [-67.5, 17.5, 4.1, 3.7, 1.33, 0.13],
    [-59.1, 19.3, 7.5, 4.4, 1.34, -0.05],
    [-54, -13.1, 5.1, 4, 1.4, 0.28],
    [-60.8, -13.9, 6.8, 4.7, 1.65, 0.14],
    [-67.6, -16, 5.8, 4, 1.4, -0.17],
    [-69.4, -0.1, 4.6, 3.9, 1.3, -0.14],
    [-66.4, -6, 4.1, 3.8, 1.56, 0.43],
    [-56.9, -5.1, 4.6, 3, 1.37, 0.12],
    [-49.1, 2.2, 4.6, 3, 1.44, -0.08],
  ];
  houses.forEach(([s, d, w, l, h, a], i) => {
    const house = buildReferenceHouse(
      w,
      l,
      h,
      i % 3 === 0 ? "dwelling" : "shop",
      i % 3 === 1,
    );
    varyHouseWash(house, s, d);
    house.position.set(s, 0, d);
    house.rotation.y = a + (d > 8 ? Math.PI : 0);
    hamlet.add(house);
  });
  for (const [x, z, a] of [
    [-69.3, 9.44, 0.02],
    [-63.5, 5.75, 2.93],
    [-59.2, 1.8, 1.3],
    [-82.2, 6.2, 3.16],
  ]) {
    const wagon = buildReferenceCoveredCart(Math.floor(-x), batch);
    wagon.position.set(x, 0, z);
    wagon.rotation.y = a;
    wagon.scale.setScalar(0.89);
    root.add(wagon);
    carts.push(wagon);
  }
  for (const [x, z] of [
    [-68.3, 3.8],
    [-64.9, 2.2],
    [-54.4, 4.1],
  ]) {
    rod(hamlet, [x, 0, z], [x, 1.75, z], 0.037, oak);
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.03, 0.39, 14),
      x === -68.3 ? rail : rim,
    );
    canopy.position.set(x, 1.58, z);
    hamlet.add(canopy);
    for (let i = 0; i < 14; i++) {
      const a = (i * Math.PI) / 7;
      rod(
        hamlet,
        [x, 1.78, z],
        [x + 1.025 * Math.sin(a), 1.4, z + 1.025 * Math.cos(a)],
        0.013,
        oak,
      );
    }
    block(hamlet, oak, x, 0.34, z + 0.4, 1.32, 0.08, 0.42);
    for (const k of [-1, 1])
      block(hamlet, oak, x + k * 0.54, 0.16, z + 0.4, 0.08, 0.32, 0.34);
    for (let i = 0; i < 5; i++)
      block(
        hamlet,
        i % 2 ? clay : rim,
        x + i * 0.2 - 0.4,
        0.44,
        z + 0.4,
        0.17,
        0.12,
        0.27,
      );
  }
  batch(hamlet);
  root.add(hamlet);
  const shadows = new THREE.Group();
  shadows.rotation.y = -REFERENCE_AZIMUTH;
  shadows.position.y = -GROUND_Y;
  shelterInk(shadows, [
    ...houses.map(([s, d, width, depth, , angle]) => ({
      s,
      d,
      width,
      depth,
      angle: -angle,
      round: false,
    })),
    { s: GATE.s, d: GATE.d, width: 11, depth: 16, angle: 0, round: false },
    ...[-69.3, -63.5, -59.2, -82.2].map((s, i) => ({
      s,
      d: [9.44, 5.75, 1.8, 6.2][i],
      width: 2.95,
      depth: 1.16,
      angle: i === 2 ? 1.3 : 0,
      round: true,
    })),
  ]);
  root.add(shadows);
  const grove = new THREE.Group();
  grove.name = "moat-willows";
  for (const [i, [x, z, size]] of [
    [-82, -1, 1.26],
    [-80, 3, 1.02],
    [-83, 15, 1.44],
    [-80, 20, 1.33],
    [-71, 15, 1.37],
    [-72, 12, 0.74],
    [-72, -6, 1.27],
    [-71, -12, 1.26],
    [-69, -21, 1.58],
    [-64, -20, 1.18],
    [-58, -20, 1.3],
    [-61, -4, 1.24],
    [-55, 1, 1.36],
    [-52, 3.25, 1.16],
    [-57, 3.1, 0.65],
    [-66, 18, 0.88],
    [-64, 21, 1.1],
    [-55, 21, 1.27],
    [-81, -15, 1.3],
    [-80, -10, 1.21],
    [-82, -21, 1.64],
    [-95, 15, 1.36],
    [-94, -3, 1.18],
    [-95, -11, 1.11],
    [-71, 22, 1.13],
    [-70, 4, 0.72],
  ].entries()) {
    const tree = buildScrollTree(
      i % 3 ? "pollard" : "spreading",
      i + 324,
      1,
      false,
      true,
      i % 4 ? "elm" : "willow",
    );
    tree.position.set(x, 0, z);
    tree.scale.setScalar(size);
    tree.rotation.y = i * 2.23;
    grove.add(tree);
  }
  batch(grove);
  root.add(grove);
  const reed = paintMaterial(0x7d8053);
  const crossing = new THREE.Group();
  crossing.name = "moat-crossing";
  crossing.position.set(GATE.moat, 0, GATE.d);
  for (const side of [-1, 1]) {
    block(crossing, ash, side * 3.22, -0.31, -GATE.d, 0.22, 0.67, 59);
    for (let k = -38; k <= 20; k++)
      block(
        crossing,
        k % 3 ? clay : ash,
        side * 3.15,
        -0.17,
        k,
        0.24,
        0.39,
        0.99,
      );
    // Tufts rooted at low water and broken stones soften the engineered cut.
    for (let k = 0; k < 40; k++) {
      const z = -31 + k * 1.13 + Math.cos(k * 3.14) * 0.32;
      if (Math.abs(z) < 2.1 || Math.sin(k * 1.17 + side) < -0.42) continue;
      const x = side * (2.94 + 0.1 * Math.cos(k * 7));
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1, 0),
        k % 3 ? ash : rim,
      );
      rock.position.set(x, -0.435, z);
      rock.scale.set(0.23, 0.12, 0.37 + 0.13 * Math.sin(k));
      crossing.add(rock);
      for (let t = 0; t < 9; t++) {
        const lean = Math.cos(t * 5.3 + k) * 0.14;
        rod(
          crossing,
          [x, -0.39, z],
          [
            x + lean,
            -0.29 + 0.28 * Math.abs(Math.sin(t + k)),
            z + 0.23 * Math.sin(t),
          ],
          0.012,
          reed,
        );
      }
    }
    block(crossing, oak, 0, -0.19, side * 1.5, 6.5, 0.25, 0.21);
    for (const x of [-2.3, 0, 2.3]) {
      block(crossing, oak, x, -0.36, side * 1.52, 0.17, 0.7, 0.18);
      rod(
        crossing,
        [x, -0.42, side * 1.52],
        [x + 0.59, -0.1, side * 1.52],
        0.055,
        oak,
      );
    }
    for (let j = -6; j <= 6; j++)
      block(crossing, oak, j * 0.54, 0.26, side * 1.69, 0.079, 0.57, 0.088);
    for (const h of [0.22, 0.45])
      block(crossing, plank, 0, h, side * 1.69, 6.62, 0.065, 0.069);
  }
  for (let j = -19; j <= 19; j++)
    block(
      crossing,
      j % 3 ? plank : clay,
      j * 0.17,
      -0.045,
      0,
      0.165,
      0.104,
      3.52,
    );
  batch(crossing);
  root.add(crossing);
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(6.53, 60, 32, 180),
    paintMaterial(0xcfbd8e, true, false, true),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(GATE.moat, -GROUND_Y, 0);
  water.renderOrder = -3;
  root.add(water);
  return root;
}
