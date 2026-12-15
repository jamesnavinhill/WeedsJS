import * as T from 'three/webgpu'
import {createBiome,biomeProfiles,plantCatalog,random} from 'weedsjs'

// Portrait framing keeps off-centre clusters clear of the controls.
const view=(label,eye,target,lens,portraitLens,shift=0)=>({label,eye,target,lens,portraitLens,shift})
const vegetables={
  summer:view('Tomatoes & peppers',[-1.32,.827,1.42],[-.355,.538,.097],32,54,0.31),
  climbing:view('Climbing vines',[.259,1.24,.023],[.052,1.039,-1.25],38,78,0.022),
  squash:view('Pumpkins',[1.162,.705,3.012],[.782,.144,1.246],34,63,-0.044),
  greens:view('Cabbages',[-1.113,.639,2.34],[-1.563,.142,1.193],31,48,-0.043),
  overhead:view('Whole bed',[.72,6.45,3.54],[0,.25,0],39)
}
const fruitGarden={
  patch:view('Strawberry patch',[-.607,.192,1.969],[-.376,.068,1.437],32,54,-0.061),
  berries:view('Berry bushes',[.276,.931,1.452],[-.109,.777,.382],36,52,0.353),
  canes:view('Raspberries',[1.303,1.247,-.058],[1.324,.968,-.763],33,42,-0.266),
  figs:view('Figs',[-1.167,1.194,-.428],[-1.301,1.058,-1.116],32,42,-0.081),
  overhead:view('Whole bed',[.31,6.73,3.89],[0,.39,0],39)
}
const rootBed={
  cross:view('Roots & tubers',[-.681,.301,2.638],[-.416,-.001,.659],30,60,-0.282),
  taproots:view('Carrots & beets',[-1.279,.104,1.598],[-1.158,-.047,.667],35,62,0.107),
  tubers:view('Potatoes',[.118,.211,1.583],[.267,-.088,.661],32,50,-0.024),
  sugar:view('Sugar beets',[1.698,.162,1.706],[1.485,-.014,.629],33,54,0.139),
  overhead:view('Whole bed',[.06,4.474,2.21],[0,.12,0],37)
}
export const harvestSites={
  vegetables:{title:'Vegetable garden',species:['tomato','bellPepper','bean','cucumber','cabbage','pumpkin'],
    views:vegetables,...vegetables.summer,range:14,shadow:3.34,age:.79,seed:52},
  fruitGarden:{title:'Fruit garden',species:['strawberry','raspberry','gooseberry','blueberry','fig'],
    views:fruitGarden,...fruitGarden.patch,range:13,shadow:3.21,age:.815,seed:327},
  rootBed:{title:'Root vegetables',species:['carrot','beetroot','potato','beet'],
    views:rootBed,...rootBed.cross,range:10.4,shadow:2.31,age:.734,seed:151}
}

const {smoothstep,lerp}=T.MathUtils
const tau=2*Math.PI

// One wrapping patch supplies both the albedo grain and the subtle relief.
// Work in linear light and let mipmaps remove grain under foreshortening.
function loam(){
  const n=256,rng=random(2684),data=new Uint8Array(n*n*4)
  const noise=Float32Array.from({length:n*n},()=>rng()-.5)
  function sample(x,y){
    const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j
    const a=noise[(i&255)+256*(j&255)],b=noise[((i+1)&255)+256*(j&255)]
    const c=noise[(i&255)+256*((j+1)&255)],d=noise[((i+1)&255)+256*((j+1)&255)]
    return lerp(lerp(a,b,u),lerp(c,d,u),v)
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=4*(i+n*j)
    const broad=sample(i/32,j/32)+.86*sample(i/16,j/16)
    const clod=sample(i/7,j/6)*.65+sample(i/3,j/3)*.51+sample(i/2,j/2)*.34
    const crumb=sample(i,j)
    const v=Math.max(.098,Math.min(1,.603+.26*broad+.49*clod+.39*crumb))
    data[k]=v*255;data[k+1]=v*(246-crumb*17);data[k+2]=v*(223-crumb*28);data[k+3]=255
  }
  const map=new T.DataTexture(data,n,n)
  map.wrapS=map.wrapT=T.MirroredRepeatWrapping
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true
  return map
}

// The vertical face curves back under a thin lip of soil. Its top ring
// shares the last vertices of the surface, just in front of the crowns.
function earth(plan,ground,cut){
  const n=cut?158:105,m=cut?56:60,face=cut?34:0,depth=plan.rowSpacing
  const p=[],uv=[],colors=[],index=[]
  const color=new T.Color(),mulch=new T.Color(0x80563b),dry=new T.Color(0xbc925f)
  const turf=new T.Color(0x718341),sub=new T.Color(0x693e2b)
  const span=plan.length*.5
  const last=depth-.032
  const shade=[]
  for(const [name,list] of Object.entries(plan.roots)){
    const radius=Math.min(.616,plantCatalog[name].height*.332+.056)
    for(const root of list)shade.push({...root,inverse:1/(radius*radius)})
  }
  const stretch=u=>u+Math.sign(u)*Math.max(0,Math.abs(u)-.74)**3*64
  for(let j=0;j<=m+face;j++){
    const t=j>m?(j-m)/face:0
    for(let i=0;i<=n;i++){
      const x=stretch(2*i/n-1)*(span+1.12)
      let z=cut?last-stretch(Math.max(0,1-j/m))*depth*3.86:stretch(j*2/m-1)*depth*3.39
      const w=.63*Math.sin(x*11.18-z*5.61)+.37*Math.sin(x*16.89+z*9.39)
      const rough=.01*Math.sin(32.83*x+13.57*z)*Math.cos(29.13*z-31.71*x)
      let y=ground(x,z)
      if(j<=m){
        const edge=Math.max(Math.abs(x)-span,Math.abs(z)-depth-.23)
        const crest=Math.cos(tau*z/depth)*.5+.5
        let shadow=0
        for(const root of shade){
          const d=((x-root.x)**2+(z-root.z)**2)*root.inverse
          if(d<1)shadow=Math.max(shadow,(1-d)**2)
        }
        color.copy(dry).lerp(mulch,.14+.86*crest)
          .lerp(turf,smoothstep(edge+w*.151,.10,.53))
          .multiplyScalar((1+w*.146+rough*16)*(.86-.132*crest)*(1-shadow*.59))
      }else{
        const grain=Math.cos(x*16.57+t*32.43)*Math.sin(38.91*x-t*14.43)
        const layers=.45+.28*Math.sin(t*84+x*3.4+w*2.7)+.27*Math.cos(t*217-x*4)
        y-=t*(.804+.021*w)+Math.max(0,t-.65)**2*4.6
        z-=smoothstep(t,0,.116)*(.176+.021*w+.012*grain)+t*.07
        z+=Math.max(0,t-.704)**2*218
        color.copy(mulch).lerp(sub,.47+.41*layers).lerp(dry,smoothstep(t+w*.048,.237,.614)*.54)
          .multiplyScalar((.687+.224*grain+.133*w)*(1-.957*smoothstep(t,.214,.702)))
      }
      p.push(x,y,z);uv.push(x*1.63,(j>m?last+t*1.04+Math.max(0,t-.704)**2*218:z)*1.63)
      colors.push(color.r,color.g,color.b)
      if(j&&i){
        const a=i+j*(n+1)
        index.push(a-n-2,a-1,a,a-n-2,a,a-n-1)
      }
    }
  }
  // A sparse layer of straw under the strawberries gives a low camera
  // a sense of scale. Bake it into the soil mesh and share its material.
  if(plan.biome==='fruitGarden'){
    const rng=random(plan.seed+1023)
    const straw=new T.Color(),stalk=new T.Color(0xd0a76a)
    for(let i=0;i<1370;i++){
      const x=plan.length*(rng()-.5),z=depth+(rng()-.5)*.81
      const angle=tau*rng(),c=Math.cos(angle),s=Math.sin(angle)
      const width=.0012+.0029*rng(),run=.014+.052*rng()
      const v=p.length/3,lean=.005*(rng()-.5)
      straw.copy(mulch).lerp(stalk,rng()*.887).multiplyScalar(.656+.476*rng())
      for(let j=0;j<=2;j++){
        const a=x+c*run*j*.5,b=z+s*run*j*.5
        const rise=ground(a,b)+.0023+(j===1?.0032+lean:0)
        for(const sign of [-1,1]){
          const offset=sign*width*(j===0?.37:1)
          p.push(a-s*offset,rise+.0011*sign,b+c*offset)
          colors.push(straw.r,straw.g,straw.b)
          uv.push(a*1.63-s*offset,b*1.63+c*offset)
        }
      }
      index.push(v,v+1,v+2,v+2,v+1,v+3,v+2,v+3,v+4,v+4,v+3,v+5)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(index);geo.computeVertexNormals()
  const map=loam()
  const surface=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.0038,vertexColors:true,
    side:T.DoubleSide,roughness:.976})
  const mesh=new T.Mesh(geo,surface)
  mesh.receiveShadow=true
  return mesh
}

function poles(plan,ground){
  const supports=[]
  for(const [species,roots] of Object.entries(plan.roots)){
    const {profile,height}=plantCatalog[species]
    if(!profile.pole)continue
    for(const root of roots){
      const base=ground(root.x,root.z)
      supports.push({root,radius:profile.pole,foot:base-.08,tip:base+height*root.scale+.052})
    }
  }
  if(!supports.length)return
  const mesh=new T.InstancedMesh(new T.CylinderGeometry(.82,1,1,8,1,false),
    new T.MeshStandardMaterial({color:0xb38b57,roughness:.89}),supports.length)
  for(const [i,{root,radius,foot,tip}] of supports.entries()){
    const matrix=new T.Matrix4().makeScale(radius,tip-foot,radius)
    mesh.setMatrixAt(i,matrix.setPosition(root.x,.5*(foot+tip),root.z))
  }
  mesh.receiveShadow=true
  return mesh
}

export function buildHarvest(biome,options={}){
  const source=harvestSites[biome],cut=biome==='rootBed'&&(options.underground??true)
  const {age=source.age,quality=1,seed=source.seed,season,growth,fruit}=options
  const d=biomeProfiles[biome].rowSpacing,half=biomeProfiles[biome].length*.5
  function ground(x,z){
    const edge=Math.max(Math.abs(x)-half,Math.abs(z)-d-.21)
    const bed=1-smoothstep(edge,.05,.51)
    const ridge=biome==='vegetables'&&z>.66&&x>0?.994:.5+.5*Math.cos(tau*z/d)
    return -.087+(.037+.067*ridge)*bed+.013*Math.cos(4.29*x+2.01*z)+
      .004*Math.sin(16.13*x-6.89*z)+(.53+.29*Math.sin(x*1.54+z*.37))*smoothstep(edge,.5,4)
  }
  const world=createBiome({biome,seed,quality,maturity:age,season,growth,fruit,
    heightAt:ground,underground:cut,castShadow:quality===1})
  const group=new T.Group()
  group.add(world.group)
  const floor=earth(world.plan,ground,cut),stakes=poles(world.plan,ground)
  group.add(floor)
  if(stakes){stakes.castShadow=quality===1;group.add(stakes)}
  // Test a small set of crown volumes only on a tap. The wind moves
  // thousands of vertices in the shader, so no geometry readback is needed.
  function plantAt(ray){
    const base=new T.Vector3(),top=new T.Vector3(),hit=new T.Vector3()
    let score=Infinity,best
    for(const [name,list] of Object.entries(world.plan.roots)){
      const {height,profile}=plantCatalog[name]
      for(const [index,root] of list.entries()){
        const {x,z,scale}=root,y=ground(x,z)
        const h=height*scale
        const reach=name==='pumpkin'?.73:profile.pole?.319:Math.min(.653,(profile.spacing??.45)*.55)
        const radius=scale*reach
        base.set(x,y+(cut&&z>d*.5?-.204:.12*h),z)
        top.set(x,y+h*.892,z)
        const distance=ray.distanceSqToSegment(base,top,hit)
        if(distance>radius*radius)continue
        // Inside a neighbouring crown, reject its rim if the stem is
        // more than 45 degrees off the tap direction.
        const along=ray.origin.distanceToSquared(hit)
        if(distance>=along)continue
        const cost=Math.sqrt(along)+.56*distance/(radius*radius)
        if(cost<score){score=cost;best={name,index}}
      }
    }
    return best
  }
  return {group,plantAt,plan:world.plan,update:world.update,setGrowth:world.setGrowth,setConditions:world.setConditions,
    setFruitAt:world.setFruitAt,setAge:maturity=>world.setConditions({maturity}),
    dispose(){
      group.removeFromParent()
      world.dispose()
      for(const obj of [floor,stakes])if(obj){
        obj.geometry.dispose();obj.material.map?.dispose();obj.material.dispose()
        obj.dispose?.()
      }
      group.clear()
    }}
}
