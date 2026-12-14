import * as T from 'three/webgpu'
import {attribute,positionLocal,mix} from 'three/tsl'
import {createBiome,createWallPlant,createPlantGeometry,random} from 'weedsjs'

export const habitats={
  pasture:{title:'Sheep pasture',species:['whiteClover','daisy','plantain','dandelion'],
    target:[.12,.047,-.08],eye:[.36,.293,.73],range:6,shadow:1.55,age:.577,seed:331},
  path:{title:'Path edge',species:['plantain','whiteClover','dandelion','daisy'],
    target:[-.36,.048,-.12],eye:[-.78,.51,1.22],range:7,shadow:2.1,age:.51,seed:428},
  gateway:{title:'Old gateway',species:['ivy','virginiaCreeper','houseVine','stonecrop','wallFern'],
    target:[-.08,1.69,0],eye:[.91,1.86,5.47],range:16,shadow:4.7,age:.81,seed:278},
  verge:{title:'Vineyard verge',species:['wildCarrot','chicory','bugloss','mullein','yarrow'],
    target:[-.06,.72,0],eye:[.66,1.08,2.52],range:10.4,shadow:4.3,age:.48,seed:71},
  woodland:{title:'Woodland edge',species:['woodFern','yarrow'],
    target:[-.2,.37,0],eye:[.32,.89,2.25],range:9.6,shadow:3.2,age:.39,seed:409},
  wetland:{title:'Pond margin',species:['sedge','rush','cattail','yellowIris'],
    target:[.2,.72,0],eye:[-2.37,1.21,2.74],range:12,shadow:5.2,age:.569,seed:371}
}
export const housePath=()=>[[-1.16,0],[-1.18,1.63],[-1.05,2.29],[-.66,2.68],[.02,2.85],[.82,2.74],[1.44,2.42],[2.12,2.74]]

const {smoothstep}=T.MathUtils
const rim=(x,z)=>x+.19*Math.sin(z*1.83)+.115*Math.sin(z*3.47+.4)
const track=(x,z)=>Math.abs(x-.21*Math.sin(z*1.27)-.26)-.55
const height=(x,z)=>Math.sin(x*3.7+.61*z)*.006+Math.cos(1.61*z-1.6*x)*.012
const hue=n=>new T.Color(n)

function relief(name){
  if(name==='gateway')return ()=>-.012
  if(name==='wetland')return (x,z)=>.074*Math.tanh(rim(x,z)*3.76)+height(x,z)
  if(name==='path')return (x,z)=>height(x,z)*.62+.016*smoothstep(track(x,z),-.06,.21)
  const low=name==='pasture'
  return (x,z)=>height(x,z)*(low?.48:2.18)+
    (low?.042:.21)*Math.sin(.86*x+.45*z)*Math.sin(.26*z-.67*x)
}

function grainMap(seed,span){
  const n=192,bytes=new Uint8Array(n*n*4),rng=random(seed)
  for(let i=0;i<bytes.length;i+=4){
    const c=166+Math.floor((rng()+rng()-.75)*46)
    bytes[i]=bytes[i+1]=bytes[i+2]=c;bytes[i+3]=255
  }
  const map=new T.DataTexture(bytes,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.repeat.set(span,span)
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

// These surfaces only receive plants. The library never creates terrain.
function land(name,group,field,heightAt,span,assets){
  const geo=new T.PlaneGeometry(span,span,174,174).rotateX(-Math.PI/2)
  const p=geo.attributes.position,soil=new T.BufferAttribute(new Float32Array(p.count*4),4)
  const brown=hue(0x93724b),ocher=hue(0xb4986a),dark=hue(0x564028),c=new T.Color()
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),mask=field.sample(x,z)
    p.setY(i,heightAt(x,z))
    const fold=.5+.3*Math.sin(12*x+3*z)+.2*Math.sin(19*z-7*x)
    const lane=track(x,z)
    let factor=(name==='pasture'?.035:.22)*(1-mask.grass)
    c.copy(brown).lerp(ocher,.67*fold)
    if(name==='path'){
      factor=1-smoothstep(lane+fold*.038,-.051,.15)
      c.lerp(ocher,.55).multiplyScalar(.93+.084*Math.sin(34*lane+fold))
    }
    if(name==='gateway')factor=.42
    if(name==='wetland'){
      c.lerp(dark,.47)
      factor=Math.max(factor,1-smoothstep(rim(x,z),-.18,1.11))
    }
    if(name==='woodland'){factor=.81-.2*mask.grass;c.lerp(dark,.85)}
    soil.setXYZW(i,c.r,c.g,c.b,factor)
  }
  geo.setAttribute('soil',soil)
  geo.computeVertexNormals()
  const mat=new T.MeshStandardNodeMaterial({roughness:1})
  const ground=attribute('soil','vec4')
  mat.colorNode=mix(field.groundColorNode(positionLocal.xz),ground.xyz,ground.w)
  const mesh=new T.Mesh(geo,mat)
  mesh.receiveShadow=true
  group.add(mesh)
  assets.push(geo,mat)
}

function water(group,assets){
  const geo=new T.PlaneGeometry(16,25,32,158).rotateX(-Math.PI/2)
  const p=geo.attributes.position,c=new T.BufferAttribute(new Float32Array(p.count*3),3)
  const col=new T.Color(),far=hue(0x416962),near=hue(0x8db0a1),sun=hue(0xe4c984)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)-6.4,z=p.getZ(i)
    p.setX(i,x)
    const wave=Math.cos(z*16+x*2.83)+.46*Math.sin(z*7.2-x*3.65)
    const edge=smoothstep(rim(x,z),-1.46,0)
    p.setY(i,-.016+.00173*wave)
    col.copy(near).lerp(far,edge*.65+.26).lerp(sun,Math.max(0,wave-1.12)*.36)
    c.setXYZ(i,col.r,col.g,col.b)
  }
  geo.setAttribute('color',c);geo.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({roughness:.43,vertexColors:true})
  const plane=new T.Mesh(geo,mat)
  plane.receiveShadow=true;group.add(plane);assets.push(geo,mat)
}

function stones(){
  const c=document.createElement('canvas'),ctx=c.getContext('2d')
  c.width=1536;c.height=912
  const rng=random(129),pitch=48
  ctx.fillStyle='#ae9b81'
  ctx.fillRect(0,0,c.width,c.height)
  for(let y=0;y<c.height;y+=pitch){
    let x=-Math.floor(rng()*111)
    while(x<c.width){
      const w=60+Math.floor(rng()*101),v=Math.floor(rng()*25-12)-(y>745?16:0)
      ctx.fillStyle='rgb('+(197+v)+','+(174+v)+','+(139+v)+')'
      ctx.beginPath();ctx.roundRect(x+1,y+1,w-2,pitch-2,[3,2,3,2]);ctx.fill()
      ctx.fillStyle='#ffedcd5c'
      ctx.fillRect(x+4,y+2,w-8,1.35)
      ctx.fillStyle='#61412855';ctx.fillRect(x+3,y+pitch-2,w-6,1.8)
      x+=w
    }
  }
  const data=ctx.getImageData(0,0,c.width,c.height)
  for(let i=0;i<data.data.length;i+=4){
    const x=(i/4)%c.width,y=Math.floor(i/(4*c.width))
    const grain=(rng()-.5)*24+3*Math.sin(.08*x+.12*y)+3*Math.cos(.07*x-.17*y)
    for(let k=0;k<3;k++)data.data[i+k]+=grain
  }
  ctx.putImageData(data,0,0)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.offset.set(.5,0);map.repeat.set(1/8,1/4.75)
  return map
}

function gateway(group,assets,add,path,settings){
  const spring=1.55,radius=.83
  const wall=new T.Shape()
  wall.moveTo(-8,-.08);wall.lineTo(-radius,-.08);wall.lineTo(-radius,spring)
  wall.absarc(0,spring,radius,Math.PI,0,true)
  wall.lineTo(radius,-.08);wall.lineTo(8,-.08);wall.lineTo(8,7.3);wall.lineTo(-8,7.3)
  wall.closePath()
  const map=stones()
  const stone=new T.MeshStandardMaterial({map,roughness:.94})
  const shade=new T.MeshStandardMaterial({color:0x655339,roughness:.96})
  const geo=new T.ExtrudeGeometry(wall,{depth:.28,bevelEnabled:false,curveSegments:26})
  const facade=new T.Mesh(geo,[stone,shade])
  facade.receiveShadow=facade.castShadow=true
  facade.position.z=-.28
  group.add(facade)
  assets.push(map,stone,shade,geo)

  // A shaded oak door sits behind the opening, clear of the plant surface.
  const gateGeo=new T.PlaneGeometry(2.4,3.2)
  const grain=grainMap(712,1.8)
  grain.repeat.y=.085;grain.repeat.x=1
  const door=new T.MeshStandardMaterial({color:0x564633,map:grain,roughness:1})
  const gate=new T.Mesh(gateGeo,door)
  gate.position.set(0,1.32,-.32);gate.receiveShadow=true
  group.add(gate);assets.push(gateGeo,grain,door)
  const slat=new T.BoxGeometry(.012,2.52,.012)
  const groove=new T.MeshStandardMaterial({color:0x282620})
  const seams=new T.InstancedMesh(slat,groove,9)
  for(let i=0;i<9;i++)seams.setMatrixAt(i,new T.Matrix4().makeTranslation((i-4)*.185,1.25,-.31))
  group.add(seams);assets.push(seams,slat,groove)
  const allowAt=(x,y)=>Math.hypot(x,Math.max(0,y-spring))>radius+.025
  const place=(species,params)=>add(createWallPlant({...settings,species,castShadow:true,allowAt,...params}))
  place('houseVine',{path})
  place('ivy',{path:[[-2.33,0],[-2.54,1.09],[-2.05,1.67],[-1.85,2.42],[-2.27,3.29]],seed:12})
  place('ivy',{path:[[-2.44,0],[-2.17,1.16],[-1.58,1.87],[-1.65,2.64]],seed:31})
  place('virginiaCreeper',{path:[[2.14,0],[1.84,.85],[1.64,1.62],[2.18,2.1],[2.48,3.58]],seed:42})
  place('virginiaCreeper',{path:[[2.73,0],[2.55,.97],[2.32,1.96],[2.73,2.76]],seed:54})
  for(const [x,y,j] of [[-1.42,.5,1],[-1.71,.5,0],[-1.34,1.25,1],[-1.09,1.25,0],[1.08,.75,1],
    [1.32,.75,0],[1.15,1.5,0],[1.43,1.5,1],[-2.47,.75,1],[1.13,1.75,1]]){
    place(j?'wallFern':'stonecrop',{origin:[x,y,.005],variant:Math.abs(Math.round(x*13))%3})
  }
}

export function buildHabitat(key,options){
  const group=new T.Group(),fields=[],assets=[]
  const {age,quality,seed,growth,cut,path}=options
  const source=habitats[key],wall=key==='gateway',edge=key==='path',waterSide=key==='wetland'
  const low=key==='pasture'||edge||wall
  const heightAt=relief(key),span=source.range*2.35
  const add=field=>{group.add(field.group);fields.push(field);return field}
  const common={quality,seed,maturity:age,growth,cutHeight:cut}
  const world=add(createBiome({...common,biome:low?'pasture':key,
    castShadow:quality===1,extent:wall?4:source.range,distance:wall?7:source.range,
    density:wall?.65:edge?1.19:1.02,flowers:wall?.45:waterSide?1.43:1.04,
    heightAt,edgeAt:edge?track:waterSide?rim:undefined,
    densityAt:wall?(x,z)=>z>.025?1:0:undefined,
    disturbance:edge?.32:undefined
  }))
  land(key,group,world,heightAt,span,assets)
  if(waterSide)water(group,assets)
  if(wall)gateway(group,assets,add,path,common)
  return {group,
    update(camera,time,wind){for(const f of fields)f.update(camera,time,wind)},
    setGrowth(g,cut){for(const f of fields)f.setGrowth(g,cut)},
    setAge(age){for(const f of fields)f.setConditions({maturity:age})},
    dispose(){
      group.removeFromParent()
      for(const field of fields)field.dispose()
      for(const asset of assets)asset.dispose()
      group.clear()
    }}
}

// The specimen viewer is a consumer of the public, renderer-free geometry
// entry. There are no field shaders or instance attributes on these meshes.
export function buildSpecimen(species,opts){
  const geometry=createPlantGeometry(species,opts)
  const {roughness,metalness}=geometry.userData.material
  const mat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness,metalness,fog:false})
  const mesh=new T.Mesh(geometry,mat)
  const group=new T.Group()
  mesh.castShadow=mesh.receiveShadow=true
  group.add(mesh)
  const box=geometry.boundingBox,center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3())
  const width=Math.max(size.x/1.26,size.y,size.z*.88,.04)
  mesh.position.copy(center).multiplyScalar(-1)
  group.scale.setScalar(1/width)
  const plane=new T.PlaneGeometry(52,52).rotateX(-Math.PI/2)
  const floor=new T.MeshStandardMaterial({roughness:1,color:0xbbbea3})
  const ground=new T.Mesh(plane,floor)
  ground.position.y=Math.min(0,box.min.y-center.y)-.0002*width
  ground.scale.setScalar(width)
  ground.receiveShadow=true
  group.add(ground)
  const bytes=geometry.index.array.byteLength+Object.values(geometry.attributes).reduce((sum,a)=>sum+a.array.byteLength,0)
  return {group,mesh,triangles:geometry.index.count/3,bytes,height:size.y,
    dispose(){
      group.removeFromParent()
      geometry.dispose();mat.dispose();plane.dispose();floor.dispose()
    }}
}
