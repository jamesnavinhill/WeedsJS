import {random} from './seed.js'
import {fruitHull} from './fruit-hull.js'

const pi=Math.PI,turn=pi*2,golden=2.39996323

// Fine horizontal scars, pores and shallow eyes, packed into a single
// optional linear lookup. The cross section is the only consumer.
export function storagePixels(){
  const width=160,rng=random(2057),data=new Uint8Array(width*width*4)
  const sat=v=>Math.min(1,Math.max(0,v))
  const dots=Array.from({length:21},()=>[rng(),.08+rng()*.848,.6+.68*rng()])
  for(let j=0;j<width;j++)for(let i=0;i<width;i++){
    const u=i/width,t=j/width
    const stripe=t*28+Math.sin(7.7*u+31*t)*.207+Math.cos(14*u-17*t)*.128
    const d=stripe-Math.floor(stripe)
    const ring=sat(1-Math.abs(d-.23)*11)**2*sat(.89*Math.sin(stripe*1.94+u*5)+.39)
    const grain=rng()-.5
    const fleck=.47*Math.sin(u*58+t*121)+.35*Math.cos(u*113-t*68)+.17*grain
    let dark=0,rim=0
    for(const [x,y,r] of dots){
      const k=((u-x)**2*1390+(t-y)**2*2970)/(r*r)
      if(k<1.6){
        dark=Math.max(dark,sat(1-k*2.7)**2)
        rim=Math.max(rim,sat(1-Math.abs(k-.67)*2.12)*(.86+3.1*(t-y)))
      }
    }
    const offset=(i+j*width)*4
    data[offset]=255*sat(ring)
    data[offset+1]=255*sat(.5+grain*.298+fleck*.156)
    data[offset+2]=255*dark
    data[offset+3]=255*rim
  }
  return {data,width,height:width}
}

// Only requested cross sections visit this generator. All sections on
// one plant share the same crown joint, including the potato stolons.
export function storageShape(name,b,rng,h,variant,compact){
  const origin=h.vec(0,.005,0),down=h.vec(0,-1,0)
  const root=10,tuber=11
  const hair=h.paint(0xe4c688,0xbd894d,.16,root)
  const scale=.907+.15*rng()
  const phase=rng()*turn
  if(name==='potato'){
    const stem=h.paint(0xf0dda8,0xc3975d,.17,root)
    const upper=h.vec(.004,-.043,0),hub=h.vec(-.011,-.102,.009)
    b.stalk([origin,upper,hub],[.012,.013,.006],stem,0,4,-.2,origin)
    const count=5+variant
    for(let i=0;i<count;i++){
      const a=i*golden+phase,d=h.direction(a)
      const start=i%2?hub:upper
      const length=(.092+.015*rng())*scale
      const radius=length*(.31+.087*rng())
      const axis=h.vec(d.x,-.4-.54*rng(),d.z).normalize()
      const end=h.step(origin,d,(i%2?.103:.079)*scale,-.092-.102*(i/count)-.021*rng(),.012*Math.sin(phase+i))
      const q=h.step(start,d,.036,-.018,.012)
      b.stalk([start,q,end],[.0042,.0027,.0039],stem,0,3,-.2,origin)
      const skin=h.paint(0xdfc68a,[0xd6a356,0xbb884a,0xe2b76d][i%3],.09,tuber)
      const profile=[[.071,.63],[.21,.93],[.467,1],[.71,.964],[.898,.71],[.966,.428]]
      fruitHull(b,h,end,axis,length,profile.map(([t,r])=>[t,r*radius]),9,skin,-.2,phase+i,
        {joint:origin,ribs:.034,lobes:3,rough:.061,bend:.009*Math.cos(a)})
    }
  }else{
    const red=name==='beetroot',sugar=name==='beet'
    const length=(red?.202:sugar?.352:.265)*scale
    const radius=(red?.067:sugar?.088:.026)*(.94+.1*rng())
    const profile=red?[[.04,.59],[.115,.87],[.23,1.01],[.374,.87],[.504,.516],[.594,.137],[.72,.056],[.94,.014]]:
      sugar?[[.02,.58],[.09,.875],[.19,1],[.29,.89],[.45,.637],[.66,.35],[.82,.141],[.947,.033]]:
      [[.014,.56],[.046,.92],[.124,1.04],[.278,.955],[.48,.836],[.679,.692],[.84,.522],[.914,.397],[.967,.096]]
    const skin=red?h.paint(0x9b3044,0xaa1741,.094,root):sugar?h.paint(0xdac389,0xedc689,.104,root):
      h.paint(0xe8a13f,0xff721b,.138,root)
    const bend=(rng()-.5)*.043
    const top=red?h.vec(0,.037,0):sugar?h.vec(0,.03,0):origin
    const tip=fruitHull(b,h,top,down,length,profile.map(([t,r])=>[t,radius*r]),compact?5:red||sugar?13:10,skin,-.2,phase,
      {joint:origin,lobes:sugar?4:5,ribs:sugar?.067:.023,rough:.031,bend})
    if(compact)return
    for(let i=0;i<6;i++){
      const [t,w]=profile[2+i%5],d=h.direction(phase+i*golden)
      // The local X axis of the downward profile points towards -X.
      const seat=h.step(top,d,w*radius*.78,-length*t)
      seat.x-=bend*t*t
      const neck=h.step(seat,d,.013+w*radius*.374,-.021,.003)
      const mid=h.step(neck,d,.009,-.021,.005)
      const end=h.step(mid,d,.009,-.017-.026*rng(),-.006)
      b.stalk([seat,neck,mid,end],[.00167,.00094,.00061,.00027],hair,i%2?1:2,3,-.2,origin)
    }
    const tail=h.step(tip,h.direction(phase),.006,-.022)
    b.stalk([tip,tail],[.0016,.00026],skin,1,3,-.2,origin)
  }
  if(compact||name!=='potato')return
  for(let i=0;i<5;i++){
    const d=h.direction(phase+golden*i)
    const end=h.step(origin,d,.061+.071*rng(),-.108-.069*rng())
    const h1=h.step(origin,d,.039,-.026,.007)
    b.stalk([origin,h1,end],[.00123,.00088,.00033],hair,2,3,-.2,origin)
  }
}

// A tuft of divided carrot leaves. The lower pairs branch more widely.
// Far leaves carry a single fold per side, keeping their full reach.
function carrot(b,h,rng,variant,compact){
  const phase=turn*rng(),base=h.vec(0,-.004,0)
  const greens=[0x3e7731,0x569137,0x7bab39].map(c=>h.paint(c,0xa08c39,.685,h.leaf))
  const stalk=h.paint(0x81a841,0xb7a84e,.36)
  const count=8+variant
  for(let i=0;i<count;i++){
    const rank=i/(count-1),angle=phase+i*golden+(rng()-.5)*.46
    const d=h.direction(angle),s=h.across(d)
    const run=(.196-.147*rank)*(.88+.196*rng())
    const rise=(.176+.21*rank)*(.91+.14*rng())
    const stem=[0,.265,.583,.801,1].map(t=>h.step(base,d,t*run,t*(rise+.18*(1-t)),.011*Math.sin(3*t+i)*t))
    const material=greens[Math.min(2,Math.floor(rank*2+.92*rng()))]
    const nodes=compact?[stem[0],stem[2],stem[4]]:stem
    b.stalk(nodes,nodes.map((p,j)=>.0031-.0024*j/(nodes.length-1)),stalk)
    const segments=compact?5:8
    for(let j=0;j<segments;j++){
      const u=j/(segments-1),f=compact?.65+u*1.29:1.04+u*2.85
      const k=Math.floor(f),p=nodes[k].clone().lerp(nodes[k+1],f-k)
      const up=nodes[k+1].clone().sub(nodes[k]).normalize()
      const normal=h.vec().crossVectors(s,up).normalize()
      for(const sign of [-1,1]){
        const len=(.058-.034*u)*(.931+.133*Math.cos(4*j+i+sign))
        const dir=up.clone().multiplyScalar(.52+.734*u).addScaledVector(s,sign).normalize()
        const side=h.vec().crossVectors(normal,dir).normalize()
        const tip=p.clone().addScaledVector(dir,len).addScaledVector(normal,-.146*len)
        const tier=compact?0:j%2
        const joint=p,clock=.092+.31*rank
        const id=b.point(p,normal,material,0,0,.7,joint,tier,clock)
        b.point(tip,normal,material,1,0,1.13,joint,tier,clock)
        for(const z of [-1,1]){
          const q=p.clone().lerp(tip,.43).addScaledVector(side,(compact?.0129:.0039)*z)
          const edge=b.point(q,normal,material,.45,z,.954,joint,tier,clock)
          b.triangle(id,edge,id+1,tier)
          if(compact)continue
          let root=q,index=edge
          for(let m=0;m<3;m++){
            const start=m===0?p:root,end=m===0?q:tip
            const seat=start.clone().lerp(end,m===0?.73:m===1?.36:.58)
            const leaf=seat.clone().addScaledVector(side,(.012-.0023*m)*z).addScaledVector(dir,.01)
            const lod=m===1?Math.max(1,tier):2
            const v=b.point(leaf,normal,material,.41+.19*m,z,1.052,joint,lod,clock,seat)
            if(m===0)b.triangle(id,v,edge,lod)
            else{
              b.triangle(index,v,id+1,lod)
              index=v;root=leaf
            }
          }
        }
      }
    }
  }
}

function beetroot(b,h,rng,variant,compact){
  const stem=h.paint(0xbb224d,0x7f193d,.36)
  const crown=h.paint(0xa73555,0x9c183d,.13)
  const colors=[0x366742,0x407735,0x688930].map(c=>h.paint(c,0x982e47,.65,h.leaf))
  const root=h.vec(0,-.006,0),center=h.vec(0,.031,0)
  b.stalk([root,h.vec(0,.012,0),center],[.044,.039,.018],crown,0,compact?5:10)
  const phase=turn*rng()
  for(let i=0;i<10+variant;i++){
    const rank=i/(9+variant),a=i*golden+phase+.53*(rng()-.5),d=h.direction(a)
    const rise=(-.004+.166*rank)*(.862+.206*rng()),reach=(.152-.092*rank)*(.91+.182*rng())
    const width=.052+.018*rng(),roll=(rng()-.5)*.879
    const knee=h.step(center,d,.044-.031*rank,.069+.037*rank)
    b.stalk([center,knee],[.0047,.0026],stem)
    const n=compact?3:9,count=compact?3:5
    const ribs=[]
    const mat=colors[i%3]
    for(let j=0;j<=n;j++){
      const t=j/n,w=width*(.033+.967*Math.sin(pi*t)**.586)*(.842+.327*t)
      const p=h.step(knee,d,t*reach,t*(rise+.235*(1-t)),roll*reach*.17*t)
      const tangent=h.step(h.vec(),d,reach,rise+.235*(1-2*t),roll*reach*.17).normalize()
      const side=h.across(d).applyAxisAngle(tangent,roll*t),up=h.vec().crossVectors(side,tangent).normalize()
      let first
      for(let m=0;m<count;m++){
        const s=2*m/(count-1)-1,edge=Math.abs(s)
        const curl=.19*Math.sin(4.723*j+i+s)+.27*Math.cos(2.4*j+i)
        const pos=p.clone().addScaledVector(side,w*s*(1+edge**2*curl*.18))
          .addScaledVector(up,w*(edge*edge*(curl-.17)+.14*(1-edge)))
        const face=up.clone().addScaledVector(side,(.28-curl)*s).normalize()
        const id=b.point(pos,face,mat,t,s,.83+.27*t,knee,0,.075+.24*rank)
        if(!m)first=id
      }
      if(j)b.strip(first,count,0)
      if(!compact)ribs.push({point:p.clone().addScaledVector(up,w*.147),w,side,tangent,up})
    }
    if(!compact){
      // Write the veins after the contiguous surface rings.
      const clock=.075+.24*rank
      const path=ribs.map(o=>o.point)
      b.stalk(path,path.map((p,j)=>.00267-.00236*j/n),stem,1,3,clock,knee)
      for(let j=2;j<n-1;j++)for(const z of [-1,1]){
        const {point,w,side,up,tangent}=ribs[j]
        const end=point.clone().addScaledVector(side,.639*w*z).addScaledVector(tangent,.112*w).addScaledVector(up,-w*.082)
        b.stalk([point,end],[.00086,.00031],stem,2,3,clock,knee)
      }
    }
  }
}

export function leafyRootShape(name,b,rng,h,variant,compact){
  if(name==='carrot')carrot(b,h,rng,variant,compact)
  else beetroot(b,h,rng,variant,compact)
}
