import { wakeTracks } from "./silverWater";
import * as THREE from "three";
import { paintingBoundaryShader } from "./paintingBoundary";
import { BOATS, shoreDepth } from "./passageLayout";
import { boatPose } from "./passageLife";
import { BOAT_SPEED } from "./boatNavigation";
import { scrollPoint } from "./scrollLayout";
import { waterTime } from "./paintMaterial";
import { getSceneArtStyle, palettePaper } from "./scenePalette";
import { waterHeight } from "./riverSurface";

export function updateWakeTracks(time: number) {
  const seconds = 17;
  BOATS.forEach(({length, width}, i) => {
    const now = boatPose(i, time);
    const then = boatPose(i, time - seconds);
    const dx = now.s - then.s, dy = now.d - then.d;
    const speed = Math.hypot(dx, dy) / (seconds * BOAT_SPEED);
    // A boat wrapping at the edge of the scroll starts with clean water.
    if (speed > 2) {
      wakeTracks[i].set(0, 0, width / 2, 0);
      return;
    }
    wakeTracks[i].set(
      dx - length * .5 * (Math.cos(now.angle) - Math.cos(then.angle)),
      dy - length * .5 * (Math.sin(now.angle) - Math.sin(then.angle)),
      width / 2, Math.min(1, speed),
    );
  });
}

const SEGMENTS = 40,
  LIFETIME = 34,
  LAYERS = 4;
const CORNERS = [
  [0, -1],
  [1, -1],
  [0, 1],
  [1, -1],
  [1, 1],
  [0, 1],
];
// Three spreading stern ridges and a curved bow wave on each side follow
// the analytic water surface. Moored boats produce no propulsive trail.
// All buffers are reused.
export function createBoatWakes() {
  const positions = new THREE.Float32BufferAttribute(
    new Float32Array(BOATS.length * 2 * LAYERS * SEGMENTS * 6 * 3),
    3,
  ).setUsage(THREE.DynamicDrawUsage);
  const opacities = new THREE.Float32BufferAttribute(
    new Float32Array(positions.count),
    1,
  ).setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", positions);
  geometry.setAttribute("opacity", opacities);
  geometry.setAttribute(
    "across",
    new THREE.Float32BufferAttribute(
      Float32Array.from(
        { length: positions.count },
        (_, i) => CORNERS[i % 6][1],
      ),
      1,
    ),
  );
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    clipping: true,
    uniforms: { palettePaper, waterTime },
    vertexShader: `
      #include <clipping_planes_pars_vertex>
      attribute float opacity;attribute float across; varying float fade; varying vec3 brush;varying float widthCoord;
      void main(){fade=opacity;brush=position;widthCoord=across;
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
        #include <clipping_planes_vertex>
      }`,
    fragmentShader: `
      #include <clipping_planes_pars_fragment>
      uniform float waterTime; uniform vec3 palettePaper; varying float fade; varying vec3 brush;varying float widthCoord;
      ${paintingBoundaryShader}
      void main(){
        #include <clipping_planes_fragment>
        float grain=fract(sin(dot(floor(brush*80.),vec3(127.1,311.7,74.7)))*43758.5453);
        float wave=sin(dot(brush.xz,vec2(3.2,5.8))-waterTime*2.1);
        float pulse=sin(dot(brush.xz,vec2(-7.8,2.2))+waterTime*1.38+wave);
        // Reload and lift the brush along each crest. Vary the line weight
        // separately on either side of the hull as the swells pass through.
        float load=smoothstep(-.64,.62,.63*wave+.51*pulse+.21*sin(brush.z*19.+pulse));
        float x=(widthCoord+.21*wave+.12*pulse)/(.48+.58*load);
        float softEdge=1.-smoothstep(.35,1.,abs(widthCoord));
        float foam=1.-smoothstep(.05,.59,abs(x-.16));
        vec3 face=mix(vec3(.058,.19,.18),mix(palettePaper,vec3(.58,.8,.73),.37),foam);
        float broken=.12+.85*load;
        float soak=paintingEdgeAlpha(brush);
        if(soak<.001)discard;
        gl_FragColor=vec4(face,min(.86,fade*1.5)*(.76+grain*.24)*softEdge*soak*broken);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "boat-wakes";
  mesh.frustumCulled = false;
  // Both water and wakes are transparent. Their geometry centers differ, so
  // distance sorting alone can place the opaque part of the wash over a wake.
  // Depth testing keeps these marks beneath hulls and the bridge; the channel
  // mask below keeps them off the banks.
  mesh.renderOrder = 1;
  return {
    mesh,
    update(time: number) {
      // Silver River bends the reflection itself at each hull.
      mesh.visible = getSceneArtStyle() !== "silver-river";
      if (!mesh.visible) return updateWakeTracks(time);
      let vertex = 0;
      BOATS.forEach((boat, index) => {
        const current = boatPose(index, time);
        const history = Array.from({ length: SEGMENTS + 1 }, (_, j) =>
          boatPose(index, time - (j / SEGMENTS) * LIFETIME),
        );
        for (const side of [-1, 1])
          for (let layer = 0; layer < LAYERS; layer++)
            for (let j = 0; j < SEGMENTS; j++) {
              for (const [offset, edge] of CORNERS) {
                const age = ((j + offset) / SEGMENTS) * LIFETIME;
                const bow = layer === 3;
                const sample = bow ? current : history[j + offset];
                const fraction = age / LIFETIME;
                const along = bow
                  ? boat.length * 0.51 - fraction * 1.7
                  : -(boat.length * 0.5 + layer * 0.1);
                // Phase crests move outwards through the hull history, with
                // longer, higher shoulders for deep-draught barges.
                const surge = Math.sin(
                  age * (0.86 + layer * 0.08) -
                    time * 1.17 +
                    index +
                    layer * 2.09 +
                    side * 1.61,
                );
                const breadth = Math.min(1.2, boat.width * 0.57 + 0.29);
                const spread =
                  (bow
                    ? Math.sin(fraction * Math.PI * 0.5) * boat.width * 0.72
                    : boat.width * (0.32 + layer * 0.15) +
                      age * (0.022 + layer * 0.015)) +
                  (0.082 * surge +
                    0.053 * Math.sin(age * 0.37 + index + side + time * 0.53)) *
                    Math.sin(fraction * Math.PI);
                const width =
                  breadth *
                  (0.87 + 0.23 * surge) *
                  (bow
                    ? 0.105 + fraction * 0.052
                    : 0.107 + age * 0.003 + layer * 0.014);
                const across =
                  side * (spread + edge * width) +
                  Math.sin(age * 0.8 - time * 0.45 + index) * 0.018;
                const s =
                    sample.s +
                    along * Math.cos(sample.angle) -
                    across * Math.sin(sample.angle),
                  d =
                    sample.d +
                    along * Math.sin(sample.angle) +
                    across * Math.cos(sample.angle);
                const point = scrollPoint(s, d);
                const onWater =
                  d > shoreDepth("far", s) + 0.08 &&
                  d < shoreDepth("near", s) - 0.08;
                // A recycled boat leaves no trail across the scroll; the
                // reach along the west bend runs mostly in depth, so use both.
                const continuous =
                  Math.hypot(sample.s - current.s, sample.d - current.d) <
                  BOAT_SPEED * LIFETIME * 2;
                const crest = 0.01 + surge * 0.005;
                positions.setXYZ(
                  vertex,
                  point.x,
                  waterHeight(s, d, time) + crest,
                  point.z,
                );
                const fade = bow
                  ? Math.sin(fraction * Math.PI) ** 0.6 * 0.54
                  : (1 - fraction) ** 1.5 *
                    (0.46 - layer * 0.07 + Math.sin(age * 2.2 + index) * 0.09);
                opacities.setX(vertex++, onWater && continuous ? fade : 0);
              }
            }
      });
      positions.needsUpdate = true;
      opacities.needsUpdate = true;
    },
  };
}
