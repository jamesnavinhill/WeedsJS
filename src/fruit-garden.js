const pi=Math.PI,tau=pi*2
const mix=(a,b,t)=>a+(b-a)*t
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))

function pathPoint(path,t){
  const u=clamp(t,0,1)*(path.length-1),i=Math.min(path.length-2,Math.floor(u))
  return path[i].clone().lerp(path[i+1],u-i)
}

function polygonArea(points){
  let area=0
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length]
    area+=a[0]*b[1]-b[0]*a[1]
  }
  return area*.5
}

// Ear clipping keeps the deep fig sinuses and the strawberry leaflet teeth
// inside their own silhouette. The small authored outlines need no library.
function triangulate(points){
  const order=points.map((_,i)=>i)
  if(polygonArea(points)<0)order.reverse()
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
  const inside=(p,a,b,c)=>{
    const x=cross(a,b,p),y=cross(b,c,p),z=cross(c,a,p)
    return x>=-1e-8&&y>=-1e-8&&z>=-1e-8
  }
  const result=[]
  let guard=order.length*order.length
  while(order.length>3&&guard--){
    let clipped=false
    for(let i=0;i<order.length;i++){
      const ia=order[(i+order.length-1)%order.length],ib=order[i],ic=order[(i+1)%order.length]
      const a=points[ia],b=points[ib],c=points[ic]
      if(cross(a,b,c)<=1e-8)continue
      let blocked=false
      for(const id of order){
        if(id===ia||id===ib||id===ic)continue
        if(inside(points[id],a,b,c)){blocked=true;break}
      }
      if(blocked)continue
      result.push([ia,ib,ic]);order.splice(i,1);clipped=true;break
    }
    if(!clipped)break
  }
  if(order.length===3)result.push([order[0],order[1],order[2]])
  return result
}

function leafFrame(h,azimuth,tilt=.34,frontBias=.28,skyBias=0){
  const radial=h.direction(azimuth),front=h.vec(0,0,1),up=h.vec(0,1,0)
  const normal=radial.multiplyScalar((1-frontBias)*(1-skyBias))
    .addScaledVector(front,frontBias*(1-skyBias)).addScaledVector(up,skyBias).normalize()
  let forward=up.addScaledVector(h.direction(azimuth),tilt)
  forward.addScaledVector(normal,-forward.dot(normal)).normalize()
  if(forward.lengthSq()<.001)forward=h.vec(0,1,0)
  const side=h.vec().crossVectors(forward,normal).normalize()
  forward=h.vec().crossVectors(normal,side).normalize()
  return {normal,forward,side,radial}
}

// The blade outline owns the surface. Project veins onto its actual
// triangles so the lateral ribs also follow curled or drooping leaves.
const faces=new Map()
function meshBlade(b,h,base,frame,length,width,outline,mat,level,hinge,fold=.012,arch=.015){
  const {normal,forward,side}=frame,first=b.mark(),surface=[]
  if(!faces.has(outline))faces.set(outline,triangulate(outline))
  const indices=faces.get(outline)
  for(const [x,y] of outline){
    const edge=x/.56,bow=Math.sin(pi*y)
    const crease=fold*bow*(.85-1.6*Math.abs(edge)**1.7+.21*Math.sin(y*7+x*9))
    const p=base.clone().addScaledVector(side,width*x).addScaledVector(forward,length*y)
      .addScaledVector(normal,crease+arch*bow)
    const n=normal.clone().addScaledVector(forward,-pi*(arch+fold)/length*Math.cos(pi*y))
      .addScaledVector(side,edge*.36).normalize()
    b.point(p,n,mat,y,edge,.713+.264*y+.143*(1-Math.abs(edge))+.057*Math.sin(y*6.53+x*12),hinge,level,-.2,hinge)
    surface.push(p)
  }
  for(const [a,c,d] of indices)b.triangle(first+a,first+c,first+d,level)
  function project(x,y){
    for(const [a,c,d] of indices){
      const [x0,y0]=outline[a],[x1,y1]=outline[c],[x2,y2]=outline[d]
      const area=(x1-x0)*(y2-y0)-(y1-y0)*(x2-x0)
      const u=((x-x0)*(y2-y0)-(y-y0)*(x2-x0))/area
      const v=((x1-x0)*(y-y0)-(y1-y0)*(x-x0))/area
      if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001){
        return surface[a].clone().multiplyScalar(1-u-v).addScaledVector(surface[c],u).addScaledVector(surface[d],v)
      }
    }
  }
  return {frame,base,project}
}

function vein(b,h,leafPart,from,to,mat,level,radius){
  const {base,project,frame:{normal,forward,side}}=leafPart
  const dx=to[0]-from[0],dy=to[1]-from[1]
  const across=side.clone().multiplyScalar(dy).addScaledVector(forward,-dx).normalize()
  let previous=false
  for(let i=0;i<=5;i++){
    const t=i/5,x=from[0]+t*dx,y=from[1]+t*dy,p=project(x,y)
    if(!p)break
    const a=radius*(1.17-.936*t),k=b.mark()
    p.addScaledVector(normal,radius*.32)
    for(const sign of [-1,1]){
      const q=p.clone().addScaledVector(across,a*sign)
      b.point(q,normal,mat,y,x/.56,.953+sign*.136,base,level,-.2,p)
    }
    if(previous)b.strip(k,2,level)
    previous=true
  }
}

const figOutlineSimple=[
  [0,0],[-.40,.19],[-.53,.39],[-.34,.36],[-.43,.67],[-.25,.65],
  [0,1],[.25,.65],[.43,.67],[.34,.36],[.53,.39],[.40,.19]
]
const figOutlineFull=[
  [0,0],[-.10,.055],[-.19,.15],[-.39,.19],[-.52,.31],[-.56,.42],[-.51,.48],
  [-.44,.45],[-.31,.35],[-.26,.31],[-.34,.51],[-.44,.64],[-.43,.73],[-.35,.76],
  [-.26,.72],[-.16,.60],[-.09,.53],[0,1],[.09,.53],[.16,.60],[.26,.72],
  [.35,.76],[.43,.73],[.44,.64],[.34,.51],[.26,.31],[.31,.35],[.44,.45],
  [.51,.48],[.56,.42],[.52,.31],[.39,.19],[.19,.15],[.10,.055]
]
const figThreeLobes=[
  [0,0],[-.12,.07],[-.43,.23],[-.54,.38],[-.48,.48],[-.35,.44],
  [-.26,.34],[-.34,.59],[-.31,.72],[-.20,.72],[-.08,.56],[0,1],
  [.08,.56],[.20,.72],[.31,.72],[.34,.59],[.26,.34],[.35,.44],
  [.48,.48],[.54,.38],[.43,.23],[.12,.07]
]
const strawberryLeafSimple=[
  [0,0],[-.52,.42],[-.39,.68],[0,1],[.39,.68],[.52,.42]
]
const strawberryLeafFull=[
  [0,0],[-.18,.09],[-.38,.16],[-.50,.30],[-.55,.40],[-.47,.45],
  [-.53,.54],[-.43,.60],[-.46,.72],[-.31,.70],[0,1],[.31,.70],
  [.46,.72],[.43,.60],[.53,.54],[.47,.45],[.55,.40],[.50,.30],
  [.38,.16],[.18,.09]
]

function figFrame(h,angle,lift,roll){
  const radial=h.direction(angle)
  const forward=radial.clone().multiplyScalar(Math.cos(lift))
  forward.y=Math.sin(lift)
  const side=h.across(radial).applyAxisAngle(forward,roll)
  const normal=h.vec().crossVectors(side,forward).normalize()
  return {forward,side,normal}
}

function emitFigLeaf(b,h,spec,compact,leafMat,veinMat){
  const outline=compact?figOutlineSimple:(spec.lobes===3?figThreeLobes:figOutlineFull)
  const tier=spec.tier??0
  const span=compact?1.072:1
  const mesh=meshBlade(b,h,spec.base,spec.frame,spec.length*span,spec.width*span,outline,leafMat,tier,spec.base,
    spec.fold,spec.arch)
  if(compact)return
  const mainTo=spec.lobes===3?[0,.92]:[0,.91]
  vein(b,h,mesh,[0,.09],mainTo,veinMat,Math.min(2,tier+1),.00145)
  const sideVeins=spec.lobes===3?[[-.35,.44],[.35,.44]]:
    [[-.42,.68],[-.49,.42],[.42,.68],[.49,.42]]
  for(const endpoint of sideVeins){
    vein(b,h,mesh,[0,.23],endpoint,veinMat,2,.00105)
    if(!compact&&spec.lobes===5){
      const split=[endpoint[0]*.78,endpoint[1]*.83]
      vein(b,h,mesh,[endpoint[0]*.36,.34],split,veinMat,2,.00068)
    }
  }
}

function fruitBasis(h,axis){
  const ref=Math.abs(axis.y)>.94?h.vec(0,0,1):h.vec(0,1,0)
  const u=h.vec().crossVectors(axis,ref).normalize()
  const v=h.vec().crossVectors(axis,u).normalize()
  return {u,v}
}

function fruitProfile(kind,t){
  if(kind==='fig'){
    if(t<.12)return mix(.27,.53,t/.12)
    if(t<.42)return mix(.53,.98,(t-.12)/.30)
    if(t<.62)return mix(.98,1,(t-.42)/.20)
    if(t<.86)return mix(1,.70,(t-.62)/.24)
    return mix(.70,.055,(t-.86)/.14)
  }
  if(t<.12)return mix(.25,.68,t/.12)
  if(t<.34)return mix(.68,1,(t-.12)/.22)
  if(t<.56)return mix(1,.91,(t-.34)/.22)
  if(t<.82)return mix(.91,.55,(t-.56)/.26)
  return mix(.55,.025,(t-.82)/.18)
}

function emitFruitBody(b,h,spec,compact){
  const {top,axis,radius,length,kind,mat,joint,birth,phase}=spec
  const {u,v}=fruitBasis(h,axis)
  const sides=compact?(kind==='fig'?4:6):12
  const ringCount=compact?(kind==='fig'?3:4):9
  const rings=[],points=[]
  const topId=b.point(top,axis.clone().negate(),mat,0,0,.98,joint,0,birth,joint)
  for(let j=0;j<ringCount;j++){
    const t=j/(ringCount-1),r=radius*fruitProfile(kind,t),row=[]
    const ring=[]
    for(let i=0;i<sides;i++){
      const a=tau*i/sides+phase,radial=u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a))
      const rib=Math.cos(6*a+t*.47+phase)
      const p=top.clone().addScaledVector(axis,length*t).addScaledVector(radial,r*(1+.029*rib))
      ring.push(p)
      const slope=(fruitProfile(kind,Math.min(.999,t+.015))-fruitProfile(kind,Math.max(0,t-.015)))/.03
      const n=radial.clone().addScaledVector(axis,-radius*slope/length).normalize()
      const shade=.878+.157*Math.sin(t*pi)-.227*t+.049*Math.cos(3*a+phase)+.046*rib
      row.push(b.point(p,n,mat,t,Math.sin(a),shade,joint,0,birth,joint))
    }
    rings.push(row);points.push(ring)
  }
  for(let i=0;i<sides;i++){
    const next=(i+1)%sides
    b.triangle(topId,rings[0][next],rings[0][i],0)
  }
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<sides;i++){
    const next=(i+1)%sides,a=rings[j][i],c=rings[j][next],d=rings[j+1][i],e=rings[j+1][next]
    b.triangle(a,c,d,0);b.triangle(c,e,d,0)
  }
  const bottom=top.clone().addScaledVector(axis,length)
  const bottomId=b.point(bottom,axis,mat,1,0,.87,joint,0,birth,joint)
  for(let i=0;i<sides;i++)b.triangle(bottomId,rings.at(-1)[i],rings.at(-1)[(i+1)%sides],0)
  return {u,v,bottom,at:(t,a)=>{
    const angle=tau*a+phase,radial=u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v,Math.sin(angle))
    // Sample the rendered facets so achenes never float above a curved shell.
    const z=t*(ringCount-1),x=(a-Math.floor(a))*sides
    const j=Math.min(ringCount-2,Math.floor(z)),i=Math.floor(x),k=(i+1)%sides
    const fx=x-i,fz=z-j
    const p=fx+fz<=1?points[j][i].clone().multiplyScalar(1-fx-fz)
      .addScaledVector(points[j][k],fx).addScaledVector(points[j+1][i],fz):
      points[j+1][k].clone().multiplyScalar(fx+fz-1)
        .addScaledVector(points[j][k],1-fz).addScaledVector(points[j+1][i],1-fx)
    const slope=radius*(fruitProfile(kind,t+.009)-fruitProfile(kind,t-.009))/(.018*length)
    radial.addScaledVector(axis,-slope).normalize()
    return {p,radial}
  }}
}

function fruitCalyx(b,h,center,axis,radius,mat,birth,joint,compact){
  const n=axis.clone().negate(),{u,v}=fruitBasis(h,n)
  const centerPoint=center.clone().addScaledVector(n,radius*.018)
  if(!compact){
    for(let i=0;i<6;i++){
      const a=i*tau/6,dir=u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a))
      const side=h.vec().crossVectors(n,dir)
      const mid=centerPoint.clone().addScaledVector(dir,.47*radius).addScaledVector(n,.137*radius)
      const tip=centerPoint.clone().addScaledVector(dir,radius*(.826+.167*Math.sin(i))).addScaledVector(n,.285*radius)
      const id=b.point(centerPoint,n,mat,.01,0,.68,joint,0,birth,joint)
      for(const sign of [-1,1]){
        const q=mid.clone().addScaledVector(side,radius*.183*sign)
        b.point(q,n,mat,.438,sign,.96,joint,0,birth,joint)
      }
      b.point(tip,n,mat,1,0,1.18,joint,0,birth,joint)
      b.triangle(id,id+1,id+2,0);b.triangle(id+2,id+1,id+3,0)
    }
    return
  }
  const id=b.point(centerPoint,n,mat,.34,0,1.08,joint,0,birth,joint),count=3
  for(let i=0;i<count;i++){
    const a=tau*i/count,ray=u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a))
    const tip=centerPoint.clone().addScaledVector(ray,radius*(compact?.63:.78)).addScaledVector(n,radius*.19)
    b.point(tip,n.clone().addScaledVector(ray,.37).normalize(),mat,1,0,.91,joint,0,birth,joint)
  }
  b.fan(id,count,0)
}

function fruitLink(b,h,joint,top,mat,birth,azimuth,width=.0025,arching=false){
  if(!arching){
    b.thread(joint,top,width,azimuth,mat,0,birth,.38,joint,joint)
    return
  }
  const side=h.direction(azimuth+pi*.5),axis=top.clone().sub(joint).normalize()
  const normal=h.vec().crossVectors(axis,side).normalize()
  const mid=joint.clone().lerp(top,.53).addScaledVector(h.vec(0,1,0),.006)
    .addScaledVector(h.direction(azimuth),.002)
  const start=b.mark(),path=[joint,mid,top]
  for(let j=0;j<path.length;j++)for(const s of [-1,1]){
    const p=path[j].clone().addScaledVector(side,s*width*(1-.45*j/2))
    b.point(p,normal,mat,j/2,s,.79+.21*j/2,joint,0,birth,joint)
  }
  b.strip(start+2,2,0);b.strip(start+4,2,0)
}

function figFruit(b,h,spec,compact){
  const link=h.paint(0x6e8d42,0x553b31,.44,h.pod)
  fruitLink(b,h,spec.joint,spec.top,link,spec.birth,spec.azimuth,.0029)
  const shell=emitFruitBody(b,h,{...spec,kind:'fig'},compact)
  const calyx=h.paint(0x658a3a,0x476039,.5,h.pod)
  fruitCalyx(b,h,spec.top,spec.axis,spec.radius*.77,calyx,spec.birth,spec.joint,compact)
  if(compact)return
  const scar=h.paint(0x75503d,0x332333,.32,h.pod)
  const {u,v}=fruitBasis(h,spec.axis),tip=shell.bottom.clone(),count=5
  const k=b.point(tip,spec.axis,scar,1,0,.72,spec.joint,1,spec.birth,spec.joint)
  for(let i=0;i<count;i++){
    const a=tau*i/count,d=u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a))
    const p=tip.clone().addScaledVector(d,spec.radius*.11)
    b.point(p,spec.axis,scar,.94,0,.87,spec.joint,1,spec.birth,spec.joint)
  }
  b.fan(k,count,1)
  const speckle=h.paint(0x9aab55,0xb58a83,.22,h.pod)
  for(let i=0;i<4;i++){
    const t=.28+.13*i,theta=spec.phase+i*2.31
    const {p,radial}=shell.at(t,theta/tau),side=h.vec().crossVectors(spec.axis,radial).normalize()
    const a=p.clone().addScaledVector(side,-.0024),c=p.clone().addScaledVector(side,.0024)
    const apex=p.clone().addScaledVector(spec.axis,-.0031).addScaledVector(radial,.0012)
    const id=b.point(a,radial,speckle,t,-.2,.82,spec.joint,2,spec.birth,spec.joint)
    b.point(c,radial,speckle,t,.2,.9,spec.joint,2,spec.birth,spec.joint)
    b.point(apex,radial,speckle,t,0,1.04,spec.joint,2,spec.birth,spec.joint)
    b.triangle(id,id+1,id+2,2)
  }
}

function figBush(b,rng,h,variant,compact){
  const {vec,direction,step,paint,leaf,pod}=h
  const bark=paint(0x89927e,0x80694c,.24),twig=paint(0x9ca48b,0x806c49,.27)
  const leaves=[0x568b3e,0x6a9c49,0x78a54e,0x5c8e3c].map(c=>paint(c,0xb18a4d,.77,leaf))
  const veinMat=paint(0x8eae54,0x977642,.72,leaf)
  const offset=rng()*tau,leafSpecs=[],fruitSpecs=[]
  const birthUsed=[]
  const fruitBirth=()=>{
    let value=.19+rng()*.30
    while(birthUsed.some(x=>Math.abs(x-value)<.00025))value=.19+((value-.19+.0047)%.30)
    birthUsed.push(value);return value
  }
  for(let i=0;i<5;i++){
    const azimuth=offset+i*tau/5+(rng()-.5)*.20,d=direction(azimuth)
    const root=step(vec(0,-.012,0),d,.022+(i%2)*.026,0)
    const run=.507+.264*rng(),height=1.032+.503*rng(),phase=rng()*tau
    const path=[]
    for(let j=0;j<=6;j++){
      const t=j/6
      path.push(step(root,d,run*(.15*t+.85*t*t)+.038*Math.sin(t*14)*t,height*t+.028*Math.sin(pi*t*2+phase)*t,
        .079*Math.sin(t*8+phase)*t))
    }
    const scale=.94+.12*rng()
    const trunkR=.025*(.94+.14*rng())
    const trunkPath=compact?path.filter((_,j)=>j%2===0):path
    b.stalk(trunkPath,trunkPath.map((p,j)=>{
      const sample=compact?j*2:j
      return trunkR*(1-.82*sample/6)*(1+.055*Math.sin(sample*2.7+phase))
    }),bark,0,
      compact?3:5,-.2,root,root)
    for(let j=0;j<4;j++){
      const t=[.317,.49,.673,.816][j],node=pathPoint(path,t)
      const side=(j%2?1:-1),leafAngle=azimuth+side*(.66+.20*rng())+(rng()-.5)*.28
      const face=figFrame(h,leafAngle,.075+.37*Math.sin(phase*2+j*4.49),1.186*(rng()-.5))
      const base=step(node,direction(leafAngle),.035+.016*rng(),.012+.022*rng(),(rng()-.5)*.018)
      const length=(.38+.08*rng())*scale,width=(.34+.055*rng())*scale
      const lobes=(i+j+variant)%4===0?3:5
      const droop=(i+j)%2===0
      const spec={base,frame:face,length,width,lobes,fold:.012+.009*rng(),
        arch:droop?.018+.018*rng():-.008-.012*rng()}
      leafSpecs.push({spec,mat:leaves[(i+j)%leaves.length]})
      const petioleEnd=base
      const petiole=h.paint(0x628447,0x95623b,.38)
      b.thread(node,petioleEnd,.0018,leafAngle+pi*.5,petiole,0,-.2,.2,node,node)
      if(j===1||j===3){
        const paired=(i===1&&j===3)||(i===4&&j===1)
        const fruitCount=paired?2:1
        for(let q=0;q<fruitCount;q++){
          const across=direction(leafAngle+pi*.5)
          const offsetSide=paired?(q===0?-.045:.045):0
          const joint=node
          const fruitDir=direction(leafAngle*.18+pi*.5)
          const top=joint.clone().addScaledVector(across,offsetSide).addScaledVector(d,.052+.008*rng())
            .addScaledVector(h.vec(0,1,0),.006+(rng()-.5)*.006)
          const axis=vec(-.11*d.x,-1,.18+.12*d.z).normalize()
          const radius=.035+.006*rng(),length=.082+.018*rng(),birth=fruitBirth(),phase=rng()*tau
          fruitSpecs.push({joint,top,axis,radius,length,birth,phase,azimuth:Math.atan2(fruitDir.z,fruitDir.x)})
        }
      }
    }
    // Cap each shoot with a pair of younger, outward-facing leaves.
    for(const sign of [-1,1]){
      const base=path[6],a=azimuth+.814*sign
      const spec={base,frame:figFrame(h,a,sign>0?.418+.384*Math.cos(phase):-.265,.63*Math.sin(i+sign)),length:(sign>0?.278:.315)*scale,
        width:(sign>0?.239:.247)*scale,lobes:3,arch:.039,fold:.018}
      leafSpecs.push({spec,mat:leaves[(i+2)%leaves.length]})
    }
    // The inside of the fork also carries leaves. These spread into the
    // gap between branches while fruit hangs outside the oldest axils.
    for(const j of [3,5]){
      const a=azimuth+Math.PI+(j===3?.48:-.66)
      const spec={base:path[j],frame:figFrame(h,a,.39*Math.cos(i+j)+.304,.514*Math.sin(j+phase)),
        length:(.356+.061*Math.cos(phase))*scale,width:.312*scale,lobes:5,arch:.041,fold:.018}
      leafSpecs.push({spec,mat:leaves[(i+j)%leaves.length]})
    }
    if(!compact){
      for(const j of [2,4]){
        const node=pathPoint(path,j/6),branchAz=azimuth+(j===2?-.92:.86),bd=direction(branchAz)
        const mark=b.mark(),twist=.032*Math.sin(phase+j*1.73)
        const tip=step(node,bd,.27+.075*Math.sin(phase+j),.085+.065*Math.cos(phase+j*.81),twist)
        const mid=node.clone().lerp(tip,.53).addScaledVector(h.vec(0,1,0),.025)
        b.stalk([node,mid,tip],[.009,.005,.0013],twig,1,4,-.2,node,node)
        const leafAngle=branchAz+(j===2?-.58:.61),leafRoot=step(tip,direction(leafAngle),.034,.015)
        const leafSpec={base:leafRoot,frame:figFrame(h,leafAngle,.18-.255*Math.sin(phase*3+j),.65*Math.cos(phase)),length:.34,width:.31,
          lobes:5,fold:.018,arch:.029,tier:1}
        emitFigLeaf(b,h,leafSpec,false,leaves[(i+j+1)%leaves.length],veinMat)
        emitFigLeaf(b,h,{...leafSpec,base:mid,frame:figFrame(h,leafAngle+2.013,-.27,.53*Math.cos(i+j)),
          length:.273,width:.205},false,leaves[(i+j+3)%leaves.length],veinMat)
        const petioleMat=paint(0x75914c,0x95623b,.38)
        b.thread(tip,leafRoot,.0018,leafAngle+pi*.5,petioleMat,1,-.2,.2,node,node)
        b.attach(mark,1,node);b.attach(mark,2,node)
      }
    }
  }
  for(const {spec,mat} of leafSpecs)emitFigLeaf(b,h,spec,compact,mat,veinMat)
  const fruitMat=h.paint(0x829d43,0x572043,.17,pod)
  for(const spec of fruitSpecs){
    spec.mat=fruitMat
    figFruit(b,h,spec,compact)
  }
}

function strawberryLeaf(b,h,spec,compact,mat,veinMat){
  const outline=compact?strawberryLeafSimple:strawberryLeafFull
  const mesh=meshBlade(b,h,spec.base,spec.frame,spec.length,spec.width,outline,mat,0,spec.base,
    spec.fold,spec.arch)
  if(compact)return
  vein(b,h,mesh,[0,.08],[0,.93],veinMat,1,.00085)
  for(const [x,y] of [[-.36,.34],[.37,.34],[-.33,.63],[.34,.63]]){
    vein(b,h,mesh,[x*.18,.22],[x,y],veinMat,2,.00054)
  }
}

function strawberryCalyx(b,h,spec,compact,calyxMat){
  fruitCalyx(b,h,spec.top,spec.axis,spec.radius*1.08,calyxMat,spec.birth,spec.joint,compact)
}

function strawberryFruit(b,h,spec,compact){
  const link=h.paint(0x6d9c3d,0x477b32,.49,h.pod)
  fruitLink(b,h,spec.joint,spec.top,link,spec.birth,spec.azimuth,.0019,true)
  const shell=emitFruitBody(b,h,{...spec,kind:'strawberry'},compact)
  const calyx=h.paint(0x548f33,0x396b2c,.52,h.pod)
  strawberryCalyx(b,h,spec,compact,calyx)
  if(compact)return
  const seedMat=h.paint(0xe4cf63,0xe5a34b,.13,h.pod)
  for(let i=0;i<58;i++){
    const t=.099+.780*(i+.48)/58
    const {p,radial}=shell.at(t,spec.seedPhase+i*.61803399)
    const side=h.vec().crossVectors(spec.axis,radial).normalize()
    const tangent=h.vec().crossVectors(radial,side)
    p.addScaledVector(radial,.00018)
    const tier=i%4===0?1:2
    const id=b.mark()
    for(const [x,y,light] of [[0,-1,.78],[-.65,-.27,.87],[0,1.22,1.04],[.65,-.27,1.2]]){
      const q=p.clone().addScaledVector(side,.00141*x).addScaledVector(tangent,.00151*y)
      b.point(q,radial,seedMat,t,x,light,spec.joint,tier,spec.birth,p)
    }
    b.triangle(id,id+1,id+2,tier);b.triangle(id+2,id+3,id,tier)
  }
}

function strawberryFlower(b,h,spec,compact){
  const {vec,paint,flower}=h
  const petalColors=[0xfaf8e9,0xfffcf4,0xf5edcf].map(c=>paint(c,0xd7b984,.72,flower))
  const pollen=paint(0xf1bd36,0xc58a25,.7,flower),simple=compact
  const flowerRadius=.027
  const normal=vec(.16,.51,.84).normalize(),center=spec.center.clone()
  const {u,v}=fruitBasis(h,normal)
  for(let i=0;i<5;i++){
    const a=tau*i/5+spec.phase,d=u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a))
    if(simple){
      const side=vec().crossVectors(normal,d).normalize(),mat=petalColors[i%petalColors.length]
      const p0=center.clone().addScaledVector(d,.002)
      const p1=center.clone().addScaledVector(d,flowerRadius*.79).addScaledVector(side,-flowerRadius*.23)
      const p2=center.clone().addScaledVector(d,flowerRadius*.79).addScaledVector(side,flowerRadius*.23)
      const id=b.point(p0,normal,mat,0,-.8,.78,spec.joint,0,.31,spec.joint)
      b.point(p1,normal,mat,.9,-1,1.02,spec.joint,0,.31,spec.joint)
      b.point(p2,normal,mat,.9,1,1.02,spec.joint,0,.31,spec.joint)
      b.triangle(id,id+1,id+2,0)
    }else b.petal(center,d,normal,flowerRadius,petalColors[i%petalColors.length],0,.31,spec.joint,false)
  }
  const id=b.point(center.clone().addScaledVector(normal,.002),normal,pollen,.5,0,1.06,spec.joint,0,.31,spec.joint)
  const pollenCount=compact?3:10
  for(let i=0;i<pollenCount;i++){
    const a=tau*i/pollenCount,r=i%2?.0053:.0067
    const p=center.clone().addScaledVector(u,r*Math.cos(a)).addScaledVector(v,r*Math.sin(a))
    b.point(p,normal,pollen,.44,0,.86,spec.joint,0,.31,spec.joint)
  }
  b.fan(id,pollenCount,0)
}

function strawberry(b,rng,h,variant,compact){
  const {vec,direction,step,paint,leaf}=h
  const crown=vec(0,.014,0),offset=rng()*tau
  const leafMats=[0x4b913f,0x63a44a,0x75ad50,0x599241].map(c=>paint(c,0xb18a48,.78,leaf))
  const veinMat=paint(0xb0c568,0x7b5934,.7,leaf),petiole=paint(0x628b3f,0x9a7138,.47)
  b.stalk([vec(0,-.002,0),crown],[.009,.008],petiole,0,compact?3:6)
  const leafSpecs=[],runnerSpecs=[],fruitSpecs=[],flowerSpecs=[]
  for(let i=0;i<5;i++){
    const az=offset+i*tau/5+(rng()-.5)*.26,d=direction(az)
    const end=step(crown,d,.065+.025*rng(),.095+.018*rng(),(rng()-.5)*.014)
    const mid=crown.clone().lerp(end,.58).addScaledVector(vec(0,1,0),.014)
    if(compact)b.thread(crown,end,.0021,az+pi*.5,petiole,0,-.2,.24,crown,crown)
    else b.stalk([crown,mid,end],[.0031,.002,.00148],petiole)
    const petioleEnd=end.clone().addScaledVector(d,.014)
    const centers=[
      {p:petioleEnd.clone(),az,scale:1.04},
      {p:petioleEnd.clone().addScaledVector(d,-.014).addScaledVector(direction(az-pi*.5),.016),az:az-1.18,scale:.84},
      {p:petioleEnd.clone().addScaledVector(d,-.014).addScaledVector(direction(az+pi*.5),.016),az:az+1.18,scale:.84}
    ]
    for(let q=0;q<3;q++){
      const item=centers[q],frame=leafFrame(h,item.az,q===0?1.35:2.1,.42,q===0?.34:.54)
      const base=item.p
      b.thread(end,base,.0015,item.az+pi*.5,petiole,0,-.2,.24,end,end)
      leafSpecs.push({base,frame,length:(.096+.014*rng())*item.scale,
        width:(.067+.010*rng())*item.scale,fold:.008+.004*rng(),
        arch:q===0?.008+.006*rng():-.004-.008*rng(),
        mat:leafMats[(i+q)%leafMats.length]})
    }
  }
  // Two stolons hug the soil and finish in small daughter rosettes.
  for(let i=0;i<2;i++){
    const az=offset+(i===0?-.84:2.33)+(rng()-.5)*.3,d=direction(az)
    const length=.17+.04*rng(),lift=.019+.009*rng(),phase=rng()*tau,path=[]
    for(let j=0;j<=4;j++){
      const t=j/4
      path.push(step(crown,d,length*(.18*t+.82*t*t),lift*Math.sin(pi*t)+.002*Math.sin(t*7+phase)-.012*t*t,
        .006*Math.sin(t*4+phase)*t))
    }
    runnerSpecs.push({path,az,d,length})
    const tip=path.at(-1)
    const daughterAngles=[az-.73,az,az+.73]
    for(let q=0;q<3;q++){
      const frame=leafFrame(h,daughterAngles[q],2.1,.42,.54),base=tip
      leafSpecs.push({base,frame,length:.035,width:.025,fold:.003,arch:.004,
        mat:leafMats[(q+i)%leafMats.length]})
    }
  }
  const birthUsed=[]
  const fruitBirth=()=>{
    let value=.19+rng()*.30
    while(birthUsed.some(x=>Math.abs(x-value)<.00025))value=.19+((value-.19+.0047)%.30)
    birthUsed.push(value);return value
  }
  for(let i=0;i<5;i++){
    const az=offset+i*2.39996323+(rng()-.5)*.32,d=direction(az)
    const joint=step(crown,d,.053+.031*rng(),.072+.025*rng(),(rng()-.5)*.018)
    const out=d.clone().multiplyScalar(.789).addScaledVector(vec(0,0,1),.211).normalize()
    const top=joint.clone().addScaledVector(out,.024+.009*rng()).addScaledVector(vec(0,1,0),.002)
    const axis=vec(.13*d.x,-1,.26+.17*d.z).normalize()
    fruitSpecs.push({joint,top,axis,radius:.021+.0025*rng(),length:.054+.007*rng(),birth:fruitBirth(),
      phase:rng()*tau,seedPhase:rng()*tau,azimuth:az})
  }
  for(let i=0;i<2;i++){
    const az=offset+i*2.39996323+.73,d=direction(az)
    const joint=step(crown,d,.061+.026*rng(),.128+.022*rng(),(rng()-.5)*.014)
    const center=joint.clone().addScaledVector(d,.012).addScaledVector(vec(0,1,0),.027)
      .addScaledVector(vec(0,0,1),.018)
    flowerSpecs.push({joint,center,phase:rng()*tau,azimuth:az})
  }
  // Render the authored scaffold after all random decisions have been made.
  for(const {path} of runnerSpecs){
    const runnerPath=compact?path.filter((_,j)=>j%2===0):path
    b.stalk(runnerPath,runnerPath.map((p,j)=>.0032-.00235*(compact?j*2:j)/4),petiole,0,
      compact?3:4,-.2,path[0],path[0])
  }
  for(const spec of leafSpecs)strawberryLeaf(b,h,spec,compact,spec.mat,veinMat)
  const fruitMat=h.paint(0x9cad44,0xdc1224,.185,h.pod)
  const fruitBranchMat=paint(0x628d3c,0x81713f,.39)
  for(const spec of fruitSpecs){
    if(compact)b.thread(crown,spec.joint,.00125,spec.azimuth+pi*.5,fruitBranchMat,0,-.2,.26,crown,crown)
    else{
      const mid=crown.clone().lerp(spec.joint,.52).addScaledVector(vec(0,1,0),.013)
      b.stalk([crown,mid,spec.joint],[.0028,.00195,.0011],fruitBranchMat,0,3,-.2,crown,crown)
    }
    spec.mat=fruitMat;strawberryFruit(b,h,spec,compact)
  }
  for(const spec of flowerSpecs){
    const stalkMat=paint(0x65903c,0x927342,.5)
    if(compact)b.thread(crown,spec.joint,.00155,spec.azimuth+pi*.5,stalkMat,0,-.2,.3,crown,crown)
    else b.stalk([crown,step(crown,direction(spec.azimuth),.038,.052),spec.joint],
      [.0028,.0021,.0012],stalkMat,0,3,-.2,crown,crown)
    b.thread(spec.joint,spec.center,.0014,spec.azimuth+pi*.5,stalkMat,0,-.2,.2,spec.joint,spec.joint)
    strawberryFlower(b,h,spec,compact)
  }
}

export function fruitGardenShape(name,b,rng,h,variant,compact=false){
  if(name==='fig')return figBush(b,rng,h,variant,compact)
  if(name==='strawberry')return strawberry(b,rng,h,variant,compact)
  throw new RangeError(`Unknown fruit garden plant: ${name}`)
}
