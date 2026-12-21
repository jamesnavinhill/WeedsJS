import * as T from 'three/webgpu'
import {attribute,texture,positionGeometry,normalGeometry,positionWorld,uniform,vec2,vec3,cos,sin,mix} from 'three/tsl'
import {createBiome,biomeProfiles,plantCatalog,getPlantMap,random} from 'weedsjs'

export const lagoon={submerged:true,title:'Lagoon meadow',species:biomeProfiles.lagoon.species,
  target:[.12,.305,-.06],eye:[.115,.804,2.053],range:9,shadow:3.64,age:.46,seed:236,wide:5.36}

export const reef={submerged:true,title:'Reef garden',species:biomeProfiles.reef.species,
  target:[0,.23,-.27],eye:[-.25,.655,1.58],range:9,shadow:3.64,age:.36,seed:236,wide:5.36}

export const coralGarden={submerged:true,title:'Coral garden',species:biomeProfiles.coralGarden.species,
  target:[.05,.05,-.012],eye:[-.37,.74,1.34],range:9,shadow:3.64,age:.44,seed:7893,wide:5.41}

// A winding tide channel separates two low shelves. It is defined in
// metres so the same signed distance can drive both seeding and relief.
const channel=(x,z)=>Math.abs(x-.36*Math.sin(z*1.9)-.13*Math.cos(z*2.9)+.09*z)-.067
function shelf(x,z){
  const bank=T.MathUtils.smoothstep(channel(x,z),.02,.9)
  return bank*(.089+.053*Math.sin(x*3+z)+.068*Math.cos(z*2.4-x))
    +.027*Math.sin(6*x-z*4)+.011*Math.sin(x*11+z*13+1.6*Math.cos(4*x-2*z))
}

// A broad shelf gives low animals a continuous support under each arm.
// Return a tangent plane once per site, not once per animation frame.
function gardenFloor(x,z){
  const bank=T.MathUtils.smoothstep(channel(x,z),.08,1.12)
  return bank*(.124+.071*Math.sin(x*2.7+z)+.065*Math.cos(z*2.4-x))
    +.019*Math.sin(x*4.6-z*3.1)+.008*Math.cos(x*7.9+z*6.5)
}
function gardenSurface(x,z,out){
  const e=.05
  out.height=gardenFloor(x,z)
  out.normal.set(gardenFloor(x-e,z)-gardenFloor(x+e,z),2*e,
    gardenFloor(x,z-e)-gardenFloor(x,z+e)).normalize()
}

// A single, periodic light cookie and fine sand grain. The actual water
// surface, refraction and attenuation belong to the application.
function sunlight(skin){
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
    if(skin){
      // Pack the fine reef texture into the spare two channels. The
      // material samples these in rest space so pores never slide.
      const offset=4*((i%skin.width)+(j%skin.height)*skin.width)
      const values=skin.data
      data[k+2]=.62*values[offset+2]+.38*values[offset+3]
      data[k+3]=128-.48*values[offset]+.37*values[offset+1]
    }else{data[k+2]=255;data[k+3]=255}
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
  const garden=biome==='coralGarden'
  const site=garden?coralGarden:biome==='reef'?reef:lagoon
  const bed=garden?gardenFloor:shelf
  const field=createBiome({biome,seed,quality,maturity:age,growth,season,
    heightAt:bed,surfaceAt:garden?gardenSurface:undefined,waterLevel:1.75,channelAt:channel,extent:6.5,distance:site.range,
    density:garden?1.536:(quality?1.2:.88)*(site===reef?1.22:1),
    macroAt:quality===2?2.36:garden&&quality?1.04:0,standAt:garden&&quality?quality===2?7.2:5.84:undefined,castShadow:!!quality})
  const group=field.group
  const size=20,steps=garden?208:166,geo=new T.PlaneGeometry(size,size,steps,steps).rotateX(-Math.PI/2)
  const p=geo.attributes.position,cover=new T.BufferAttribute(new Float32Array(p.count),1)
  // Spend the same grid on smaller triangles around the near lens.
  const axis=x=>garden?x*(.39+.61*(2*x/size)**2):x
  for(let i=0;i<p.count;i++){
    const x=axis(p.getX(i)),z=axis(p.getZ(i))
    p.setXYZ(i,x,bed(x,z),z)
    cover.setX(i,field.sample(x,z).cover*(garden?.73:1))
  }
  // Bake contact into the sand once. The silhouette is broad under a
  // mound, but long and narrow under a sea cucumber.
  if(garden){
    const coords=Float32Array.from({length:steps+1},(_,i)=>p.getX(i))
    function first(value){
      let a=0,z=coords.length
      while(a<z){
        const m=(a+z)>>>1
        if(coords[m]<value)a=m+1
        else z=m
      }
      return a
    }
    for(const [id,roots] of Object.entries(field.plan.roots)){
      const plant=plantCatalog[id].profile
      const long=id==='seaCucumber',star=id==='seaStar'
      for(const {x,z,scale,yaw} of roots){
        const r=Math.max(.107,(plant.clearance+.072)*scale)
        const c=Math.cos(yaw),s=Math.sin(yaw)
        const start=first(x-r)
        for(let j=first(z-r);j<=steps&&coords[j]<=z+r;j++)for(let i=start;i<=steps&&coords[i]<=x+r;i++){
          const dx=coords[i]-x,dz=coords[j]-z,u=dx*c+dz*s,v=dz*c-dx*s
          const d=long?(u*u+v*v*4.9)/(r*r):star?(dx*dx+dz*dz)/(r*r*(.84+.24*Math.cos(5*Math.atan2(v,u)))):(dx*dx+dz*dz)/(r*r)
          const w=Math.max(0,1-d),k=j*(steps+1)+i
          cover.setX(k,Math.max(cover.getX(k),plant.bottom?1.06*w:1.04*w*w))
        }
      }
    }
  }
  geo.setAttribute('sward',cover)
  geo.computeVertexNormals()
  const inspect=garden&&quality>0||biome==='reef'&&quality===2
  const map=sunlight(inspect?getPlantMap('reefSkin'):null),phase=uniform(0)
  if(quality===2)map.anisotropy=4
  const world=positionWorld.xz
  const uv=world.add(positionWorld.y.mul(vec2(.48,.22))).mul(.36)
  const shift=vec2(sin(uv.y.mul(14).add(phase)),cos(uv.x.mul(12).sub(phase))).mul(.018)
  const focus=texture(map,uv.add(shift).add(phase.mul(vec2(.014,.009)))).r
    .mul(texture(map,uv.mul(.39).sub(shift)).r.mul(1.45).add(.61))
  const sand=new T.MeshStandardNodeMaterial({roughness:1})
  const grain=texture(map,world.mul(.92)).g
  const sward=attribute('sward','float')
  const film=garden?mix(vec3(.545,.493,.371),vec3(.047,.094,.084),sward.mul(.95)):
    mix(vec3(.71,.64,.425),vec3(.118,.199,.126),sward.mul(.86))
  const ripple=cos(world.y.mul(39).add(sin(world.x.mul(6)).mul(1.28)).add(world.x.mul(11)))
  sand.colorNode=film.mul(grain.mul(.29).add(.81).add(ripple.mul(.062))).mul(focus.mul(garden?.53:.86).add(.87))
  const floor=new T.Mesh(geo,sand)
  floor.receiveShadow=true
  group.add(floor)
  // Cullers create mesh pages on demand. They share one material per
  // species, including the coarse and detailed levels.
  const lit=new Set()
  const total=group.children.length-1
  function update(camera,time,current){
    phase.value=time*.82
    field.update(camera,time,current)
    if(lit.size===total)return
    for(const layer of group.children)for(const mesh of layer.children){
      const m=mesh.material
      if(!m?.colorNode||lit.has(m))continue
      m.colorNode=m.colorNode.mul(focus.mul(garden?.5:.71).add(1))
      if(inspect&&plantCatalog[mesh.userData.species]?.kingdom==='Animalia'){
        const p=positionGeometry
        let micro
        if(quality===2){
          const q=p.mul(5.62),n=normalGeometry.normalize(),w=n.mul(n)
          micro=texture(map,q.yz).mul(w.x).add(texture(map,q.xz).mul(w.y)).add(texture(map,q.xy).mul(w.z))
        }else micro=texture(map,vec2(p.x.add(p.y.mul(.44)),p.z.add(p.y.mul(.81))).mul(4.66))
        m.colorNode=m.colorNode.mul(micro.b.mul(.91).add(micro.a.mul(.47)).add(.294))
      }
      lit.add(m)
    }
  }
  return {group,update,setGrowth:field.setGrowth,setConditions:field.setConditions,
    setAge(maturity){field.setConditions({maturity})},
    dispose(){field.dispose();geo.dispose();sand.dispose();map.dispose();group.clear()}}
}
