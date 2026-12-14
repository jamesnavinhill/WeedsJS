import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {Vector3} from 'three'
import {plantCatalog,createPlantGeometry,getPlantData,getPlantTemplate,getPlantMap} from 'weedsjs/geometry'

function audit(d){
  const {attributes:a,index,components,bounds,material}=d
  const size=a.position.length/3,used=new Set(index)
  assert.equal(index.length%3,0)
  assert.equal(used.size,size,d.species+' has orphan vertices')
  for(const [key,values] of Object.entries(a)){
    assert.equal(values.length,size*components[key])
    assert.ok(values.every(Number.isFinite),d.species+' '+key)
  }
  assert.ok(a.organ.every(id=>id<material.organs.length))
  assert.ok(index.every(n=>n<size))
  const p=new Vector3(),q=new Vector3(),r=new Vector3(),normal=new Vector3(),tmp=new Vector3()
  for(let i=0;i<size;i++){
    assert.ok(Math.abs(normal.fromArray(a.normal,3*i).length()-1)<1e-5)
    for(let k=0;k<3;k++){
      const v=a.position[3*i+k]
      assert.ok(v>=bounds.min[k]&&v<=bounds.max[k])
    }
  }
  for(let i=0;i<index.length;i+=3){
    const x=index[i]*3,y=index[i+1]*3,z=index[i+2]*3
    p.fromArray(a.position,x);q.fromArray(a.position,y);r.fromArray(a.position,z)
    q.sub(p).cross(r.sub(p))
    assert.ok(q.lengthSq()>1e-24)
    normal.fromArray(a.normal,x).add(tmp.fromArray(a.normal,y)).add(tmp.fromArray(a.normal,z))
    assert.ok(normal.dot(q)>=-1e-13,d.species+' face winding')
  }
}

test('standalone geometry imports and runs in Node without renderer modules or a DOM',()=>{
  const script=`
    import {registerHooks} from 'node:module'
    registerHooks({resolve(id,context,next){
      if(id==='three/webgpu'||id==='three/tsl')throw Error('renderer dependency')
      return next(id,context)
    }})
    const api=await import('weedsjs/geometry')
    const g=api.createPlantGeometry('dandelion')
    if(!g.isBufferGeometry||!g.index.count||g.isInstancedBufferGeometry)throw Error('invalid plant')
    g.dispose()
  `
  execFileSync(process.execPath,['--input-type=module','-e',script])
})

test('all 43 entries expose independent, finite and indexed detail levels',()=>{
  assert.equal(Object.keys(plantCatalog).length,43)
  assert.ok(Object.isFrozen(plantCatalog))
  for(const [species,info] of Object.entries(plantCatalog)){
    assert.ok(Object.isFrozen(info)&&Object.isFrozen(info.lods))
    for(let variant=0;variant<info.variants;variant++){
      for(const lod of info.lods){
        const d=getPlantData(species,{lod,variant})
        assert.ok(d.index.length)
        assert.ok(d.material.doubleSided)
        assert.equal(d.material.colorSpace,'linear-srgb')
        audit(d)
      }
    }
  }
})

test('public template ranges and maps preserve the shader inputs',()=>{
  for(const [species,profile] of Object.entries(plantCatalog)){
    for(const [level,lod] of profile.lods.entries()){
      const raw=getPlantTemplate(species,{lod})
      assert.equal(raw.lod,lod)
      assert.equal(raw.level,level)
      assert.ok(raw.count>0&&raw.start+raw.count<=raw.index.count)
      assert.ok(raw.attributes.position.count>0)
      for(const a of Object.values(raw.attributes))assert.equal(a.count,raw.attributes.position.count)
    }
  }
  for(const name of ['tissue','vine']){
    const map=getPlantMap(name)
    assert.equal(map.data.length,map.width*map.height*4)
    assert.equal(map.channels.length,4)
    assert.ok(map.data.some(v=>v>0))
    const b=getPlantMap(name)
    assert.deepEqual(map.data,b.data)
    assert.notEqual(map.data.buffer,b.data.buffer)
  }
})

test('growth, seasonal change and cuts do not leave stranded vertices',()=>{
  for(const species of Object.keys(plantCatalog)){
    for(const [growth,maturity] of [[0,0],[.27,.14],[.68,.7],[1,.99]]){
      const d=getPlantData(species,{growth,maturity,lod:'mid',seed:714,wetness:.71,drought:.28})
      audit(d)
    }
  }
})

test('mowing clears stems above the cut and preserves the exact basal points',()=>{
  const basal=d=>{
    const {position,organ}=d.attributes,plants=[]
    for(let i=0;i<organ.length;i++)if(organ[i]===1)plants.push(...position.subarray(i*3,i*3+3))
    return plants
  }
  for(const key of ['whiteClover','daisy','plantain','dandelion']){
    for(let variant=0;variant<3;variant++){
      const full=getPlantData(key,{variant})
      const cut=getPlantData(key,{variant,growth:0,cutHeight:.022})
      assert.ok(full.bounds.max[1]>.02&&full.bounds.max[1]<.15)
      assert.ok(basal(cut).length>=18)
      assert.deepEqual(basal(full),basal(cut))
      assert.ok(cut.attributes.organ.every(id=>id<2))
      assert.ok(cut.index.length<full.index.length)
      assert.ok(cut.bounds.max[1]<full.bounds.max[1])
    }
  }
  const fresh=getPlantData('dandelion',{maturity:.42})
  const ripe=getPlantData('dandelion',{maturity:1})
  assert.ok(fresh.attributes.organ.includes(3)&&!fresh.attributes.organ.includes(4))
  assert.ok(!ripe.attributes.organ.includes(3)&&ripe.attributes.organ.includes(4))
})

test('the public mesh uses fresh buffers and works with standard vertex colours',()=>{
  for(const name of ['whiteClover','poppy','houseVine','meadow','vineyard','maize']){
    const opts={variant:1,seed:132,lod:'mid'}
    const data=getPlantData(name,opts)
    const g=createPlantGeometry(name,opts)
    assert.deepEqual(data.attributes.color,g.attributes.color.array)
    assert.deepEqual(data.attributes.position,g.attributes.position.array)
    assert.deepEqual(data.index,g.index.array)
    assert.notEqual(data.index.buffer,g.index.array.buffer)
    assert.deepEqual(structuredClone(data),data)
    assert.ok(g.boundingSphere.radius>0)
    g.dispose()
  }
  for(const training of ['arch','y','lyre']){
    const vine=createPlantGeometry('vineyard',{training,growth:0})
    assert.ok(vine.index.count>0)
    assert.ok(vine.attributes.organ.array.every(id=>id!==2&&id!==3))
    vine.dispose()
  }
})

test('invalid selectors and growth values fail before returning data',()=>{
  for(const key of ['no-such-species','__proto__','constructor'])assert.throws(()=>getPlantData(key))
  for(const options of [{lod:'macro'},{lod:-1},{variant:3},{height:0},{seed:.5},{wetness:2},{growth:-1},{cutHeight:-1}]){
    assert.throws(()=>createPlantGeometry('daisy',options))
  }
  assert.throws(()=>getPlantMap('unknown'))
})
