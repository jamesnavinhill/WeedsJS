import {fruitHull} from './fruit-hull.js'

const pi=Math.PI,golden=2.39996323

// A single filtered lookup for the waxy leaves of garden vegetables.
// Side veins turn toward the tip. Their branches taper into the margin.
export function gardenLeafPixels(){
  const width=192,data=new Uint8Array(width*width*4)
  const sat=x=>Math.min(1,Math.max(0,x))
  const dist=x=>Math.abs(x-Math.round(x))
  const rib=(x,r)=>sat(1-x/r)**2
  for(let j=0;j<width;j++)for(let i=0;i<width;i++){
    const t=(j+.5)/width,u=(i+.5)*2/width-1,s=Math.abs(u),e=1-t
    const spine=rib(s,.034+.061*e)
    const v=6.9*t-.82*s-1.42*s*s+.081*Math.sin(t*21+u*3)+.133*Math.sign(u)
    const w=dist(v)
    const side=rib(w,.082+.087*e)*(1-.68*s)
    const minor=dist(s*6.79+w*1.52+.08*Math.sin(16*t+u))
    const net=rib(minor,.153)*sat(16*w)*sat(2.27-3.574*w)
    const channels=side*.778+net*.53
    const pocket=Math.sin(pi*w)*Math.sin(pi*minor)
    const grain=.37*Math.cos(41*t+19*u)+.33*Math.sin(64*t-48*u)+.24*Math.sin(182*t+151*u)
    const relief=.443+.16*pocket+.037*grain-.102*rib(dist(v-.097),.135)
    const k=(i+j*width)*4
    data[k]=255*spine
    data[k+1]=255*sat(relief)
    data[k+2]=255*sat(channels)
    data[k+3]=255*sat(8.7*(Math.max(s,t)-.889)+.224*grain)
  }
  return {data,width,height:width}
}


// An open rosette cradles a much paler head. Each wrapper leaf
// curves back around the centre and flares along the upper margin.
export function cabbageShape(b,rng,h,variant,compact){
  const red=variant===2
  const cool=red?[0x45535e,0x71466a,0x925177]:[0x376951,0x548571,0x759943]
  const leaves=cool.map(c=>h.paint(c,red?0x68304e:0x98a564,.58,h.leaf))
  const heart=red?[0x482859,0x753074,0x9c447f]:[0x769953,0x99b55a,0xb6cf70]
  const heads=heart.map(c=>h.paint(c,red?0x8b386d:0xa4c56a,.47,h.grain))
  const stem=h.paint(0x719557,0xb4aa62,.31)
  const size=(.957+.086*rng())*(variant===1?.93:1),phase=rng()*2*pi
  const root=h.vec(0,-.01,0),joint=h.vec(0,.035*size,0)
  b.stalk([root,joint],[.038,.033],stem,0,compact?4:8)
  const n=compact?12:14
  for(let i=0;i<n;i++){
    const u=i/(n-1),a=phase+i*golden+.145*Math.sin(i+phase)
    const d=h.direction(a),s=h.across(d)
    const reach=size*(.338-.156*u)*(.954+.059*Math.cos(3.77*i+phase))
    const rise=size*(.013+.217*u*u)
    const arch=.035+.009*u
    const width=size*(.138-.045*u)
    const mat=leaves[Math.min(2,Math.floor(2.42*u+.44*Math.sin(1.71*a)**2))]
    const count=compact?3:11,steps=compact?4:11
    const level=compact?0:i%3
    const base=joint.clone().multiplyScalar(.486+.394*u),birth=.015+.22*u
    for(let j=0;j<=steps;j++){
      const t=j/steps,lift=Math.sin(pi*t),flare=.098+.902*lift**.49*(.558+.997*t)
      const w=width*flare
      // The petiole travels out from under the ball before the blade
      // folds upward. This keeps the upper leaves outside the head.
      const outward=1+.795*u*(1-t)
      const center=h.step(base,d,t*reach*outward,rise*t**1.61+4*t*(1-t)*arch,.029*t*t*Math.sin(phase*3+i))
      const slope=1.61*rise*t**.61+(4-8*t)*arch
      const face=h.vec(-d.x*slope,reach*(1+.795*u*(1-2*t)),-d.z*slope).normalize()
      let first
      for(let m=0;m<count;m++){
        const side=2*m/(count-1)-1,e=Math.abs(side)
        const ripple=Math.sin(5.76*t+i+8*side)+.53*Math.cos(16.39*t-4*side+a)
        const rim=.106*e*e*ripple
        const ridge=.078*Math.cos(3.36*side*pi+t*2.7)*e
        const p=center.clone().addScaledVector(s,w*side*(1+rim)).addScaledVector(face,
          w*((.28+.49*u)*e*e+rim+ridge+.026*(1-e)))
        const normal=face.clone().addScaledVector(s,-side*.67+.112*ripple*e).normalize()
        const shade=(.73+.33*t+.165*e+.038*ripple)*(e===0?1.196:1)
        const k=b.point(p,normal,mat,t,side,shade,base,level,birth)
        if(!m)first=k
      }
      if(j)b.strip(first,count,level)
    }
  }

  const r=size*(compact?1.115:1)*(variant===1?.125:.143),height=r*(variant===1?2.196:1.879)
  const origin=h.vec(0,joint.y+height*.522,0)
  fruitHull(b,h,joint,h.vec(0,1,0),height,[[.048,.449*r],[.22,.821*r],[.531,.98*r],[.848,.697*r],[.967,.331*r]],
    compact?7:13,heads[0],.168,phase,{rough:.025})
  if(compact)return
  for(let i=0;i<10;i++){
    const a=phase+i*golden,u=i/9
    const mat=heads[Math.min(2,Math.floor(2.7*u+.31))]
    const level=i<4?0:i<7?1:2
    const steps=12,count=11
    for(let j=0;j<=steps;j++){
      const t=j/steps,cup=Math.sin(pi*t)**.54
      const alpha=-1.242+t*(2.074+1.092*u)
      const width=(.113+cup)*(1.078+.091*Math.cos(a*1.73))
      let first
      for(let m=0;m<count;m++){
        const side=2*m/(count-1)-1,e=Math.abs(side)
        const angle=a+width*side+.544*t*t
        const ripple=.021*e*Math.sin(11*side+5*t+a)
        const tilt=alpha-.255*side*side+.05*Math.sin(2.7*side+t*4+i)
        const axis=h.direction(angle).multiplyScalar(Math.cos(tilt));axis.y=Math.sin(tilt)
        const distance=r*(1.153-.128*u-.062*side+.03*e*e+.078*t**4*(1-u)+ripple)
        const p=origin.clone().addScaledVector(axis,distance)
        p.y=origin.y+(p.y-origin.y)*height/(2*r)
        const normal=axis.clone().addScaledVector(h.across(h.direction(angle)),.14*side).normalize()
        const color=(.67+.421*t+.109*e+ripple)*(side===0?1.14:1)
        const k=b.point(p,normal,mat,t,side,color,joint,level,.168)
        if(!m)first=k
      }
      if(j)b.strip(first,count,level)
    }
  }
}
