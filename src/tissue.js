import {DataTexture,LinearFilter,LinearMipmapLinearFilter} from 'three/webgpu'
import {dot,smoothstep,texture,vec2,vec3,vec4} from 'three/tsl'
import {centroid} from './foliage.js'
import {floretPixels} from './sunflower.js'

let relief,users=0
function floretMap(){
  const {data,width:n}=floretPixels()
  const map=new DataTexture(data,n,n)
  map.name='Sunflower florets, veins and rays'
  map.generateMipmaps=true
  map.minFilter=LinearMipmapLinearFilter
  map.magFilter=LinearFilter
  map.needsUpdate=true
  return map
}

function surfaceMap(material,organ){
  relief??=floretMap()
  users++
  function release(){
    material.removeEventListener('dispose',release)
    if(--users===0){relief.dispose();relief=null}
  }
  material.addEventListener('dispose',release)
  return texture(relief,centroid(vec2(organ.z.mul(.5).add(.5),organ.y)))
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
