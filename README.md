<h1 align="center">WeedsJS</h1>
<p align="center">Procedural grass, crops and vineyards for <strong>Three.js</strong> · WebGPU &amp; WebGL 2</p>

<p align="center">
  <a href="https://maxliebscher.github.io/WeedsJS/"><img src="docs/media/open-lab.svg" width="328" alt="Launch live demo"></a>
</p>

<p align="center">
  <a href="https://maxliebscher.github.io/WeedsJS/"><img src="docs/media/field-loop.gif" width="100%" alt="Wind in sunflowers and barley, grapes ripening on the vine, and a ball bending a wildflower meadow"></a>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="docs/API.md">API guide</a> ·
  <a href="https://maxliebscher.github.io/WeedsJS/example.html">Light study</a> ·
  <a href="LICENSE">MIT license</a>
</p>

WeedsJS grows plants from a seed and a few functions that describe your terrain. It builds the geometry and material maps in the browser. Your scene supplies the light, shadows, fog and wind. Nearby plants show individual kernels, petals and berries. Distant fields use simpler shapes and reuse instance buffers as you move.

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
- **7 biomes and a flower strip** · Follow a moisture gradient from [meadow to reeds](https://maxliebscher.github.io/WeedsJS/?biome=floodplain&light=noon), cut [wheel tracks](https://maxliebscher.github.io/WeedsJS/?biome=tracks&wide) through grass or mix [hollyhocks and sage](https://maxliebscher.github.io/WeedsJS/?biome=garden&layout=edge&view=far) along a garden edge.

## Grass in motion

[![Wild meadow, painterly grass and clipped lawn in the same daylight](docs/media/grass.webp)](https://maxliebscher.github.io/WeedsJS/?grass&light=noon)

Compare [Wild Meadow, Painterly and Lawn](https://maxliebscher.github.io/WeedsJS/?grass&light=noon) in the same wind. Switch clumping off to see how patches form. [Mow a strip](https://maxliebscher.github.io/WeedsJS/?strip&look=0&view=far&tune=growth) and press **Regrow** to watch the cut recover. In a game, pass a moving contact point to bend the grass underfoot.

## Quick start

Install from GitHub with Three.js r187.

```sh
npm install three@0.187.0 https://github.com/maxliebscher/WeedsJS/archive/refs/heads/main.tar.gz
```

Add a patch to a lit scene with a ground plane at `y = 0`. Use `WebGPURenderer` from `three/webgpu` with antialiasing. Its WebGL 2 fallback runs the same TSL materials. The classic `WebGLRenderer` is unsupported.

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

Open the URL Vite prints. The comparison lives at `/` and the light study at `/example.html`. **High** caps rendering at 60 FPS and **Eco** at 30. Add `?gl` to try the WebGL 2 fallback.

| Command | Result |
| --- | --- |
| `npm test` | Tests placement, growth, weather, detail levels and buffer reuse. |
| `npm run build` | Writes two standalone pages to `dist/`. Both work offline. |
| `npm run check` | Exercises both backends in Chrome after building. Requires WebGPU. |
| `npm run motion` | Samples brightness changes in moving grass after building. Requires Chrome with WebGPU. |

## License

[MIT](LICENSE) · [Three.js](https://github.com/mrdoob/three.js) is a peer dependency.
