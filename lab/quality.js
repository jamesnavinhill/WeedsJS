// A shared link overrides the preference for this visit only.
const key='weedsjs.quality'
export function bindQuality(renderer,params,change){
  const el=document.querySelector('#quality')
  const labels=['Eco','High','Ultra']
  for(const i of [2,1,0])el.add(new Option(labels[i],i))
  const {backend,domElement}=renderer
  const gpu=backend.isWebGPUBackend&&!backend.device?.adapterInfo?.isFallbackAdapter
  let saved
  try{saved=localStorage.getItem(key)}catch{}
  const requested=params.has('eco')?'0':params.get('q')
  const valid=value=>['0','1','2'].includes(value)
  const initial=valid(requested)?+requested:valid(saved)?+saved:gpu?2:1
  function reflect(level){
    el.value=String(level)
    el.title='Quality · '+labels[level]+[' · Lower resolution and detail',' · Standard detail',' · Extended detail and supersampling'][level]
    domElement.dataset.quality=labels[level].toLowerCase()
  }
  reflect(initial)
  el.onchange=()=>{
    const level=+el.value
    params.delete('eco');params.set('q',level)
    try{localStorage.setItem(key,level)}catch{}
    if(location.protocol!=='file:'){
      const url=new URL(location.href)
      url.searchParams.delete('eco');url.searchParams.set('q',level)
      history.replaceState(null,'',url)
    }
    reflect(level)
    change(level)
  }
  return initial
}

// Extra samples on 1× displays, with a 4K pixel ceiling on Retina screens.
export function labRatio(level,w,h,high){
  const pixels=Math.max(1,w*h)
  const limit=Math.min(Math.sqrt(8294400/pixels),8192/Math.max(1,w,h))
  if(level===2)return Math.min(2.5,Math.max(1.4,devicePixelRatio*1.12),limit)
  if(level===0)return Math.min(1,devicePixelRatio,Math.sqrt(1120000/pixels),limit)
  return Math.min(high,limit)
}
