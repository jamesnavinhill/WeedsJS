import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {plantCatalog} from 'weedsjs/geometry'

const fallback=process.argv.includes('--gl')
const browser=await chromium.launch({channel:'chrome'})
const backend=fallback?'WebGL 2':'WebGPU'
const base=new URL('../dist/plants.html',import.meta.url)
const errors=[]
try{
  const p=await browser.newPage({viewport:{width:1220,height:752}})
  p.setDefaultTimeout(27000)
  p.on('pageerror',e=>errors.push(String(e)))
  p.on('console',m=>{if(['warning','error'].includes(m.type()))errors.push(m.text().slice(0,320))})
  const canvas=p.locator('canvas')
  const idle=async()=>{
    await p.waitForSelector('canvas[data-backend][data-loop-running=false]')
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    return canvas.evaluate(el=>({...el.dataset}))
  }
  const shot=async label=>{
    await p.mouse.move(2,2)
    const d=await idle()
    assert.equal(d.backend,backend)
    const image=await p.screenshot({path:'test-results/'+(fallback?'gl-':'gpu-')+label+'.jpg',quality:90})
    assert.ok(image.length>12000)
    return d
  }
  const slide=async (id,v)=>{
    await p.locator('#'+id).evaluate((el,val)=>{
      el.value=val
      el.dispatchEvent(new Event('input',{bubbles:true}))
      el.dispatchEvent(new Event('change',{bubbles:true}))
    },String(v))
    return idle()
  }
  await p.goto(base.href+'?pause'+(fallback?'&gl':''))
  const first=await shot('pasture')
  await p.waitForTimeout(140)
  assert.equal((await idle()).frames,first.frames)
  await p.click('#mow')
  const cut=await shot('mown')
  assert.equal(+cut.growth,0)
  assert.equal(cut.planted,first.planted)
  await p.locator('#links a').last().click()
  assert.equal((await shot('rosette')).species,'dandelion')
  assert.equal(await p.textContent('#singleCut'),'Restore')
  await p.click('#singleCut')
  await slide('age',99)
  await shot('pappus')
  await p.click('#copy')
  assert.match(await p.textContent('#code'),/createPlantGeometry\('dandelion'/)
  await p.click('#dismiss')
  await p.click('#habitats')
  assert.equal(+(await idle()).growth,0)
  await p.click('#regrow')
  await p.waitForFunction(()=>Number(document.querySelector('canvas').dataset.growth)>.04)
  await p.click('#pause')
  const hold=await idle()
  assert.ok(+hold.growth<1)
  await p.waitForTimeout(120)
  assert.equal((await idle()).growth,hold.growth)
  await slide('growth',100)
  for(const name of ['path','verge','woodland','wetland','gateway']){
    await p.selectOption('#habitat',name)
    assert.equal((await shot(name)).site,name)
  }
  await p.click('#edit')
  await shot('guide')
  const handle=p.locator('circle[data-point="4"]')
  const rect=await handle.boundingBox()
  const [x,y]=[rect.x+rect.width/2,rect.y+rect.height/2]
  const before=await idle()
  await p.mouse.move(x,y);await p.mouse.down()
  await p.mouse.move(x+55,y-57,{steps:9})
  assert.equal(await canvas.getAttribute('data-planted'),before.planted)
  await p.mouse.up()
  assert.equal(+(await shot('trained')).planted,+before.planted+1)
  await p.click('#pathCode')
  const sample=await p.textContent('#code')
  assert.ok(sample.includes('houseVine')&&!sample.includes('[0.02,2.85]'))
  await p.click('#dismiss');await p.click('#reset');await p.click('#edit')

  assert.equal(await p.locator('#habitat option').count(),15)
  for(const name of ['hayfield','vineFloor','windowBox','cottage','backwater','pond','shallows','springWood','winterEdge']){
    await p.selectOption('#habitat',name)
    const view=await shot(name)
    assert.equal(view.site,name)
    assert.ok(+view.triangles<1800000,name+' triangle budget')
    if(name==='hayfield'){
      await p.click('#mow')
      assert.equal(+(await idle()).growth,0)
      await slide('growth',100)
      await p.click('#wide')
      const wide=await shot('hayfield-wide')
      assert.equal(wide.planted,view.planted)
      assert.ok(+wide.range>9)
      await p.click('#wide')
    }
    if(name==='cottage'){
      await p.click('#harvest')
      assert.equal((await idle()).fruit,'0')
      await p.click('#harvest')
      assert.equal((await idle()).fruit,'1')
    }
    if(name==='windowBox'){
      await p.selectOption('#season','winter')
      await idle()
      assert.equal(await p.isVisible('#wake'),true)
      await p.click('#wake')
      assert.equal((await idle()).season,'peak')
    }
    if(['springWood','vineFloor'].includes(name)){
      assert.equal(view.season,'spring')
      await p.selectOption('#season','summer')
      const summer=await shot(name+'-summer')
      assert.equal(summer.planted,view.planted)
      assert.equal(summer.season,'summer')
      await p.selectOption('#season','spring')
      const restored=await idle()
      assert.equal(restored.triangles,view.triangles)
    }
    if(name==='winterEdge'){
      assert.equal(view.season,'winter')
      await p.selectOption('#light','sunset')
      await shot('winter-sunset')
    }
  }
  await p.click('#prevSite')
  assert.equal((await idle()).site,'springWood')
  await p.click('#nextSite')
  assert.equal((await idle()).site,'winterEdge')
  await p.selectOption('#quality','0');await idle()
  await p.selectOption('#light','sunset');await shot('evening')
  await p.click('#specimens')
  assert.equal(await p.locator('#catalog option').count(),Object.keys(plantCatalog).length)
  for(const [key,info] of Object.entries(plantCatalog)){
    await p.selectOption('#catalog',key)
    const d=await idle()
    assert.equal(d.species,key)
    assert.ok(+d.triangles>10)
    assert.equal(await p.locator('#lod button').count(),info.lods.length+Number(info.stand))
  }
  await p.selectOption('#catalog','grapeHyacinth')
  await p.selectOption('#season','summer')
  await idle()
  assert.equal(await p.isVisible('#dormant'),true)
  await p.click('#wake')
  assert.ok(+(await idle()).triangles>10)
  await p.selectOption('#catalog','redCurrant')
  const crop=await shot('currants')
  await p.click('#harvest')
  assert.ok(+(await idle()).triangles<+crop.triangles)
  await p.click('#copy')
  assert.match(await p.textContent('#code'),/fruit: 0/)
  await p.click('#dismiss')
  await p.selectOption('#catalog','lavender')
  await p.click('#lod [data-key=far]')
  const full=await idle()
  await p.click('#lod [data-key=stand]')
  const stand=await shot('stand')
  assert.ok(+stand.triangles<+full.triangles*.35)
  await p.selectOption('#catalog','maize')
  await p.click('#lod [data-key=macro]')
  await p.click('#variant')
  assert.equal(await p.textContent('#variant'),'Variant 2')
  await p.click('#wire')
  const macro=await shot('macro')
  await p.click('#lod [data-key=far]')
  const far=await idle()
  assert.ok(+far.triangles<+macro.triangles)
  await p.click('#wire')
  await p.setViewportSize({width:375,height:812})
  await p.selectOption('#catalog','dandelion')
  await shot('narrow-specimen')
  await p.click('#habitats')
  await p.selectOption('#habitat','pasture')
  await shot('narrow-pasture')
  assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('button,select,input')].filter(e=>{
    const b=e.getBoundingClientRect()
    return b.width&&(b.x<-.5||b.right>innerWidth+.5||b.bottom>innerHeight+.5)
  }).map(e=>e.id||e.textContent)),[])
  assert.deepEqual(errors,[])
  console.log(backend+' · 15 habitats, '+Object.keys(plantCatalog).length+' specimens, seasons, harvest, growth, path editing, LODs, mobile, idle frames passed')
}finally{
  await browser.close()
}
