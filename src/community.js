import {Group,MathUtils} from 'three/webgpu'
import {texture} from 'three/tsl'
import {finite,positive,unit,centroid,groundDetail,releaseGroundDetail} from './foliage.js'
import {createGrass} from './grass.js'
import {createWildPlant,wildPlantProfiles} from './crops.js'

function profile(height,moisture,disturbance,maturity,grass,species){
  return Object.freeze({height,moisture,disturbance,maturity,grass,species:Object.freeze(species)})
}

export const communityProfiles=Object.freeze({
  pasture:profile(.125,.52,.19,.54,.064,['plantain','dandelion','whiteClover','daisy']),
  verge:profile(1.62,.35,.17,.48,.31,['mullein','chicory','wildCarrot','bugloss','yarrow']),
  woodland:profile(.82,.64,.19,.45,.185,['woodFern','yarrow']),
  wetland:profile(1.65,.57,.1,.49,.21,['cattail','yellowIris','rush','sedge'])
})

const sat=x=>MathUtils.clamp(x,0,1)
const ramp=(a,b,x)=>MathUtils.smoothstep(x,a,b)
const patch=(x,z,p)=>.5+.24*Math.sin(x*1.63+Math.sin(z*1.31+p)+p)
  +.18*Math.cos(z*2.15-x*.83-p)+.08*Math.sin(z*5.81+x*4.68+.46*p)

// An edge is measured towards the plants. For a ditch, negative distances
// instead denote the water side. All masks are evaluated as tiles populate.
export function createCommunity(options){
  const {biome,seed=713,extent=18,quality=1,density=1,flowers=1,heightAt,heightScaleAt,
    windExposureAt,windDirection,receiveShadow,castShadow,densityAt,disturbanceAt,
    moistureAt,edgeAt,variation=1,wetness,drought,growth=1}=options
  const p=communityProfiles[biome]
  const {moisture=p.moisture,disturbance=p.disturbance,maturity=p.maturity,height=p.height}=options
  const low=biome==='pasture',water=biome==='wetland',wood=biome==='woodland'
  const {distance=low?9:17,width=water?2.54:2.23,cutHeight=low?.022:0}=options
  finite(seed,'seed');positive(height,'height');positive(density,'density');positive(width,'width')
  positive(distance,'distance');unit(moisture,'moisture');unit(disturbance,'disturbance')
  if(finite(variation,'variation')<0||variation>2)throw new RangeError('variation must be in [0,2]')
  if(finite(flowers,'flowers')<0)throw new RangeError('flowers must be nonnegative')
  for(const [key,fn] of Object.entries({heightAt,heightScaleAt,windExposureAt,densityAt,moistureAt,disturbanceAt,edgeAt})){
    if(fn!=null&&typeof fn!=='function')throw new TypeError(key+' must be a function')
  }
  const group=new Group(),layers=[],s={},phase=seed*.4187
  group.name='Biome · '+biome
  let cx,cz,map,disposed=false
  function at(x,z){
    if(x===cx&&z===cz)return s
    const a=patch(x*.53,z*.53,phase),b=patch(x*1.56,z*1.56,phase+2.768)
    const c=patch(x*2.6,z*2.6,phase+1.57)
    const edge=edgeAt?finite(edgeAt(x,z),'edgeAt result'):water?x+.56*Math.sin(1.3*z+phase):width*.5
    const u=edge/width
    const wet=moistureAt?unit(moistureAt(x,z),'moistureAt result'):
      sat(moisture+(a-.5)*.24+(water?.34-ramp(-.36,.74,u)*.73:0))
    const wear=disturbanceAt?unit(disturbanceAt(x,z),'disturbanceAt result'):
      sat(disturbance+(c-.5)*.25+(edgeAt&&low?.78*(1-ramp(-.1,.42,edge)):0))
    const cover=(densityAt?sat(finite(densityAt(x,z),'densityAt result')):1)*density
    const mass=cover*(1-ramp(.7,1,wear))
    const vigor=sat(.26+wet*.52+.31*(b-.5)-.27*wear)
    s.moisture=wet;s.disturbance=wear;s.edge=edge;s.vigor=vigor
    s.scale=heightScaleAt?finite(heightScaleAt(x,z),'heightScaleAt result'):1
    if(s.scale<0)throw new RangeError('heightScaleAt must be nonnegative')
    if(low){
      const margin=edgeAt?ramp(-.055,.046,edge):1
      const turf=mass*margin
      s.grass=sat(turf*(1-.69*wear)*(.94+.31*a))
      s.plantain=sat(turf*(.07+.45*wear)*(.16+1.32*c))
      s.dandelion=sat(turf*flowers*(.087+.52*ramp(.45,.84,b))*(.36+.82*a))
      s.whiteClover=sat(turf*flowers*(.074+.95*ramp(.30,.75,a)**2)*(.47+.79*c)*(.53+wet))
      s.daisy=sat(turf*flowers*(.052+.56*ramp(.38,.82,1-b)**2)*(.56+.76*c))
      s.stature=.71+.33*vigor-.22*wear
    }else if(water){
      const bank=mass*ramp(-.36,-.17,u)*(1-ramp(.72,1.22,u))
      s.grass=sat(cover*(1-ramp(.54,.79,wet))*ramp(-.02,.16,u))
      s.cattail=sat(bank*ramp(.64,.83,wet)*(.16+1.15*ramp(.27,.73,a)))
      s.yellowIris=sat(bank*flowers*ramp(.51,.68,wet)*(1-ramp(.78,.93,wet))*(.05+.71*ramp(.44,.77,b)))
      s.rush=sat(bank*ramp(.45,.72,wet)*(.1+.96*(1-a))*(1-.55*s.cattail))
      s.sedge=sat(bank*ramp(.23,.51,wet)*(1-ramp(.66,.8,wet))*(.38+.99*c))
      s.stature=.62+.52*vigor
    }else if(wood){
      const edgeMix=edgeAt?ramp(-.10,.28,u):1
      const grove=mass*edgeMix*ramp(.27,.58,wet)
      s.woodFern=sat(grove*(.13+1.23*ramp(.20,.68,a))*(.59+.69*b))
      s.yarrow=sat(mass*flowers*(1-s.woodFern)*(.02+.14*b*b))
      s.grass=sat(cover*(.8-.67*s.woodFern)*(.71+.46*b))
      s.stature=.55+.65*vigor
    }else{
      const strip=edgeAt?ramp(-.03,.12,u)*(1-ramp(.88,1.05,u)):1
      const field=mass*flowers*strip*(.51+.7*a)
      const dry=1-ramp(.28,.65,wet)
      s.grass=sat(cover*(.57+.41*c)*(.6+.31*strip))
      s.mullein=sat(field*(.013+.31*ramp(.54,.79,b)**2)*(.43+.74*dry))
      s.chicory=sat(field*(.028+.32*ramp(.44,.77,1-c)**2))
      s.wildCarrot=sat(field*(.05+.36*ramp(.4,.8,a)**2)*(.45+.64*b))
      s.bugloss=sat(field*(.012+.43*ramp(.57,.84,c)**2)*(.31+.86*dry))
      s.yarrow=sat(field*(.044+.45*ramp(.36,.86,1-b)**2))
      s.stature=.58+.69*vigor
    }
    cx=x;cz=z
    return s
  }
  const common={heightAt,windExposureAt,windDirection,extent,quality,receiveShadow,wetness,drought,maturity,growth,cutHeight}
  function add(field,meters){
    group.add(field.group)
    layers.push({field,meters})
    return field
  }
  const protectedRoots=[]
  const turf=add(createGrass({...common,shortRange:low,style:low?'lawn':'meadow',height:p.grass,
    width:low?.0067:.0145,seed,root:wood?0x183322:low?0x1a4423:0x263e16,
    fresh:wood?0x60863c:water?0x72933b:low?0x649a38:0x86a942,dry:low?0xb7bd50:0xd9b34d,
    density:low?1.83:.72,distance:Math.min(distance,low?6.6:15),
    seedHeads:low?0:.035,heightVariation:.33*variation,clumping:low?.36:.71,
    patchSize:low?1.14:2.8,clumpSize:low?.19:.45,densityAt:(x,z)=>at(x,z).grass,
    heightScaleAt(x,z){
      const size=at(x,z).scale*s.stature
      if(low){
        // Leave sunlight at the centres of broad rosettes even after mowing.
        for(const root of protectedRoots)if(root.hasRootNear(x,z,.054))return size*(.205+.113*Math.sin(x*193+z*79)**2)
      }
      return size
    },
    pigmentAt:(x,z,v)=>low?.23*v+.35*(1-at(x,z).vigor)-.126:.43*v+.63*(1-at(x,z).vigor)-.11
  }),p.grass)
  // Large crowns have priority. Small pasture plants check the two
  // broad rosettes at planting time. Other sites only query one species.
  let dominant
  for(const [i,species] of p.species.entries()){
    if(!flowers&&wildPlantProfiles[species].blooms)continue
    const descriptor=wildPlantProfiles[species]
    const obstacle=dominant
    const otherCrown=low&&i>1?protectedRoots[1]:null
    const field=add(createWildPlant({...common,species,castShadow,seed:seed+23+113*i,
      distance:Math.min(distance,low?7.4:17),heightVariation:(low?.105:.185)*variation,
      densityAt:(x,z)=>at(x,z)[species],vigorAt:(x,z,v)=>.65*at(x,z).vigor+.35*v,
      heightScaleAt(x,z){
        if(obstacle?.hasRootNear(x,z,low?(i===1?.094:.063):wood?.23:water?.091:.132))return 0
        if(otherCrown?.hasRootNear(x,z,.066))return 0
        return at(x,z).scale*(low?.87+.19*s.vigor:s.stature)
      }
    }),descriptor.height)
    if(low&&(species==='plantain'||species==='dandelion'))protectedRoots.push(field)
    dominant??=field
  }
  function setHeight(meters){
    const scale=positive(meters,'height')/p.height
    for(const l of layers)l.field.setHeight(scale*l.meters)
  }
  setHeight(height)
  return {group,setHeight,
    sample(x,z){return {...at(finite(x,'x'),finite(z,'z'))}},
    groundColorNode(xz){
      map??=groundDetail()
      const salt=texture(map,centroid(xz.mul(low?1.91:.37))).r
      const value=low?salt.mul(1.34).add(.085):salt.mul(.88).add(.56)
      return turf.groundColorNode(xz).mul(value)
    },
    update(camera,time,wind,contact,debug){
      for(const l of layers)l.field.update(camera,time,wind,contact,debug)
    },
    setGrowth(progress,cut){for(const l of layers)l.field.setGrowth(progress,cut)},
    setConditions(options){for(const l of layers)l.field.setConditions(options)},
    dispose(){
      if(disposed)return
      disposed=true
      group.removeFromParent()
      for(const l of layers)l.field.dispose()
      layers.length=0
      if(map)releaseGroundDetail()
      map=null
    }
  }
}
