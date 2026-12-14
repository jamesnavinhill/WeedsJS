<h1 align="center">WeedsJS</h1>
<p align="center">Procedural grass, wild plants, crops and vines for <strong>Three.js</strong> · WebGPU &amp; WebGL 2</p>

<p align="center">
  <a href="https://maxliebscher.github.io/WeedsJS/"><img src="docs/media/open-lab.svg" width="328" alt="Launch live demo"></a>
</p>

<p align="center">
  <a href="https://maxliebscher.github.io/WeedsJS/"><img src="docs/media/field-loop.gif" width="100%" alt="Mullein and chicory in a breeze, a dandelion setting seed, Virginia creeper turning red and a ball parting meadow grass"></a>
</p>

<p align="center">
  <a href="https://maxliebscher.github.io/WeedsJS/plants.html">Plant library</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="docs/API.md">API guide</a> ·
  <a href="https://maxliebscher.github.io/WeedsJS/example.html">Light study</a> ·
  <a href="LICENSE">MIT license</a>
</p>

WeedsJS grows plants from a seed and a few functions that describe your terrain. It generates plant geometry and material maps in JavaScript. The geometry API works in a browser, a worker or Node.js. Your scene supplies the light, shadows, fog and wind. Nearby plants show individual kernels, petals and berries. Distant fields use simpler shapes and reuse instance buffers as you move.

## Plant library

<p align="center">
  <a href="https://maxliebscher.github.io/WeedsJS/plants.html?site=pasture"><img src="docs/media/pasture.webp" width="32%" alt="Clover, daisies and dandelions in a short pasture"></a>
  <a href="https://maxliebscher.github.io/WeedsJS/plants.html?site=path"><img src="docs/media/edge.webp" width="32%" alt="Broadleaf plantain along a worn path"></a>
  <a href="https://maxliebscher.github.io/WeedsJS/plants.html?site=gateway"><img src="docs/media/gateway.webp" width="32%" alt="Climbers and joint plants around an arched gate"></a>
  <br>
  <a href="https://maxliebscher.github.io/WeedsJS/plants.html?site=verge"><img src="docs/media/verge.webp" width="32%" alt="Yellow mullein and blue chicory above the verge"></a>
  <a href="https://maxliebscher.github.io/WeedsJS/plants.html?site=woodland"><img src="docs/media/woodland.webp" width="32%" alt="A stand of unfolding woodland ferns"></a>
  <a href="https://maxliebscher.github.io/WeedsJS/plants.html?site=wetland"><img src="docs/media/wetland.webp" width="32%" alt="Sedges, rushes, cattails and yellow flag iris along the water"></a>
</p>

[Open the plant library](https://maxliebscher.github.io/WeedsJS/plants.html) or select a habitat above. **Habitats** includes a grazed pasture, a path edge, an old gateway, a vineyard verge, a woodland edge and a pond margin. Mow the pasture and select a plant name to inspect what remains. At the gateway, use **Edit vine** to train the grapevine over the arch.

In [**Specimens**](https://maxliebscher.github.io/WeedsJS/plants.html?species=dandelion&maturity=96), inspect the 43 catalog entries, switch detail levels, compare seeded variants or view the wireframe. **Copy JS** gives you the current geometry call. Static specimens stop rendering when idle.

```js
import { createPlantGeometry, getPlantData, plantCatalog } from 'weedsjs/geometry'

const rosette = createPlantGeometry('dandelion', { growth: 0, cutHeight: 0.022 })
const seedHead = getPlantData('dandelion', { lod: 'near', maturity: 0.96 })
console.log(plantCatalog.dandelion.lods, seedHead.index.length / 3)
```

[Geometry, materials and raw buffers](docs/API.md#individual-plant-geometry) · [Ground cover and mowing](docs/API.md#ground-cover-and-mowing) · [Wall plants](docs/API.md#wall-plants)

## Explore the collection

Open any scene below. Drag to look around, walk with **WASD** and use **Tune** to adjust ripeness, growth or row spacing.

<table>
  <tr>
    <td align="center" width="33%"><a href="https://maxliebscher.github.io/WeedsJS/?view=cob&amp;maturity=96&amp;light=noon"><img src="docs/media/maize.webp" alt="Golden kernels inside a ripening maize husk"><br><strong>Maize</strong></a></td>
    <td align="center" width="33%"><a href="https://maxliebscher.github.io/WeedsJS/?crop=flax&amp;view=near&amp;maturity=47&amp;light=noon"><img src="docs/media/flax.webp" alt="Blue flax flowers over a dense green field"><br><strong>Flax</strong></a></td>
    <td align="center" width="33%"><a href="https://maxliebscher.github.io/WeedsJS/?crop=vineyard&amp;training=lyre&amp;view=far&amp;light=noon&amp;wide"><img src="docs/media/vineyard.webp" alt="Two open curtains of vines above a tilled vineyard alley"><br><strong>Vineyard</strong></a></td>
  </tr>
  <tr>
    <td align="center" width="33%"><a href="https://maxliebscher.github.io/WeedsJS/?margin&amp;light=noon&amp;view=near"><img src="docs/media/wildflowers.webp" alt="Red poppies and cornflowers at the edge of a field"><br><strong>Flower strip</strong></a></td>
    <td align="center" width="33%"><a href="https://maxliebscher.github.io/WeedsJS/?biome=thicket&amp;view=near&amp;maturity=88&amp;light=noon"><img src="docs/media/blackberries.webp" alt="Red and purple fruit on a bramble cane"><br><strong>Blackberries</strong></a></td>
    <td align="center" width="33%"><a href="https://maxliebscher.github.io/WeedsJS/?biome=reeds&amp;view=near&amp;light=sunset"><img src="docs/media/reeds.webp" alt="Reed plumes catching the evening light"><br><strong>Reed bed</strong></a></td>
  </tr>
</table>

- **11 crops** · Grow maize, wheat, barley, rapeseed, sunflower, potato, sugar beet, oats, rye, flax and buckwheat. In the [maize close-up](https://maxliebscher.github.io/WeedsJS/?view=cob&maturity=65&tune=surface), raise **Maturity** to open the husk.
- **3 vine forms** · Compare a [single arch](https://maxliebscher.github.io/WeedsJS/?crop=vineyard&view=training&training=arch&growth=24&light=noon), an [in-row double arch](https://maxliebscher.github.io/WeedsJS/?crop=vineyard&view=training&training=y&growth=24&light=noon) and a [transverse lyre](https://maxliebscher.github.io/WeedsJS/?crop=vineyard&view=training&training=lyre&growth=24&light=noon). Alternate tilled and grassy alleys between rows.
- **11 biomes and a flower strip** · Follow a moisture gradient from [meadow to reeds](https://maxliebscher.github.io/WeedsJS/?biome=floodplain&light=noon), cut [wheel tracks](https://maxliebscher.github.io/WeedsJS/?biome=tracks&wide) through grass or mix [hollyhocks and sage](https://maxliebscher.github.io/WeedsJS/?biome=garden&layout=edge&view=far) along a garden edge.

## Grass in motion

[![Wild meadow, painterly grass and clipped lawn in the same daylight](docs/media/grass.webp)](https://maxliebscher.github.io/WeedsJS/?grass&light=noon)

Compare [Wild Meadow, Painterly and Lawn](https://maxliebscher.github.io/WeedsJS/?grass&light=noon) in the same wind. Switch clumping off to see how patches form. [Mow a strip](https://maxliebscher.github.io/WeedsJS/?strip&look=0&view=far&tune=growth) and press **Regrow** to watch the cut recover. In a game, pass a moving contact point to bend the grass underfoot.

## Quick start

Install WeedsJS from the main branch with Three.js r187. To pin a revision, replace `main` in the URL with a commit SHA.

```sh
npm install three@0.187.0 https://github.com/maxliebscher/WeedsJS/archive/main.tar.gz
```

Add a patch to a lit scene with a ground plane at `y = 0`. Use `WebGPURenderer` from `three/webgpu` with antialiasing. Its WebGL 2 fallback runs the same TSL materials. For the classic `WebGLRenderer`, use the standalone [geometry API](docs/API.md#individual-plant-geometry) and supply your own material.

```js
import { createGrass } from 'weedsjs'

const meadow = createGrass({ style: 'meadow', extent: 6, seed: 144 })
scene.add(meadow.group)

// In your render loop, pass elapsed seconds and wind strength.
function draw(seconds) {
  meadow.update(camera, seconds, 0.6)
  renderer.render(scene, camera)
}

// When you remove the patch, call meadow.dispose().
```

`extent` is the half-width in meters. This patch covers 12 × 12 m. For uneven terrain, pass your ground function as `heightAt(x, z)`. See the [API guide](docs/API.md) for placement masks, shared wind, contact and [large fields](docs/API.md#large-fields), or open the [light study source](lab/example.js) for a complete scene.

## Run the lab locally

Use Node.js 24 and npm.

```sh
git clone https://github.com/maxliebscher/WeedsJS.git
cd WeedsJS
npm ci
npm run dev
```

Open the URL Vite prints. The comparison lives at `/`, the plant library at `/plants.html` and the light study at `/example.html`. **High** caps rendering at 60 FPS and **Eco** at 30. Add `?gl` to try the WebGL 2 fallback.

| Command | Result |
| --- | --- |
| `npm test` | Tests placement, growth, weather, detail levels and buffer reuse. |
| `npm run build` | Writes three standalone pages to `dist/`. Keep them together for offline navigation. |
| `npm run check` | Exercises both backends in Chrome after building. Requires WebGPU. |
| `npm run check:plants` | Tests all 43 entries, six habitats, wall editing, regrowth and mobile layout on both backends. |
| `npm run motion` | Samples brightness changes in moving grass after building. Requires Chrome with WebGPU. |

## License

[MIT](LICENSE) · [Three.js](https://github.com/mrdoob/three.js) is a peer dependency.
