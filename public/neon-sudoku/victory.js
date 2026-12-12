import { sound } from './sound.js?v=motion1'

// Distances are in cell widths. The canvas projects the simulation onto the live board.
const colors=['#50f5ff','#68aaff','#b597ff','#ff83cc','#ffce70','#80ffd6']
const tau=Math.PI*2
const clamp=n=>Math.max(0,Math.min(1,n))
const random=(min,max)=>min+Math.random()*(max-min)
const step=1/120
const release=1.36
const waveTime=0.89

function createPieces(cells,origin,board){
  const pieces=cells.map((cell,i)=>{
    const rect=cell.getBoundingClientRect()
    const x=(rect.left+rect.width/2-board.left)*9/board.width
    const y=(rect.top+rect.height/2-board.top)*9/board.height
    const col=i%9,row=Math.floor(i/9)
    return {
      digit:cell.textContent,given:cell.classList.contains('given'),
      x,y,angle:0,spin:random(-6,6),
      vx:(col-4)*0.65+random(-3.8,3.8),vy:random(-11,-3),
      launch:release+(8-row)*0.048+random(0,0.14),
      size:random(0.85,1.28),color:colors[(row+col+Math.floor(random(0,4)))%colors.length],
      history:[],flying:false,
    }
  })
  const center=pieces[origin]
  const distance=p=>Math.hypot(center.x-p.x,center.y-p.y)
  const radius=Math.max(...pieces.map(distance))
  for(const p of pieces)p.arrival=distance(p)/radius*waveTime
  return {pieces,radius,x:center.x,y:center.y}
}

function sparks(particles,x,y,color,count,speed){
  for(let i=0;i<count;i++){
    const angle=random(0,tau)
    const v=random(1,speed)
    particles.push({x,y,color,vx:Math.cos(angle)*v,vy:Math.sin(angle)*v-1.5,
      age:0,life:random(0.22,0.58),size:random(0.025,0.065)})
  }
}

// A small restitution impulse lets airborne digits glance off one another and spin.
function collide(a,b){
  const dx=b.x-a.x,dy=b.y-a.y
  const gap=(a.size+b.size)*0.214
  const d2=dx*dx+dy*dy
  if(!d2||d2>=gap*gap)return
  const distance=Math.sqrt(d2),nx=dx/distance,ny=dy/distance
  const overlap=(gap-distance)/2
  a.x-=nx*overlap
  a.y-=ny*overlap
  b.x+=nx*overlap
  b.y+=ny*overlap
  const speed=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny
  if(speed<=0)return
  const impulse=speed*0.78
  a.vx-=impulse*nx
  a.vy-=impulse*ny
  b.vx+=impulse*nx
  b.vy+=impulse*ny
  const twist=((a.vx-b.vx)*ny-(a.vy-b.vy)*nx)*0.19
  a.spin+=twist
  b.spin+=twist
}

function simulate(scene,time,bounds){
  const {pieces,particles}=scene
  const gravity=Math.max(33,(bounds.bottom-bounds.top)*2.75)
  for(let i=0;i<pieces.length;i++){
    const p=pieces[i]
    if(time<p.launch)continue
    if(!p.flying){
      p.flying=true
      sparks(particles,p.x,p.y,p.color,5,5)
    }
    if(p.y>bounds.bottom+1.5)continue
    p.history.unshift([p.x,p.y])
    if(p.history.length>9)p.history.pop()
    p.vy+=gravity*step
    p.x+=p.vx*step
    p.y+=p.vy*step
    p.angle+=p.spin*step
    if(p.x<bounds.left+0.22||p.x>bounds.right-0.22){
      p.x=Math.max(bounds.left+0.22,Math.min(bounds.right-0.22,p.x))
      p.vx*=-0.71
      p.spin*=-0.83
    }
    if(p.y<bounds.top+0.24&&p.vy<0)p.vy*=-0.45
    for(let j=0;j<i;j++){
      const b=pieces[j]
      if(b.flying&&b.y<bounds.bottom+1.5)collide(p,b)
    }
  }
  for(const s of particles){
    s.age+=step
    s.x+=s.vx*step
    s.y+=s.vy*step
    s.vy+=step*12
  }
  scene.particles=particles.filter(s=>s.age<s.life)
}

function glow(ctx,x,y,radius,color,opacity){
  const halo=ctx.createRadialGradient(x,y,0,x,y,radius)
  halo.addColorStop(0,color)
  halo.addColorStop(1,color+'00')
  ctx.globalAlpha=opacity
  ctx.fillStyle=halo
  ctx.fillRect(x-radius,y-radius,radius*2,radius*2)
}

function wave(ctx,scene,t){
  const {x,y,radius}=scene
  const distance=t/waveTime*radius
  glow(ctx,x,y,1.7,'#71faff',0.68*clamp(1-t*2.4))
  for(const [offset,color,width] of [[0,'#68f7ff',0.039],[0.19,'#ffffff',0.014],[0.84,'#b88aff',0.025]]){
    const r=distance-offset
    if(r<=0)continue
    ctx.globalAlpha=0.88*clamp((waveTime+0.23-t)*4)
    ctx.strokeStyle=color
    ctx.lineWidth=width
    ctx.beginPath()
    ctx.arc(x,y,r,0,tau)
    ctx.stroke()
  }
}

function drawCell(ctx,p,t){
  const age=t-p.arrival
  const crest=Math.sin(Math.PI*clamp(age/0.31))
  const bounce=Math.sin(Math.PI*clamp((age-0.31)/0.18))
  const lift=crest-0.29*bounce
  const charge=clamp((t-1.14)/0.22)
  const squash=clamp(1-(p.launch-t)/0.105)
  const color=age<0.14?'#52f3ff':age<0.29?'#a596ff':'#fc86d8'
  ctx.save()
  ctx.translate(p.x,p.y-0.29*lift+0.09*squash)
  if(age>0&&age<0.6){
    const fade=clamp(1-age/0.6)
    glow(ctx,0,0,1.12,color,0.55*fade)
    const half=0.455+0.064*lift
    ctx.beginPath()
    ctx.roundRect(-half,-half,half*2,half*2,0.1)
    ctx.globalAlpha=0.68*fade
    ctx.fillStyle=color
    ctx.fill()
    ctx.globalAlpha=fade
    ctx.lineWidth=0.033
    ctx.strokeStyle='#edffff'
    ctx.stroke()
  }
  ctx.globalAlpha=1
  const scale=1+0.32*lift+0.07*charge
  ctx.scale((scale+0.15*squash)/100,(scale-0.25*squash)/100)
  ctx.fillStyle=age<0?(p.given?'#f4f6ff':'#50edfa'):age<0.32?'#ffffff':p.color
  ctx.fillText(p.digit,0,0)
  ctx.restore()
}

function drawFlying(ctx,p,t){
  const age=t-p.launch
  const scale=1+(p.size-1)*clamp(age*5)+0.36*Math.sin(Math.PI*clamp(age*3.8))
  // Short, velocity-dependent streaks preserve the motion of the individual numbers.
  ctx.strokeStyle=p.color
  for(let i=1;i<p.history.length;i+=2){
    ctx.globalAlpha=0.29*(1-i/10)
    ctx.lineWidth=0.14*(1-i/10)
    ctx.beginPath()
    ctx.moveTo(...p.history[i-1])
    ctx.lineTo(...p.history[Math.min(i+1,p.history.length-1)])
    ctx.stroke()
  }
  ctx.save()
  ctx.translate(p.x,p.y)
  ctx.rotate(p.angle)
  ctx.scale(scale,scale)
  glow(ctx,0,0,0.69,p.color,0.35)
  ctx.globalAlpha=1
  ctx.scale(0.01,0.01)
  ctx.lineWidth=8.5
  ctx.strokeStyle='#101325'
  ctx.strokeText(p.digit,0,0)
  ctx.fillStyle=p.color
  ctx.fillText(p.digit,0,0)
  ctx.restore()
}

function draw(ctx,scene,t,view){
  const {factor,left,top,width,height,unit}=view
  ctx.setTransform(1,0,0,1,0,0)
  ctx.clearRect(0,0,width,height)
  ctx.setTransform(factor,0,0,factor,left*factor,top*factor)
  ctx.scale(unit,unit)
  ctx.lineCap='round'
  // Glyphs are drawn at 1/100 scale to avoid rounding subpixel font sizes.
  ctx.font='750 52px system-ui, sans-serif'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  if(t<1.12)wave(ctx,scene,t)
  for(const p of scene.pieces){
    if(!p.flying)drawCell(ctx,p,t)
  }
  for(const p of scene.pieces){
    if(p.flying&&p.y<view.bounds.bottom+1)drawFlying(ctx,p,t)
  }
  for(const s of scene.particles){
    ctx.fillStyle=s.color
    ctx.globalAlpha=1-s.age/s.life
    ctx.fillRect(s.x,s.y,s.size,s.size*1.7)
  }
  ctx.globalAlpha=1
}

export function celebrate(board,origin,done){
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const layer=document.getElementById('victory')
  const canvas=layer.querySelector('canvas')
  const ctx=canvas.getContext('2d')
  if(motion.matches||document.hidden||!ctx||!ctx.roundRect||!CSS.supports('selector(:has(*))')){sound('solved');done();return}
  let frame,view,scene,start,simulated=0,ended=false
  const listeners=new AbortController()
  const options={signal:listeners.signal}
  function finish(){
    if(ended)return
    ended=true
    cancelAnimationFrame(frame)
    listeners.abort()
    layer.close()
    canvas.width=canvas.height=1
    stopSound?.()
    sound('solved')
    done()
  }
  function measure(){
    const rect=board.getBoundingClientRect()
    const width=layer.clientWidth,height=layer.clientHeight
    if(!rect.width||!width||!height)return finish()
    const factor=Math.min(devicePixelRatio,2,Math.sqrt(4000000/(width*height)))
    canvas.width=Math.round(width*factor)
    canvas.height=Math.round(height*factor)
    const unit=rect.width/9
    view={width:canvas.width,height:canvas.height,factor,unit,left:rect.left,top:rect.top,
      bounds:{left:-rect.left/unit,right:(width-rect.left)/unit,top:-rect.top/unit,bottom:(height-rect.top)/unit}}
  }
  function tick(now){
    if(ended)return
    start??=now
    const t=(now-start)/1000
    if(t>3.35)return finish()
    while(simulated+step<=t){
      simulated+=step
      simulate(scene,simulated,view.bounds)
    }
    if(t>2&&scene.pieces.every(p=>p.y>view.bounds.bottom+0.75))return finish()
    draw(ctx,scene,t,view)
    frame=requestAnimationFrame(tick)
  }
  board.scrollIntoView({block:'nearest',behavior:'instant'})
  const layout=board.getBoundingClientRect()
  if(!layout.width){done();return}
  scene={...createPieces([...board.children],origin,layout),particles:[]}
  sparks(scene.particles,scene.x,scene.y,'#9effff',40,10)
  layer.showModal()
  const stopSound=sound('victory')
  layer.addEventListener('click',finish,options)
  layer.addEventListener('cancel',event=>{event.preventDefault();finish()},options)
  window.addEventListener('resize',measure,options)
  window.addEventListener('scroll',measure,options)
  document.addEventListener('visibilitychange',finish,options)
  motion.addEventListener('change',finish,options)
  measure()
  tick(performance.now())
}
