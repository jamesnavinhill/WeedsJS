import * as T from 'three/webgpu'
import {attribute,positionGeometry,normalGeometry,transformNormalToView,vec3,normalize,
  mix,float,smoothstep,sin,length} from 'three/tsl'
import {finite,positive,unit,fieldState,LeafMaterial,pigment,centroid,gustNode,maps} from './foliage.js'
import {plantCatalog,getPlantTemplate} from './geometry.js'

function wallMaterial(u,info){
  const vine=info.group==='climber',grape=info.species==='houseVine'
  const mat=new LeafMaterial({side:T.DoubleSide})
  const organ=attribute('organ','vec4'),hinge=attribute('hinge','vec4')
  const anchor=attribute('anchor','vec3'),tint=attribute('tint','vec4')
  const ripe=attribute('ripeTint','vec3')
  const kind=organ.x,birth=organ.w
  const leaf=kind.equal(1).or(kind.equal(5))
  const age=u.ripe.add(float(.5).sub(birth).mul(.11)).add(u.stress.mul(.22)).saturate()
  let open=smoothstep(birth,birth.add(vine?.062:.19),u.growth)
  if(info.profile.blooms){
    const bloom=smoothstep(.12,.4,age).mul(smoothstep(.69,.93,age).oneMinus())
    open=open.mul(kind.equal(3).select(bloom,kind.equal(4).select(smoothstep(.56,.88,age),1)))
  }
  if(vine&&info.species!=='ivy'){
    const bare=leaf.or(kind.equal(4)).or(kind.equal(3))
    open=open.mul(bare.select(u.winter.oneMinus(),1))
  }else if(!vine)open=open.mul(kind.equal(3).select(u.winter.oneMinus(),1))
  // The runner stays attached. Leaf tips respond to wind as a rotation
  // about their petiole. Veins share the same hinge, phase and rotation.
  const base=vine?anchor:hinge.xyz
  const phase=hinge.x.mul(12).add(hinge.y.mul(19)).add(hinge.z.mul(8))
  const pressure=gustNode(hinge,u,.11,.44).mul(u.wind.clamp(-2,2))
  const flutter=sin(u.time.mul(4.35).add(phase)).mul(u.gusts)
  const angle=pressure.mul(u.direction.x.mul(.12).add(flutter.mul(.086)))
  const axis=positionGeometry.sub(hinge.xyz)
  const s=sin(angle),c=angle.cos()
  const sway=leaf.select(open,0)
  const offset=vec3(axis.x.mul(c.sub(1)).sub(axis.y.mul(s)),axis.x.mul(s).add(axis.y.mul(c.sub(1))),0)
  const p=mix(base,positionGeometry,open).add(offset.mul(sway))
  const growth=vine?float(1):u.growth
  mat.positionNode=p.mul(u.height.div(info.height)).mul(growth)
  const up=leaf.select(.17,.05)
  const n=normalGeometry
  const rolled=vec3(n.x.mul(c).sub(n.y.mul(s)),n.x.mul(s).add(n.y.mul(c)),n.z)
  mat.normalNode=normalize(centroid(transformNormalToView(mix(n,rolled,sway).add(vec3(0,up,.035)))))
  let color=mix(tint.rgb,ripe,smoothstep(grape?.8:.63,grape?1.125:.98,age.add(u.autumn.mul(.52))))
  if(grape){
    const berry=mix(mix(tint.rgb,pigment(0xa34b46),smoothstep(.43,.62,age)),ripe,smoothstep(.56,.82,age))
    color=kind.equal(4).select(berry,color)
  }
  const shade=smoothstep(.008,.113,p.z).mul(.33).add(.77)
  const wet=u.wet.mul(.84)
  mat.colorNode=centroid(color.mul(shade).mul(wet.mul(-.23).add(1)))
  const exposure=leaf.select(.92,.73)
  const film=grape?kind.equal(4).select(wet.mul(.4).add(.46),wet):wet
  mat.surface(tint.a,exposure,smoothstep(3,10,length(hinge.xyz.sub(u.eye))).mul(.22),film)
  mat.fieldNode=maps(u,pressure,shade,float(0),wet,u.stress,age)
  return mat
}

function vector(input,label){
  const xyz=input?.isVector3?input.toArray():input
  if(!Array.isArray(xyz)||xyz.length!==3)throw new TypeError(label+' must be a Vector3 or [x, y, z]')
  return new T.Vector3(...xyz.map(x=>finite(x,label)))
}

// +X right, +Y up, +Z out from the wall. Host transforms still apply.
// The path, its depth samples and any opening mask are evaluated at creation.
export function createWallPlant(options={}){
  const {species='ivy',origin=[0,0,0],normal=[0,0,1],up=[0,1,0],windDirection=[.93,.36],
    quality=1,receiveShadow=true,castShadow=false,growth=1}=options
  const info=plantCatalog[species]
  if(!info||!['wall','climber'].includes(info.group))throw new RangeError('Unknown wall plant')
  if(info.group==='wall'&&options.path!=null)throw new RangeError('Only climbers use a path')
  const y=vector(up,'up'),z=vector(normal,'normal').normalize()
  const x=new T.Vector3().crossVectors(y,z)
  if(x.lengthSq()<1e-10)throw new RangeError('up and normal must define a wall plane')
  x.normalize();y.crossVectors(z,x)
  const group=new T.Group()
  group.name=info.label
  group.position.copy(vector(origin,'origin'))
  group.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
  const height=positive(options.height??info.height,'height')
  const distance=positive(options.distance??28,'distance')
  const state=fieldState(group,windDirection,height,options)
  const {u}=state
  u.growth.value=unit(growth,'growth')
  const fixed=options.lod==null?-1:typeof options.lod==='string'?info.lods.indexOf(options.lod):options.lod
  if(options.lod!=null&&(!Number.isInteger(fixed)||!info.lods[fixed]))throw new RangeError('Invalid plant detail level')
  const levels=fixed<0?(quality?[0,1,2]:[0,1]):[fixed]
  const templates=levels.map(lod=>getPlantTemplate(species,{...options,lod}))
  const mat=wallMaterial(u,info)
  const meshes=[],bounds=new T.Box3()
  let outline=null
  for(const raw of templates){
    const g=new T.BufferGeometry()
    for(const [key,a] of Object.entries(raw.attributes))g.setAttribute(key,a)
    g.setIndex(raw.index)
    g.setDrawRange(raw.start,raw.count)
    g.computeBoundingBox()
    bounds.union(g.boundingBox)
    const mesh=new T.Mesh(g,mat)
    mesh.name=info.label+' · '+raw.lod
    mesh.castShadow=castShadow
    mesh.receiveShadow=receiveShadow
    mesh.visible=false
    mesh.frustumCulled=false
    meshes.push(mesh)
    group.add(mesh)
    if(raw.pathLength!=null){
      outline={length:raw.pathLength,shoots:raw.shootCount,leaves:raw.leafCount,bunches:raw.bunchCount}
    }
  }
  let disposed=false
  const local=new T.Vector3(),clip=new T.Matrix4(),frustum=new T.Frustum(),box=new T.Box3()
  function update(camera,seconds,wind=.55,contact=null,debug=false){
    if(disposed)return
    const eye=state.update(camera,seconds,wind,contact,debug)
    const scale=u.height.value/info.height
    const d=bounds.distanceToPoint(local.copy(eye).divideScalar(scale))*scale
    const level=fixed>=0?0:d>info.distances[0]?0:quality&&d<info.distances[1]?2:1
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(group.matrixWorld)
    frustum.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth)
    box.copy(bounds).expandByPoint(local.set(0,0,0)).expandByScalar(.095)
    box.min.multiplyScalar(scale);box.max.multiplyScalar(scale)
    const visible=d<distance&&u.growth.value>0&&frustum.intersectsBox(box)
    for(let i=0;i<meshes.length;i++)meshes[i].visible=visible&&i===level
  }
  return {group,outline,update,setConditions:state.setConditions,
    setGrowth(value){u.growth.value=unit(value,'growth')},
    setHeight(value){u.height.value=positive(value,'height')},
    dispose(){
      if(disposed)return
      disposed=true
      group.removeFromParent()
      for(const m of meshes)m.geometry.dispose()
      group.clear()
      mat.dispose()
    }}
}
