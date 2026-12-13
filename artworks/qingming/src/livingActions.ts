import * as T from "three";
import { bridgeActivity } from "./bridgeActivity";
import { paintMaterial, createDryInk } from "./paintMaterial";
import {
  bridgeHeight,
  bridgeCoordinates,
  BRIDGE,
  GROUND_Y,
} from "./passageLayout";
import { REFERENCE_AZIMUTH, scrollPoint } from "./scrollLayout";
import { paintingBoundaryShader } from "./paintingBoundary";
import { paletteInk } from "./scenePalette";
import { randomUnit } from "./peopleMotion";

type Rig = {
  group: T.Group;
  torso: T.Object3D;
  head: T.Object3D;
  left: T.Object3D;
  right: T.Object3D;
  leftArm: T.Object3D;
  rightArm: T.Object3D;
  leftElbow: T.Object3D;
  rightElbow: T.Object3D;
};
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const ease = T.MathUtils.smoothstep;
const windowed = (t: number, a: number, b: number, c: number, d: number) =>
  ease(t, a, b) * (1 - ease(t, c, d));

// Solve the sleeve and forearm in torso coordinates. The elbow pole points down
// and a little outward. No scaling or stretching when the target moves away.
export function reach(
  p: Rig,
  right: boolean,
  world: T.Vector3,
  amount: number,
  grip: T.Vector3,
) {
  if (!amount) return;
  const arm = right ? p.rightArm : p.leftArm,
    fore = right ? p.rightElbow : p.leftElbow;
  const t = p.torso.worldToLocal(world.clone()).sub(arm.position),
    axis = t.clone().normalize();
  const a = fore.position.length(),
    b = grip.length(),
    d = T.MathUtils.clamp(t.length(), Math.abs(a - b) + 0.0001, a + b - 0.0001);
  const u = (a * a + d * d - b * b) / (2 * d);
  const pole = vec(right ? 0.38 : -0.38, -1, -0.12);
  const joint = pole
    .addScaledVector(axis, -pole.dot(axis))
    .normalize()
    .multiplyScalar(Math.sqrt(Math.max(0, a * a - u * u)))
    .addScaledVector(axis, u);
  const upper = new T.Quaternion().setFromUnitVectors(
    fore.position.clone().normalize(),
    joint.clone().normalize(),
  );
  const lower = new T.Quaternion().setFromUnitVectors(
    grip.normalize(),
    axis
      .multiplyScalar(d)
      .sub(joint)
      .applyQuaternion(upper.clone().invert())
      .normalize(),
  );
  arm.quaternion.slerp(upper, amount);
  fore.quaternion.slerp(lower, amount);
}
export function palm(p: Pick<Rig, "group">, right: boolean) {
  const book = ["merchant", "shopkeeper", "scholar"].includes(
    p.group.userData.figureType,
  );
  return vec(
    (right ? 1 : -1) * (book ? -0.009 : 0.013),
    book ? -0.026 : -0.095,
    book ? 0.119 : 0.044,
  );
}

// The seller presents a bowl for inspection. The buyer touches the far rim,
// then lets go before the seller draws it back. Keep the bowl upright.
export function inspectWare(
  seller: Rig,
  buyer: Rig,
  i: number,
  time: number,
  seed: number,
) {
  const a = bridgeActivity(i, time, seed);
  const show = windowed(a.phase, 0.27, 0.44, 0.64, 0.8);
  const take = windowed(a.phase, 0.36, 0.49, 0.59, 0.71);
  const cup = seller.group.userData.bones["held-cup"] as T.Group;
  const axis = buyer.group.position.clone().sub(seller.group.position);
  axis.y = 0;
  axis.normalize();
  const cross = vec(-axis.z, 0, axis.x);
  const center = seller.group.position
    .clone()
    .lerp(buyer.group.position, 0.5)
    .addScaledVector(cross, -0.073);
  center.y += 0.505;
  seller.group.rotation.y =
    0.019 * Math.sin(time * 0.72 + i) +
    REFERENCE_AZIMUTH -
    BRIDGE.angle +
    Math.PI / 2 -
    0.45 * (i % 2 ? 1 : -1);
  buyer.group.rotation.y =
    0.021 * Math.sin(time * 0.63 + i) +
    REFERENCE_AZIMUTH -
    BRIDGE.angle -
    Math.PI / 2 +
    0.4 * (i % 2 ? 1 : -1);
  seller.torso.rotation.y =
    (i % 2 ? 1 : -1) * (0.45 * show - 0.38 * (1 - show));
  buyer.torso.rotation.y = (i % 2 ? 1 : -1) * (-0.4 * show + 0.18 * (1 - show));
  seller.torso.rotation.x += 0.09 * show;
  buyer.torso.rotation.x += 0.17 * take;
  buyer.head.rotation.x += 0.23 * take;
  reach(seller, true, center, show, cup.position.clone());
  cup.quaternion.copy(
    seller.rightElbow.getWorldQuaternion(new T.Quaternion()).invert(),
  );
  const rim = cup.getWorldPosition(vec()).addScaledVector(axis, 0.036);
  rim.y += 0.028;
  reach(buyer, false, rim, take, palm(buyer, false));
}

export function walkCycle(
  p: Rig,
  phase: number,
  weight: number,
  step: number,
  slope: number,
) {
  const stride = Math.sin(phase) * weight;
  for (const side of [-1, 1]) {
    const swing = Math.max(0, side * Math.cos(phase)) * weight;
    const shin = p.group.userData.bones[side < 0 ? "left-shin" : "right-shin"];
    const knee = 0.62 * swing * swing + 0.07 * weight;
    shin.rotation.x = knee;
    (side < 0 ? p.left : p.right).rotation.x =
      side * stride * step - 0.51 * knee - slope * swing * 0.4;
  }
  p.group.position.y -= 0.165 * step * step * stride * stride;
  p.torso.rotation.y = 0.105 * stride;
  p.torso.rotation.z = 0.042 * Math.cos(phase) * weight;
  p.torso.rotation.x = 0.036 * weight + 0.36 * Math.max(0, slope);
  const yoke = p.group.userData.bones["load-pivot"];
  if (yoke) {
    yoke.rotation.z = 0.084 * weight * Math.sin(phase - 0.7);
    yoke.rotation.x =
      0.105 * weight * Math.sin(phase - 0.92) - p.torso.rotation.x * 0.68;
    p.torso.rotation.x += 0.105;
  }
}
export function browse(
  p: Rig,
  id: number,
  t: number,
  seed: number,
  amount: number,
) {
  const type = id % 4;
  const examine =
    amount *
    windowed((t * 0.19 + randomUnit(id, seed + 2)) % 1, 0.03, 0.21, 0.62, 0.91);
  const bend = [0.31, 0.43, 0.23, 0.13][type];
  p.torso.rotation.x += bend * amount;
  p.torso.rotation.y +=
    amount * (type === 2 ? -0.64 : 0.23) * Math.cos(t * 1.4 + id);
  p.head.rotation.x += amount * (type === 2 ? -0.12 : 0.29);
  p.head.rotation.y +=
    amount * (type === 2 ? -0.58 : 0.32) * Math.sin(t * 1.45 + id);
  const left =
    type % 2 === 0 ||
    ["elder", "pilgrim", "woman", "basket-seller"].includes(
      p.group.userData.figureType,
    );
  const hand = left ? p.leftArm : p.rightArm;
  hand.rotation.x -= amount * 0.34 + examine * (type === 1 ? 0.48 : 0.8);
  (left ? p.leftElbow : p.rightElbow).rotation.x =
    -0.66 * amount - 0.34 * examine;
}

const wood = paintMaterial(0x795732),
  blade = paintMaterial(0x905635);
const up = vec(0, 1, 0);
export function sweepOar(owner: T.Object3D, width: number, length: number) {
  const shaft = new T.Mesh(new T.CylinderGeometry(0.013, 0.019, 1, 7), wood);
  const end = new T.Mesh(new T.SphereGeometry(1, 8, 6), blade);
  shaft.name = "working-sweep";
  owner.add(shaft, end);
  return (p: Rig, t: number, id: number) => {
    // Scull around a fixed fulcrum on the quarter. The handle and the blade
    // trace opposite arcs and the wrists follow the handle.
    const cycle = t * (1.65 + 0.12 * (id % 3)) + id * 2.4;
    const pull = Math.sin(cycle),
      lift = Math.cos(cycle);
    const base = vec(0.06, 0.84, -length * 0.39 - 0.185);
    const grip = base
      .clone()
      .add(vec(pull * 0.076, 0.042 * lift, 0.053 * pull));
    const pivot = vec(Math.min(width * 0.32, 0.34), 0.47, -length * 0.49);
    const dir = pivot.clone().sub(grip).normalize();
    const tip = pivot.clone().addScaledVector(dir, 0.6 / Math.max(0.4, -dir.y));
    const start = grip.clone().addScaledVector(dir, -0.16);
    shaft.position.lerpVectors(start, tip, 0.5);
    shaft.scale.y = start.distanceTo(tip);
    shaft.quaternion.setFromUnitVectors(up, dir);
    end.scale.set(0.064, 0.254, 0.019);
    end.position.copy(tip).addScaledVector(dir, -0.1);
    end.quaternion.copy(shaft.quaternion);
    end.rotateY(lift * 0.54);
    p.torso.rotation.set(0.13 + 0.16 * pull, -0.29 - 0.24 * lift, 0.1 * pull);
    p.head.rotation.y = 0.35 + 0.22 * lift;
    const gripWorld = (offset: number) =>
      owner.localToWorld(grip.clone().addScaledVector(dir, offset));
    for (const right of [false, true])
      reach(p, right, gripWorld(right ? -0.065 : 0.068), 1, palm(p, right));
  };
}
export function haulLine(owner: T.Object3D, stations: Rig[]) {
  // A narrow ink segment between each pair of grips.
  const geom = new T.BufferGeometry();
  const pos = new T.Float32BufferAttribute(
    new Float32Array((stations.length * 2 + 1) * 6),
    3,
  );
  geom.setAttribute("position", pos);
  const thread = new T.LineSegments(geom, createDryInk(0.95));
  thread.frustumCulled = false;
  owner.add(thread);
  return (top: T.Vector3, anchor: T.Vector3) => {
    const points = [top];
    for (const p of stations)
      for (const right of [true, false]) {
        const hand = (right ? p.rightElbow : p.leftElbow).localToWorld(
          palm(p, right),
        );
        points.push(owner.worldToLocal(hand));
      }
    points.push(anchor);
    for (let j = 1; j < points.length; j++) {
      points[j - 1].toArray(pos.array, (j - 1) * 6);
      points[j].toArray(pos.array, (j - 1) * 6 + 3);
    }
    pos.needsUpdate = true;
  };
}

// Damp contact marks taper like strokes on silk. One draw call for the street.
export function groundInk(parent: T.Group, people: Pick<Rig, "group">[]) {
  const geometry = new T.BufferGeometry();
  const pos = new T.Float32BufferAttribute(
    new Float32Array(18 * people.length),
    3,
  );
  const uv = new T.Float32BufferAttribute(
    new Float32Array(12 * people.length),
    2,
  );
  geometry.setAttribute("position", pos);
  geometry.setAttribute("uv", uv);
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, -1],
    [1, 1],
    [-1, 1],
  ];
  for (let i = 0; i < people.length; i++)
    corners.forEach(([u, v], j) => uv.setXY(i * 6 + j, u, v));
  const m = new T.ShaderMaterial({
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: { paletteInk },
    vertexShader: `varying vec3 point;varying vec2 q;void main(){q=uv;point=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 point;varying vec2 q;uniform vec3 paletteInk;
    ${paintingBoundaryShader}
    void main(){float r=dot(q,q);if(r>1.)discard;gl_FragColor=vec4(paletteInk,.38*(1.-smoothstep(.02,1.,r))*paintingEdgeAlpha(point));
    #include <colorspace_fragment>
    }`,
  });
  const marks = new T.Mesh(geometry, m);
  m.forceSinglePass = true;
  marks.frustumCulled = false;
  marks.renderOrder = 1;
  parent.add(marks);
  const c = Math.cos(REFERENCE_AZIMUTH),
    s = Math.sin(REFERENCE_AZIMUTH);
  return () =>
    people.forEach(({ group: g }, i) => {
      const vehicle = g.userData.trafficKind;
      const along = vehicle
        ? new T.Vector3(
            vehicle === "handcart"
              ? -0.85
              : vehicle === "riding-horse" || vehicle === "pack-horse"
                ? 0.62
                : 0.836,
            0,
            0,
          )
            .multiply(g.scale)
            .applyQuaternion(g.quaternion)
        : null;
      const x = g.position.x + (along?.x ?? 0),
        z = g.position.z + (along?.z ?? 0);
      const b = bridgeCoordinates({ s: c * x - s * z, d: s * x + c * z });
      corners.forEach(([u, v], j) => {
        const dx = along
            ? along.x * 1.28 * u - along.z * 0.57 * v
            : 0.064 + 0.225 * u,
          dz = along
            ? along.z * 1.28 * u + along.x * 0.57 * v
            : -0.036 + 0.098 * v;
        const h =
          Math.abs(b.cross) < 1.65
            ? bridgeHeight(b.along - (dx * s + dz * c))
            : GROUND_Y;
        pos.setXYZ(
          6 * i + j,
          x + dx,
          h +
            (Math.abs(b.along) > 6.5 && Math.abs(b.along) < 7.83
              ? 0.026
              : 0.013),
          z + dz,
        );
      });
      if (i === people.length - 1) pos.needsUpdate = true;
    });
}

// Use soft, irregular footprints instead of stark projected shadows. The same
// paper boundary clips these washes when the viewer turns towards a scroll end.
export function shelterInk(
  parent: T.Group,
  sites: {
    s: number;
    d: number;
    angle: number;
    width: number;
    depth: number;
    round: boolean;
    tree?: boolean;
  }[],
) {
  const positions: number[] = [],
    uv: number[] = [],
    round: number[] = [];
  for (const site of sites) {
    const a = REFERENCE_AZIMUTH - site.angle,
      cs = Math.cos(a),
      sn = Math.sin(a);
    const origin = scrollPoint(site.s + 0.19, site.d - 0.09);
    for (const [u, v] of [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [-1, -1],
      [1, 1],
      [1, -1],
    ]) {
      const x = u * (site.width * 0.5 + 0.31),
        z = v * (site.depth * 0.5 + 0.34);
      positions.push(
        origin.x + x * cs + z * sn,
        GROUND_Y + 0.004,
        origin.z - x * sn + z * cs,
      );
      uv.push(u, v);
      round.push(site.tree ? 2 : +site.round);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("roundness", new T.Float32BufferAttribute(round, 1));
  const material = new T.ShaderMaterial({
    depthWrite: false,
    transparent: true,
    uniforms: { paletteInk },
    vertexShader: `attribute float roundness;varying float curve;varying vec3 point;varying vec2 q;
    void main(){q=uv;point=position;curve=roundness;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 point;varying vec2 q;varying float curve;uniform vec3 paletteInk;
    ${paintingBoundaryShader}
    void main(){float r=mix(max(abs(q.x),abs(q.y)),length(q),min(1.,curve));
    float bleed=.016*sin(point.x*22.)+.021*sin(point.z*12.+point.x*3.);
    float dark=1.-smoothstep(.44-.32*min(1.,curve),1.,r+bleed);
    if(curve>1.5){
      float dappling=.5+.24*sin(13.*point.x+8.*point.z)+.18*cos(23.*point.z+7.*point.x);
      dark=dark*(.43+.62*dappling)+.42*(1.-smoothstep(.03,.31,r));
    }
    gl_FragColor=vec4(paletteInk,.32*dark*paintingEdgeAlpha(point));
    #include <colorspace_fragment>
    }`,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.renderOrder = -1;
  parent.add(mesh);
}
