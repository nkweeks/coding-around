import { sound } from './sound.js?v=motion1'

const tau=Math.PI*2
const clamp=n=>Math.max(0,Math.min(1,n))
const smooth=t=>t*t*(3-2*t)
const ink=['#5ce6ff','#ab92ff','#ff89cc','#fff2a0']
// Decorative Sudoku box. Never read the player's solution for a menu effect.
const pattern=[8,3,5,4,1,6,2,7,9]
const sequence=[1,6,5,0,4]
const cycle=6.4

function trailY(h,t,energy,k,u,s=0){
  const phase=t*(0.8+k*0.18)+k*2.1
  return h*(0.5+0.15*Math.sin(u*5+phase)+(0.14+energy*0.08)*Math.sin(u*11-phase*1.6+s*0.47)+s*0.014)
}

function puzzle(ctx,x,y,size,width,height,t,phase,energy){
  const step=size/3
  const tile=step*0.9
  const font=step*0.67
  ctx.save()
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.font='800 '+font+'px system-ui,sans-serif'
  halo(ctx,x,y,size*0.82,'#6044e0',0.27+0.22*energy)
  for(const [i,digit] of pattern.entries()){
    const col=i%3,row=Math.floor(i/3)
    const cx=x+(col-1)*step,cy=y+(row-1)*step
    const order=sequence.indexOf(i)
    const clue=order<0
    const color=ink[(col+row)%3]
    const fill=clue?1:clamp((phase-order*0.19)/0.26)
    const lift=Math.sin(fill*Math.PI)
    const wave=Math.sin(Math.PI*clamp((phase-1.08-(row+col)*0.095)/0.48))
    const travel=clue?0:clamp((phase-2.48-order*0.135)/1.68)
    ctx.save()
    ctx.translate(cx,cy-step*(wave*0.1+lift*0.14))
    const scale=1+wave*0.075
    ctx.scale(scale,scale)
    ctx.globalAlpha=1
    ctx.beginPath()
    ctx.roundRect(-tile/2,-tile/2,tile,tile,step*0.19)
    ctx.fillStyle='#11162f'
    ctx.fill()
    ctx.fillStyle=color
    ctx.globalAlpha=0.085+0.1*fill*(1-clamp(travel*6))+0.48*wave
    ctx.fill()
    ctx.globalAlpha=0.5+0.45*wave
    ctx.lineWidth=Math.max(1,step*0.04)
    ctx.strokeStyle=color
    ctx.stroke()
    ctx.globalAlpha=clamp(fill*2)*(1-clamp(travel*9))
    ctx.fillStyle=clue||wave>0.3?'#fff':color
    ctx.scale(1+lift*0.25,1+lift*0.25)
    ctx.fillText(digit,0,0)
    ctx.restore()
    if(travel<=0||travel>=1)continue
    // The five new digits leave their cells and ride the light trails behind the title.
    const u=(cx+(width-cx)*smooth(travel))/width
    const v=cy+(trailY(height,t,energy,(col+row)%3,u)-cy)*smooth(clamp(travel*4))
    const strength=clamp(travel*9)*clamp((1-travel)*7)
    const alpha=strength*(0.22+0.78*clamp((u-0.48)*4))
    halo(ctx,u*width,v,step*0.85,color,alpha*0.65)
    ctx.globalAlpha=alpha
    ctx.fillStyle='#ffffff'
    ctx.fillText(digit,u*width,v)
  }
  ctx.restore()
}

function halo(ctx,x,y,radius,tint,strength){
  const fill=ctx.createRadialGradient(x,y,0,x,y,radius)
  fill.addColorStop(0,tint)
  fill.addColorStop(1,tint+'00')
  ctx.globalAlpha=strength
  ctx.fillStyle=fill
  ctx.fillRect(x-radius,y-radius,2*radius,2*radius)
}

function ribbons(ctx,w,h,t,energy){
  ctx.save()
  ctx.globalCompositeOperation='lighter'
  const mid=h/2
  halo(ctx,h*0.52,mid,h*0.88,'#4848d3',0.46+energy*0.26)
  halo(ctx,w*0.79,mid,h*1.42,'#452390',0.36)
  for(let k=0;k<3;k++){
    const curve=(u,s)=>trailY(h,t,energy,k,u,s)
    const gradient=ctx.createLinearGradient(0,0,w,0)
    const color=ink[k]
    gradient.addColorStop(0,color+'44')
    gradient.addColorStop(0.35,color+'0d')
    gradient.addColorStop(0.69,color+'bd')
    gradient.addColorStop(1,color+'11')
    ctx.strokeStyle=gradient
    for(let s=-3;s<=3;s++){
      ctx.beginPath()
      for(let i=0;i<=100;i++)ctx.lineTo(i*w/100,curve(i/100,s))
      ctx.globalAlpha=s===0?0.8:0.22
      ctx.lineWidth=s===0?1.6:0.85
      ctx.stroke()
    }
    for(let n=0;n<9;n++){
      const u=(t*(0.09+k*0.02)+n/9+k*0.073)%1
      const x=w*u,y=curve(u,0)
      const strength=0.14+0.77*clamp((u-0.46)*6)
      halo(ctx,x,y,9,color,strength)
      ctx.globalAlpha=strength
      ctx.fillStyle='#fff'
      ctx.beginPath()
      ctx.arc(x,y,1.6,0,tau)
      ctx.fill()
    }
  }
  for(let i=0;i<62;i++){
    const x=w*((i*0.618+t*0.017)%1)
    const y=h*(0.5+0.46*Math.sin(14*i+t*0.29))
    ctx.globalAlpha=0.16+0.48*Math.sin(i+t*1.5)**2
    ctx.fillStyle=ink[i%4]
    ctx.fillRect(x,y,1.4,1.4)
  }
  ctx.restore()
}

export function menuScene(home,canvas,trigger){
  const ctx=canvas.getContext('2d')
  if(!ctx?.roundRect){trigger.hidden=true;return ()=>{}}
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  let frame,epoch,last=0,triggered=0,width,height,x,y,size
  function measure(){
    const rect=canvas.getBoundingClientRect(),area=trigger.getBoundingClientRect()
    width=rect.width
    height=rect.height
    const scale=Math.min(devicePixelRatio,2)
    canvas.width=Math.round(width*scale)
    canvas.height=Math.round(height*scale)
    ctx.setTransform(scale,0,0,scale,0,0)
    x=area.left+area.width/2-rect.left
    y=area.top+area.height/2-rect.top
    size=area.height*0.79
  }
  function draw(now){
    if(home.hidden||document.hidden)return
    const t=motion.matches?2:(now-epoch)/1000
    const phase=motion.matches?2:((now-triggered)/1000)%cycle
    const energy=Math.sin(Math.PI*clamp((phase-1.04)/1.8))
    ctx.clearRect(0,0,width,height)
    ribbons(ctx,width,height,t,energy)
    puzzle(ctx,x,y,size,width,height,t,phase,energy)
  }
  function tick(now){
    if(home.hidden||document.hidden||motion.matches)return
    if(now-last>=15.5){draw(now);last=now}
    frame=requestAnimationFrame(tick)
  }
  function reset(){
    cancelAnimationFrame(frame)
    if(home.hidden||document.hidden)return
    epoch=triggered=performance.now()
    measure()
    draw(epoch)
    if(!motion.matches)frame=requestAnimationFrame(tick)
  }
  function replay(){triggered=performance.now()}
  trigger.onclick=()=>{replay();sound('menu')}
  new MutationObserver(reset).observe(home,{attributes:true,attributeFilter:['hidden']})
  new ResizeObserver(()=>{if(!home.hidden){measure();draw(performance.now())}}).observe(canvas)
  document.addEventListener('visibilitychange',reset)
  motion.addEventListener('change',reset)
  reset()
  return replay
}
