// Original synthesized score and effects. No audio files or network requests.
const key='neon.sudoku.audio'
let music=false,effects=true,context,musicBus,effectsBus,interval
let nextBeat=0,beat=0
const pitches=[261.63,293.66,329.63,392,440,523.25,587.33,659.26,783.99]
const hz=midi=>440*2**((midi-69)/12)

function bus(){
  const node=context.createGain()
  node.connect(context.destination)
  return node
}

function fade(node){
  if(!node)return
  node.gain.setTargetAtTime(0,context.currentTime,0.012)
  setTimeout(()=>node.disconnect(),100)
}

function tone(out,at,freq,duration,volume,shape='sine',end=freq,attack=0.008){
  const wave=context.createOscillator(),amp=context.createGain()
  wave.type=shape
  wave.frequency.setValueAtTime(freq,at)
  if(end!==freq)wave.frequency.exponentialRampToValueAtTime(end,at+duration)
  amp.gain.setValueAtTime(0,at)
  amp.gain.linearRampToValueAtTime(volume,at+attack)
  amp.gain.exponentialRampToValueAtTime(0.0001,at+duration)
  wave.connect(amp).connect(out)
  wave.start(at)
  wave.stop(at+duration+0.01)
}

function bell(out,at,freq,volume,length){
  tone(out,at,freq,length,volume)
  tone(out,at,freq*2.006,length*0.48,volume*0.24)
  tone(out,at,freq*3,length*0.23,volume*0.09)
}

// Eight bars of bass, soft upper chord voices and a syncopated glass melody.
const score=[
  [41,57,60,64,67],[43,55,59,62,69],[40,55,59,62,67],[45,57,60,64,71],
  [41,53,57,60,64],[38,53,57,60,64],[43,55,60,62,69],[43,55,59,62,67],
]
function schedule(){
  const now=context.currentTime
  if(nextBeat<now)nextBeat=now+0.03
  while(nextBeat<now+0.22){
    const chord=score[Math.floor(beat/8)%score.length],part=beat%8
    if(part===0){
      tone(musicBus,nextBeat,hz(chord[0]),4.7,0.067,'sine',hz(chord[0]),0.24)
      for(const n of chord.slice(1))tone(musicBus,nextBeat,hz(n),5.6,0.022,'sine',hz(n),0.68)
    }
    const pattern=beat%16<8?[1,0,3,0,0,4,0,2]:[0,3,0,2,0,1,0,0]
    if(pattern[part]){
      const f=hz(chord[pattern[part]]+12)
      bell(musicBus,nextBeat,f,0.024,1.9)
      tone(musicBus,nextBeat+0.57,f,1.35,0.006)
    }
    beat=(beat+1)%64
    nextBeat+=0.38
  }
}

function updateMusic(){
  if(music&&!document.hidden&&context?.state==='running'){
    if(!musicBus){
      musicBus=bus()
      nextBeat=context.currentTime+0.04
      schedule()
      interval=setInterval(schedule,100)
    }
  }else{
    clearInterval(interval)
    fade(musicBus)
    musicBus=null
    beat-=beat%8
  }
}

function unlock(){
  if(document.hidden||(!music&&!effects))return
  try{
    if(!context){
      context=new AudioContext()
      context.onstatechange=updateMusic
      if(effects)effectsBus=bus()
    }
    if(context.state!=='running')context.resume().catch(()=>{})
    else updateMusic()
  }catch{ /* A browser without Web Audio can still play. */ }
}

export function sound(event,n=1){
  if(!effects||!effectsBus||document.hidden)return
  const at=context.currentTime+0.006
  const out=effectsBus
  const f=pitches[n-1]||pitches[0]
  const sequence=(notes,spacing,volume,duration)=>notes.forEach((freq,i)=>bell(out,at+i*spacing,freq,volume,duration))
  switch(event){
    case 'note':tone(out,at,f*1.5,0.09,0.038);break
    case 'erase':tone(out,at,370,0.12,0.047,'sine',185);break
    case 'mistake':tone(out,at,174,0.21,0.066,'triangle',112);break
    case 'level':case 'place':bell(out,at,f,0.072,0.28);break
    case 'start':sequence([392,523.25],0.08,0.064,0.48);break
    case 'menu':sequence([659.26,523.25,392],0.065,0.05,0.46);break
    case 'unit':sequence([392,523.25,659.26,784],0.076,0.07,0.55);break
    case 'digit':
      sequence([329.63,392,523.25,659.26,784,1046.5],0.098,0.067,0.57)
      bell(out,at+0.695,1318.51,0.062,0.95)
      tone(out,at+0.695,261.63,0.75,0.092)
      break
    case 'victory':{
      const wave=context.createGain()
      wave.connect(out)
      tone(wave,at,104.65,0.8,0.12,'sine',261.63)
      pitches.forEach((pitch,i)=>bell(wave,at+0.106*i,pitch,0.094,0.8))
      ;[1046.5,1318.51,1568].forEach((pitch,i)=>bell(wave,at+0.95+0.065*i,pitch,0.06,0.9))
      tone(wave,at+1.34,196,0.48,0.145,'sine',48)
      for(let i=0;i<17;i++){
        const pitch=pitches[(i*5)%9]*(i<7?2:1)
        tone(wave,at+1.36+0.071*i,pitch,0.28,0.043,'sine',pitch*0.45)
      }
      return ()=>fade(wave)
    }
    case 'solved':
      tone(out,at,130.81,1.45,0.105)
      sequence([392,523.25,659.26,1046.5],0.052,0.08,1.35)
      break
  }
}

export function setUpSound(toggle){
  const panel=document.getElementById('audio-options')
  const musicInput=document.getElementById('music-on'),effectsInput=document.getElementById('effects-on')
  try{
    const saved=JSON.parse(localStorage.getItem(key))
    music=saved?.music===true
    effects=saved?.effects!==false
  }catch{ /* Use defaults if storage is blocked. */ }
  const refresh=()=>{
    musicInput.checked=music
    effectsInput.checked=effects
    toggle.classList.toggle('muted',!music&&!effects)
    toggle.title='Music '+(music?'on':'off')+' · Sound effects '+(effects?'on':'off')
  }
  refresh()
  const display=open=>{
    panel.hidden=!open
    toggle.setAttribute('aria-expanded',String(open))
  }
  toggle.onclick=()=>display(panel.hidden)
  document.addEventListener('click',e=>{if(!toggle.parentElement.contains(e.target))display(false)})
  document.addEventListener('focusin',e=>{if(!toggle.parentElement.contains(e.target))display(false)})
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!panel.hidden){display(false);toggle.focus()}
  })
  for(const event of ['pointerdown','keydown','click'])document.addEventListener(event,unlock,{capture:true})
  panel.onchange=()=>{
    const wasEnabled=effects
    music=musicInput.checked
    effects=effectsInput.checked
    refresh()
    try{localStorage.setItem(key,JSON.stringify({music,effects}))}catch{ /* Tab only. */ }
    unlock()
    if(effects!==wasEnabled){
      if(!effects){fade(effectsBus);effectsBus=null}
      else if(context){
        effectsBus??=bus()
        sound('start')
      }
    }
    updateMusic()
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      fade(effectsBus)
      effectsBus=null
    }else if(context&&effects)effectsBus=bus()
    updateMusic()
  })
}
