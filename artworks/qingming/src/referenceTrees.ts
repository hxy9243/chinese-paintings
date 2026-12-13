import * as THREE from "three";
import { paintMaterial, createDryInk } from "./paintMaterial";
import type { DetailLevel } from "../../../packages/scene-kit/lod";
import type { TreeForm } from "./referenceAssets";

// Follow the supplied painting's knotted trunks and fine, upward sweeping fans.
// Individual pointed marks and branching sprays stay three dimensional; no
// billboard or opaque foliage ball substitutes for the drawn crown.
const bark = paintMaterial(0x625541, false, false, false, "bark"),
  knotBark = paintMaterial(0x594b39, false, false, false, "bark");
export type Crown = "fan" | "elm" | "willow" | "blossom";
const leaves = paintMaterial(0x626047, false, false, false, "leaf");
const twigInk = createDryInk(0.62, true),
  scarInk = createDryInk(0.75, true);
type V = THREE.Vector3;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export function buildScrollTree(
  form: TreeForm,
  seed: number,
  detail: DetailLevel = 2,
  landmark = false,
  budding = false,
  crown: Crown = "fan",
) {
  const root = new THREE.Group();
  root.name = landmark ? "great-pollarded-riverbank-tree" : "reference-deciduous-tree";
  const old = form === "spreading" || form === "pollard",
    young = form === "sapling";
  const garden = crown !== "fan",
    hanging = crown === "willow";
  const radius = landmark ? 0.235 : old ? 0.156 : 0.079;
  const height = landmark ? 2.25 : old ? 1.95 : 1.7;
  const wood: number[] = [],
    twigs: number[] = [],
    scars: number[] = [],
    foliage: number[] = [],
    tones: number[] = [];
  const hash = (n: number) => {
    const f = Math.sin(n * 78.233 + seed * 12.37) * 43758.5453;
    return f - Math.floor(f);
  };
  const triangle = (out: number[], a: V, b: V, c: V) =>
    out.push(...a.toArray(), ...b.toArray(), ...c.toArray());
  const line = (out: number[], a: V, b: V) => out.push(...a.toArray(), ...b.toArray());
  const frame = (tangent: V) => {
    const reference = Math.abs(tangent.z) > 0.95 ? V(0, 1, 0) : V(0, 0, 1);
    const n = reference.cross(tangent).normalize();
    return [n, tangent.clone().cross(n).normalize()];
  };
  function branch(points: V[], r: number, end = 0.08) {
    const curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
    const steps = r > 0.06 ? (detail === 0 ? 9 : 15) : r > 0.015 ? 7 : 5;
    const sides = r > 0.06 ? (detail === 0 ? 7 : 10) : 5;
    if (r >= 0.007) {
      let previous: V[] = [];
      for (let j = 0; j <= steps; j++) {
        const t = j / steps,
          p = curve.getPoint(t),
          [n, b] = frame(curve.getTangent(t));
        const rr = r * (end + (1 - end) * Math.pow(1 - t, 0.82));
        const ring = Array.from({ length: sides }, (_, i) => {
          const a = (i * Math.PI * 2) / sides;
          // Longitudinal irregularity produces old bark, without giant plates.
          const k = 1 + 0.13 * Math.sin(i * 2.7 + seed) + 0.065 * Math.sin(t * 17 + i * 1.9);
          return p
            .clone()
            .addScaledVector(n, Math.cos(a) * rr * k)
            .addScaledVector(b, Math.sin(a) * rr * k);
        });
        if (j)
          for (let i = 0; i < sides; i++) {
            const next = (i + 1) % sides;
            triangle(wood, previous[i], ring[i], ring[next]);
            triangle(wood, previous[i], ring[next], previous[next]);
          }
        previous = ring;
      }
    }
    if (r < 0.022)
      for (let j = 0; j < steps; j++) line(twigs, curve.getPoint(j / steps), curve.getPoint((j + 1) / steps));
    if (r > 0.035) {
      const furrows = detail === 0 ? 5 : detail === 1 ? 8 : 12;
      for (let k = 0; k < furrows; k++)
        for (let j = 0; j < 18; j++) {
          if ((j + k * 3) % 7 === 0) continue;
          const endpoints = [j / 18, (j + 0.8) / 18].map((t) => {
            const p = curve.getPoint(t),
              [n, b] = frame(curve.getTangent(t));
            const a = k * 2.399 + Math.sin(t * 21 + k) * 0.12;
            const rr = r * (end + (1 - end) * Math.pow(1 - t, 0.82)) * 1.095;
            return p.addScaledVector(n, Math.cos(a) * rr).addScaledVector(b, Math.sin(a) * rr);
          });
          line(scars, endpoints[0], endpoints[1]);
        }
    }
    return curve;
  }
  const lean = (hash(3) - 0.5) * (young ? 0.46 : 0.81);
  const sweep = (hash(7) - 0.5) * 0.68;
  const trunk = branch(
    [
      V(0, 0, 0),
      V(-radius * 0.2, height * 0.14, 0.025),
      V(-radius * 0.7, height * 0.31, -0.025),
      V(radius * 0.18 + lean * 0.3, height * 0.47, 0.04 + sweep * 0.42),
      V(-radius * 0.21 + lean * 0.6, height * 0.64, -0.03 + sweep * 0.71),
      V(lean + 0.09, height * 0.83, 0.02 + sweep * 0.9),
      V(lean - 0.06, height, sweep),
    ],
    radius,
    old ? 0.26 : 0.09,
  );
  if (old) {
    for (let j = 0; j < 5; j++) {
      const a = j * 2.399 + seed;
      branch(
        [
          V(0, 0.25, 0),
          V(Math.cos(a) * radius * 0.7, 0.1, Math.sin(a) * radius * 0.7),
          V(Math.cos(a) * radius * 1.45, 0.008, Math.sin(a) * radius * 1.45),
        ],
        radius * 0.3,
        0.025,
      );
    }
    // Small burls sit within the trunk silhouette, with short curved scar rings.
    for (let j = 0; j < (detail === 0 ? 6 : 15); j++) {
      const t = 0.12 + hash(j + 19) * 0.72,
        c = trunk.getPoint(t),
        tangent = trunk.getTangent(t),
        [n, b] = frame(tangent);
      const a = j * 2.399 + seed,
        r = radius * (0.26 + 0.74 * Math.pow(1 - t, 0.82));
      const normal = n.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a));
      const knot = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), j % 4 === 0 ? knotBark : bark);
      knot.position.copy(c).addScaledVector(normal, r * 0.89);
      knot.scale.set(0.024 + hash(j + 2) * 0.024, 0.047 + hash(j + 4) * 0.04, 0.018 + hash(j + 7) * 0.018);
      knot.quaternion.setFromUnitVectors(V(0, 0, 1), normal);
      knot.name = "small-aged-trunk-burl";
      root.add(knot);
      if (detail > 0)
        for (let q = 0; q < 10; q++) {
          const ringPoint = (angle: number) =>
            knot.position
              .clone()
              .addScaledVector(n, Math.cos(angle) * 0.035)
              .addScaledVector(tangent, Math.sin(angle) * 0.072)
              .addScaledVector(normal, 0.012);
          line(scars, ringPoint(q * 0.52), ringPoint((q + 1) * 0.52));
        }
    }
  }
  // Leaf pigment varies by tree, bough and exposure. Each brush mark has
  // a dark heel and a thin luminous tip. Wind weights start at the petiole.
  const warmth = hash(125) * 0.29 - 0.135;
  function stroke(c: V, end: V, lateral: V, tone: number, flower: number) {
    const mid = c.clone().lerp(end, 0.43);
    mid.y += lateral.length() * 0.36;
    const left = mid.clone().add(lateral),
      right = mid.clone().addScaledVector(lateral, -0.75);
    triangle(foliage, c, left, end);
    triangle(foliage, c, end, right);
    tones.push(
      tone - 0.26,
      flower,
      0,
      tone,
      flower,
      0.46,
      tone + 0.19,
      flower,
      1,
      tone - 0.26,
      flower,
      0,
      tone + 0.19,
      flower,
      1,
      tone - 0.08,
      flower,
      0.42,
    );
    leafCount++;
  }
  const heads = young ? 4 : old ? 7 : 5;
  let shootCount = 0,
    leafCount = 0;
  for (let j = 0; j < heads; j++) {
    const t = 0.27 + (j / (heads - 1)) * 0.56,
      base = trunk.getPoint(t),
      a = j * 2.399 + seed * 0.18;
    const reach = (old ? 1.28 : 0.77) * (1 - 0.56 * t) * (0.69 + hash(120 + j) * 0.72);
    const side = j % 2 ? 1 : -1;
    const head = V(
      Math.cos(a) * reach + lean * (t + 0.35),
      height * (0.58 + (j / (heads - 1)) * 0.53) + (hash(192 + j) - 0.5) * 0.42 + (hanging ? 0.32 : 0),
      Math.sin(a) * reach * 0.89 + sweep * t,
    );
    if (j === heads - 1) head.copy(trunk.getPoint(1)).add(V(lean * 0.67, 0.22, sweep * 0.62));
    const elbow = base.clone().lerp(head, 0.43);
    elbow.y -= old ? 0.05 + hash(j) * 0.16 : 0.015;
    elbow.x += side * 0.11;
    elbow.z += 0.23 * (hash(42 + j) - 0.5);
    branch(
      [base, elbow, head.clone().add(V(-side * 0.09, -0.11, 0.035)), head],
      radius * (old ? 0.49 : 0.44) * (1 - t * 0.38),
      0.23,
    );
    if (old) {
      // The pollarded head swells gently instead of ending in a spike.
      const knob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.052, 1), bark);
      knob.position.copy(head);
      knob.scale.set(1.25, 0.9, 0.9);
      knob.name = "pollard-head";
      root.add(knob);
    }
    // Keep the sweeping ink fans legible between clusters of fresh growth.
    const rays = hanging ? 0 : garden ? 4 : 9;
    for (let ray = 0; ray < rays; ray++) {
      const u = ray / (rays - 1),
        direction = a + (u - 0.5) * 2.28;
      const spread = 0.4 + Math.sin(Math.PI * u) * 0.54 + hash(j * 173 + ray) * 0.24;
      const rise =
        (garden ? 0.34 : 0.52) + Math.sin(Math.PI * u) * (garden ? 0.35 : 0.67) + hash(j * 97 + ray) * 0.26;
      const tip = head
        .clone()
        .add(V(Math.cos(direction) * spread, rise, Math.sin(direction) * spread * 0.85));
      const middle = head
        .clone()
        .lerp(tip, 0.46)
        .add(V(0.048, -0.098, 0.017));
      line(twigs, head, middle);
      line(twigs, middle, tip);
      const node = middle.clone().lerp(tip, 0.61);
      line(twigs, node, node.clone().add(V(0.052, 0.091, 0.043)));
    }
    const primaryCount = 4 + (j === heads - 1 ? 1 : 0);
    for (let k = 0; k < primaryCount; k++) {
      const key = j * 127 + k * 31 + 712,
        phase = a + (k / (primaryCount - 1) - 0.5) * 2.37;
      const spread = (0.54 + hash(key) * 0.85) * (garden ? 1.07 : 0.89);
      const up = (0.38 + hash(key + 1) * 0.93) * (hanging ? 0.86 : garden ? 0.78 : 1.06);
      const out = V(Math.cos(phase), 0, Math.sin(phase));
      const tip = head.clone().addScaledVector(out, spread);
      tip.y += up;
      const shoot = branch(
        [
          head,
          head
            .clone()
            .lerp(tip, 0.44)
            .add(V(side * 0.047, -0.125, 0.02)),
          tip,
        ],
        young ? 0.007 : 0.012,
        0.012,
      );
      shootCount++;
      // Alternate lateral sprays. A shared tint unifies an entire clump,
      // with cooler marks inside the tree and warm tips above the skyline.
      const light = 0.11 + warmth + 0.3 * hash(key + 3) + 0.36 * (j / (heads - 1)) + (hanging ? 0.16 : 0);
      const forks = detail === 0 ? 6 : detail === 1 ? 7 : 9;
      for (let q = 0; q < forks; q++) {
        const id = key * 53 + q * 17;
        const u = 0.21 + ((q + hash(id) * 0.48) / forks) * 0.77,
          b = shoot.getPoint(u);
        const direction = phase + (q % 2 ? 1 : -1) * (0.47 + hash(id + 1) * 1.18);
        const radial = V(Math.cos(direction), 0, Math.sin(direction));
        const length = (0.26 + hash(id + 2) * 0.39) * (1 - 0.33 * u);
        // Young upright growth fills the centre. The outer shoots bend
        // over their own weight and turn down in a continuous arc.
        const drape = hanging && q > 0;
        const end = b.clone().addScaledVector(radial, length);
        end.y += drape
          ? -Math.min(b.y - 0.36, (0.54 + hash(id + 3) * 1.19) * (0.59 + 0.52 * u))
          : 0.065 + length * (garden ? 0.33 : 0.73) + (hash(id + 3) - 0.5) * 0.27;
        const mid = b.clone().lerp(end, 0.46);
        mid.y -= 0.035;
        const arc = drape
          ? new THREE.QuadraticBezierCurve3(
              b,
              b
                .clone()
                .addScaledVector(radial, length * 0.97)
                .add(V(0.066, 0.22, 0)),
              end,
            )
          : null;
        if (arc) {
          for (let r = 0; r < 5; r++) line(twigs, arc.getPoint(r / 5), arc.getPoint((r + 1) / 5));
        } else {
          line(twigs, b, mid);
          line(twigs, mid, end);
        }
        const tint = light + 0.21 * (u - 0.5) + 0.17 * (hash(id + 4) - 0.5);
        const sites = (detail === 0 ? 2 : detail === 1 ? 3 : 4) + (hanging ? 2 : 0);
        const bloom = crown === "blossom" && hash(id + 5) > 0.26;
        for (let n = 0; n < sites; n++) {
          const f = arc ? 0.06 + (0.93 * n) / (sites - 1) : 0.22 + (0.77 * n) / (sites - 1);
          const c = arc
            ? arc.getPoint(f)
            : f < 0.46
              ? b.clone().lerp(mid, f / 0.46)
              : mid.clone().lerp(end, (f - 0.46) / 0.54);
          const tangent = arc
            ? arc.getTangent(f)
            : (f < 0.46 ? mid.clone().sub(b) : end.clone().sub(mid)).normalize();
          const [across, depth] = frame(tangent);
          for (let l = 0; l < 3; l++) {
            const mark = id * 83 + n * 3 + l;
            const angle = l * 2.094 + n * 1.49 + hash(mark) * 1.12;
            const dir = across
              .clone()
              .multiplyScalar(Math.cos(angle))
              .addScaledVector(depth, Math.sin(angle));
            const scale =
              (detail === 0 ? 1.24 : detail === 1 ? 1.04 : 0.85) * (0.69 + 0.55 * hash(mark + 191));
            const flower = bloom && (l === 1 || n > 0) ? 0.69 + hash(mark + 38) * 0.31 : 0;
            const size = budding ? scale : 0.35 * scale;
            const long = tangent
              .clone()
              .multiplyScalar((drape ? 0.235 : flower ? 0.117 : 0.174) * size)
              .addScaledVector(dir, (hanging ? 0.084 : 0.143) * size);
            long.y -= size * (garden ? 0.071 : 0.021);
            const leafWidth = (drape ? 0.029 : flower ? 0.083 : garden ? 0.067 : 0.049) * size;
            const lateral = tangent.clone().cross(dir).normalize().multiplyScalar(leafWidth);
            stroke(c, c.clone().add(long), lateral, tint + (hash(mark + 13) - 0.5) * 0.22, flower);
          }
        }
      }
    }
  }
  // Small dark tufts bind the trees into the yard, in broken groups with
  // openings between them. They share the crown batch and its brush grain.
  if (garden) {
    for (let i = 0; i < 6; i++) {
      const angle = hash(i + 184) * Math.PI * 2,
        span = 0.23 + 0.48 * hash(i + 819);
      const tuft = V(Math.cos(angle) * span, 0.009, Math.sin(angle) * span);
      for (let k = 0; k < (detail === 0 ? 9 : 16); k++) {
        const id = 12800 + i * 31 + k,
          a = k * 2.4;
        const dir = V(Math.cos(a), 0, Math.sin(a));
        const base = tuft.clone().addScaledVector(dir, 0.21 * hash(id));
        const tip = base.clone().addScaledVector(dir, 0.06 + 0.14 * hash(id + 917));
        tip.y += 0.043 + 0.17 * hash(id + 273);
        stroke(
          base,
          tip,
          V(-dir.z, 0, dir.x).multiplyScalar(0.028 + 0.023 * hash(id + 303)),
          0.08 + hash(id + 400) * 0.38,
          0,
        );
      }
    }
  }
  function geometry(positions: number[]) {
    return new THREE.BufferGeometry().setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
  }
  if (wood.length >= 9) {
    const body = geometry(wood);
    body.computeVertexNormals();
    const mesh = new THREE.Mesh(body, bark);
    mesh.name = "gnarled-deciduous-branches";
    root.add(mesh);
  }
  for (const [positions, material, name] of [
    [twigs, twigInk, "fine-pollard-shoots"],
    [scars, scarInk, "broken-bark-furrows"],
  ] as const) {
    if (positions.length < 6) continue;
    const lines = new THREE.LineSegments(geometry(positions), material);
    lines.name = name;
    root.add(lines);
  }
  const g = geometry(foliage);
  g.setAttribute("leafData", new THREE.Float32BufferAttribute(tones, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, leaves);
  m.name = "pointed-fan-leaf-strokes";
  root.add(m);
  root.userData = {
    treeForm: form,
    crown,
    botanicalForm: "reference-fan-shoots",
    shootCount,
    leafCount,
    budding,
  };
  return root;
}
