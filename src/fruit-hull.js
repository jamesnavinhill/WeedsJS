// Closed profiles share one stem joint and one harvest clock, including
// the small lobes of a pepper and the ridges of an underground taproot.
// Each station carries an axial fraction and a radius in local metres.
const tau=Math.PI*2

export function fruitHull(b,h,base,axis,length,profile,sides,material,birth,phase,options={}){
  const {joint=base,level=0,lobes=0,ribs=0,bend=0,flute=0,rough=0}=options
  const side=h.vec().crossVectors(axis,Math.abs(axis.y)>.9?h.vec(0,0,1):h.vec(0,1,0)).normalize()
  const across=h.vec().crossVectors(axis,side)
  const tip=base.clone().addScaledVector(axis,length).addScaledVector(side,bend)
  const first=b.point(base,axis.clone().negate(),material,0,0,.91,joint,level,birth)
  b.point(tip,axis,material,1,0,.8,joint,level,birth)
  const rings=[]
  for(const [t,r] of profile){
    const row=[]
    for(let i=0;i<sides;i++){
      const a=i*tau/sides
      const lobe=Math.cos(a*lobes+phase+.22*t)
      const uneven=Math.sin(3*a+phase+5*t)*.58+Math.sin(7*a-4.3*t)*.42
      const radius=r*(1+ribs*lobe*(.86+.25*Math.cos(t*tau))+rough*uneven)
      const drop=length*(t+flute*lobe*(t-.5))
      const p=base.clone().addScaledVector(axis,drop)
        .addScaledVector(side,radius*Math.cos(a)+bend*t*t)
        .addScaledVector(across,radius*Math.sin(a))
      row.push(p)
    }
    rings.push(row)
  }
  for(const [j,row] of rings.entries()){
    const k=first+2+j*sides,t=profile[j][0]
    for(let i=0;i<sides;i++){
      const prev=row[(i+sides-1)%sides],next=row[(i+1)%sides]
      const low=rings[j-1]?.[i]??base,high=rings[j+1]?.[i]??tip
      const normal=h.vec().subVectors(next,prev).cross(h.vec().subVectors(high,low)).normalize()
      const a=i*tau/sides
      const bright=.936-.352*t+.274*Math.sin(t*Math.PI)
      const light=bright+.052*Math.cos(lobes*a+phase)+.041*Math.sin(3*a-phase+t)
      b.point(row[i],normal,material,t,Math.sin(a),light,joint,level,birth)
    }
    for(let i=0;i<sides;i++){
      const v=k+i,w=k+(i+1)%sides
      if(!j)b.triangle(first,w,v,level)
      else{
        b.triangle(v-sides,w-sides,v,level)
        b.triangle(w-sides,w,v,level)
      }
      if(j===rings.length-1)b.triangle(first+1,v,w,level)
    }
  }
  return tip
}
