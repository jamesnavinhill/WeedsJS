import * as T from 'three/webgpu'
import {attribute,texture,positionWorld,uniform,vec2,vec3,cos,sin,mix} from 'three/tsl'
import {createBiome,biomeProfiles,random} from 'weedsjs'

export const lagoon={title:'Lagoon meadow',species:biomeProfiles.lagoon.species,
  target:[.12,.305,-.06],eye:[.115,.804,2.053],range:9,shadow:3.64,age:.46,seed:236,wide:5.36}

export const reef={title:'Reef garden',species:biomeProfiles.reef.species,
  target:[0,.23,-.27],eye:[-.25,.655,1.58],range:9,shadow:3.64,age:.36,seed:236,wide:5.36}

// A winding tide channel separates two low shelves. It is defined in
// metres so the same signed distance can drive both seeding and relief.
const channel=(x,z)=>Math.abs(x-.36*Math.sin(z*1.9)-.13*Math.cos(z*2.9)+.09*z)-.067
function shelf(x,z){
  const bank=T.MathUtils.smoothstep(channel(x,z),.02,.9)
  return bank*(.089+.053*Math.sin(x*3+z)+.068*Math.cos(z*2.4-x))
    +.027*Math.sin(6*x-z*4)+.011*Math.sin(x*11+z*13+1.6*Math.cos(4*x-2*z))
}

// A single, periodic light cookie and fine sand grain. The actual water
// surface, refraction and attenuation belong to the application.
function sunlight(){
  const n=256,data=new Uint8Array(4*n*n),rng=random(573)
  const count=7,points=[]
  for(let j=0;j<count;j++)for(let i=0;i<count;i++)points.push([i+rng(),j+rng()])
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k+=4){
    const u=i/n,v=j/n
    const a=2*Math.PI*u,b=2*Math.PI*v
    const x=u*count+.32*Math.sin(3*b+a)+.081*Math.sin(5*a-7*b)
    const z=v*count+.29*Math.sin(2*a-b)+.095*Math.cos(5*b+3*a)
    let first=8,second=8
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
      const ix=(Math.floor(x)+dx+count)%count,iz=(Math.floor(z)+dz+count)%count
      const pt=points[ix+iz*count]
      let rx=x-pt[0],rz=z-pt[1]
      rx-=Math.round(rx/count)*count;rz-=Math.round(rz/count)*count
      const d=rx*rx+rz*rz
      if(d<first){second=first;first=d}else if(d<second)second=d
    }
    const edge=Math.sqrt(second)-Math.sqrt(first)
    data[k]=255*Math.exp(-edge*edge*143)
    data[k+1]=Math.round(127*(rng()+rng()))
    data[k+2]=255;data[k+3]=255
  }
  const map=new T.DataTexture(data,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

export function buildLagoon({seed,quality,age,growth,season},biome='lagoon'){
  const site=biome==='reef'?reef:lagoon
  const field=createBiome({biome,seed,quality,maturity:age,growth,season,
    heightAt:shelf,waterLevel:1.75,channelAt:channel,extent:6.5,distance:site.range,
    density:(quality?1.2:.88)*(site===reef?1.22:1),castShadow:!!quality})
  const group=field.group
  const size=20,steps=166,geo=new T.PlaneGeometry(size,size,steps,steps).rotateX(-Math.PI/2)
  const p=geo.attributes.position,cover=new T.BufferAttribute(new Float32Array(p.count),1)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)
    p.setY(i,shelf(x,z))
    cover.setX(i,field.sample(x,z).cover)
  }
  geo.setAttribute('sward',cover)
  geo.computeVertexNormals()
  const map=sunlight(),phase=uniform(0)
  const world=positionWorld.xz
  const uv=world.add(positionWorld.y.mul(vec2(.48,.22))).mul(.36)
  const shift=vec2(sin(uv.y.mul(14).add(phase)),cos(uv.x.mul(12).sub(phase))).mul(.018)
  const focus=texture(map,uv.add(shift).add(phase.mul(vec2(.014,.009)))).r
    .mul(texture(map,uv.mul(.39).sub(shift)).r.mul(1.45).add(.61))
  const sand=new T.MeshStandardNodeMaterial({roughness:1})
  const grain=texture(map,world.mul(.92)).g
  const sward=attribute('sward','float')
  const film=mix(vec3(.71,.64,.425),vec3(.118,.199,.126),sward.mul(.86))
  const ripple=cos(world.y.mul(39).add(sin(world.x.mul(6)).mul(1.28)).add(world.x.mul(11)))
  sand.colorNode=film.mul(grain.mul(.29).add(.81).add(ripple.mul(.062))).mul(focus.mul(.86).add(.87))
  const floor=new T.Mesh(geo,sand)
  floor.receiveShadow=true
  group.add(floor)
  // Cullers create mesh pages on demand. They share one material per
  // species, including the coarse and detailed levels.
  const lit=new Set()
  function update(camera,time,current){
    phase.value=time*.82
    field.update(camera,time,current)
    if(lit.size===site.species.length)return
    for(const layer of group.children)for(const mesh of layer.children){
      const m=mesh.material
      if(!m?.colorNode||lit.has(m))continue
      m.colorNode=m.colorNode.mul(focus.mul(.71).add(1))
      lit.add(m)
    }
  }
  return {group,update,setGrowth:field.setGrowth,setConditions:field.setConditions,
    setAge(maturity){field.setConditions({maturity})},
    dispose(){field.dispose();geo.dispose();sand.dispose();map.dispose();group.clear()}}
}
