# WeedsJS API

[Live lab](https://maxliebscher.github.io/WeedsJS/) · [Quick start](../README.md#quick-start) · [Light study](https://maxliebscher.github.io/WeedsJS/example.html)

[Grass](#grass-settings) · [Crops](#crops) · [Vineyards](#vineyards) · [Biomes](#biomes) · [Flower strips](#flower-strips-and-habitat-masks) · [Surface](#surface-and-lighting) · [Growth](#growth-and-mowing) · [Wind](#shared-weather) · [Performance](#costs-and-limits)

## Scene setup

WeedsJS uses Three.js r187 and TSL. Create a `WebGPURenderer` from `three/webgpu` with WebGPU or its WebGL 2 fallback. The classic `WebGLRenderer` cannot run these materials.

Import any factory from `weedsjs`. Grass and crop factories are also available through `weedsjs/grass` and `weedsjs/crops`. Geometry and mipmapped material maps are generated at runtime. The host scene owns the terrain, camera, environment, lights and render loop.

```js
import * as THREE from 'three/webgpu'
import { createGrass } from 'weedsjs'

// This example assumes a ground plane at y = 0 and an already lit scene.
const grass = createGrass({ style: 'meadow', extent: 6, seed: 144 })
scene.add(grass.group)

// Call inside the application's own frame loop, before rendering.
function draw(elapsedSeconds) {
  grass.update(camera, elapsedSeconds, 0.6)
  renderer.render(scene, camera)
}

// When unloading this field, call grass.dispose().
```

Use a lit scene. A hemisphere light, ambient light or `scene.environment` provides fill. Directional, point and spot lights supply direct illumination. For a first check try `new THREE.HemisphereLight(0xdce9ff, 0xe5ccab, 1.3)` and a directional light with intensity 4. With no light the grass is dark. The module does not change exposure or enable shadows. Use `antialias: true` on your renderer for best edge coverage.

## Crops

<p align="center">
  <a href="https://maxliebscher.github.io/WeedsJS/?crop=barley&amp;view=near"><img src="media/barley.webp" width="32%" alt="Barley in a crosswind"></a>
  <a href="https://maxliebscher.github.io/WeedsJS/?crop=sunflower&amp;view=near&amp;maturity=52"><img src="media/sunflower.webp" width="32%" alt="Sunflower at full bloom"></a>
  <a href="https://maxliebscher.github.io/WeedsJS/?view=cob&amp;maturity=96&amp;light=noon"><img src="media/maize.webp" width="32%" alt="Ripening maize"></a>
</p>

Use `createCrop` for any of the eleven species below. Each stand intermingles three plant shapes with a shared planting pattern and wind field. Rows run along local Z. Rotate the group around Y to change the planting direction.

```js
import { createCrop, createGrassWind } from 'weedsjs'

const wheat = createCrop({
  species: 'wheat', extent: 12, seed: 713,
  rowSpacing: 0.16, spacing: 0.063, jitter: 0.6,
  heightAt: (x, z) => terrain.height(x, z),
  densityAt: (x, z) => terrain.isPath(x, z) ? 0 : 1,
  wetness: 0.55, drought: 0.12, maturity: 0.63
})
terrain.group.add(wheat.group)
const wind = createGrassWind(0.55, 0.2)

function draw(seconds, dt, stage) {
  wind.advance(dt, 0.68, 0.22)
  wheat.setGrowth(stage)
  wheat.update(camera, seconds, wind)
  renderer.render(scene, camera)
}
```

| Species | Nominal height | Row spacing | In-row spacing | Visible character |
| --- | ---: | ---: | ---: | --- |
| `maize` | 2.28 m | 74 cm | 22.5 cm | Folded leaves, opening husks, kernels, silks and tassels |
| `wheat` | 0.98 m | 16 cm | 6.3 cm | Upright spikes with paired, overlapping scales |
| `barley` | 0.92 m | 16 cm | 7.1 cm | Nodding heads, long awns and a shared local lean |
| `rapeseed` | 1.24 m | 28.5 cm | 15.5 cm | Branches, four-petaled flowers and ripening pods |
| `sunflower` | 1.90 m | 70 cm | 32 cm | Bud, interleaved rays, spiral disc florets and a nodding ripe head |
| `potato` | 0.65 m | 75 cm | 32 cm | Compound foliage, white or lilac flowers and green berries above ground |
| `beet` | 0.47 m | 50 cm | 22 cm | Sugar beet crown, broad curved blades and a pale central vein |
| `oats` | 1.04 m | 16 cm | 8.5 cm | Open panicles with pendant spikelets |
| `rye` | 1.41 m | 15 cm | 7.2 cm | High blue-green culms, slender spikes and short awns |
| `flax` | 0.82 m | 16 cm | 9 cm | Blue flowers followed by round capsules |
| `buckwheat` | 1.02 m | 25 cm | 15 cm | Pale flower clusters, red-tinged stems and angular seeds |

The read-only `cropProfiles` export contains the art-directed defaults. API distances use meters. `species` defaults to `'wheat'`. Positive `density` divides the in-row spacing. `jitter` from 0 to 1 loosens the planting lattice, with more variation along a row than across it. `heightVariation` defaults to 0.16. Both the local stand and the individual stalk influence height and ripening.

Crops share `extent`, `seed`, `quality`, `distance`, `height`, `growth`, `receiveShadow`, `windDirection`, the terrain and placement callbacks, `group`, `groundColorNode`, `update`, `setHeight`, `setGrowth`, `setConditions` and `dispose` with grass. `setGrowth(0)` hides all crop geometry. At positive progress, leaves and reproductive structures unfold from their attachment points. The cut height and local mowing callback apply only to grass. Recreate a field to change the species, spacing, masks or density.

Small grain and bright flowering heads can glint when their projected widths approach one pixel. Wheat, barley, oats, rye, rapeseed and buckwheat gradually blend their smallest contrasting colors toward the local canopy color. The vertex shader uses camera zoom and viewport resolution. Set `prefilter: false` on `createCrop` to skip this step for an offline renderer that already integrates many samples.

### Keeping crowns apart

Each stand reserves a species-specific root gap within its planting cells. Use `clearance` in meters to adjust it or `clearance: 0` for unrestricted jitter. Read `plot.clearance` for the effective gap, capped at 94% of the smaller planting interval. The two reserved half-gaps agree across tile boundaries. The gap stays fixed through growth, quality changes, wind and camera motion. Foliage and flexible tips may overlap. There is no leaf collision solver.

For mixed layers, plant the taller stand first. For example, `densityAt: (x, z) => tall.hasRootNear(x, z, .18) ? 0 : 1` leaves an 18 cm radius around its crowns. This probe uses only the intersecting cells of the seeded planting grid. It includes masked placement and ignores current visibility and season. Use deterministic callbacks. The query works on crops, tall grasses, wildflowers and understory stands. Grass tufts use their own clump distribution.

### Maize close-up

Each stalk has a larger upper ear and a smaller lower ear. Their husks curl as the plant matures. The open sector has rounded kernel geometry with irregular rows. A fourth, close-range index prefix adds the kernels only when the ears can open and the camera is nearby. The cutoff is 1.82 m on High and 1.16 m on Eco, measured to the ear region. Distant husks retain a narrower opening to keep the fine details stable.

Try `?view=cob&maturity=96` in the lab. Drag **Maturity** from 60% to 100% in **Corn cob** view. The camera finds a stalk in a spaced observation row along the outer edge. That spacing is a lab-only density mask. Production fields use the planting options passed to `createCrop`.

### Sunflowers

`createCrop({ species: 'sunflower' })` shares a generated 256 × 256 map across all sunflower plots. It encodes the spiral pattern of 987 florets, pollen, petal folds and leaf veins. The convex head changes pitch as it ripens. Rays and seeds move with the same neck. The lab's **Detail** camera finds a real outer flower. Set **Maturity** near 50% to see the rays or above 90% for a bowed seed head.

## Vineyards

<p align="center">
  <a href="https://maxliebscher.github.io/WeedsJS/?crop=vineyard&amp;view=training&amp;training=y&amp;growth=24&amp;light=noon"><img src="media/double-arch.webp" width="32%" alt="Y double arch at early growth"></a>
  <a href="https://maxliebscher.github.io/WeedsJS/?crop=vineyard&amp;view=near&amp;maturity=78&amp;light=noon"><img src="media/grapes.webp" width="32%" alt="Individual berries changing color"></a>
  <a href="https://maxliebscher.github.io/WeedsJS/?crop=vineyard&amp;view=far&amp;training=lyre&amp;light=noon&amp;wide"><img src="media/vineyard.webp" width="32%" alt="Lyre training and alternate alleys"></a>
</p>

```js
import { createVineyard } from 'weedsjs'

const vines = createVineyard({
  training: 'arch', seed: 713, extent: 18,
  heightAt: (x, z) => terrain.height(x, z),
  densityAt: (x, z) => terrain.isPath(x, z) ? 0 : 1,
  maturity: 0.88, growth: 1
})
terrain.group.add(vines.group)
// In the host frame loop
vines.setGrowth(stage)
vines.setConditions({ maturity, wetness, drought })
vines.update(camera, seconds, wind, contact)
```

Rows run along local Z. Choose `training` at construction. The layout, permanent wood, wires and young shoots all follow that choice.

| Training | Layout | Row spacing | Vine spacing | Post spacing |
| --- | --- | ---: | ---: | ---: |
| `arch` | One long cane bends back to the lower wire along the row. | 2.25 m | 1.10 m | 3.30 m |
| `y` | Two shorter canes arch in opposite directions along the row under one canopy. | 2.25 m | 1.40 m | 4.20 m |
| `lyre` | The stock and support open across the row and carry two separate canopy walls. | 3.20 m | 1.10 m | 3.30 m |

**Y double arch.** At default scale three vines fit between two posts. Each 2.50 m post extends 0.70 m into the ground. Both arms rise from a 0.54 m head, curve over the 0.92 m wire and turn down to the 0.70 m tie wire. Each arm adapts to its own share of the space between neighbouring trunks and posts. Changing the density or jitter moves the attachments with the wood. Choose **Vine form** at low **Growth** to inspect the bends. **Tune → Rows** shows the current spacing and post dimensions.

The double arch is a visual preset based on [Pfalz vineyard training](https://www.pfalz.de/de/pfalz-geniessen/pfaelzer-wein/im-weinberg/arbeiten-im-weinberg/reben-biegen-und-binden) and [LVWO Weinsberg's guide to vine and post spacing](https://lvwo.landwirtschaft-bw.de/%2CLde/Startseite/Fachinformationen/Ueberlegungen%2Bzur%2BRebenerziehung%2Bund%2BDrahtrahmengestaltung). The table gives nominal distances in meters. Override `rowSpacing` across rows and `spacing` along rows. The final in-row spacing equals `spacing / density`, with a minimum of 0.80 m for the double arch. Posts enclose a whole number of planting intervals. Read `vineyardLayout(options)` before building or `vines.layout` afterwards for the base dimensions, including `spacing`, `vinesPerBay`, `span`, `headHeight` and `postHeight`. Height controls scale the vertical dimensions at render time.

Wire height interpolates between the terrain samples at the posts. Local variation affects the free growth above the wood. Choose a wider row pitch for a wide canopy. A placement mask removes individual vines. Supports remain in occupied bays and can span gaps. Split the rows into separate plots for crossings that must be clear of wire.

`setGrowth(0)` keeps the rooted stock, old wood and supports. The asymmetrical head includes old stubs and cut faces. New growth carries the leaves and fruit. `maturity` colors individual berries from green through rose to violet and bronzes older leaves. The default is 0.88 for a standalone vineyard. **Vine form**, **Head** and **Detail** frame the support, the pruning cuts and the grapes. Lower **Growth** to inspect the skeleton. The lab combines vines with a separate track layer in `vineRows` in [`lab/plots.js`](../lab/plots.js). Choose **Tune → Rows → Between rows** to compare alternating worked alleys with continuous grass. **Wheel wear** affects both kinds. The library keeps the layers independent so a host can reuse its own floor.

```js
import { createBiome } from 'weedsjs'

const aisles = createBiome({
  biome: 'tracks', rowSpacing: vines.layout.rowSpacing, alleys: 'alternate',
  heightAt: (x, z) => terrain.height(x, z),
  seed: 713, extent: 18, disturbance: .78, flowers: .68
})
terrain.group.add(aisles.group)
const ground = aisles.groundColorNode(positionLocal.xz, vines.groundColorNode(positionLocal.xz))
groundMaterial.colorNode = ground
// Update the cover with the same camera and wind as the vines.
aisles.update(camera, seconds, wind, contact)
```

Import `positionLocal` from `three/tsl` and use the same local XZ frame for the terrain, vines and cover. With positive `rowSpacing`, the central lane lies at x = 0 and the stocks sit halfway between lane centers. `alleys: 'alternate'` keeps that lane green and works every odd lane on either side. The default `'grass'` keeps all lanes green. With zero row spacing a single track meanders across the field. Adjust `gauge` and `trackWidth` in meters, and `disturbance` in [0, 1].

For custom placement use `createTrackProfile({ rowSpacing: 2.25, wear: .78, alleys: 'alternate' })`. Read `sample(x, z)` for the lane, stock distance, wheel masks, soil and plant weights. Its `grass` and `weeds` callback sets work with the individual factories. `groundColorNode(xz, grassColor, soilColor)` uses the same lane geometry in the vertex shader. Use enough receiving terrain vertices to resolve each rut.

## Biomes

<p align="center">
  <a href="https://maxliebscher.github.io/WeedsJS/?biome=tracks&amp;wide"><img src="media/tracks.webp" width="32%" alt="Field tracks"></a>
  <a href="https://maxliebscher.github.io/WeedsJS/?biome=garden&amp;view=near"><img src="media/garden.webp" width="32%" alt="Hollyhocks and sage in a garden bed"></a>
  <a href="https://maxliebscher.github.io/WeedsJS/?biome=reeds&amp;view=near&amp;light=sunset"><img src="media/reeds.webp" width="32%" alt="A stand of reeds"></a>
</p>

```js
import { createBiome } from 'weedsjs'

const bank = createBiome({
  biome: 'floodplain', seed: 713, extent: 18,
  heightAt: (x, z) => terrain.height(x, z),
  densityAt: (x, z) => terrain.isPath(x, z) ? 0 : 1,
  moistureAt: (x, z) => terrain.moisture(x, z), // 0..1
  flowers: 1.1
})
terrain.group.add(bank.group)
bank.update(camera, seconds, wind, contact)
```

| Biome | Nominal canopy | What changes across the site |
| --- | ---: | --- |
| `meadow` | 0.93 m | A low sward with stands of tall grasses, poppies, cornflowers and chamomile |
| `dry` | 0.78 m | A shorter, more mature grassland with a looser upper canopy |
| `floodplain` | 1.88 m | A winding moisture gradient from open meadow to a reed fringe |
| `reeds` | 1.88 m | Dense reed plumes with pockets of cattails |
| `thicket` | 1.18 m | Bowed blackberry canes with blossoms and ripening fruit, nettles and a flowering fringe |
| `garden` | 1.90 m | Groups of pink, cream and wine-red hollyhocks above violet sage |
| `tracks` | 0.48 m | A winding pair of ruts, low grass in the middle and a flowering shoulder |

The site model is sampled at planting time. `moisture` and `disturbance` set averages. Deterministic `moistureAt` and `disturbanceAt` functions replace those channels, including the built-in river gradient. Supply local coordinates in meters and return values in [0, 1]. `densityAt` masks all layers. `heightScaleAt` changes the local size and `windExposureAt` controls shelter. `flowers` scales wildflower cover. Set it to zero to skip that layer. `variation` ranges from 0 to 2. Read `bank.sample(x,z)` for the site weights. The values describe placement probabilities and mixture weights. They are independent of camera culling.

For a garden bed or bramble edge, supply `edgeAt(x,z)` as the signed distance from the edge and `width` in meters. Upper layers fade into the strip from 0 to `width`. Grass continues outside the strip. Without an edge function, `width` sets the scale of the patches. In a garden, `flowers` controls both perennial layers. In a thicket it controls the wildflower fringe. Small plants leave room at taller crowns. Use `createUnderstory({ species: 'bramble' })` for a single stand or choose `'nettle'`, `'hollyhock'` or `'sage'`. Their nominal heights are 1.18, 1.04, 1.90 and 0.66 m in `understoryProfiles`. The default maturity for individual stands is 0.49.

All layers share the weather, contact and growth controls. `setHeight(meters)` scales their nominal heights together. `groundColorNode` supplies the underlying grass color. The host provides the ground and any river or water surface. Call `bank.dispose()` to release all layers together. Use `createTallGrass({ species: 'hay' })` for the upper meadow layer alone or `createTallGrass({ species: 'reeds', cattailAt: (x,z) => 0.18 })` for just the reed stand. See `biomeProfiles` and `tallGrassProfiles` for defaults.

## Flower strips and habitat masks

Open `?margin&light=noon`. **Habitat** sets the width, flower density, soil moisture, disturbance and height variation. Compare a narrow path edge with a wider verge from **Overview**. With **Surface → Maturity** the blooms give way to seed heads. **Light study** isolates the flowers under a moving shadow.

`createMarginProfile()` supplies three sets of placement callbacks. Use all three together or pass just one to an existing plot. This example follows a winding boundary and a moisture gradient on a shared local terrain.

```js
import { createGrass, createCrop, createWildflowers, createMarginProfile } from 'weedsjs'

const options = { extent: 12, heightAt: (x, z) => terrain.height(x, z) }
const verge = createMarginProfile({
  width: 2.8,
  edgeAt: (x, z) => x - 0.6 * Math.sin(z * 0.7),
  moistureAt: (x, z) => Math.min(1, Math.max(0, 0.48 + 0.04 * z)),
  coverAt: (x, z) => terrain.isBlocked(x, z) ? 0 : 1
})
const layers = [
  createGrass({ ...options, ...verge.grass, style: 'meadow' }),
  createWildflowers({ ...options, ...verge.wildflowers, seed: 744 }),
  createCrop({ ...options, ...verge.crop, species: 'wheat', seed: 784 })
]
for (const layer of layers) terrain.group.add(layer.group)

// Advance a shared wind only once each frame, then update each layer.
function updateVerge(camera, seconds, wind, contact) {
  for (const layer of layers) layer.update(camera, seconds, wind, contact)
}
```

- `edgeAt(x,z)` returns signed meters. The path is negative, the verge begins at zero and the crop starts near `width` (default 2.8 m). A soft, uneven overlap lets some flowers grow between the first rows. The default edge is `x`.
- `moisture` (0.43) and `disturbance` (0.56) set the average site conditions. The optional callbacks `moistureAt` and `disturbanceAt` replace the respective procedural fields. Each returns a value from 0 to 1. `coverAt` scales all three layers, with 0 excluding roots.
- `verge.sample(x,z)` reports distance, local moisture (`damp`), disturbance (`open`) and three flower weights. Open soil favors poppies. As ground becomes saturated the mix thins and grass fills in. These are art controls for placement. Surface wetness describes recent rain and changes the shader independently.
- For a custom mixture use `createWildflowers({ mixAt: (x,z) => ({ poppy: 2, cornflower: 1, chamomile: 1 }) })`. Nonnegative weights are relative. A zero total or `null` skips the plant. Without a callback all three types occur in roughly equal numbers. `densityAt` is a separate acceptance probability. Scale it to adjust cover while keeping the remaining roots in place. Changing the separate `density` option changes spacing.
- Keep placement callbacks deterministic. Recreate affected layers after a mask edit. The templates share one material and the crop system's streaming, contact and wind. On unload call `dispose()` on each layer. The host owns the ground. Blend the layers' optional `groundColorNode` results along the same edge if needed. The lab example is in `flowerStrip` in [`lab/plots.js`](../lab/plots.js).

## Surface and lighting

```js
// All three parameters are optional and independent in [0, 1].
wheat.setConditions({ wetness: 0.9, drought: 0.35, maturity: 0.8 })
grass.setConditions({ wetness: 0.9 })
```

**Wetness** darkens pigment and adds a filtered, view-dependent surface reflection. **Drought** cures leaves, reduces transmission and makes crop leaves droop. **Maturity** shifts the palette and drives the transition from flowers to pods on rapeseed and to seed heads on the verge. **Growth** controls structure separately. Dry stems can be wet after a shower. Defaults are 0 for wetness and drought, 0.5 for grass, tall grasses and wildflowers, 0.6 for crops and 0.88 for vines. Mixed biomes use the values in `biomeProfiles`. A manually chosen maturity follows the user between lab views. Omitted values persist. These field-wide uniforms can change every frame without replanting. The response is a visual approximation, with no simulation of soil water or agricultural yield.

The sky belongs to the demo scene. Add the environment and fog that fit your own scene.

The material uses shadowed direct illumination for wrap lighting, leaf transmission and highlights. Sky and environment light provide fill. Enable shadows on the renderer and the light, then mark the host objects that cast them. Plants receive those shadows by default. Crops, tall grasses, wildflowers, understory and vines can also use `castShadow: true`. In mixed borders this option applies only to the woody and herbaceous upper layers. Use a short range for casters. The streamed set is chosen for the viewing camera, so off-screen plants can be absent from a light's view. Within the foliage, height and local exposure approximate canopy occlusion. There is no separate per-leaf shadow pass. See [`lab/example.js`](../lab/example.js) for a rotated plot, a camera rig, a terrain mask and a cached directional shadow.

Pass `true` as the fifth argument of `update` for wind, pigment and contact in RGB. Use `'surface'` for local wetness, drought and maturity or `'normals'` for view-space normals. These views go through the renderer's fog and output transform.

## Grass settings

[![Meadow, painterly and lawn styles at midday](media/grass.webp)](https://maxliebscher.github.io/WeedsJS/?grass&light=noon)

| Option | Meaning |
| --- | --- |
| `style` | `'meadow'`, `'painterly'` or `'lawn'`. Numeric 0, 1 and 2 also work. |
| `extent` | Half-width in local meters. The default 18 covers a 36 × 36 m square centered on the origin. |
| `heightAt(x,z)` | Ground height in local meters. Defaults to zero. Sample the same height field as your terrain. |
| `densityAt(x,z)` | Acceptance probability from 0 to 1. Use 0 under paths, buildings and water. Blade tips can lean beyond a boundary. |
| `heightScaleAt(x,z)` | Local length multiplier after clustering. Use 1 for full height, 0.25 for a short verge and 0 to omit the tuft. |
| `clumping` | Root attraction from 0 (even scatter) to 1. Meadow 0.66, painterly 0.77, lawn 0.055. |
| `patchSize`, `clumpSize` | Typical spacing of broad patches and the smaller clumps within them, in local meters. Defaults 2.65 and 0.46. The spacing sets the scale of attraction. |
| `seed`, `density` | Repeatable scatter seed and positive density multiplier. Defaults are 713 and 1. |
| `height`, `width` | Nominal length and base width in meters. Blade length varies by site, tuft and individual leaf. Bending reduces upright height. |
| `heightVariation`, `widthVariation` | Spread controls from 0 to 1. Meadow 0.46 and 0.47, painterly 0.37 and 0.47, lawn 0.11 and 0.33. |
| `seedHeads` | Target fraction of tufts with a seed stem, from 0 to 1. Local maturity affects the actual fraction. Meadow 0.083, painterly 0.05. Lawn always stays cut. |
| `growth`, `cutHeight` | Initial growth in [0, 1] and cut height in meters. Growth defaults to 1. Default cuts are 6.5 cm for tall grass and 3.2 cm for lawn. |
| `growthNode(xz, progress, seconds)` | Optional TSL function returning local growth in [0, 1]. |
| `windExposureAt(x,z)` | Optional CPU wind mask from 0 (sheltered) to 1 (exposed). |
| `root`, `fresh`, `dry` | Optional colors accepted by THREE.Color. |
| `windDirection` | Local [x, z] direction for scalar wind. Defaults to [0.93, 0.36]. |
| `distance` | Maximum horizontal tile-center distance in local meters. Default 22. |
| `quality` | 1 for High or 0 for Eco. Eco retains a deterministic subset of the scatter. |
| `receiveShadow` | Defaults to true. Use the host's shadow map. Grass does not cast a separate shadow per blade. |

The export `grassProfiles` contains the three read-only style presets. The field is Y-up. Attach its group to the same parent as the terrain. Camera rigs and transformed plots are supported. Terrain, density, height-scale and wind-exposure callbacks are sampled lazily in local coordinates and should be deterministic. Recreate the field after changing them. Pick the terrain for pointer input. GPU-deformed blades do not participate in CPU raycasting.

```js
const grass = createGrass({
  style: 'lawn', height: 0.09, width: 0.014,
  heightAt: (x, z) => terrain.height(x, z),
  densityAt: (x, z) => terrain.isPath(x, z) ? 0 : 1
})
terrain.group.add(grass.group)

// Vector wind uses world axes. Its length controls strength.
// Contact positions are world coordinates and the radius is in field units.
const wind = new THREE.Vector3(0.5, 0, -0.3)
grass.update(camera, seconds, wind, {
  x: actor.x, y: actor.y, z: actor.z, strength: 1, radius: 0.53
})
```

Pass absolute elapsed seconds. A numeric wind value of zero freezes wind. Contact is optional, instantaneous and local to one actor. Fade strength back to zero for recovery.

For a worn footpath, use your path’s signed distance in meters. Positive values are outside the path. Density fills in first, then blade length rises gradually over a wider shoulder.

```js
const verge = createGrass({
  style: 'meadow',
  height: 0.59,
  heightAt: (x, z) => terrain.height(x, z),
  densityAt: (x, z) => THREE.MathUtils.smoothstep(pathDistance(x, z), 0, 0.16),
  heightScaleAt: (x, z) => 0.16 + 0.84 * THREE.MathUtils.smoothstep(pathDistance(x, z), 0.02, 0.84)
})
```

To match distant ground, optionally assign `groundMaterial.colorNode = grass.groundColorNode(positionLocal.xz)` with `positionLocal` from `three/tsl`. This evaluates the palette at terrain vertices. Use a tessellated mesh whose geometry is already in field XZ coordinates. Blend the result through your own ground mask to preserve paths and other materials. The field never creates or replaces your terrain.

## Growth and mowing

`setHeight(meters)` changes the nominal mature blade length and updates culling bounds. `setGrowth(progress, cutHeight)` sets the current stage without reseeding or uploading instance data. Stage 0 is the cut, 1 restores the full stand. Both parameters can be scrubbed in either direction. A uniform zero-height cut skips the blades entirely at stage 0. The terrain is still owned by the application.

```js
import { createGrass, createGrassWind } from 'weedsjs'
import { abs, mix, sin, smoothstep } from 'three/tsl'

const grass = createGrass({ style: 'meadow', cutHeight: 0.045 })
scene.add(grass.group)
const wind = createGrassWind(0.6, 0.15)
let cutAt = null

function mow(seconds) {
  cutAt = seconds
}

function draw(seconds, deltaSeconds) {
  // Eight seconds is a preview duration. Any simulation clock can drive it.
  const progress = cutAt === null ? 1 : Math.max(0, Math.min(1, (seconds - cutAt) / 8))
  grass.setGrowth(progress)
  wind.advance(deltaSeconds, 0.85, 0.25)
  grass.update(camera, seconds, wind)
  renderer.render(scene, camera)
}
```

For a local cut, supply a TSL callback that returns one float per tuft. It receives the local XZ position, global growth progress and elapsed seconds as shader nodes. The example below keeps the surrounding meadow mature. Replace the distance function with a host mask or timestamp texture if your project already tracks mowing.

```js
grass.setGrowthNode((xz, progress) => {
  const center = sin(xz.y.mul(0.91).sub(3.43)).mul(0.77)
  const outside = smoothstep(0.57, 0.74, abs(xz.x.sub(center)))
  return mix(progress, 1, outside)
})

// To switch back to whole-field growth later, call grass.setGrowthNode(null).
```

Set the callback when the mask formula changes. Changing the callback swaps the material graph and may compile a shader. Keep the same callback while animating and drive progress or other uniforms instead. A local mask retains the mature mesh budget because the same tile can include both short and tall grass.

A cut is a target length above the soil. Blade tilt, uneven edges and species variation affect visible height. The analytic growth curve varies by plant and blade. Stems appear late. This is a visual approximation with no stored history per plant.

## Shared weather

Pass a number for wind along the preset’s local bearing. A fixed world vector such as `{x: 0.6, z: 0.15}` drives a steady breeze in world XZ. For changing direction or strength, share one `createGrassWind(x, z)` across all plots. Call `wind.advance(deltaSeconds, targetX, targetZ)` once per simulation step before updating any fields. This smooths steering and integrates travel continuously. A moving wind uses two world units per second at strength 1. Set `wind.gusts` between 0 for constant pressure and 1 for full gusts. For replay, start with the same initial wind and inputs. Freeze both elapsed time and the wind step when pausing.

If the host already integrates horizontal air motion, pass `{x, z, offsetX, offsetZ, gusts}`. The two offsets are cumulative travel in world units. The shader handles local bending, lag and flutter. It does not read other weather systems automatically.

Use `windExposureAt(x, z)` to sample a static shelter map during placement. For example, `x => THREE.MathUtils.smoothstep(x, -0.6, 0.6)` shelters the west half of the plot. A value of zero blocks both gusts and tip flutter, while contact still works. Obstacles do not automatically block wind.

## Costs and limits

A vineyard uses two instanced batches for supports and up to nine for the three stock shapes at three distances. The closest tier carries individual berries, leaf serrations and detailed pruning cuts. Farther away, the cluster silhouette replaces individual berries. A full biome updates several layers, each with its own detail tiers. For large areas, apply density masks and use the smallest combination of layers that supplies the silhouettes you need. The lab's comparison renders multiple independent views.

Crops use a moving window of 2.5 m tiles with stable signed row and stalk identities. Each instance has 12 floats. When the view changes, the CPU culls tiles, tests conservative bounds for individual plants and gathers survivors into reusable GPU buffers by shape and detail level. With a fixed camera and height, wind and surface controls only change uniforms. The first update and large teleports can synchronously populate many rows. Reduce distance, density or quality for constrained devices. Distance is a horizontal radius. Altitude above the stand also reduces the fine detail tier. Beyond 22 m, progressively fewer broad silhouettes fill the far field. A closer tile appends newly eligible ranks without resampling the retained prefix. A fourth, very close detail tier is reserved for maize kernels and blackberry drupelets. Call `update` for the camera before each view you render.

The **Clumps on / off** button compares the same underlying scatter and seed. A progressive best-candidate pattern is shifted, reflected and jittered per tile. At placement time, two continuous fields gather roots around curved growth centers. Each center can occupy its full cell and has its own bearing, length, width, bend and strength. Nearby tufts share part of its lean. A broad patch reduces the fine pull near its core so that intersecting clumps do not concentrate the same roots twice. Both scales taper smoothly at the outer plot boundary.

Try **Tune → Scatter**. **Patch spacing** controls broad structure in meters. **Clump spacing** controls smaller groups in centimeters. **Clumping** sets how strongly a style uses both. In the API, use meters for both distances. For example, `createGrass({ style: 'meadow', patchSize: 1.8, clumpSize: 0.29 })` groups the same budget more finely. For patch settings, recreate the field after the user finishes editing.

Clumping changes where tufts grow, their local lean, vigor and pigment. The host samples masks and terrain at those final positions. Unmasked root counts stay constant for a given quality and density. Camera distance and masks can change visible counts. Each placement checks up to nine nearby centers per scale. The extra CPU work occurs as tiles fill. There are no additional vertex attributes, textures, draw passes or per-frame clump queries.

Three-meter tiles reuse buffers around the camera. Extending the plot does not allocate the entire plot. Raising the view distance increases the number of resident tiles roughly quadratically. Each reserved tuft takes 64 bytes of instance attributes, or 68 bytes with the optional wind mask. On High, a full meadow tile holds 1,287 tufts and a lawn tile holds twice that. Large plots add a fourth size to the three buffer pools. When both extent and view radius exceed 15 m, far grass uses shared pages of at least 2,048 instances. Nearby tiles keep their own buffers. Their original sample sequence resumes when the camera returns. Generation grows in small batches near the camera. A teleport can require a synchronous refill.

The blade material approximates thin-leaf light transmission and canopy occlusion. It does not simulate multiple scattering or support rectangular area lights. Blade shoulders start at 63% of the base width for meadow, 60% for painterly and 54% for lawn, widening to 85% with distance. Ears catch the strongest grain highlight at their widest point. Tall stems bend less sharply in the wind. Mesh rings collapse before switching from four segments to two and finally one. Lawn starts at two. For a uniform fresh cut, the near tall-grass mesh uses 42 triangles per tuft, including seven basal shoots. The mature mesh uses 56. Both address 70 vertices. The extra shoots fade before the detail switch. The last part of the range blends toward the diffuse response of the ground cover. Leaf-to-leaf intersection and subpixel aliasing remain possible, especially with very fine stems.

### Large fields

Use `extent: 512, distance: 52` for a 1,024 m square with a 52 m moving window. The extent is a half-width. The camera, terrain and all placement functions use the same local meters. Append `&wide` to an individual grass or crop view or to a mixed biome in the lab to try this. The test camera and receiving terrain cover a small part of that virtual plot. The multi-panel comparison and flower strip keep the small plot.

At the default nominal range, short grass in a border or beneath vines ends at 14 m on High and 10 m on Eco. The upper canopy continues past it. Longer explicit ranges above 22 m extend both layers. The first call can take longer than a frame. Prepare a field before revealing it. Test camera travel as well as standing still. A single shared 256 × 256 single-channel mipmapped texture supplies ground variation for biomes, potato and beet fields when their ground color nodes are requested. Dispose of each field when retiring it.

## Lab controls

The lab starts with six panels. Use **Crops 7–12** to change sets. Each set includes six of the twelve plots, counting the vineyard. Choose **Grass** for the three grass presets or **Biomes** for the flower strip and mixed habitats. Select a plant name to fill the viewport, then **Compare all** to return. Use **Tune → Rows** for planting distance and jitter or **Tune → Surface** for weather, maturity and inspection modes. UI values use percentages. **Light study** opens the selected plant and copies all three surface values. With multiple plants visible it starts with the first one.

Try `?crop=barley&view=near`, `?light=cloud&wetness=95&tune=surface` or `?grass`. Drag to look around, use WASD to walk and Shift to run. The camera, wind and sun are shared. Try `?look=0&light=noon&seed=144` to open a single daylight meadow, `?even` to disable clustering or `?pause` to freeze the initial wind. Open **Tune** to change growth, cut height, mature size, scatter and wind. **Mow all** and **Mow strip** select the cut. **Regrow** runs an eight-second cycle. The lab starts at a common 4.5 cm cut for easy comparison. Try `?strip&look=0&view=far&tune=growth` for a mown path or `?shelter&look=0&tune=wind` to test shelter. High is capped at 60 FPS and Eco at 30. On High, individual daylight views of vineyards, broad-leaf row crops, gardens and thickets reuse a 1,024 × 1,024 shadow map when only wind moves. The shadow silhouette refreshes for camera, planting, light and growth changes. Fine wind motion stays out of that pass. Eco and the comparison skip plant shadow casting. The independent light study caches one shadow map while the sun stays fixed.

[Back to the lab](https://maxliebscher.github.io/WeedsJS/) · [Back to the README](../README.md)
