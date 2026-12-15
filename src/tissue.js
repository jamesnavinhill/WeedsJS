import {DataTexture,LinearFilter,LinearMipmapLinearFilter} from 'three/webgpu'
import {dot,frontFacing,smoothstep,texture,vec2,vec3,vec4} from 'three/tsl'
import {centroid} from './foliage.js'
import {floretPixels} from './sunflower.js'
import {padPixels} from './aquatics.js'
import {palmatePixels} from './butterbur.js'
import {strapPixels} from './harts-tongue.js'
import {gardenLeafPixels} from './cabbage.js'

import {storagePixels} from './storage.js'

const storage={name:'Root skin',pixels:storagePixels,users:0}
const florets={name:'Sunflower florets, veins and rays',pixels:floretPixels,users:0}
const gardenLeaf={name:'Vegetable leaf relief',pixels:gardenLeafPixels,users:0}
const straps={name:"Hart's-tongue veins and sori",pixels:strapPixels,users:0}
const parasols={name:'Palmate veins',pixels:palmatePixels,users:0}
const pads={name:'Floating leaves',pixels:padPixels,users:0}
function detailMap(source){
  const {data,width:n}=source.pixels()
  const map=new DataTexture(data,n,n)
  map.name=source.name
  map.generateMipmaps=true
  map.minFilter=LinearMipmapLinearFilter
  map.magFilter=LinearFilter
  map.needsUpdate=true
  return map
}

function surfaceMap(material,organ,source=florets){
  source.map??=detailMap(source)
  source.users++
  function release(){
    material.removeEventListener('dispose',release)
    if(--source.users===0){source.map.dispose();source.map=null}
  }
  material.addEventListener('dispose',release)
  return texture(source.map,centroid(vec2(organ.z.mul(.5).add(.5),organ.y)))
}

export function gardenLeafTint(name,detail){
  const red=name==='beetroot',heart=name==='cabbage'
  const veins=detail.r.add(detail.b.mul(.785))
  const lines=red?vec3(1.235,-.535,-.046):heart?vec3(.848,.64,.41):vec3(.31,.28,.126)
  return lines.mul(veins).add(detail.g.sub(.5).mul(heart?1.943:1.02)).add(detail.a.mul(.154))
}

export function storageTint(detail,kind){
  const tap=detail.r.mul(-.481)
  const eye=detail.b.mul(-.74).add(detail.a.mul(.211))
  return detail.g.sub(.5).mul(.86).add(kind.greaterThan(10.5).select(eye,tap))
}

export function attachStorageDetail(material,organ){
  const detail=surfaceMap(material,organ,storage)
  const kind=centroid(organ.x)
  const variation=storageTint(detail,kind).mul(kind.greaterThan(9.5).select(1,0))
  material.colorNode=material.colorNode.mul(variation.add(1))
}

export function attachGardenLeaf(material,organ,name){
  const detail=surfaceMap(material,organ,gardenLeaf)
  const blade=organ.x.equal(1)
  const covered=centroid((name==='cabbage'?blade.or(organ.x.equal(2)):blade).select(1,0))
  material.colorNode=material.colorNode.mul(gardenLeafTint(name,detail).mul(covered).add(1))
}

export function attachStrapDetail(material,organ){
  const detail=surfaceMap(material,organ,straps)
  const relief=detail.g.sub(.5).mul(1.34)
  const stripes=frontFacing.select(0,detail.b)
  const color=vec3(.39,-.67,-.62).mul(stripes)
  material.colorNode=material.colorNode.mul(color.add(detail.a.mul(.092)).add(relief).add(1))
}

export function attachPalmateDetail(material,organ){
  const detail=surfaceMap(material,organ,parasols)
  const leaf=centroid(organ.x.equal(1).select(1,0))
  const relief=detail.g.sub(.5).mul(1.37).add(detail.b.sub(.5).mul(.229))
  const edge=detail.a.mul(.24).add(detail.r.mul(.19))
  material.colorNode=material.colorNode.mul(vec3(.92,.56,-.1).mul(edge).add(relief).mul(leaf).add(1))
}

export function attachPadDetail(material,organ){
  const detail=surfaceMap(material,organ,pads)
  const weights=centroid(vec2(organ.x.equal(1).select(1,0),organ.x.equal(3).select(.8,0)))
  const relief=dot(detail.gb.mul(2).sub(1),weights)
  const bronze=detail.r.mul(.43).add(detail.a.mul(.75)).mul(weights.x)
  material.colorNode=material.colorNode.mul(vec3(.29,-.51,-.42).mul(bronze).add(relief).add(1))
}

// Share the leaf tissue and petal pleats with broad-leaved ground cover.
// The mip chain blends both channels back to neutral gray at distance.
export function attachLeafDetail(material,organ){
  const detail=surfaceMap(material,organ)
  const weights=centroid(vec2(organ.x.equal(1).select(1.38,0),organ.x.equal(3).select(.87,0)))
  material.colorNode=material.colorNode.mul(dot(detail.gb.mul(2).sub(1),weights).add(1))
}

export function attachSunflowerDetail(material,organ,age,stage=1){
  const {x:kind,y:t}=organ
  // The back of the head and the bracts use t = 0. Only the fertile face
  // changes from a green bud (negative) to a ring of pollen (positive).
  const disc=kind.equal(2).or(kind.equal(4)).and(t.greaterThan(0)).select(1,0)
  const open=smoothstep(.15,.41,age).mul(smoothstep(.665,.82,stage))
  const bloom=open.mul(2).sub(1).mul(smoothstep(.08,.31,age.oneMinus()))
  const mask=centroid(vec4(disc,kind.equal(1).select(1,0),kind.equal(3).select(1,0),disc.mul(bloom)))
  const detail=surfaceMap(material,organ)
  const shade=dot(detail.rgb.mul(2).sub(1),mask.xyz).add(1)
  const pollen=vec3(2.6,6.6,2.1).mul(detail.a).mul(mask.w.saturate())
  const bud=vec3(-.28,5.68,2.72).mul(mask.w.negate().saturate())
  material.colorNode=material.colorNode.mul(pollen.add(bud).add(shade))
}
