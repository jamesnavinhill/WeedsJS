import {floret,planeFrame} from './botany.js'
import {fruitHull} from './fruit-hull.js'

const pi=Math.PI,tau=2*pi
const golden=2.39996323

// A folded lamina and broad teeth. In the middle distance its margin
// straightens onto the same edges, leaving the central rib and the tip.
function blade(b,h,base,a,span,width,rise,roll,mat,clock,compact,smooth=false,level=0){
  const d=h.direction(a),s=h.across(d),bow=span*(smooth?.184:.226)
  const n=compact?2:smooth?7:4
  let last
  for(let i=0;i<=n;i++){
    const t=i/n,w=width*(.021+.979*Math.sin(pi*t)**.78)*(1.128-.29*t)
    const p=h.step(base,d,t*span,rise*t+bow*4*t*(1-t),roll*span*.086*t*t)
    const tangent=h.step(h.vec(),d,span,rise+4*bow*(1-2*t),roll*span*.172*t).normalize()
    const axis=s.clone().addScaledVector(tangent,-s.dot(tangent)).normalize()
    axis.applyAxisAngle(tangent,roll*(.44+.56*t))
    const up=h.vec().crossVectors(axis,tangent).normalize()
    const normal=up.clone().addScaledVector(d,.23*t).normalize()
    if(compact){
      if(i===1){
        const id=b.point(base,normal,mat,0,0,.74,base,0,clock)
        const tip=h.step(base,d,span,rise,roll*span*.086)
        b.point(tip,normal,mat,1,0,1.08,base,0,clock)
        for(const sign of [-1,1]){
          const q=p.clone().addScaledVector(axis,sign*w*1.388).addScaledVector(up,-.28*w)
          const k=b.point(q,normal,mat,.48,sign,.94,base,0,clock)
          b.triangle(id,id+1,k,0)
        }
        return
      }
      continue
    }
    const core=b.point(p,normal,mat,t,0,.81+.32*t,base,level,clock)
    const edges=[]
    for(const sign of [-1,1]){
      const arm=w*(1+sign*Math.sin(a+t*7)*.107)
      const q=p.clone().addScaledVector(axis,sign*arm).addScaledVector(up,-.32*arm)
      const face=normal.clone().addScaledVector(axis,sign*.46).normalize()
      const k=b.point(q,face,mat,t,sign,.68+.31*t,base,level,clock)
      edges.push(q)
      if(!last)continue
      const prev=last.core+(sign<0?1:2)
      b.triangle(last.core,prev,k,level)
      b.triangle(last.core,k,core,level)
      if(smooth)continue
      const foot=last.edges[sign<0?0:1],seat=foot.clone().lerp(q,.53)
      const reach=width*(i===1?.37:i===n?.23:.32)
      const tooth=seat.clone().addScaledVector(axis,reach*sign).addScaledVector(tangent,.42*reach)
      const tier=Math.max(level,i===1||i===n?2:1)
      const id=b.point(tooth,face,mat,t-.49/n,sign,.8+.22*t,base,tier,clock,seat)
      b.triangle(prev,id,k,tier)
      if(tier===1&&!level){
        const root=foot.clone().lerp(tooth,.37)
        const extra=root.clone().addScaledVector(axis,sign*.74*reach).addScaledVector(tangent,.17*reach)
        const j=b.point(extra,face,mat,t-.72/n,sign,.95,base,2,clock,root)
        b.triangle(prev,j,id,2)
      }
    }
    if(smooth&&last&&i<n&&span>.075){
      // A low folded ridge catches a highlight down the waxy blade.
      const k=b.point(p.clone().addScaledVector(up,span*.008),up,mat,t,0,1.56,base,2,clock,p)
      for(const sign of [-1,1]){
        const edge=p.clone().addScaledVector(axis,sign*span*.012)
        const j=b.point(edge,up,mat,t,sign*.057,1.22,base,2,clock,p)
        b.triangle(last.core,k,j,2)
      }
    }
    last={core,edges}
  }
}

// A long tomato petiole bears several pairs of opposite leaflets.
// A pepper has a single, much broader and smoother blade at each node.
function leaf(b,h,base,a,length,lean,stem,green,phase,compact,pepper,clock,level=0){
  const d=h.direction(a),side=h.across(d)
  if(pepper){
    const start=h.step(base,d,.032,.01)
    if(!compact)b.stalk([base,start],[.0023,.00152],stem,level)
    blade(b,h,compact?base:start,a,length+(compact?.032:0),length*.319,
      lean,Math.sin(phase)*.71,green,clock,compact,true,level)
    return
  }
  const bend=length*.177
  const nodes=[0,.24,.524,.793,1].map(t=>h.step(base,d,length*t,
    lean*t+bend*4*t*(1-t),.044*length*t*Math.sin(phase)))
  if(compact){
    const face=h.vec().crossVectors(side,nodes[4].clone().sub(base)).normalize()
    const id=b.point(base,face,green,0,0,.76,base,0,clock)
    const mid=nodes[2],tip=h.step(nodes[4],d,.52*length,-.086*length)
    b.point(mid,face,green,.48,0,1.15,base,0,clock)
    b.point(tip,face,green,1,0,1.12,base,0,clock)
    for(const sign of [-1,1]){
      const q=mid.clone().addScaledVector(side,sign*.618*length).addScaledVector(face,-length*.215)
      const k=b.point(q,face,green,.48,sign,.87,base,0,clock)
      b.triangle(id,id+1,k,0);b.triangle(k,id+1,id+2,0)
    }
    return
  }
  const first=b.mark()
  b.stalk(nodes,[.0034,.003,.0025,.0019,.0013],stem,level)
  for(let j=1;j<=3;j++)for(const sign of [-1,1]){
    const q=phase+j+sign*.16
    const base=nodes[j].clone().lerp(nodes[j+1],sign<0?.12:.009)
    const span=length*(j===1?.445:j===2?.62:.512)*(1+.09*Math.sin(q*7))
    blade(b,h,base,a+sign*(1.46-j*.167+.096*Math.sin(q)),span,span*.317,
      span*(-.32+.34*Math.cos(4.41*q)),sign*.86*Math.sin(q*7),green,clock,false,false,j===1?2:Math.max(level,j===3?1:0))
    if(j===2){
      const size=span*.43
      blade(b,h,nodes[j-1].clone().lerp(base,.46),a+sign*1.72,size,size*.39,
        -.19*size,sign*.29,green,clock,false,true,2)
    }
  }
  blade(b,h,nodes[4],a+.16*Math.cos(phase),length*.62,length*.206,lean*.43-.05*length,
    .4*Math.cos(phase*3),green,clock,false,false,level)
  b.attach(first,level,base)
}

// Keep the top and bottom dimples even on a plump fruit. The four raised
// quarters of a bell pepper continue around its blunt, uneven base.
function hanging(b,h,node,d,mat,calyx,phase,r,birth,compact,pepper,stretch){
  const down=h.vec(d.x*.164,-1,d.z*.164).normalize()
  const profile=compact?[[.24,.91],[.69,.92]]:
    pepper?[[-.066,.53],[.022,.88],[.245,1],[.566,.943],[.851,.859],[1.046,.617],[1.022,.306]]:
    [[-.042,.412],[.062,.799],[.284,1],[.554,1.025],[.79,.891],[.991,.416]]
  const deep=r*stretch
  fruitHull(b,h,node,down,deep,profile.map(([t,w])=>[t,w*r]),compact?6:pepper?16:12,mat,birth,phase,
    {lobes:pepper?4:6,ribs:pepper?.129:.037,flute:pepper?.135:.013,rough:.023,bend:r*.061})
  if(compact)return
  const {ray}=planeFrame(h,down)
  const count=pepper?6:7
  for(let i=0;i<count;i++){
    const radial=ray(tau*i/count+phase),side=h.vec().crossVectors(radial,down)
    const span=r*(pepper?.73:1.04)*(1+.16*Math.sin(7.7*i+phase))
    const mid=node.clone().addScaledVector(radial,span*.49).addScaledVector(down,(pepper?-.142:-.157)*deep)
    const tip=node.clone().addScaledVector(radial,span).addScaledVector(down,pepper?-.064*deep:-.092*deep+.284*r*Math.sin(i+phase))
    const face=down.clone().negate().addScaledVector(radial,.32).normalize()
    const tier=i%2
    const id=b.point(node,face,calyx,0,0,.68,node,tier,birth)
    for(const s of [-1,1]){
      const p=mid.clone().addScaledVector(side,s*r*(pepper?.293:.18))
      b.point(p,face,calyx,.55,s,.92,node,tier,birth)
    }
    b.point(tip,face,calyx,1,0,1.16,node,tier,birth)
    b.triangle(id,id+1,id+2,tier);b.triangle(id+1,id+2,id+3,tier)
  }
}

function truss(b,h,base,a,phase,variant,scale,materials,compact,pepper,high){
  const {stem,calyx,fruit,bloom,pollen}=materials
  const d=h.direction(a),s=h.across(d)
  const count=pepper?1:high?3:4
  const arm=pepper?.12:.137,gap=variant===1?.06:.067
  const neck=h.step(base,d,arm*scale,.041*scale,.014*scale)
  const nodes=[base,neck]
  for(let i=1;i<count;i++){
    nodes.push(h.step(neck,d,i*gap*scale,-.012*i*i*scale,.014*Math.sin(phase+2*i)))
  }
  b.stalk(nodes,nodes.map((_,i)=>(i?.0034:.0047)*scale),stem)
  for(let i=0;i<count;i++){
    const q=phase+1.977*i,p=nodes[i+1],sign=i%2?-1:1
    const bend=(pepper?.012:.049)*scale*sign
    const elbow=p.clone().addScaledVector(s,bend*.67).addScaledVector(d,.019*scale)
    elbow.y+=scale*.014
    const joint=p.clone().addScaledVector(s,bend).addScaledVector(d,.031*scale)
    joint.y-=scale*(pepper?.029:.034+.011*Math.cos(q))
    if(compact)b.stalk([p,joint],[.0042,.0027],stem)
    else b.stalk([p,elbow,joint],[.0031,.0032,.0046],stem,0,3)
    const birth=.172+Math.min(.394,(pepper?.386:.255)*base.y+.034*i+.061*(.5+.5*Math.sin(phase+2.41*i)))
    const radius=scale*(pepper?.051:variant===1?.038:.0475)*(1+.071*Math.sin(q*7)-.051*i)
    const stretch=pepper?1.99+.226*Math.cos(q):variant===1?2.36:variant===2?1.48:1.72
    hanging(b,h,joint,d,fruit,calyx,q,radius,birth,compact,pepper,stretch)
    const n=d.clone().multiplyScalar(.78).addScaledVector(s,.38*sign)
    n.y=-.63;n.normalize()
    if(!compact||!i)floret(b,h,joint,n,scale*(pepper?.019:.021),bloom,compact||i===0?0:1,q,pollen,5,birth)
  }
}

export function nightshadeShape(name,b,rng,h,variant,compact){
  const pepper=name==='bellPepper'
  const {paint,leaf:kind,pod,flower}=h
  const greens=(pepper?[0x286030,0x3f822e,0x579f37,0x75aa35]:[0x306636,0x458139,0x649633,0x88aa3e])
    .map((hex,i)=>paint(hex,[0x947b39,0xada14b,0xc3ac4c,0xc2b05d][i],.71,kind))
  const red=(pepper?[0xe7360c,0xffbb1d,0xf4620e]:[0xed2d14,0xe93114,0xf44612])[variant]
  const stem=paint(pepper?0x4f8136:0x779741,0x948744,.31)
  const mat={stem,calyx:paint(0x539132,0x59822d,.21,pod),
    fruit:paint(pepper?0x559337:0x9db736,red,.125,pod),
    bloom:paint(pepper?0xfff9cd:0xffcb13,0xe4ab47,.66,flower),
    pollen:paint(pepper?0xe3ac38:0xf08a13,0xd78e29,.47,flower)}
  const yaw=(rng()-.5)*.381,scale=.938+.093*rng()
  const root=h.vec(0,-.013,0),side=pepper?.175:.247
  const collar=h.vec(-.011,scale*(pepper?.155:.201),-.019)
  b.stalk([root,h.vec(.013,.083,-.008),collar],pepper?[.013,.011,.009]:[.017,.015,.013],stem,0,compact?3:6)
  // Two lateral shoots lean away from the crown. The central tip bends
  // back so that the trusses remain visible between the fans of foliage.
  if(!pepper){
    for(let i=0;i<3;i++){
      const anchor=root.clone().lerp(collar,.735+.096*i)
      leaf(b,h,anchor,3.98+2.397*i,.236,-.083,stem,greens[i%2],.54+i,compact,false,.045)
    }
  }
  for(let j=0;j<3;j++){
    const a=yaw+[1.5*pi,.223,pi-.18][j]
    const len=scale*(j===0?(pepper?.544:.922):pepper?.432-.043*(j-1):.755-.098*(j-1))*(.928+.146*rng())
    const run=(j?side:side*.526)*(.92+.174*rng())
    const d=h.direction(a),phase=tau*rng()
    const nodes=[collar]
    const n=pepper?6:j?5:7
    for(let i=1;i<=n;i++){
      const t=i/n
      nodes.push(h.step(collar,d,run*t*(1.71-.71*t),len*t,Math.sin(i*1.04+phase)*t*.044))
    }
    b.stalk(nodes,nodes.map((p,i)=>(j?.0084:.0101)*(1-.765*i/n)),stem,0,compact?3:5)
    for(let i=1;i<=n;i++){
      const t=i/n,angle=a+golden*i+phase*.14+.25*(rng()-.5)
      const reach=(pepper?.193:.239)*(.923+.24*rng())*(1-.229*t**3)
      const lean=reach*(.751*t+.583*(rng()-.893))
      const green=greens[Math.min(3,Math.floor(t*2.7+.97*rng()))]
      const stage=.015+.34*t
      leaf(b,h,nodes[i],angle,reach,lean,stem,green,phase+i,compact,pepper,stage)
      if(pepper)leaf(b,h,nodes[i],angle+2.99,reach*.97,lean-.027,stem,green,phase-i,compact,true,stage,compact?0:i%2)
      else if(i===n||i===n-1||i===2)leaf(b,h,nodes[i],angle+2.86,reach*.847,.067-.098*Math.sin(i+phase),stem,greens[i%3],phase-i,compact,false,stage,compact?0:1)
    }
    const fruitAngle=yaw+[1.53,.975,2.095][j]
    const lower=j===0?2:pepper?2:j===1?3:2
    truss(b,h,nodes[lower],fruitAngle,phase,variant,scale,mat,compact,pepper,false)
    if(!j||pepper){
      const angle=fruitAngle+(!j?-.69:j===1?-1.287:1.36)
      truss(b,h,nodes[n-1],angle,phase+3.46,variant,scale*.86,mat,compact,pepper,true)
    }
    if(!compact){
      // A late spray stays in flower above the first ripe crop.
      for(let i=0;i<3;i++){
        const d=h.direction(a+i*2.13)
        const center=h.step(nodes[n],d,.054,.037+.014*i)
        b.stalk([nodes[n],center],[.002,.0012],stem,1)
        const face=d.clone();face.y=.49
        floret(b,h,center,face,.024,mat.bloom,1,phase+i,mat.pollen,5,.656)
      }
    }
  }
}
