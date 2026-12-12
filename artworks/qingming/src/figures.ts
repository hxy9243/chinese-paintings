import * as THREE from "three";
import { buildCloseFace } from "./faceModels";
import { FIGURE_TYPES } from "./figureTypes";
import { paintMaterial, createDryInk } from "./paintMaterial";
import type { DetailLevel } from "../../../packages/scene-kit/lod";

// Proportions read from the market passage: an adult is about 6.5 heads tall.
// Geometry and garment seams are authored separately; smooth skin is not edged
// as a triangular wire cage. Each LOD retains the same articulation origins.
export const FIGURE_HEIGHT = 0.68;
const skin = paintMaterial(0xbfa17e),
  skinLight = paintMaterial(0xcab28c),
  hair = paintMaterial(0x302a26),
  cloth = paintMaterial(0xc6b992),
  blue = paintMaterial(0x485554),
  russet = paintMaterial(0x716053),
  sage = paintMaterial(0x65705c),
  shoe = paintMaterial(0x5b5548),
  bamboo = paintMaterial(0xa08a5c),
  basketMat = paintMaterial(0xb09b70);
// Dedicated dye uniforms keep sleeve and robe in the same family, without
// dyeing a scroll, shirt or porcelain cup that reuses the linen material.
const dyes = [0x485554, 0xc6b992, 0x716053, 0x65705c].map((c) => {
  const m = paintMaterial(c);
  m.userData.dyed = true;
  return m;
});
const cupGlaze = paintMaterial(0xe7eed8);
const seam = createDryInk(0.73);
const skinTones = [0xd69f77, 0xc78d66, 0xe7b890, 0xdeac82].map((c) =>
  paintMaterial(c),
);
type P = [number, number, number];
function solid(
  p: THREE.Object3D,
  g: THREE.BufferGeometry,
  m: THREE.Material,
  at: P = [0, 0, 0],
) {
  const o = new THREE.Mesh(g, m);
  o.position.set(...at);
  p.add(o);
  return o;
}
function oval(p: THREE.Object3D, at: P, size: P, m: THREE.Material, n: number) {
  const o = solid(
    p,
    new THREE.SphereGeometry(1, n, Math.max(3, Math.floor(n * 0.7))),
    m,
    at,
  );
  o.scale.set(...size);
  return o;
}
function stroke(
  p: THREE.Object3D,
  points: P[],
  radius: number,
  m: THREE.Material,
  n = 8,
) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((a) => new THREE.Vector3(...a)),
  );
  return solid(p, new THREE.TubeGeometry(curve, n, radius, 4, false), m);
}
function line(p: THREE.Object3D, points: P[]) {
  p.add(
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(
        points.map((a) => new THREE.Vector3(...a)),
      ),
      seam,
    ),
  );
}
function block(p: THREE.Object3D, size: P, at: P, m: THREE.Material) {
  return solid(p, new THREE.BoxGeometry(...size), m, at);
}
// Elliptic cloth sections with irregular vertical folds and a curved centreline.
function garment(
  p: THREE.Object3D,
  rings: number[][],
  n: number,
  m: THREE.Material,
  fold = 0.05,
) {
  const vertices: number[] = [],
    indices: number[] = [];
  rings.forEach(([y, rx, rz, forward = 0], j) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2,
        r =
          1 +
          fold * Math.sin(a * 7 + j * 0.24) +
          fold * 0.4 * Math.cos(a * 11 - j * 0.3);
      vertices.push(Math.cos(a) * rx * r, y, Math.sin(a) * rz * r + forward);
    }
  });
  for (let j = 0; j < rings.length - 1; j++)
    for (let i = 0; i < n; i++) {
      const a = j * n + i,
        b = j * n + ((i + 1) % n),
        c = a + n,
        d = b + n;
      indices.push(a, c, b, b, c, d);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return solid(p, geo, m);
}
// The shoulder cap is part of the sleeve. The last ring turns inside
// the cuff so the sleeve reads as hollow when the palm faces the viewer.
function sleeve(
  p: THREE.Group,
  from: P,
  to: P,
  r: number,
  detail: DetailLevel,
  m: THREE.Material,
  lower: boolean,
  work: boolean,
) {
  const a = new THREE.Vector3(...from),
    axis = new THREE.Vector3(...to).sub(a);
  const along = axis.clone().normalize();
  const u = new THREE.Vector3(0, 0, 1).cross(along);
  if (u.lengthSq() < 0.01) u.set(1, 0, 0);
  u.normalize();
  const v = along.clone().cross(u);
  const segments = detail === 2 ? 16 : detail === 1 ? 8 : 5;
  const cuff = work ? 0.67 : r > 0.037 ? 0.98 : 0.83;
  const rings = lower
    ? [
        [-0.17, 0.48],
        [0, 0.93],
        [0.22, 1],
        [0.47, 1.03],
        [0.68, cuff + 0.09],
        [0.77, cuff - 0.03],
        [0.94, cuff],
        [0.95, cuff * 0.85],
        [0.75, 0.32],
      ]
    : [
        [-0.21, 0.04],
        [-0.16, 0.5],
        [-0.08, 0.78],
        [0.12, 0.99],
        [0.38, 1.07],
        [0.66, 0.96],
        [0.82, 1],
        [1.01, 0.94],
        [1.18, 0.68],
        [1.25, 0.03],
      ];
  const rows =
    detail === 0
      ? lower
        ? [rings[1], rings[3], rings[6]]
        : [rings[0], rings[3], rings[7], rings[9]]
      : rings;
  const points: number[] = [],
    idx: number[] = [];
  const drop = new THREE.Vector3(0, -1, 0).addScaledVector(along, along.y);
  const at = (t: number, size: number, angle: number): P => {
    const fold =
      1 +
      0.053 * Math.cos(5 * angle + t * 1.4) +
      0.032 * Math.cos(3 * angle - t * 3);
    const normal = u
      .clone()
      .multiplyScalar(Math.cos(angle))
      .addScaledVector(v, Math.sin(angle));
    const sag =
      Math.max(0, normal.dot(drop)) * (work ? 0.19 : r > 0.037 ? 0.78 : 0.39);
    return a
      .clone()
      .addScaledVector(axis, t)
      .addScaledVector(normal, r * size * fold)
      .addScaledVector(drop, sag * r * size)
      .toArray() as P;
  };
  rows.forEach(([t, size], j) => {
    for (let i = 0; i < segments; i++) {
      points.push(...at(t, size, (i * 2 * Math.PI) / segments));
      if (!j) continue;
      const k = (j - 1) * segments + i,
        b = (j - 1) * segments + ((i + 1) % segments);
      idx.push(k, b, k + segments, b, b + segments, k + segments);
    }
  });
  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geom.setIndex(idx);
  geom.computeVertexNormals();
  solid(p, geom, m).name = lower ? "turned-cuff" : "draped-shoulder";
  if (detail === 2) {
    if (lower)
      line(
        p,
        Array.from({ length: segments + 1 }, (_, i) =>
          at(0.91, cuff + 0.02, (i * 2 * Math.PI) / segments),
        ),
      );
    for (const angle of [0.3, 2, 3.4, 5.1]) {
      line(p, [
        at(...(rows[2] as [number, number]), angle),
        at(...(rows[3] as [number, number]), angle + 0.17),
        at(...(rows[4] as [number, number]), angle + 0.26),
      ]);
    }
  }
}
export function buildFigure(
  parent: THREE.Object3D,
  variant: number,
  walking: boolean,
  detail: DetailLevel,
  batch: (g: THREE.Group) => void,
) {
  const profile = FIGURE_TYPES[variant % FIGURE_TYPES.length],
    n = detail === 2 ? 32 : detail === 1 ? 10 : 5;
  const g = new THREE.Group();
  g.userData.figureType = profile.name;
  g.scale.set(profile.width, profile.height, profile.width);
  parent.add(g);
  const skin = skinTones[variant % skinTones.length];
  const robe = dyes[variant % dyes.length];
  const woman = profile.name === "woman";
  const roundCollar =
    profile.name === "scholar" || profile.name === "attendant";
  const long = ["scholar", "woman", "elder", "attendant"].includes(
      profile.name,
    ),
    porter = profile.load === "baskets",
    elder = profile.name === "elder";
  const forward = porter
    ? 0.026
    : elder
      ? 0.039
      : profile.load === "bundle"
        ? 0.017
        : 0;
  const child = profile.name === "child",
    worker =
      porter || profile.name === "boatman" || profile.name === "craftsman";
  const hem = long
    ? woman
      ? 0.064
      : 0.078
    : child
      ? 0.198
      : worker
        ? 0.222
        : 0.165;
  const skirt = long ? 0.101 : worker ? 0.082 : 0.092;
  const allRings = [
    [hem, skirt, long ? 0.088 : 0.071, 0.005],
    [hem + 0.012, skirt * 0.99, long ? 0.085 : 0.069, 0.004],
    [0.26, 0.08, 0.062, 0],
    [0.306, 0.073, 0.056, 0.002],
    [0.34, 0.065, 0.049, 0.004],
    [0.356, 0.066, 0.051, 0.004],
    [0.377, 0.078, 0.058, forward * 0.18],
    [0.416, 0.08, 0.059, forward * 0.45],
    [0.47, 0.084, 0.054, forward * 0.86],
    [0.492, 0.076, 0.047, forward],
    [0.508, 0.052, 0.038, forward],
    [0.525, 0.025, 0.025, forward],
  ];
  const coatBody = garment(
    g,
    detail === 0
      ? [allRings[0], allRings[4], allRings[8], allRings[11]]
      : allRings,
    n,
    woman ? cloth : robe,
    detail === 2 ? 0.065 : 0.024,
  );
  if (detail > 0) {
    // Trace the overlap on the chest, including the forward lean under a pole.
    if (!woman && !roundCollar) {
      for (const side of [-1, 1]) {
        const edge: P[] = [
          [side * 0.021, 0.521, forward + 0.019],
          [side * 0.033, 0.499, forward + 0.039],
          [side * 0.024, 0.475, forward * 0.9 + 0.054],
          [0, 0.444, forward * 0.67 + 0.06],
        ];
        if (side === 1)
          edge.push(
            [-0.036, 0.405, forward * 0.38 + 0.053],
            [-0.056, 0.361, forward * 0.08 + 0.036],
          );
        stroke(g, edge, side === 1 ? 0.006 : 0.0045, cloth);
        line(
          g,
          edge.map(([x, y, z]) => [x + 0.004, y, z + 0.004] as P),
        );
      }
    } else if (roundCollar) {
      stroke(
        g,
        [
          [-0.026, 0.516, 0.021],
          [-0.025, 0.5, 0.043],
          [0, 0.492, 0.05],
          [0.025, 0.5, 0.043],
          [0.026, 0.516, 0.021],
        ],
        0.004,
        cloth,
      );
    }
    garment(
      g,
      [
        [0.333, 0.071, 0.055, 0.004],
        [0.342, 0.07, 0.054, 0.004],
        [0.357, 0.071, 0.055, 0.004],
      ],
      n,
      shoe,
      0.012,
    );
    stroke(
      g,
      [
        [0.022, 0.35, 0.058],
        [0.036, 0.319, 0.06],
        [0.023, 0.279, 0.067],
      ],
      0.004,
      cloth,
    );
    if (detail === 2) {
      for (const side of [-1, 1]) {
        line(g, [
          [side * 0.062, 0.452, forward * 0.72 + 0.04],
          [side * 0.046, 0.403, forward * 0.4 + 0.051],
          [side * 0.024, 0.382, forward * 0.2 + 0.06],
        ]);
        line(g, [
          [side * 0.067, 0.393, 0.039],
          [side * 0.055, 0.372, 0.041],
          [side * 0.032, 0.358, 0.054],
        ]);
      }
      // Follow actual vertices so fine ink stays tucked into the drapery
      // at every angle. Break the strokes at the hip and vary their lengths.
      const pos = coatBody.geometry.getAttribute("position");
      const trace = (j: number, i: number): P => {
        const ix = j * n + ((i + n) % n);
        return [pos.getX(ix) * 1.012, pos.getY(ix), pos.getZ(ix) * 1.012];
      };
      line(
        g,
        Array.from({ length: n + 1 }, (_, i) => trace(1, i)),
      );
      for (const i of [1, 4, 7, 11, 14, 19, 23, 26, 29]) {
        line(g, [trace(4, i), trace(3, i), trace(2, i + (i % 2))]);
        if (i % 3 !== 1) line(g, [trace(2, i + (i % 2)), trace(1, i + 1)]);
      }
      for (const i of [0, 2, 5, 10, 14, 18, 22, 25, 29]) {
        line(g, [trace(5, i), trace(6, i + 1), trace(7, i + 2)]);
      }
    }
  }
  if (woman && detail > 0) {
    const rings = [
      [0.131, 0.111, 0.077],
      [0.26, 0.089, 0.072],
      [0.34, 0.078, 0.062],
      [0.43, 0.094, 0.068],
      [0.478, 0.094, 0.062],
      [0.501, 0.069, 0.05],
      [0.519, 0.041, 0.042],
    ];
    const vertices: number[] = [],
      indices: number[] = [];
    const segments = detail === 2 ? 30 : 12;
    rings.forEach(([y, rx, rz], j) => {
      for (let i = 0; i <= segments; i++) {
        const a = Math.PI / 2 + 0.42 + (i / segments) * (Math.PI * 2 - 0.84);
        const fold = 1 + 0.025 * Math.sin(a * 9 + j * 0.2);
        vertices.push(
          Math.cos(a) * rx * fold,
          y,
          Math.sin(a) * rz * fold + 0.004,
        );
      }
    });
    for (let j = 0; j < rings.length - 1; j++)
      for (let i = 0; i < segments; i++) {
        const a = j * (segments + 1) + i,
          b = a + segments + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    const coat = new THREE.BufferGeometry();
    coat.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(vertices, 3),
    );
    coat.setIndex(indices);
    coat.computeVertexNormals();
    solid(g, coat, robe).name = "open-front-beizi";
    for (const side of [-1, 1]) {
      const lapel = rings.map(
        ([y, rx, rz]) =>
          [side * Math.sin(0.42) * rx, y, Math.cos(0.42) * rz + 0.006] as P,
      );
      stroke(g, lapel, 0.0035, cloth, detail === 2 ? 14 : 6);
      line(
        g,
        lapel.map(([x, y, z]) => [x + side * 0.004, y, z + 0.001] as P),
      );
    }
    if (detail === 2)
      for (let i = 0; i < 9; i++) {
        const x = (i - 4) * 0.009;
        line(g, [
          [x, 0.315, 0.057],
          [x * 1.1, 0.21, 0.058],
          [x * 1.6, 0.098, 0.059 - Math.abs(x) * 0.1],
        ]);
      }
  }
  solid(g, new THREE.CylinderGeometry(0.021, 0.024, 0.042, n), skin, [
    0,
    0.533,
    forward,
  ]);
  batch(g);
  const head = new THREE.Group();
  head.name = "head";
  head.position.set(0, 0.576, forward + 0.005);
  head.scale.setScalar(child ? 1.24 : woman ? 1.04 : 1.02);
  g.add(head);
  if (detail === 2) {
    buildCloseFace(head, variant, { skin, skinLight, hair, cloth });
  } else {
    oval(head, [0, 0.004, -0.003], [0.036, 0.047, 0.032], skin, n);
    if (detail > 0) {
      oval(head, [0, -0.025, 0.006], [0.024, 0.02, 0.023], skin, n);
      for (const side of [-1, 1])
        oval(
          head,
          [side * 0.036, -0.002, -0.001],
          [0.006, 0.012, 0.005],
          skin,
          n,
        );
      oval(head, [0, 0.029, -0.012], [0.0365, 0.027, 0.03], hair, n);
      oval(head, [0, -0.006, 0.031], [0.005, 0.011, 0.008], skinLight, n);
    }
  }
  if (detail === 1) {
    for (const side of [-1, 1]) {
      oval(head, [side * 0.014, 0.003, 0.027], [0.009, 0.0017, 0.002], hair, 5);
    }
  }
  if (profile.hat === "straw") {
    solid(
      head,
      new THREE.ConeGeometry(0.092, 0.035, detail === 2 ? 24 : n + 2),
      basketMat,
      [0, 0.057, 0],
    );
    if (detail > 0) {
      stroke(
        head,
        [
          [-0.033, 0.03, 0.002],
          [0, -0.047, 0.021],
          [0.033, 0.03, 0.002],
        ],
        0.0011,
        shoe,
      );
      for (let i = 0; i < (detail === 2 ? 20 : 8); i++) {
        const a = (i / (detail === 2 ? 20 : 8)) * Math.PI * 2;
        line(head, [
          [0, 0.075, 0],
          [Math.cos(a) * 0.088, 0.04, Math.sin(a) * 0.088],
        ]);
      }
    }
  } else if (profile.hat === "tall" || profile.hat === "soft") {
    garment(
      head,
      [
        [0.016, 0.038, 0.037, -0.003],
        [0.029, 0.041, 0.038, -0.004],
        [0.05, 0.04, 0.035, -0.008],
        [0.063, 0.034, 0.029, -0.014],
        [0.068, 0.023, 0.022, -0.018],
        [0.07, 0, 0, -0.021],
      ],
      n,
      hair,
      0,
    );
    if (detail > 0 && profile.hat === "tall")
      stroke(
        head,
        [
          [-0.105, 0.046, -0.006],
          [-0.04, 0.052, -0.006],
          [0.04, 0.052, -0.006],
          [0.105, 0.046, -0.006],
        ],
        0.005,
        hair,
      );
  } else if (profile.hat === "bun") {
    oval(head, [0, 0.036, -0.01], [0.038, 0.025, 0.04], hair, n);
    if (child)
      for (const side of [-1, 1])
        oval(
          head,
          [side * 0.029, 0.049, -0.012],
          [0.014, 0.013, 0.015],
          hair,
          n,
        );
    else oval(head, [0, 0.059, -0.021], [0.025, 0.023, 0.023], hair, n);
    if (detail > 0 && !child)
      stroke(
        head,
        [
          [-0.035, 0.056, -0.01],
          [0.035, 0.059, -0.01],
        ],
        0.0025,
        bamboo,
      );
  } else if (profile.hat === "wrap") {
    garment(
      head,
      [
        [0.017, 0.039, 0.038, -0.003],
        [0.027, 0.041, 0.04, -0.005],
        [0.036, 0.041, 0.039, -0.006],
        [0.041, 0.037, 0.037, -0.008],
        [0.052, 0.032, 0.032, -0.011],
        [0.058, 0.021, 0.026, -0.014],
        [0.063, 0.012, 0.014, -0.016],
        [0.065, 0, 0, -0.015],
      ],
      n,
      cloth,
      0.025,
    );
    if (detail === 2) {
      line(head, [
        [-0.035, 0.026, 0.016],
        [-0.019, 0.029, 0.032],
        [0, 0.034, 0.035],
        [0.021, 0.036, 0.028],
        [0.034, 0.04, 0.013],
      ]);
      line(head, [
        [-0.022, 0.046, 0.022],
        [0.002, 0.051, 0.023],
        [0.023, 0.056, 0.007],
      ]);
      oval(head, [0.017, 0.024, -0.044], [0.014, 0.012, 0.013], cloth, 12);
      stroke(
        head,
        [
          [0.013, 0.026, -0.044],
          [0.019, 0.005, -0.049],
          [0.007, -0.017, -0.041],
        ],
        0.006,
        cloth,
      );
    }
    if (detail > 0)
      stroke(
        head,
        [
          [0.024, 0.028, -0.026],
          [0.038, 0.0, -0.026],
          [0.027, -0.024, -0.028],
        ],
        0.006,
        cloth,
      );
  } else {
    garment(
      head,
      [
        [0.018, 0.038, 0.037, -0.003],
        [0.026, 0.04, 0.038, -0.006],
        [0.044, 0.039, 0.037, -0.008],
        [0.057, 0.03, 0.03, -0.01],
        [0.062, 0.017, 0.018, -0.013],
        [0.064, 0, 0, -0.014],
      ],
      n,
      hair,
      0.01,
    );
    if (detail === 2) {
      oval(head, [0, 0.031, -0.044], [0.015, 0.011, 0.009], hair, 12);
      for (const k of [-1, 1])
        stroke(
          head,
          [
            [0, 0.032, -0.044],
            [k * 0.014, 0.017, -0.046],
            [k * 0.02, -0.009, -0.041],
          ],
          0.004,
          hair,
        );
    }
    if (detail === 2)
      line(head, [
        [-0.036, 0.034, 0.008],
        [0, 0.034, 0.034],
        [0.036, 0.034, 0.008],
      ]);
  }
  batch(head);
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.name = side < 0 ? "left-arm" : "right-arm";
    arm.position.set(side * 0.072, 0.478, forward);
    g.add(arm);
    const holding = ["ledger", "scroll", "cup"].includes(profile.load),
      bend = holding ? 0.09 : porter ? 0.035 : 0.015;
    const grip = porter && side > 0;
    const staff = profile.load === "staff" && side > 0;
    const handle = profile.load === "basket" && side > 0;
    const elbow: P = grip
        ? [0.043, -0.06, 0.013]
        : [side * 0.027, -0.086, 0.014],
      wrist: P = staff
        ? [0.065, -0.064, 0.063 - forward]
        : handle
          ? [0.054, -0.11, 0.031]
          : grip
            ? [0.106, -0.005, -0.034]
            : [
                side *
                  (holding ? (profile.load === "cup" ? 0.018 : -0.014) : 0.04),
                holding ? -0.09 : -0.159,
                0.035 + bend,
              ];
    // Elliptic cross sections follow the limb. Extra cloth hangs on the
    // underside of a bent arm, particularly on formal, wide-sleeved robes.
    const generous = long && !elder;
    const breadth = generous ? 0.039 : worker ? 0.029 : 0.034;
    sleeve(arm, [0, 0, 0], elbow, breadth, detail, robe, false, worker);
    arm.rotation.z =
      staff || handle
        ? 0
        : porter
          ? side > 0
            ? 0
            : 0.16
          : side * (profile.name === "boatman" ? -0.16 : 0.035);
    batch(arm);
    const forearm = new THREE.Group();
    forearm.name = side < 0 ? "left-forearm" : "right-forearm";
    forearm.position.set(...elbow);
    arm.add(forearm);
    // Lower sleeve and hand keep their authored positions, now hinged at the elbow.
    const lower = new THREE.Group();
    lower.position.set(-elbow[0], -elbow[1], -elbow[2]);
    forearm.add(lower);
    sleeve(lower, elbow, wrist, breadth, detail, robe, true, worker);
    if (detail > 0) {
      const end: P = grip
        ? [wrist[0], wrist[1] + 0.013, wrist[2]]
        : [wrist[0], wrist[1] - 0.022, wrist[2] + 0.008];
      stroke(lower, [wrist, end], 0.01, skin, 3);
      oval(lower, end, [0.011, 0.017, 0.009], skin, n);
      if (detail === 2) {
        for (let j = 0; j < 4; j++)
          stroke(
            lower,
            [
              [end[0] + (j - 1.5) * 0.004, end[1] - 0.005, end[2]],
              [end[0] + (j - 1.5) * 0.004, end[1] - 0.018, end[2] + 0.004],
            ],
            0.0018,
            skin,
            3,
          );
        stroke(
          lower,
          [
            [end[0] + side * 0.008, end[1] + 0.006, end[2]],
            [end[0] + side * 0.016, end[1] - 0.003, end[2] + 0.005],
          ],
          0.0025,
          skin,
          3,
        );
      }
    }
    batch(forearm);
    if (detail > 0 && side > 0 && profile.load === "cup") {
      const cup = new THREE.Group();
      cup.name = "held-cup";
      cup.position.set(
        wrist[0] - elbow[0],
        wrist[1] - 0.022 - elbow[1] + 0.008,
        wrist[2] + 0.008 - elbow[2] + 0.012,
      );
      forearm.add(cup);
      solid(
        cup,
        new THREE.LatheGeometry(
          [
            [0.011, 0],
            [0.031, 0.023],
            [0.033, 0.032],
            [0.029, 0.032],
            [0.01, 0.009],
          ].map((v) => new THREE.Vector2(...v)),
          n,
        ),
        cupGlaze,
      );
      line(
        cup,
        Array.from(
          { length: 17 },
          (_, i) =>
            [
              Math.cos((i / 16) * Math.PI * 2) * 0.032,
              0.032,
              Math.sin((i / 16) * Math.PI * 2) * 0.032,
            ] as P,
        ),
      );
      batch(cup);
    }
    const leg = new THREE.Group();
    leg.name = side < 0 ? "left-leg" : "right-leg";
    leg.position.set(side * 0.039, 0.265, 0);
    g.add(leg);
    const shin = new THREE.Group();
    shin.name = side < 0 ? "left-shin" : "right-shin";
    shin.position.set(side * 0.004, -0.116, 0.006);
    const lowerLeg = new THREE.Group();
    lowerLeg.position.copy(shin.position).multiplyScalar(-1);
    shin.add(lowerLeg);
    const knee: P = [side * 0.004, -0.116, 0.006];
    const legMat = long ? robe : cloth;
    if (!long)
      garment(
        leg,
        [
          [-0.136, 0.027, 0.028, 0.006],
          [-0.111, 0.032, 0.035, 0.006],
          [-0.073, 0.036, 0.039, 0.004],
          [-0.021, 0.034, 0.04, 0],
          [0, 0.032, 0.033, 0],
        ],
        detail === 2 ? 16 : n,
        legMat,
        0.058,
      );
    batch(leg);
    leg.add(shin);
    if (detail === 0)
      stroke(
        lowerLeg,
        [knee, [0, -0.239, 0.012], [0, -0.246, 0.053]],
        0.019,
        shoe,
        4,
      );
    else {
      const sections = detail === 2 ? 16 : n;
      if (!long)
        garment(
          lowerLeg,
          [
            [-0.185, 0.023, 0.026, 0.003],
            [-0.177, 0.032, 0.033, 0.004],
            [-0.168, 0.029, 0.031, 0.005],
            [-0.156, 0.033, 0.034, 0.006],
            [-0.136, 0.029, 0.03, 0.006],
            [-0.113, 0.032, 0.035, 0.006],
            [-0.104, 0.025, 0.029, 0.006],
          ],
          sections,
          legMat,
          0.065,
        );
      garment(
        lowerLeg,
        [
          [-0.247, 0.016, 0.018, 0.004],
          [-0.22, 0.016, 0.02, 0.005],
          [-0.201, 0.019, 0.022, 0.004],
          [-0.176, 0.022, 0.025, 0.004],
          [-0.146, 0.022, 0.025, 0.004],
        ],
        sections,
        shoe,
        0.025,
      );
      garment(
        lowerLeg,
        [
          [-0.264, 0.02, 0.045, 0.021],
          [-0.259, 0.021, 0.046, 0.022],
          [-0.249, 0.02, 0.045, 0.022],
          [-0.242, 0.019, 0.037, 0.015],
          [-0.235, 0.016, 0.021, 0.005],
        ],
        sections,
        shoe,
        0.016,
      );
      if (detail === 2) {
        line(lowerLeg, [
          [-0.019, -0.249, 0.005],
          [0, -0.252, 0.063],
          [0.018, -0.249, 0.015],
        ]);
        if (!long)
          line(lowerLeg, [
            [0.016, -0.106, 0.02],
            [0.013, -0.145, 0.025],
            [0.014, -0.177, 0.019],
          ]);
      }
    }
    batch(shin);
  }
  if (
    detail > 0 ||
    profile.load === "baskets" ||
    profile.load === "bundle" ||
    profile.load === "staff"
  ) {
    const gear = new THREE.Group();
    g.add(gear);
    const basket = (x: number, y: number, z: number, r = 0.05, h = 0.085) => {
      garment(
        gear,
        [
          [y - h / 2, r * 0.76, r * 0.76, z],
          [y + h / 2, r, r, z],
        ],
        n,
        basketMat,
        0.015,
      ).position.x = x;
      for (let j = 0; j < (detail === 2 ? 6 : 2); j++) {
        const ring = solid(
          gear,
          new THREE.TorusGeometry(
            r * (0.8 + j * 0.035),
            0.002,
            3,
            detail === 2 ? 20 : 8,
          ),
          shoe,
          [x, y - h / 2 + (j * h) / (detail === 2 ? 5 : 1), z],
        );
        ring.rotation.x = Math.PI / 2;
      }
      if (detail === 2)
        for (let j = 0; j < 14; j++) {
          const a = (j / 14) * Math.PI * 2;
          line(gear, [
            [x + Math.cos(a) * r * 0.76, y - h / 2, z + Math.sin(a) * r * 0.76],
            [x + Math.cos(a) * r, y + h / 2, z + Math.sin(a) * r],
          ]);
        }
    };
    if (profile.load === "baskets") {
      stroke(
        gear,
        [
          [-0.25, 0.463, -0.008],
          [0, 0.5, -0.006],
          [0.25, 0.46, -0.008],
        ],
        0.007,
        bamboo,
      );
      for (const side of [-1, 1]) {
        for (const dz of [-0.026, 0.026])
          stroke(
            gear,
            [
              [side * 0.235, 0.46, 0],
              [side * 0.235, 0.21, dz],
            ],
            0.0025,
            shoe,
            3,
          );
        if (profile.name === "water-carrier") {
          solid(
            gear,
            new THREE.CylinderGeometry(0.065, 0.048, 0.12, n),
            bamboo,
            [side * 0.235, 0.18, 0],
          );
          for (const y of [0.135, 0.22])
            solid(gear, new THREE.TorusGeometry(0.058, 0.003, 3, n), shoe, [
              side * 0.235,
              y,
              0,
            ]).rotation.x = Math.PI / 2;
        } else {
          basket(side * 0.235, 0.18, 0, 0.073, 0.105);
          if (profile.name === "produce-porter")
            for (let j = 0; j < 4; j++)
              oval(
                gear,
                [
                  side * 0.235 + ((j % 2) - 0.5) * 0.047,
                  0.237,
                  Math.floor(j / 2) * 0.044 - 0.022,
                ],
                [0.028, 0.024, 0.027],
                sage,
                n,
              );
        }
      }
    } else if (profile.load === "basket") {
      basket(0.134, 0.254, 0.038, 0.05);
      stroke(
        gear,
        [
          [0.09, 0.29, 0.038],
          [0.126, 0.347, 0.038],
          [0.178, 0.29, 0.038],
        ],
        0.003,
        bamboo,
      );
    } else if (profile.load === "bundle") {
      oval(gear, [0, 0.367, -0.09], [0.078, 0.097, 0.05], cloth, n);
      stroke(
        gear,
        [
          [-0.05, 0.461, -0.08],
          [-0.056, 0.46, 0.036],
          [0.043, 0.317, 0.052],
        ],
        0.005,
        shoe,
      );
      if (detail === 2)
        for (const x of [-0.035, 0, 0.035])
          stroke(
            gear,
            [
              [x, 0.45, -0.095],
              [x, 0.37, -0.14],
              [x, 0.283, -0.095],
            ],
            0.0025,
            shoe,
          );
    } else if (profile.load === "staff")
      stroke(
        gear,
        [
          [0.14, 0.005, 0.07],
          [0.14, 0.408, 0.07],
          [0.128, 0.431, 0.07],
        ],
        0.005,
        bamboo,
      );
    else if (profile.load === "ledger" || profile.load === "scroll") {
      block(gear, [0.092, 0.012, 0.061], [0, 0.36, 0.14], cloth);
      if (profile.load === "scroll")
        for (const x of [-0.052, 0.052])
          solid(
            gear,
            new THREE.CylinderGeometry(0.012, 0.012, 0.071, n),
            cloth,
            [x, 0.36, 0.14],
          ).rotation.x = Math.PI / 2;
      else if (detail === 2)
        for (let j = 0; j < 4; j++)
          line(gear, [
            [-0.035, 0.367, 0.12 + j * 0.012],
            [0.025, 0.367, 0.12 + j * 0.012],
          ]);
    } else if (profile.load === "tools") {
      block(gear, [0.098, 0.057, 0.056], [0.115, 0.305, 0.01], bamboo);
      stroke(
        gear,
        [
          [0.13, 0.32, 0.01],
          [0.13, 0.41, 0.01],
        ],
        0.004,
        shoe,
      );
      block(gear, [0.044, 0.013, 0.018], [0.13, 0.405, 0.01], shoe);
    }
    batch(gear);
    if (profile.load === "staff" || profile.load === "basket") {
      // The prop follows the wrist through a turn, even in the preview mesh.
      const arm = g.getObjectByName("right-arm")!;
      const joint = arm.getObjectByName("right-forearm")!;
      gear.position.copy(arm.position).add(joint.position).negate();
      joint.add(gear);
    }
    if (profile.load === "baskets") {
      const suspension = new THREE.Group();
      suspension.name = "load-pivot";
      suspension.position.y = 0.49;
      suspension.add(gear);
      gear.position.y = -0.49;
      g.add(suspension);
    }
  }
  // Hip pivot lets the upper body bend without tilting or sliding planted feet.
  const upperParts = [...g.children].filter(
    (p) => p.name !== "left-leg" && p.name !== "right-leg",
  );
  const torso = new THREE.Group();
  torso.name = "torso";
  torso.position.y = 0.265;
  g.add(torso);
  for (const part of upperParts) {
    torso.add(part);
    part.position.y -= 0.265;
  }
  g.userData.walking = walking;
  return g;
}
