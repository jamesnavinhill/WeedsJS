import test from 'node:test'
import assert from 'node:assert/strict'
import {plantShape} from '../src/plants.js'

const kinds=['bramble','nettle']
const readVec=(a,i)=>[a.getX(i),a.getY(i),a.getZ(i)]
const key=(a,i)=>readVec(a,i).map(v=>v.toFixed(5)).join(',')

function inspect(kind,variant){
  const shape=plantShape(kind,variant),a=shape.attributes,pos=a.position
  assert.ok(a.anchor,'understory vertices retain the common growth anchor')
  assert.equal(a.anchor.count,pos.count)
  assert.equal(shape.ranges.length,kind==='bramble'?4:3)
  if(kind==='bramble'){
    assert.ok(shape.ranges[3]>shape.ranges[2])
    assert.ok(shape.ranges[3]/3<=4000)
  }
  assert.ok(shape.ranges[0]>0)
  assert.ok(shape.ranges[0]<=shape.ranges[1])
  assert.ok(shape.ranges[1]<=shape.ranges[2])
  assert.ok(shape.ranges.every(n=>n%3===0))

  const bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]}
  const organs=new Set(),flowerAnchors=new Map(),fruitAnchors=new Map()
  for(let i=0;i<pos.count;i++){
    for(let k=0;k<3;k++){
      const value=pos.getComponent(i,k)
      assert.ok(Number.isFinite(value),`${kind} vertex ${i} coordinate ${k} is finite`)
      bounds.min[k]=Math.min(bounds.min[k],value)
      bounds.max[k]=Math.max(bounds.max[k],value)
    }
    const organ=a.organ.getX(i)
    organs.add(organ)
    const anchor=key(a.anchor,i)
    if(organ===3)flowerAnchors.set(anchor,(flowerAnchors.get(anchor)??0)+1)
    if(organ===4)fruitAnchors.set(anchor,(fruitAnchors.get(anchor)??0)+1)
  }
  const extents=bounds.max.map((value,i)=>value-bounds.min[i])
  const horizontal=Math.max(extents[0],extents[2])
  const triangles=shape.ranges.map(n=>n/3)
  return {shape,bounds,extents,horizontal,organs,flowerAnchors,fruitAnchors,triangles}
}

test('blackberry and nettle silhouettes stay distinctive, rooted, and within their triangle envelopes',()=>{
  const limits={
    bramble:{far:[285,355],mid:[580,680],near:[1600,2050],height:[1.11,1.23],width:[1.15,1.58]},
    nettle:{far:[55,95],mid:[145,220],near:[560,720],height:[.98,1.09],width:[.50,.75]}
  }
  for(const kind of kinds)for(let variant=0;variant<3;variant++){
    const {shape,bounds,horizontal,organs,flowerAnchors,fruitAnchors,triangles}=inspect(kind,variant)
    const budget=limits[kind]
    for(const [tier,range] of [['far',budget.far],['mid',budget.mid],['near',budget.near]]){
      const value=triangles[{far:0,mid:1,near:2}[tier]]
      assert.ok(value>=range[0]&&value<=range[1],`${kind} ${tier} has ${value} triangles`)
    }
    assert.ok(bounds.max[1]>=budget.height[0]&&bounds.max[1]<=budget.height[1],
      `${kind} variant ${variant} height ${bounds.max[1].toFixed(3)}m`)
    assert.ok(horizontal>=budget.width[0]&&horizontal<=budget.width[1],
      `${kind} variant ${variant} width ${horizontal.toFixed(3)}m`)
    assert.ok(organs.has(1),`${kind} has authored foliage`)
    if(kind==='bramble'){
      assert.ok(organs.has(3),'blackberry blossom petals use the fading blossom organ')
      assert.ok(organs.has(4),'blackberry fruit uses the ripening berry organ')
      assert.ok([...flowerAnchors.values()].some(n=>n>=20),'each blossom is built around a shared anchor')
      assert.ok([...fruitAnchors.values()].some(n=>n>=24),'each berry cluster is built around a shared anchor')
      assert.ok([...flowerAnchors.keys()].some(anchor=>fruitAnchors.has(anchor)),
        'the main blossom and ripening berries share one pedicel anchor')
    }else{
      assert.ok(organs.has(2),'nettle racemes use the narrow, drooping organ')
      assert.equal(organs.has(3),false,'nettle racemes do not become blackberry blossoms')
      assert.equal(organs.has(4),false,'nettle does not produce berries')
    }
    assert.ok(shape.attributes.anchor.array.every(Number.isFinite))
  }
})

test('shape seeds are repeatable and variants change the growth arrangement',()=>{
  for(const kind of kinds){
    const variants=[]
    for(let variant=0;variant<3;variant++){
      const a=plantShape(kind,variant).attributes.position
      assert.deepEqual(a.array,plantShape(kind,variant).attributes.position.array)
      variants.push(a.array)
    }
    assert.notDeepEqual(variants[0],variants[1])
    assert.notDeepEqual(variants[1],variants[2])
  }
})

test('each far prefix keeps a complete silhouette rather than relying on near details',()=>{
  for(const kind of kinds)for(let variant=0;variant<3;variant++){
    const {shape}=inspect(kind,variant),{attributes:a,index,ranges}=shape
    const visible=new Set()
    for(let i=0;i<ranges[0];i++)visible.add(index.getX(i))
    const organs=new Set([...visible].map(i=>a.organ.getX(i)))
    assert.ok(organs.has(0),`${kind} keeps visible stem geometry in its far prefix`)
    assert.ok(organs.has(1),`${kind} keeps visible foliage in its far prefix`)
    if(kind==='bramble'){
      assert.ok(organs.has(3),'late spring blossoms are represented in the far silhouette')
      assert.ok(organs.has(4),'summer berries are represented in the far silhouette')
    }else assert.ok(organs.has(2),'the nettle raceme survives in the far silhouette')
  }
})
