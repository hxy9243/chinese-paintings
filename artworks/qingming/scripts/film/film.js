import * as T from "three";
import { createBridgeStudy } from "../../src/bridgeStudy";
import { createInkFinish } from "../../src/inkFinish";
import { scrollPoint, REFERENCE_AZIMUTH } from "../../src/scrollLayout";
import fs from "fs";
const gl = require("./gl.node"),
  w = 1920,
  h = 1080;
gl.init(w, h);
console.time("setup");
const study = createBridgeStudy(9243),
  world = new T.Scene();
world.add(study.group);
const prog = new Map(),
  buf = new WeakMap(),
  vaos = new WeakMap(),
  mats = new WeakMap();
let pr,
  last,
  post = false,
  calls = 0,
  tris = 0;
function shader(m) {
  let p = mats.get(m);
  if (p) return p;
  const vs = m.vertexShader,
    fs = m.fragmentShader;
  if (!vs) throw Error(m.type);
  const key = vs + fs;
  p = prog.get(key);
  if (!p) {
    const common =
      "#version 300 es\nprecision highp float;precision highp int;\nuniform vec3 cameraPosition;\n";
    const v =
      common +
      "#define attribute in\n#define varying out\nuniform mat4 modelMatrix,projectionMatrix,viewMatrix,modelViewMatrix; in vec3 position,normal; in vec2 uv;\n" +
      vs.replace(/#include <.*?>/g, "");
    const f =
      common +
      "#define varying in\n#define texture2D texture\nout vec4 outColor;\n#define gl_FragColor outColor\n" +
      fs
        .replace(
          "#include <colorspace_fragment>",
          post
            ? "gl_FragColor.rgb=mix(gl_FragColor.rgb*12.92,1.055*pow(max(gl_FragColor.rgb,vec3(0.)),vec3(1./2.4))-.055,step(vec3(.0031308),gl_FragColor.rgb));"
            : "",
        )
        .replace(/#include <.*?>/g, "");
    const id = gl.program(v, f);
    let locations = new Map();
    p = {
      id,
      loc: (a, t = 0) => {
        let k = a + t;
        if (!locations.has(k)) locations.set(k, gl.loc(id, a, t));
        return locations.get(k);
      },
    };
    prog.set(key, p);
  }
  mats.set(m, p);
  return p;
}
const f32 = new Float32Array(1),
  mat4 = new Float32Array(16),
  vec = new Float32Array(3);
function uniform(name, x) {
  const loc = pr.loc(name);
  if (loc < 0 || x.isTexture) return;
  if (typeof x === "number") {
    f32[0] = x;
    gl.uniform(loc, f32, 1);
  } else if (x.isMatrix4) {
    mat4.set(x.elements);
    gl.uniform(loc, mat4, 16);
  } else if (x.isVector3 || x.isColor) {
    x.toArray(vec);
    gl.uniform(loc, vec, 3);
  } else if (Array.isArray(x)) {
    gl.uniform(
      loc,
      new Float32Array(x[0]?.isVector4 ? x.flatMap((a) => a.toArray()) : x),
      x[0]?.isVector4 ? 4 : 1,
    );
  } else {
    let v = new Float32Array(x.toArray());
    gl.uniform(loc, v, v.length);
  }
}
function buffer(a) {
  let b = buf.get(a);
  if (!b || b.ver !== a.version) {
    let data = a.normalized
      ? Float32Array.from(a.array, (x) => x / 255)
      : a.array;
    let id = gl.upload(
      b?.id ?? 0,
      data,
      data.BYTES_PER_ELEMENT,
      a.version > 0 ? 1 : 0,
    );
    b = { id, ver: a.version };
    buf.set(a, b);
  }
  return b.id;
}
const mv = new T.Matrix4();
function render(scene, camera) {
  camera.updateMatrixWorld();
  scene.updateMatrixWorld();
  const fr = new T.Frustum().setFromProjectionMatrix(
    new T.Matrix4().multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    ),
  );
  const list = [];
  scene.traverseVisible((o) => {
    if (!(o.isMesh || o.isLine) || !o.material.visible) return;
    if (!post && o.frustumCulled && !fr.intersectsObject(o)) return;
    if (!o.geometry.attributes.position?.count) return;
    list.push(o);
  });
  const order = (o) =>
    o.material.uniforms?.water?.value
      ? -4
      : o.material.uniforms?.bank?.value
        ? -3
        : o.material.uniforms?.ground?.value
          ? -2
          : o.renderOrder + (o.isLine ? 2 : 0);
  list.sort((a, b) => order(a) - order(b) || a.material.id - b.material.id);
  gl.start(+post);
  pr = last = null;
  for (const o of list) {
    const g = o.geometry,
      m = o.material,
      p = shader(m);
    if (pr !== p) {
      pr = p;
      gl.use(p.id);
      uniform("viewMatrix", camera.matrixWorldInverse);
      uniform("projectionMatrix", camera.projectionMatrix);
      uniform("cameraPosition", camera.position);
    }
    if (m !== last) {
      for (const [k, u] of Object.entries(m.uniforms)) uniform(k, u.value);
      last = m;
    }
    uniform("modelMatrix", o.matrixWorld);
    if (p.loc("modelViewMatrix") >= 0)
      uniform(
        "modelViewMatrix",
        mv.multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld),
      );
    let a = vaos.get(g);
    if (!a || a.p !== p) {
      a = { p, id: gl.vao(g.index ? buffer(g.index) : 0), attrs: [] };
      vaos.set(g, a);
      for (let [k, t] of Object.entries(g.attributes)) {
        let loc = p.loc(k, 1);
        if (loc < 0) continue;
        gl.attr(buffer(t), loc, t.itemSize, +!!t.isInstancedBufferAttribute);
        a.attrs.push(t);
      }
    } else for (let t of a.attrs) buffer(t);
    const n = Math.min(
        g.drawRange.count,
        (g.index ?? g.attributes.position).count,
      ),
      count = g.instanceCount ?? 1;
    gl.draw(
      a.id,
      o.isLineSegments ? 1 : o.isLine ? 3 : 4,
      g.index ? (g.index.array.BYTES_PER_ELEMENT === 4 ? 5125 : 5123) : 0,
      n,
      count,
      +m.depthWrite,
    );
    calls++;
    if (o.isMesh) tris += (n * count) / 3;
  }
}
const finish = createInkFinish({
  getPixelRatio: () => 1,
  setRenderTarget: (t) => (post = !t),
  render,
});
finish.resize(w, h);
console.timeEnd("setup");
import { flybyPose, tourStart } from "../../src/flyby";
import { PALETTES } from "../../src/scenePalette";
study.setArtStyle("baimiao-mineral");
study.setPalette("silk");
finish.setPaper(PALETTES.silk.paper);
const start = Date.now();
const route = "river",
  fps = 24;
const frameCount = Number(process.argv[2]);
for (let f = 0; f < frameCount; f++) {
  const time = f / fps;
  const {
    s,
    depth: d,
    height: y,
    width: span,
    yaw: angle,
    elevation: el,
  } = flybyPose(time, w / h, route);
  const dy = ((span / 2) * h) / w,
    cam = new T.OrthographicCamera(-span / 2, span / 2, dy, -dy, 0.1, 250);
  let center = scrollPoint(s, d);
  center.y = y;
  cam.position
    .copy(center)
    .add(
      new T.Vector3().setFromSphericalCoords(
        110,
        ((90 - el) * Math.PI) / 180,
        REFERENCE_AZIMUTH + (angle * Math.PI) / 180,
      ),
    );
  cam.lookAt(center);
  cam.updateMatrixWorld();
  calls = tris = 0;
  study.update(tourStart + time, cam, h, false);
  finish.render(world, cam, 0.7);
  let raw = gl.readpixels();
  // FD 3 carries binary RGBA frames. Keep progress on stdout.
  let i = 0;
  while (i < raw.length) i += fs.writeSync(3, raw, i, raw.length - i);
  if (f % fps === 0)
    console.log(f, time, (Date.now() - start) / 1000, calls, Math.round(tris));
}
