import {cellSeed} from './seed.js'

// Tileable tissue detail for a close inspection. The normal habitat
// shaders have no surface texture dependency. Generate only on demand.
export function reefPixels(){
  const width=128,height=128,data=new Uint8Array(width*height*4)
  const hash=(x,y,n,s)=>(cellSeed(s,(x+n)%n,(y+n)%n)>>>0)/4294967296
  const soft=t=>t*t*(3-2*t)
  function noise(x,y,n){
    const u=x*n,v=y*n,i=Math.floor(u),j=Math.floor(v)
    const a=soft(u-i),b=soft(v-j)
    return (1-b)*((1-a)*hash(i,j,n,41)+a*hash(i+1,j,n,41))+
      b*((1-a)*hash(i,j+1,n,41)+a*hash(i+1,j+1,n,41))
  }
  for(let y=0,k=0;y<height;y++)for(let x=0;x<width;x++,k+=4){
    const u=(x+.5)/width,v=(y+.5)/height
    const n=15,a=u*n,b=v*n,c=Math.floor(a),r=Math.floor(b)
    let d=2
    for(let i=c-1;i<=c+1;i++)for(let j=r-1;j<=r+1;j++){
      const dx=a-i-.12-.76*hash(i,j,n,33),dy=b-j-.12-.76*hash(i,j,n,12)
      const scale=.64+.98*hash(i,j,n,34)
      d=Math.min(d,(dx*dx+dy*dy)/scale)
    }
    const pore=Math.exp(-d*43),rim=Math.exp(-((d-.05)**2)*590)
    const fleck=noise(u,v,31),cloud=noise(u,v,6)
    data[k]=Math.round(255*pore)
    data[k+1]=Math.round(255*rim)
    data[k+2]=Math.round(255*(.56*fleck+.27*noise(u,v,60)+.17*hash(x,y,width,4)))
    data[k+3]=Math.round(255*(.69*cloud+.31*noise(u,v,11)))
  }
  return {data,width,height}
}
