/** Shared world-space paper edge for surfaces, strokes, crowds, and water. */
export const PAINTING_BOUNDS = {
  centerS: -30,
  halfS: 64,
  halfD: 23,
  feather: 5.5,
} as const;
export const paintingBoundaryShader = `
float paintingEdgeAlpha(vec3 world){
 vec2 sheet=vec2(world.x*.64278761+world.z*.76604444,-world.x*.76604444+world.z*.64278761);
 vec2 outside=abs(sheet-vec2(${PAINTING_BOUNDS.centerS}.,0.))-vec2(${PAINTING_BOUNDS.halfS}.,${PAINTING_BOUNDS.halfD}.);
 float distance=max(outside.x,outside.y);
 float absorption=1.+.09*sin(sheet.x*1.31+sin(sheet.y*.71))+.06*sin(sheet.y*1.17+sheet.x*.43);
 return 1.-smoothstep(0.,5.5,max(distance,0.)*absorption);
}`;
export function paintingEdgeAlpha(s: number, d: number) {
  const distance = Math.max(
    Math.abs(s - PAINTING_BOUNDS.centerS) - PAINTING_BOUNDS.halfS,
    Math.abs(d) - PAINTING_BOUNDS.halfD,
    0,
  );
  const absorption =
    1 +
    0.09 * Math.sin(s * 1.31 + Math.sin(d * 0.71)) +
    0.06 * Math.sin(d * 1.17 + s * 0.43);
  const t = Math.min(1, Math.max(0, (distance * absorption) / 5.5));
  return 1 - t * t * (3 - 2 * t);
}
