import { playerAccount } from './player.js?v=native13'

const params=new URLSearchParams(location.hash.slice(1))
const challenge=params.get('challenge'),state=params.get('state'),key=params.get('key')
history.replaceState(null,'',location.pathname)
const encode=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
if(/^[a-f0-9]{64}$/.test(challenge)&&[state,key].every(s=>/^[\w-]{43}$/.test(s))){
  const native={
    challenge,manage:params.has('manage'),id:params.get('manage'),
    async complete(code,profile){
      const result=new URLSearchParams({code,state})
      if(profile){
        const raw=Uint8Array.from(atob(key.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
        const secret=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt'])
        const iv=crypto.getRandomValues(new Uint8Array(12))
        const data=new TextEncoder().encode(JSON.stringify({name:profile.name,picture:profile.picture}))
        const sealed=await crypto.subtle.encrypt({name:'AES-GCM',iv},secret,data)
        result.set('display',encode([...iv,...new Uint8Array(sealed)]))
      }
      location.assign('neonsudoku13://authorize?'+result)
    },
    deleted(){ location.assign('neonsudoku13://authorize?'+new URLSearchParams({state,deleted:'1'})) }
  }
  const empty=()=>({games:{},days:{},slot:null})
  const player=playerAccount({native,guest:empty,playing:()=>false,install:()=>{},repaint:()=>{},resume:()=>{},currentSnapshot:empty})
  document.getElementById('player-open').hidden=false
  document.getElementById('save-notice').textContent='Use your existing player or create one for free.'
  player.open()
}
