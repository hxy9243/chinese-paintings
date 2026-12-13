import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { paintMaterial } from "./paintMaterial";

type Point = [number, number, number];
type Section = [number, number, number, number, number?];
const ink = 0x302822,
  leather = 0x57372b,
  flax = 0xe1c59b,
  red = 0x974833,
  brass = 0xb18a4d;
const paint = paintMaterial(leather);
// Bake different hides, tack and ink marks into one paint pass per moving bone.
paint.vertexShader =
  "attribute vec3 tint; varying vec3 hue;\n" +
  paint.vertexShader.replace("void main(){", "void main(){hue=tint;");
paint.fragmentShader =
  "varying vec3 hue;\n" +
  paint.fragmentShader.replace(
    "mix(pigment,alternatePigment,mineralMix)",
    "mix(hue,vec3(dot(hue,vec3(.3,.56,.14))),.15*(1.-mineralMix))",
  );

class Pigments {
  parts: T.BufferGeometry[] = [];
  add(g: T.BufferGeometry, color: number) {
    const c = new T.Color(color),
      tint = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < tint.length; i += 3) c.toArray(tint, i);
    g.setAttribute("tint", new T.BufferAttribute(tint, 3));
    g.deleteAttribute("uv");
    this.parts.push(g);
  }
  oval(at: Point, r: Point, color: number, tilt = 0) {
    this.add(
      new T.SphereGeometry(1, 12, 8)
        .scale(...r)
        .rotateZ(tilt)
        .translate(...at),
      color,
    );
  }
  stroke(path: Point[], r: number, color = ink) {
    this.add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(path.map((a) => new T.Vector3(...a))),
        path.length * 2,
        r,
        5,
        false,
      ),
      color,
    );
  }
  // Section centres run from rump to breast, or from sole to shoulder.
  loft(rows: Section[], color: number, upright = false) {
    const pos: number[] = [],
      tri: number[] = [],
      n = 16;
    rows.forEach(([x, y, r, w, z = 0], j) => {
      for (let i = 0; i < n; i++) {
        const a = (i * 2 * Math.PI) / n,
          c = Math.cos(a) * r;
        pos.push(
          x + (upright ? -c : 0),
          y + (upright ? 0 : c),
          z + Math.sin(a) * w,
        );
        if (j) {
          const k = (j - 1) * n + i,
            b = (j - 1) * n + ((i + 1) % n);
          tri.push(k, b, k + n, b, b + n, k + n);
        }
      }
    });
    const g = new T.BufferGeometry().setAttribute(
      "position",
      new T.Float32BufferAttribute(pos, 3),
    );
    g.setIndex(tri);
    g.computeVertexNormals();
    this.add(g, color);
  }
  mount(root: T.Object3D, name: string, origin: Point = [0, 0, 0]) {
    const geo = mergeGeometries(this.parts);
    geo.translate(-origin[0], -origin[1], -origin[2]);
    const m = new T.Mesh(geo, paint);
    m.name = name;
    m.position.set(...origin);
    root.add(m);
    this.parts.forEach((p) => p.dispose());
    return m;
  }
}

const sides = [-1, 1];
export function buildRoadAnimal(parent: T.Group, kind: string, index: number) {
  const pack = kind === "pack-horse",
    ass = pack || kind === "donkey-cart",
    ox = kind === "ox-cart",
    ridden = kind === "riding-horse";
  const hide = ass
    ? pack
      ? 0x887961
      : 0x827c73
    : ox
      ? 0x79523f
      : [0x945537, 0x523b30, 0xad8055, 0x7c4434, 0x84705f, 0x9d6345][index % 6];
  const mane = ass ? 0x403935 : 0x372924;
  const root = new T.Group();
  root.name = "draught-animal";
  parent.add(root);
  root.scale.set(ass ? 0.93 : 1, ass ? 0.86 : ox ? 0.84 : 1, ox ? 1.1 : 1);
  const back = new Pigments();
  back.loft(
    [
      [0.028, 1.07, 0.01, 0.01],
      [0.064, 1.064, 0.15, 0.126],
      [0.15, 1.059, 0.247, 0.207],
      [0.27, 1.057, 0.29, 0.246],
      [0.4, 1.034, 0.293, 0.237],
      [0.55, 1.005, 0.294, 0.246],
      [0.7, 0.997, 0.306, 0.255],
      [0.82, 1.02, 0.309, 0.248],
      [0.94, 1.065, 0.29, 0.23],
      [1.055, 1.04, 0.239, 0.19],
      [1.125, 1.04, 0.157, 0.121],
      [1.16, 1.05, 0.01, 0.01],
    ],
    hide,
  );
  // Withers, crest and throat. The cheek rotates at the poll.
  back.loft(
    [
      [0.941, 1.03, 0.145, 0.14],
      [0.931, 1.17, 0.215, 0.192],
      [0.957, 1.303, 0.184, 0.165],
      [1.012, 1.449, 0.152, 0.122],
      [1.075, 1.57, 0.138, 0.105],
      [1.143, 1.658, 0.125, 0.095],
      [1.195, 1.692, 0.078, 0.065],
      [1.23, 1.69, 0.02, 0.018],
    ],
    hide,
    true,
  );
  if (ox) {
    back.oval([1.055, 1.246, 0], [0.203, 0.347, 0.185], hide, -0.24);
    back.oval([0.891, 1.18, 0], [0.309, 0.26, 0.218], hide, 0.22);
  } else {
    back.stroke(
      [
        [0.81, 1.319, 0],
        [0.913, 1.492, 0],
        [1.047, 1.666, 0],
        [1.191, 1.708, 0],
      ],
      ass ? 0.032 : 0.047,
      mane,
    );
    for (let i = 0; i < 14; i++) {
      const f = i / 13,
        x = 0.83 + 0.294 * f,
        y = 1.34 + 0.36 * Math.sin(f * 1.32);
      back.stroke(
        [
          [x + 0.036, y, -0.022],
          [x - 0.013, y + 0.028, 0.018],
          [
            x - (ass ? 0.022 : 0.064),
            y - (ass ? 0.013 : 0.05) - 0.024 * Math.sin(i * 3),
            0.038,
          ],
        ],
        0.013,
        mane,
      );
    }
  }
  const tail = new Pigments();
  tail.loft(
    [
      [-0.207, 0.232, 0.005, 0.004, 0.035],
      [-0.179, 0.34, 0.04, 0.03, 0.024],
      [-0.134, 0.498, 0.062, 0.04],
      [-0.102, 0.68, ass || ox ? 0.02 : 0.064, 0.038],
      [-0.104, 0.849, 0.041, 0.032],
      [-0.049, 1.055, 0.043, 0.041],
      [0.046, 1.182, 0.054, 0.044],
      [0.122, 1.207, 0.02, 0.027],
    ],
    mane,
    true,
  );
  for (let j = -2; j <= 2; j++)
    tail.stroke(
      [
        [0.065, 1.17, j * 0.009],
        [-0.08, 0.96, j * 0.013],
        [-0.101, 0.716, j * 0.011],
        [-0.163, 0.402, j * 0.014],
        [-0.219 + 0.013 * j, 0.259 + 0.018 * j, 0.031 + j * 0.012],
      ],
      0.006,
      ink,
    );
  const switchHair = tail.mount(root, "tail", [0.08, 1.174, 0]);
  const head = new Pigments();
  head.loft(
    [
      [1.079, 1.59, 0.02, 0.017],
      [1.12, 1.594, 0.101, 0.086],
      [1.184, 1.589, 0.147, 0.123],
      [1.264, 1.575, 0.144, 0.128],
      [1.323, 1.542, 0.119, 0.101],
      [1.389, 1.476, 0.094, 0.077],
      [1.466, 1.409, 0.084, 0.075],
      [1.499, 1.39, 0.04, 0.043],
    ],
    hide,
  );
  head.oval(
    [1.459, 1.387, 0],
    [0.11, 0.078, ox ? 0.127 : 0.082],
    ass ? 0xdbbf98 : 0x59473a,
    -0.61,
  );
  if (ox) head.oval([1.3, 1.549, 0], [0.209, 0.143, 0.154], hide, -0.53);
  for (const h of sides) {
    if (ox) {
      head.oval([1.17, 1.639, h * 0.16], [0.085, 0.046, 0.082], hide, 0.27);
      head.stroke(
        [
          [1.18, 1.666, h * 0.075],
          [1.163, 1.714, h * 0.2],
          [1.104, 1.81, h * 0.24],
          [1.113, 1.9, h * 0.195],
        ],
        0.022,
        flax,
      );
    } else {
      const len = ass ? 0.275 : 0.155;
      head.loft(
        [
          [1.169, 1.671, 0.024, 0.013, h * 0.048],
          [1.171, 1.733, 0.045, 0.026, h * 0.06],
          [1.174, 1.714 + len * 0.51, 0.043, 0.023, h * 0.086],
          [1.2, 1.714 + len * 0.91, 0.02, 0.012, h * 0.106],
          [1.213, 1.714 + len, 0.002, 0.002, h * 0.108],
        ],
        hide,
        true,
      );
      head.stroke(
        [
          [1.205, 1.745, h * 0.07],
          [1.211, 1.719 + len * 0.52, h * 0.091],
          [1.21, 1.705 + len * 0.89, h * 0.106],
        ],
        0.01,
        mane,
      );
    }
    head.oval(
      [1.293, 1.599, h * (ox ? 0.15 : 0.119)],
      [0.026, 0.018, 0.01],
      ink,
      0.18,
    );
    head.oval(
      [1.306, 1.605, h * (ox ? 0.159 : 0.128)],
      [0.006, 0.005, 0.003],
      flax,
    );
    head.stroke(
      [
        [1.26, 1.627, h * 0.115],
        [1.292, 1.63, h * 0.11],
        [1.318, 1.61, h * 0.105],
      ],
      0.005,
      leather,
    );
    head.oval(
      [1.511, 1.389, h * (ox ? 0.108 : 0.069)],
      [0.019, 0.012, 0.007],
      ink,
      0.46,
    );
    head.stroke(
      [
        [1.442, 1.355, h * 0.068],
        [1.482, 1.332, h * 0.062],
        [1.527, 1.325, h * 0.041],
      ],
      0.005,
    );
    head.stroke(
      [
        [1.166, 1.704, h * 0.066],
        [1.214, 1.617, h * 0.132],
        [1.256, 1.518, h * 0.128],
        [1.436, 1.372, h * 0.084],
      ],
      0.011,
      leather,
    );
    head.stroke(
      [
        [1.364, 1.392, h * 0.027],
        [1.402, 1.432, h * 0.085],
        [1.473, 1.486, h * 0.023],
      ],
      0.012,
      red,
    );
    head.oval([1.24, 1.545, h * 0.132], [0.018, 0.018, 0.008], brass);
    head.oval([1.433, 1.377, h * 0.085], [0.017, 0.018, 0.009], brass);
  }
  if (!ox)
    head.stroke(
      [
        [1.195, 1.72, 0],
        [1.27, 1.719, 0.014],
        [1.327, 1.668, 0.01],
      ],
      0.024,
      mane,
    );
  if (!ass && !ox && index % 2 === 0)
    head.stroke(
      [
        [1.346, 1.615, 0],
        [1.4, 1.55, 0],
        [1.473, 1.48, 0],
      ],
      0.016,
      flax,
    );
  const poll = head.mount(root, "bridled-head", [1.15, 1.61, 0]);
  if (ox) poll.position.y -= 0.092;
  for (const h of sides) {
    if (!pack && !ridden) {
      back.stroke(
        [
          [0.718, 1.175, h * 0.218],
          [0.549, 1.116, h * 0.247],
          [0.322, 1.127, h * 0.237],
          [0.132, 1.065, h * 0.209],
        ],
        0.013,
        leather,
      );
      back.stroke(
        [
          [0.27, 1.296, h * 0.139],
          [0.252, 1.12, h * 0.244],
          [0.227, 0.947, h * 0.214],
        ],
        0.015,
        leather,
      );
    }
    back.stroke(
      [
        [0.824, 1.322, h * 0.094],
        [0.798, 1.194, h * 0.242],
        [0.796, 1.02, h * 0.257],
        [0.81, 0.809, h * 0.2],
        [0.814, 0.736, h * 0.083],
      ],
      0.019,
      leather,
    );
    if (ridden) {
      back.oval(
        [0.59, 1.212, h * 0.189],
        [0.258, 0.168, 0.064],
        index % 2 ? 0x995340 : 0x395966,
      );
      back.stroke(
        [
          [0.376, 1.208, h * 0.221],
          [0.47, 1.098, h * 0.23],
          [0.725, 1.094, h * 0.243],
          [0.822, 1.221, h * 0.21],
        ],
        0.011,
        flax,
      );
      back.stroke(
        [
          [0.635, 1.36, h * 0.115],
          [0.65, 1.17, h * 0.25],
          [0.707, 0.815, h * 0.293],
        ],
        0.012,
        leather,
      );
      back.stroke(
        [
          [0.695, 0.898, h * 0.29],
          [0.634, 0.774, h * 0.298],
          [0.777, 0.774, h * 0.298],
          [0.714, 0.898, h * 0.29],
        ],
        0.012,
        brass,
      );
    } else if (pack) {
      back.oval([0.589, 1.047, h * 0.288], [0.277, 0.209, 0.13], 0xc2a477);
      for (const x of [0.448, 0.705])
        back.stroke(
          [
            [x, 1.265, h * 0.274],
            [x, 1.148, h * 0.4],
            [x, 0.983, h * 0.4],
            [x, 0.889, h * 0.33],
          ],
          0.012,
          leather,
        );
    } else {
      back.stroke(
        [
          [0.917, 1.306, h * 0.142],
          [1.004, 1.15, h * 0.225],
          [1.04, 0.942, h * 0.19],
          [1.091, 0.927, 0],
        ],
        0.037,
        ox ? 0x9f764e : leather,
      );
      back.stroke(
        [
          [0.999, 1.096, h * 0.227],
          [0.822, 0.959, h * 0.259],
          [0.629, 0.836, h * 0.27],
        ],
        0.018,
        red,
      );
    }
  }
  if (pack) {
    back.oval([0.574, 1.37, 0], [0.279, 0.117, 0.23], flax);
    for (const x of [0.448, 0.705])
      back.stroke(
        [
          [x, 1.24, -0.3],
          [x, 1.438, -0.127],
          [x, 1.482, 0],
          [x, 1.438, 0.127],
          [x, 1.24, 0.3],
        ],
        0.012,
        leather,
      );
  }
  if (ridden) {
    back.oval([0.582, 1.335, 0], [0.226, 0.064, 0.19], leather);
    for (const x of [0.38, 0.776])
      back.oval([x, 1.38, 0], [0.035, 0.069, 0.158], leather);
  }
  back.mount(root, "barrel-and-tack");
  const limbs = sides.flatMap((end) =>
    sides.map((side) => {
      const fore = end === 1,
        hip = new T.Group(),
        x = fore ? 0.927 : 0.265;
      hip.name = "horse-leg";
      hip.position.set(x, 1.022, side * 0.128);
      root.add(hip);
      const upper = new Pigments(),
        shin = new Pigments(),
        hoof = new Pigments();
      upper.loft(
        [
          [0, -0.526, 0.034, 0.031],
          [0, -0.479, 0.052, 0.05],
          [fore ? -0.018 : 0.041, -0.387, 0.059, 0.055],
          [fore ? -0.041 : 0.081, -0.281, 0.083, 0.069],
          [fore ? -0.042 : 0.073, -0.155, 0.113, 0.094],
          [0.01, 0.019, 0.143, 0.105],
          [0, 0.147, 0.109, 0.091],
          [0, 0.209, 0.013, 0.011],
        ],
        hide,
        true,
      );
      upper.mount(hip, fore ? "shoulder" : "haunch");
      shin.loft(
        [
          [0, -0.496, 0.031, 0.03],
          [-0.015, -0.421, 0.043, 0.043],
          [-0.012, -0.321, 0.031, 0.033],
          [0, -0.117, 0.031, 0.034],
          [0, -0.037, 0.048, 0.042],
          [0, 0.021, 0.047, 0.044],
          [0, 0.055, 0.02, 0.022],
        ],
        mane,
        true,
      );
      const lower = shin.mount(hip, fore ? "carpus" : "hock");
      lower.position.y = -0.489;
      hoof.loft(
        [
          [0.027, -0.086, 0.063, 0.043],
          [0.027, -0.079, 0.065, 0.045],
          [0.014, -0.022, 0.043, 0.038],
          [-0.003, 0.008, 0.031, 0.029],
        ],
        ink,
        true,
      );
      hoof.oval(
        [-0.006, 0.006, 0],
        [0.036, 0.046, 0.036],
        index % 3 === 1 ? flax : mane,
      );
      const foot = hoof.mount(lower, "hoof");
      foot.position.y = -0.489;
      return { hip, lower, foot, fore, side };
    }),
  );
  function pose(distance: number, time: number, moving: boolean) {
    // The stance phase moves the planted hoof backwards at the speed of
    // the ground. Each quarter cycle lifts a different foot. Hocks fold
    // backwards, fore knees forwards. Angle is measured from vertical.
    const phase = distance / 0.87 + index * 0.239;
    for (const { hip, lower, foot, fore, side } of limbs) {
      const cycle = T.MathUtils.euclideanModulo(
        phase + (side === 1 ? 0.5 : 0) + (fore ? 0.75 : 0),
        1,
      );
      const swing = Math.max(0, (cycle - 0.62) / 0.38);
      const step = swing > 0 ? T.MathUtils.smoothstep(swing, 0, 1) : 0;
      const reach = moving ? 0.87 * (0.31 - cycle + step) : 0.036 * side;
      const lift = moving ? 0.123 * Math.sin(swing * Math.PI) ** 2 : 0;
      const dy = 0.936 - lift;
      const angle = Math.atan2(reach, dy);
      const bend =
        Math.acos(Math.min(1, Math.hypot(reach, dy) / 0.978)) * (fore ? 1 : -1);
      hip.rotation.z = angle + bend;
      lower.rotation.z = -2 * bend;
      foot.rotation.z =
        bend - angle - (moving ? 0.31 * Math.sin(swing * Math.PI) ** 2 : 0);
    }
    poll.rotation.z =
      (ox ? -0.28 : ass ? -0.054 : 0) +
      0.029 * Math.sin(phase * 4 * Math.PI) +
      0.024 * Math.sin(time * 1.7 + index);
    switchHair.rotation.x =
      0.11 * Math.sin(time * 2 + index) +
      0.19 * Math.sin(time * 3.9 + index) ** 7;
    switchHair.rotation.z = -0.043 * Math.sin(phase * 2 * Math.PI);
  }
  return { root, poll, pose };
}
