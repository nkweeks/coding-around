// Recompute from the displayed puzzle so restored games, hints and erases agree.
export function correctCounts({cells,solution}){
  const counts=new Uint8Array(10)
  for(let i=0;i<81;i++)if(cells[i]===solution[i])counts[cells[i]]++
  return counts
}

const indices=Array.from({length:81},(_,i)=>i)
const row=i=>Math.floor(i/9)
const col=i=>i%9
const box=i=>Math.floor(row(i)/3)*3+Math.floor(col(i)/3)
const groups=[row,col,box].map(key=>indices.slice(0,9).map(n=>indices.filter(i=>key(i)===n)))

export function completedAt({cells,solution},index){
  const correct=i=>!!cells[i]&&cells[i]===solution[i]
  if(!correct(index))return []
  const units=[groups[0][row(index)],groups[1][col(index)],groups[2][box(index)]]
  return units.map(unit=>unit.every(correct)?unit:null)
}

const palette=['#51f5ff','#ab91ff','#ff88ce']
const tau=Math.PI*2
let stop=null

export function clearMilestone(){
  stop?.()
}

function center(element){
  const {x,y,width,height}=element.getBoundingClientRect()
  return {x:x+width/2,y:y+height/2,width,height}
}

function light(ctx,x,y,r,color,strength){
  const glow=ctx.createRadialGradient(x,y,0,x,y,r)
  glow.addColorStop(0,color)
  glow.addColorStop(1,color+'00')
  ctx.globalAlpha=strength
  ctx.fillStyle=glow
  ctx.fillRect(x-r,y-r,r*2,r*2)
}

function burst(ctx,x,y,size,t){
  if(t<0||t>=1)return
  const fade=1-t
  light(ctx,x,y,size*1.3,palette[0],0.6*fade)
  ctx.globalAlpha=fade
  ctx.lineWidth=size*0.05*fade
  ctx.strokeStyle='#b1faff'
  ctx.beginPath()
  ctx.arc(x,y,size*(0.2+0.78*(1-fade**3)),0,tau)
  ctx.stroke()
  for(let i=0;i<18;i++){
    const angle=tau*i/18
    const r=size*(0.16+(1-fade**2)*(0.74+0.55*Math.sin(i*32)**2))
    const dx=Math.cos(angle),dy=Math.sin(angle)
    ctx.strokeStyle=palette[i%3]
    ctx.lineWidth=2.3*fade
    ctx.beginPath()
    ctx.moveTo(x+dx*r,y+dy*r+size*t*t*0.3)
    ctx.lineTo(x+dx*(r+size*0.22*fade),y+dy*(r+size*0.22*fade)+size*t*t*0.3)
    ctx.stroke()
  }
}

function pulse(ctx,cell,color,t){
  if(t<0||t>=1)return
  const crest=Math.sin(Math.PI*Math.sqrt(t))
  const {x,y,width,height}=cell
  const inset=0.5+2*(1-crest)
  ctx.beginPath()
  ctx.roundRect(x-width/2+inset,y-height/2+inset,width-inset*2,height-inset*2,4)
  ctx.globalAlpha=0.29*crest
  ctx.fillStyle=color
  ctx.fill()
  ctx.globalAlpha=crest
  ctx.strokeStyle=color
  ctx.lineWidth=2
  ctx.stroke()
  light(ctx,x,y,width*0.88,color,crest*0.24)
}

// A short arc from each correct copy converges on the completed key.
function collect(ctx,start,end,color,size,t,bend){
  if(t<=0||t>=1)return
  const dx=end.x-start.x,dy=end.y-start.y
  const length=Math.hypot(dx,dy)||1
  const point=u=>{
    const k=u*u*(3-2*u)
    const curve=Math.sin(Math.PI*u)*bend
    return [start.x+dx*k-dy*curve/length,start.y+dy*k+dx*curve/length-size*0.75*Math.sin(Math.PI*u)]
  }
  const [x,y]=point(t)
  ctx.strokeStyle=color
  for(let j=1;j<=10;j++){
    const tail=t-j*0.012
    if(tail<0)break
    ctx.globalAlpha=0.78*(1-tail**6)*(1-j/11)
    ctx.lineWidth=size*0.078*(1-j/11)
    ctx.beginPath()
    ctx.moveTo(...point(tail))
    ctx.lineTo(...point(tail+0.012))
    ctx.stroke()
  }
  light(ctx,x,y,size*0.39,color,0.92)
  ctx.globalAlpha=1
  ctx.fillStyle='#fff'
  ctx.beginPath()
  ctx.arc(x,y,size*0.056,0,tau)
  ctx.fill()
}

// Purely visual. No input lock, timer pause, board mutations or save calls.
export function celebrateMove(game,index,cells,key,digitComplete,units){
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  if(motion.matches||document.hidden)return
  if(!units.some(Boolean)&&!digitComplete)return
  const canvas=document.createElement('canvas')
  canvas.className='board-effect'
  canvas.setAttribute('aria-hidden','true')
  const ctx=canvas.getContext('2d')
  if(!ctx?.roundRect)return
  const scale=Math.min(devicePixelRatio,2,Math.sqrt(3000000/(innerWidth*innerHeight)))
  canvas.width=Math.round(innerWidth*scale)
  canvas.height=Math.round(innerHeight*scale)
  ctx.scale(scale,scale)
  ctx.lineCap='round'
  const origin=center(cells[index])
  const size=origin.width
  const waves=units.flatMap((unit,k)=>unit?unit.map(i=>{
    const cell=center(cells[i])
    const delay=Math.hypot(row(i)-row(index),col(i)-col(index))*(k===2?65:40)
    return {cell,delay,color:palette[k]}
  }):[])
  const end=center(key)
  const copies=digitComplete?indices.filter(i=>game.solution[i]===game.cells[index]).map(i=>center(cells[i])):[]
  document.body.append(canvas)
  let frame
  const listeners=new AbortController()
  stop=()=>{
    cancelAnimationFrame(frame)
    listeners.abort()
    canvas.remove()
    stop=null
  }
  for(const event of ['scroll','resize','pagehide'])window.addEventListener(event,stop,{signal:listeners.signal})
  document.addEventListener('visibilitychange',stop,{signal:listeners.signal})
  motion.addEventListener('change',stop,{signal:listeners.signal})
  const started=performance.now()
  function draw(now){
    const elapsed=now-started
    if(elapsed>(digitComplete?1150:720)){clearMilestone();return}
    ctx.clearRect(0,0,innerWidth,innerHeight)
    for(const {cell,delay,color} of waves)pulse(ctx,cell,color,(elapsed-delay)/350)
    burst(ctx,origin.x,origin.y,size*0.78,elapsed/380)
    for(const [i,cell] of copies.entries()){
      const color=palette[i%3]
      const delay=55+i*20
      pulse(ctx,cell,color,(elapsed-delay)/385)
      collect(ctx,cell,end,color,size,(elapsed-delay-100)/455,(i-4)*size*0.35)
    }
    if(digitComplete)burst(ctx,end.x,end.y,Math.min(size,end.height),(elapsed-690)/460)
    frame=requestAnimationFrame(draw)
  }
  frame=requestAnimationFrame(draw)
}
