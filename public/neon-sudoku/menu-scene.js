import { sound } from './sound.js?v=motion1'

const tau=Math.PI*2
const clamp=n=>Math.max(0,Math.min(1,n))
const smooth=t=>t*t*(3-2*t)
const ink=['#5ce6ff','#ab92ff','#ff89cc','#fff2a0']
const faces=[
  [[0,0,1],[1,0,0],[0,1,0],'#39dafe','#136ab9'],
  [[0,0,-1],[-1,0,0],[0,1,0],'#5dfad9','#158da4'],
  [[1,0,0],[0,0,-1],[0,1,0],'#ba8dff','#6033cb'],
  [[-1,0,0],[0,0,1],[0,1,0],'#6cb2ff','#3456cc'],
  [[0,-1,0],[1,0,0],[0,0,1],'#ff9ddf','#bb428c'],
  [[0,1,0],[1,0,0],[0,0,-1],'#ffcc80','#e16c69'],
]

function rotate([x,y,z],yaw,pitch){
  const c=Math.cos(yaw),s=Math.sin(yaw),depth=z*c-x*s
  return [x*c+z*s,y*Math.cos(pitch)-depth*Math.sin(pitch),y*Math.sin(pitch)+depth*Math.cos(pitch)]
}

function cube(ctx,x,y,r,t,kick){
  const intro=1-clamp(t/1.06)
  const yaw=-0.62+Math.sin(t*0.81)*0.24-2.4*intro**3+kick*tau
  const pitch=-0.42+Math.cos(t*0.94)*0.09+Math.sin(kick*tau)*0.3
  const layer=Math.floor(t/2.65)%3-1
  const turn=Math.sin(Math.PI*smooth(clamp((t%2.65-0.75)/1.5)))**2
  const queue=[]
  for(let j=-1;j<=1;j++){
    const angle=yaw+(j===layer?turn*(j===0?-1:1)*Math.PI/2:0)
    const basis=faces.map(([normal,u,v,light,dark])=>({
      normal,light,dark,axis:rotate(normal,angle,pitch),u:rotate(u,angle,pitch),v:rotate(v,angle,pitch),
    })).filter(face=>face.axis[2]>0.025)
    for(let i=-1;i<=1;i++)for(let k=-1;k<=1;k++){
      const pos=rotate([i,j*(1+turn*0.09),k],angle,pitch)
      for(const face of basis){
        const {axis,normal}=face
        const outside=i*normal[0]+j*normal[1]+k*normal[2]===1
        if(!outside&&!turn)continue
        const [cx,cy,cz]=pos.map((n,a)=>n+0.495*axis[a])
        const n=normal[1]?3*(k+1)+i+2:3*(j+1)+(normal[0]?1-k:1+i)+1
        queue.push({face,cx,cy,cz,digit:outside?n:0})
      }
    }
  }
  ctx.save()
  ctx.translate(x,y+Math.sin(t*2)*r*0.09)
  ctx.rotate(0.045*Math.sin(t*1.2))
  const unit=r*(1-0.6*intro**3+Math.sin(kick*Math.PI)*0.08)
  ctx.scale(unit,unit)
  ctx.font='800 55px system-ui,sans-serif'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  for(const {face,cx,cy,digit} of queue.sort((a,b)=>a.cz-b.cz)){
    const {u,v,light,dark}=face
    ctx.save()
    ctx.transform(u[0]/100,u[1]/100,v[0]/100,v[1]/100,cx,cy)
    ctx.fillStyle='#100f2e'
    ctx.fillRect(-50,-50,100,100)
    if(digit){
      const fill=ctx.createLinearGradient(-36,-46,30,62)
      fill.addColorStop(0,light)
      fill.addColorStop(1,dark)
      ctx.fillStyle=fill
      ctx.beginPath()
      ctx.roundRect(-45,-45,90,90,12)
      ctx.fill()
      ctx.strokeStyle='#ffffff88'
      ctx.lineWidth=2.2
      ctx.stroke()
      ctx.fillStyle='#0c1238'
      ctx.fillText(String(digit),0,1)
    }
    ctx.restore()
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
    const phase=t*(0.8+k*0.18)+k*2.1
    const curve=(u,s)=>mid+h*(0.15*Math.sin(u*5+phase)+
      (0.14+energy*0.08)*Math.sin(u*11-phase*1.6+s*0.47)+s*0.014)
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
  let frame,epoch,last=0,kicked=-2000,width,height,x,y,size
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
    size=area.height/5.2
  }
  function draw(now){
    if(home.hidden||document.hidden)return
    const t=motion.matches?1.3:(now-epoch)/1000
    const kick=motion.matches?1:smooth(clamp((now-kicked)/840))
    ctx.clearRect(0,0,width,height)
    ribbons(ctx,width,height,t,Math.sin(kick*Math.PI))
    cube(ctx,x,y,size,t,kick)
  }
  function tick(now){
    if(home.hidden||document.hidden||motion.matches)return
    if(now-last>=15.5){draw(now);last=now}
    frame=requestAnimationFrame(tick)
  }
  function reset(){
    cancelAnimationFrame(frame)
    if(home.hidden||document.hidden)return
    epoch=performance.now()
    measure()
    draw(epoch)
    if(!motion.matches)frame=requestAnimationFrame(tick)
  }
  function spin(){kicked=performance.now()}
  trigger.onclick=()=>{spin();sound('menu')}
  new MutationObserver(reset).observe(home,{attributes:true,attributeFilter:['hidden']})
  new ResizeObserver(()=>{if(!home.hidden){measure();draw(performance.now())}}).observe(canvas)
  document.addEventListener('visibilitychange',reset)
  motion.addEventListener('change',reset)
  reset()
  return spin
}
