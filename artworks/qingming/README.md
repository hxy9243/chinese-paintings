# 清明小景 · Living Ink

An interactive 3D ink study from Rainbow Bridge to the city gate in Zhang Zeduan’s **Along the River During the Qingming Festival**.

**Flights & views** lists six guided routes, two shorter cuts of Rainbow Bridge and still viewpoints. Select a flight to play immediately. Pause, seek, or use the camera button to save a frame. Drag, scroll, or press Escape to return to manual exploration.

| Route | Duration | Link |
| --- | --- | --- |
| Gate to Rainbow Bridge | 56 s | `?tour=passage` (default) |
| Bridge to city gate | 50 s | `?tour=axis` |
| River & street life | 58 s | `?tour=river` |
| Through the market | 25 s | `?tour=market` |
| Follow a boat | 27 s | `?tour=boat` |
| Rainbow Bridge | 39 s | `?tour=classic` |

A direct link frames the opening shot and places that route first in Flights & views. The continuous bridge crossing follows the road around its bends to the gate. River & street life opens directly behind a boat, visits the bridge and market, then holds a five-second panorama. All tracking shots use the moving vessel’s position at the current playback time, including after a seek.

**Color** opens seven swatches. Choose a material and ink preset or view your current selection in monochrome. Customize offers independent controls for the brushwork and pigments. The viewer remembers your choice and uses it for screenshots.

**Sound** plays a 72-second loop of original synthesized guzheng, river, footsteps and diffuse market ambience. There are no spoken lines in the loop. Starting a tour enables sound unless you muted it. The camera can run silently, and the soundtrack continues during manual exploration.

**Golden reference:** [the Song original in the University of Chicago viewer](https://scrolls.uchicago.edu/view-scroll/52), with the user-selected Rainbow Bridge crop. See [the reference brief](docs/GOLDEN_REFERENCE.md) for composition, scale, detail and rendering priorities.

The home page opens the 3D scene directly. Older `?view=3d` links still work. The former 2D painting editor has been removed; existing browser save data is not changed.

## Run

Node.js 22.12+ (Node 24 recommended). Dependencies live in the repository root `package.json`; run these from the repository root.

```sh
npm ci
npm run qingming:dev
npm test
npx playwright install chromium
npm run test:e2e
npm run qingming:build
```

Open the local address printed by Vite. The [public gallery](https://qingming-rainbow-bridge.kevinhu92.chatgpt.site/qingming/) serves the same scene.

## Explore

- Drag to turn and tilt; use the three sliders for ±30° rotation on each axis.
- Right-drag to pan; pinch or scroll to zoom. Reset restores the authored view.
- The painting fills the window. Open the side panel to change the palette or camera. New viewers start in Baimiao. Screenshot saves the scene as a PNG without the controls.
- Choose a landmark in Flights & views. Direct links include `?view=moat`, `?view=gate`, `?view=portal` and `?view=whole`. The city gate marks the left end of the model. Its depth and the hidden side of the tower are inferred.
- Horse carts travel one way along the open main street and over the bridge. Boats pass in opposite lanes and enter from both sides.
- People enter from the street edges, walk across the streets and bridge, yield to traffic, and continue to the next exit. Waterfront paths have their own walkers; standing figures, boat crews, and drivers also have gentle idle motion.
- Layered pigment glazes, moving wind ripples, curling boat wakes, varied cloth colors, and spring greens enrich the painted finish. Ordinary buildings use muted unglazed gray tiles in both palettes.
- Pause life freezes the whole scene. Reduced-motion preference starts paused.
- Compare the ink treatment with the plain model, and adjust ink softness.
- Open the reference crop to compare with the original painting.

## Structure

- `src/Mock3D.tsx`: bilingual interface, camera, and animation clock.
- `src/bridgeStudy.ts`: modeled bridge, buildings, trees, horse carts, figures, and boats.
- `src/passageLayout.ts`: bank outlines, building footprints, bridge landings, and boat sizes.
- `src/pedestrians.ts`: seeded fixed-step street and waterfront crowd simulation.
- `src/passageLife.ts`: horse-cart motion, river traffic, ripples, and planting.
- `src/boatWakes.ts`: reusable fading stern-wake buffers.
- `src/peopleMotion.ts` and `src/crowd.ts`: individual activity schedules and shared animated figure geometry.
- `src/passageSpace.ts`: shared placement clearances and reserved traffic routes.
- `src/paintMaterial.ts` and `src/inkFinish.ts`: pigment and ink rendering.
- `docs/3D_STUDY.md`: implementation notes and historical changes.
- `docs/STREET_LIFE_AND_WATERCOLOR.md`: roof-color research, crowd behavior, and painting techniques.

This is an artistic interpretation of the supplied passage. Automated checks cover geometry, animation, and desktop/mobile Chromium interactions. Physical iOS/Android performance remains unmeasured.
