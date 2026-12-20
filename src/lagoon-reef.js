// Two stylized red algae. Low, overlapping fans read from above while
// articulated upright sprays break the horizon under water.
const mix=(a,b,t)=>({kind:a.kind,thin:a.thin+(b.thin-a.thin)*t,
  a:a.a.clone().lerp(b.a,t),b:a.b.clone().lerp(b.b,t)})

function rose(b,rng,{vec,direction,turn,paint,leaf},variant,compact){
  const origin=vec(),phase=rng()*turn
  const root=paint(0x410a35,0x510e3c,.22,leaf)
  const ruby=paint(0xb10b51,0xc41a34,.32,leaf)
  const rose=paint(0xf53479,0xff4846,.48,leaf)
  const rim=paint(0xffafac,0xffc880,.52,leaf)
  // Place fluted sectors in a rising spiral. Each blade grows from a
  // single holdfast. Its pale lip is a final bend of the same surface.
  for(let i=0;i<(compact?5:9);i++){
    const level=compact||i<4?0:i<6?1:2
    const a=phase+i*2.399963+(rng()-.5)*.24
    const height=(.061+.0094*i)*(.975+.063*rng()+.012*variant)*(compact&&i===4?1.27:1)
    const radius=(.157-.0073*i)*(.89+.192*rng())*(compact?1.09:1)
    const arc=1.16+.189*rng()-.017*i
    const fold=turn*rng(),curl=(rng()-.5)*.62
    const rings=compact?[1]:level===0?[.68,.942,1]:[.589,.925,1]
    const sectors=compact?8:level===0?32:level===1?12:24
    const start=b.point(origin,vec(0,1,0),root,0,0,.38,origin,level,-.2)
    function blade(t,u){
      const scallop=.087*Math.sin(u*8.46+fold)+.042*Math.cos(13.2*u-fold)
      const theta=a+arc*u+curl*(1-t)*.58
      const spread=1-(.19+.064*Math.cos(fold))*u*u-.42*u**6
      const size=radius*t*spread*(1+scallop*t*t)*(.742+.258*t)
      const lip=Math.max(0,(t-.926)/.074)
      const p=direction(theta).multiplyScalar(size)
      p.y=height*t*spread*(1.62-.66*t+(.054+.111*t)*Math.sin(7.5*u+fold)
        +.047*Math.sin(13*u-fold)*t+.055*u-.048*lip*lip+.047*Math.sin(fold))
      return p
    }
    const rows=[]
    for(const t of rings){
      const row=[]
      for(let j=0;j<=sectors;j++){
        const u=j/sectors*2-1,p=blade(t,u)
        const n=vec().crossVectors(blade(t,u+.002).sub(blade(t,u-.002)),
          blade(t+.002,u).sub(blade(t-.002,u))).normalize()
        const shade=(.54+.57*t)*(.93+.141*Math.cos(fold+u*5.4)+.097*Math.cos(24*t+u))
        const body=t<.63?mix(root,ruby,t/.63):mix(ruby,rose,(t-.63)/.37)
        const mat=mix(body,rim,t===1?(compact?.12:.56+.176*Math.sin(7*u+fold)):0)
        row.push(b.point(p,n,mat,t,u,shade,origin,level,-.2))
      }
      rows.push(row)
    }
    function surface(rings,step,emit){
      let prev
      for(const row of rings){
        for(let j=step;j<row.length;j+=step){
          if(!prev)emit(start,row[j-step],row[j])
          else{emit(prev[j-step],prev[j],row[j-step]);emit(row[j-step],prev[j],row[j])}
        }
        prev=row
      }
    }
    if(!level&&!compact)surface([rows[0],rows[2]],4,b.coarseTriangle)
    surface(rows,1,(i,j,k)=>b.triangle(i,j,k,!level&&!compact?2:level))
  }
}

function coralWeed(b,rng,{vec,direction,across,turn,paint,leaf},variant,compact){
  const origin=vec(),phase=rng()*turn
  const root=paint(0x360e48,0x481241,.19,leaf)
  const stem=paint(0x7d1ca6,0xab1778,.33,leaf)
  const bloom=paint(0xbf5bfa,0xf75bc9,.49,leaf)
  const tip=paint(0xf8cfff,0xffcbbc,.56,leaf)
  for(let i=0;i<(compact?3:7);i++){
    const level=compact||i<3?0:i<5?1:2
    const phi=phase+i*2.399963+.3*rng(),out=direction(phi),side=across(out)
    const length=(i===0?.213:.134+.075*rng())*(.943+.045*variant)
    const lean=i===0?.08:.29+.093*i
    const wave=turn*rng(),roll=(rng()-.5)*.68
    const thick=.0091*(.9+.23*rng())*(compact?1.63:1)
    // Share an arc station between each opposing pair of pinnae. The
    // low-poly pass connects the same outer rails at every other station.
    function frond(at,axis,span,width,rank,wing=0){
      const primary=wing===0,coarse=!level&&!compact
      const steps=primary?(compact?3:level===1?4:8):(compact?1:level===1?2:4)
      const cols=compact||level===1?2:3
      const center=at.clone(),row=[]
      const base=primary?origin:at
      for(let j=0;j<=steps;j++){
        const t=j/steps,m=(j-.5)/steps
        const axisHere=axis.clone().addScaledVector(side,(primary?.26*Math.sin(6*m+wave):-.68*m*wing))
          .addScaledVector(out,primary?.34*m:.24*Math.sin(wave+4*m)).normalize()
        if(j)center.addScaledVector(axisHere,span/steps)
        const n=vec().crossVectors(axisHere,side).normalize()
        n.applyAxisAngle(axisHere,roll*t+.16*Math.cos(4*t+wave))
        const across=vec().crossVectors(n,axisHere).normalize()
        const w=width*(.907-.144*t)*(1-.26*t**7)*(j%2?.861:1.074)
        const s=primary?t:.41*rank+.59*t
        const tint=mix(s<.55?mix(root,stem,s/.55):mix(stem,bloom,(s-.55)/.45),tip,
          t===1 ? (compact ? .16 : .71) : compact ? .045*t : (j%2 ? .11 : .025)*t)
        const k=b.mark()
        for(let c=0;c<cols;c++){
          const e=cols===2?c*2-1:(c-1)*.92
          const v=cols===2?.18:c===1?1:-.54
          const p=center.clone().addScaledVector(across,e*w).addScaledVector(n,v*w)
          const normal=n.clone().multiplyScalar(cols===2?.89:v).addScaledVector(across,e)
            .addScaledVector(axisHere,j===steps?.85:.06).normalize()
          b.point(p,normal,tint,t,e,(.66+.48*s)*(1-.105*e*e)*(.94+.116*Math.cos(wave+wing)),origin,level,-.2,base)
        }
        row.push(center.clone())
        const band=coarse?2:level
        if(j){
          b.strip(k,cols,band)
          if(cols===3){
            b.triangle(k-1,k-3,k,band)
            b.triangle(k-1,k,k+2,band)
          }
        }
        if(!compact&&j===steps){
          const end=center.clone().addScaledVector(axisHere,.81*w)
          const cap=b.point(end,axisHere,tip,1,0,1.08,origin,level,-.2,base)
          b.triangle(k,k+1,cap,band)
          if(cols===3){
            b.triangle(k+1,k+2,cap,band)
            b.triangle(k+2,k,cap,band)
          }
        }
        if(coarse&&j>0&&!(j%2)){
          b.coarseTriangle(k-6,k-4,k)
          b.coarseTriangle(k,k-4,k+2)
        }
      }
      return row
    }
    const axis=out.clone().multiplyScalar(lean);axis.y=1
    const joints=frond(origin,axis.normalize(),length,thick,0)
    const count=compact||level===1?2:3
    for(let j=1;j<=count;j++)for(const wing of [-1,1]){
      const f=j/(count+1)+(wing>0?.045:-.034)
      const at=joints[Math.round(f*(joints.length-1))]
      const aim=axis.clone().addScaledVector(side,wing*(.76+.57*rng())).addScaledVector(out,.29*rng())
      const reach=length*(.69-.47*f)*(.77+.3*rng())
      frond(at,aim.normalize(),reach,thick*(compact?.92:.73),f,wing)
    }
  }
}

export function reefShape(kind,b,rng,h,variant,compact){
  if(kind==='reefRose')rose(b,rng,h,variant,compact)
  else coralWeed(b,rng,h,variant,compact)
}
