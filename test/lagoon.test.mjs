import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {biomeProfiles,createBiome,getLagoonPlan} from 'weedsjs'
import {plantCatalog,getLagoonPlan as plan,getPlantData,getStandData} from 'weedsjs/geometry'

const kinds=biomeProfiles.lagoon.species
const reefKinds=biomeProfiles.reef.species
const allKinds=[...new Set([...kinds,...reefKinds])]
const flat=layout=>Object.values(layout.roots).flat()

test('a lagoon tile is stable across masks, density changes and streaming boundaries',()=>{
  assert.equal(getLagoonPlan,plan)
  const opts={extent:3,center:[-1.6,.38],seed:236}
  const a=plan(opts)
  const b=plan({...opts,densityAt:x=>Number(x<-.95)})
  const sparse=plan({...opts,density:.63})
  assert.deepEqual(a,structuredClone(a))
  assert.deepEqual(a,plan(opts))
  assert.notDeepEqual(a,plan({...opts,seed:237}))
  const cells=[-1.5,1.5].flatMap(dz=>[-1.5,1.5].map(dx=>plan({...opts,
    extent:1.5,center:[opts.center[0]+dx,opts.center[1]+dz]})))
  for(const name of kinds){
    const original=a.roots[name]
    assert.ok(original.length>0,name)
    assert.deepEqual(original.filter(r=>r.x<-.95),b.roots[name])
    assert.deepEqual(cells.flatMap(c=>c.roots[name]).sort((a,b)=>a.x-b.x),original.slice().sort((a,b)=>a.x-b.x))
    const retained=new Map(original.map(r=>[r.x,r]))
    for(const root of sparse.roots[name])assert.deepEqual(root,retained.get(root.x))
  }
  assert.ok(flat(sparse).length<flat(a).length)
  const all=flat(a)
  for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){
    const u=all[i],v=all[j]
    assert.ok((u.x-v.x)**2+(u.z-v.z)**2>.113**2,'shared root clearance')
  }
})

test('shallow, dry, deep and protected channels stay clear, with roots fixed on the bed',()=>{
  for(const depth of [0,.03,10,20])assert.equal(flat(plan({extent:2,depthAt:()=>depth})).length,0)
  const waterLevel=1.5
  const p=plan({waterLevel,heightAt:(x,z)=>waterLevel-x,flowAt:()=>.75,
    heightScaleAt:()=>3,channelAt:(x,z)=>Math.abs(z)-.4,extent:3})
  assert.ok(flat(p).length>100)
  for(const [name,list] of Object.entries(p.roots))for(const r of list){
    assert.ok(r.x>.07&&Math.abs(r.z)>.54)
    assert.equal(r.y,waterLevel-r.x)
    assert.ok(r.exposure>.8&&r.exposure<1)
    assert.ok(r.y+r.scale*plantCatalog[name].height*1.25<=waterLevel-.054)
  }
  for(const bad of [{flowAt:()=>-1},{heightScaleAt:()=>NaN},{extent:-2},{density:0},
    {seed:1.2},{depthAt:true},{depthAt:()=>-1},{center:[Infinity,1]},{channelAt:()=>NaN}]){
    assert.throws(()=>plan(bad))
  }
})

test('both submerged layouts have six forms and share four silhouettes',()=>{
  assert.equal(kinds.length,6)
  assert.equal(reefKinds.length,6)
  assert.equal(allKinds.length,8)
  for(const name of [...allKinds,'antlerAlga','cushionSponge']){
    const profile=plantCatalog[name]
    assert.equal(profile.group,'lagoon')
    assert.ok(profile.profile.submerged)
    for(let variant=0;variant<3;variant++){
      const levels=['stand','far','mid','near'].map(lod=>getPlantData(name,{variant,lod}))
      const cost=levels.map(d=>d.index.length/3)
      assert.ok(cost[0]<=48&&cost[1]<=125&&cost[2]<=320&&cost[3]<=1150,name+' '+cost)
      for(let i=1;i<levels.length;i++)assert.ok(cost[i]>cost[i-1],name+' '+cost)
      for(const d of levels){
        assert.ok(d.bounds.max[1]>.61*profile.height&&d.bounds.max[1]<profile.height*1.25,name)
        assert.ok(d.bounds.min[1]<.011&&d.bounds.min[1]>-.03,name)
      }
    }
  }
})

test('cushion sponge has a low footprint and a recessed opening inside a raised lip',()=>{
  const sponge=plantCatalog.cushionSponge
  assert.equal(sponge.scientificName,'Haliclona viscosa')
  assert.equal(sponge.nameScope,'reference')
  assert.ok(sponge.profile.flex<.05)
  for(const variant of [0,1,2]){
    const {attributes:{position:p,uv},bounds}=getPlantData('cushionSponge',{variant})
    assert.ok(bounds.max[0]-bounds.min[0]>1.8*bounds.max[1])
    let centre=Infinity,lip=0
    for(let i=0;i<uv.length/2;i++){
      const radius=2*Math.hypot(uv[2*i]-.5,uv[2*i+1]-.5)
      if(radius<.01)centre=Math.min(centre,p[3*i+1])
      if(radius>.09&&radius<.14)lip=Math.max(lip,p[3*i+1])
    }
    assert.ok(lip-centre>.024)
    const cheap=getPlantData('cushionSponge',{variant,lod:'stand'})
    assert.equal(cheap.index.length/3,36)
    assert.ok(cheap.attributes.uv.every(v=>v>=0&&v<=1))
  }
})

test('antler alga forks stay connected to the holdfast at each detail level',()=>{
  const alga=plantCatalog.antlerAlga
  assert.equal(alga.scientificName,'Galaxaura rugosa')
  assert.equal(alga.nameScope,'reference')
  for(const lod of ['near','mid','far','stand'])for(const seed of [0,42,236]){
    const {index,attributes:{position:p,uv}}=getPlantData('antlerAlga',{lod,seed})
    const parent=Int32Array.from({length:p.length/3},(_,i)=>i)
    const find=i=>parent[i]===i?i:(parent[i]=find(parent[i]))
    for(let i=0;i<index.length;i+=3){
      const axis=find(index[i])
      parent[find(index[i+1])]=axis
      parent[find(index[i+2])]=axis
    }
    const bases=new Set(),tips=new Set()
    for(let i=0;i<parent.length;i++){
      if(p[3*i+1]<.02)bases.add(find(i))
      if(uv[2*i+1]===1&&p[3*i+1]>.08)tips.add(find(i))
    }
    assert.deepEqual(tips,bases,lod)
    assert.equal(bases.size,new Set(parent.map((_,i)=>find(i))).size,lod)
    assert.ok(bases.size>=4,lod)
    if(lod==='stand')assert.equal(index.length/3,40)
  }
})

test('slopes survive a worker transfer without changing triangle winding or reading the bed again',()=>{
  const {roots}=plan({seed:236,extent:1.75,waterLevel:6,
    surfaceAt:(x,z)=>({height:.91*x-.82*z,normal:[-.91,1,.82]})})
  const surfaceAt=()=>assert.fail('explicit roots already encode the bottom')
  for(const name of kinds){
    const sample=structuredClone(roots[name].slice(0,5))
    assert.ok(sample.length)
    for(const lod of ['near','stand']){
      const baked=getStandData(name,{roots:sample,lod})
      const original=getStandData(name,{roots:sample,lod,surfaceAt})
      assert.deepEqual(baked.index,original.index)
      assert.deepEqual(baked.attributes.normal,original.attributes.normal)
      assert.deepEqual(baked.attributes.position,original.attributes.position)
    }
  }
})

test('sloped reef fans and antlers stay submerged as they grow and when a host rescales them',()=>{
  const slope=.99
  const p=plan({biome:'reef',seed:236,extent:3.18,density:1.55,
    surfaceAt:(x,z)=>({height:slope*(x+z)-.24,normal:[-slope,1,-slope]})})
  const roots=p.roots.reefRose.filter(r=>r.y>-.51)
  assert.ok(roots.length>4)
  for(const growth of [.55,1])for(const lod of ['near','mid','far','stand']){
    for(const name of ['reefRose','antlerAlga']){
      const stand=getStandData(name,{roots,lod,growth,height:.65})
      assert.ok(stand.bounds.max[1]<-.0549,name+' '+lod+' at '+growth)
    }
  }
})

test('fixed lagoon stands resample neither the bottom nor the current while moving',()=>{
  let reads=0
  const site=createBiome({biome:'lagoon',extent:2,seed:236,waterLevel:1.55,
    surfaceAt(x,z,out){reads++;out.height=x*.083;out.normal.set(-.083,1,0)},
    flowAt(){reads++;return .84}})
  const camera=new PerspectiveCamera(60,1.7,.01,90)
  camera.position.set(0,.71,2.1);camera.lookAt(0,.2,0);camera.updateMatrixWorld()
  const count=reads
  const [name,roots]=Object.entries(site.plan.roots).find(([,v])=>v.length)
  assert.ok(getStandData(name,{roots}).index.length)
  const draw=t=>{
    site.update(camera,t,.7)
    const result=[]
    site.group.traverseVisible(mesh=>{
      if(!mesh.geometry)return
      const {geometry:g}=mesh
      const a=g.attributes.root,zone=g.attributes.zone
      for(let i=0;i<g.instanceCount;i++){
        assert.ok(Math.abs(a.getY(i)-a.getX(i)*.083)<1e-6)
        assert.ok(Math.abs(zone.getX(i)-(.29+.71*.84))<1e-6)
        assert.ok(Math.abs(zone.getZ(i)-.083)<1e-6)
      }
      result.push([mesh.uuid,g.instanceCount,a.data.version])
    })
    return result
  }
  const initial=draw(0)
  assert.ok(initial.length)
  assert.deepEqual(draw(2.5),initial)
  site.setHeight(3)
  draw(2.6)
  site.group.traverseVisible(mesh=>{
    if(!mesh.geometry)return
    const a=mesh.geometry.attributes.root
    const ref=plantCatalog[mesh.userData.species].height
    for(let i=0;i<mesh.geometry.instanceCount;i++){
      const high=a.getY(i)+1.25*a.getW(i)*3*ref/biomeProfiles.lagoon.height
      assert.ok(high<1.496)
    }
  })
  const high=getStandData(name,{roots,height:3})
  assert.ok(high.bounds.max[1]<1.55)
  site.setGrowth(0)
  assert.deepEqual(draw(3),[])
  site.setGrowth(1)
  assert.ok(draw(3.1).length)
  assert.equal(reads,count)
  site.dispose();site.dispose()
  assert.equal(site.group.children.length,0)
})

test('reef shelves keep their colonies, margins and scale under tiling and tide changes',()=>{
  const options={biome:'reef',seed:236,extent:3.4,center:[0,-4],
    channelAt:(x,z)=>Math.abs(x-.54*Math.sin(z*1.1))-.1,flowAt:()=>.55}
  const deep=plan(options)
  assert.equal(deep.biome,'reef')
  assert.deepEqual(Object.keys(deep.roots),reefKinds)
  assert.throws(()=>plan({biome:'other'}))
  const shallow=plan({...options,depthAt:()=>.34})
  const cells=[-1.7,1.7].flatMap(z=>[-1.7,1.7].map(x=>plan({...options,extent:1.7,center:[x,z-4]})))
  const order=(a,b)=>a.x-b.x||a.z-b.z
  for(const [name,roots] of Object.entries(deep.roots)){
    assert.ok(roots.length,name)
    assert.deepEqual(cells.flatMap(t=>t.roots[name]).sort(order),roots.slice().sort(order))
    for(const r of shallow.roots[name]){
      assert.ok(options.channelAt(r.x,r.z)>.14)
      assert.ok(r.y+r.scale*plantCatalog[name].height*1.25<=-.05499)
    }
  }
  for(const name of ['reefRose','coralWeed']){
    assert.equal(plantCatalog[name].nameScope,'reference')
    assert.ok(getPlantData(name,{lod:'stand'}).index.length/3<=42)
  }
  const main=deep.roots.reefRose.length+deep.roots.coralWeed.length
  assert.ok(main>.5*flat(deep).length)
  const field=createBiome(options)
  assert.deepEqual(field.plan,deep)
  assert.ok(reefKinds.includes(field.sample(.1,-2.3).colony))
  assert.equal(field.sample(0,0).cover,0)
  field.dispose()
})
