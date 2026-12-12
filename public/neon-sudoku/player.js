import { mergeDays } from './daily.js?v=accounts2'

const endpoint = 'https://sudoku-auth.coding-around.com/account'
const by = id => document.getElementById(id)
const playerMarker = 'neon.player.active'
const cacheKey = id => 'neon.player.pending.' + id
const tabChannel = 'BroadcastChannel' in window ? new BroadcastChannel('neon.player') : null
const readLocal = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
function store(k, value) {
  try {
    if (value == null) localStorage.removeItem(k)
    else localStorage.setItem(k, JSON.stringify(value))
    return true
  } catch { return false }
}

const errors = {
  invalid:'Check the details and try again.',
  recovery:'Check the recovery key. It may have been replaced or used already.',
  verification:'That passkey could not be verified for this player. Try the correct passkey or recover your account.',
  expired:'The request expired. Start again to get a new prompt.',
  reload:'This browser already has an account session. Reload to continue.',
  limit:'This account already has eight passkeys.',
  conflict:'Your account changed on another device. Refresh before trying again.',
  'signed-out':'Your session ended. Sign in again to sync.',
  verify:'Confirm your identity first.',
  unsupported:'Passkeys require a compatible browser and a device screen lock. You can still play as a guest.',
  unavailable:'Account service unavailable. Please try again when connected.',
}
async function api(payload, keepalive=false) {
  const response=await fetch(endpoint,{
    method:'POST',credentials:'include',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
    headers:{'content-type':'application/json','x-neon-player':'1'},
    body:JSON.stringify(payload),keepalive,signal:AbortSignal.timeout(15000),
  })
  if (!response.ok) {
    const result=await response.json().catch(()=>({}))
    throw new Error(result.error || 'unavailable')
  }
  return response.json()
}

// JSON helpers for browsers that predate PublicKeyCredential.toJSON().
function bytes(value) {
  return Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
}
function encoded(value) {
  return value && btoa(String.fromCharCode(...new Uint8Array(value))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
function optionsFor(raw,create) {
  const parse=create?'parseCreationOptionsFromJSON':'parseRequestOptionsFromJSON'
  if (PublicKeyCredential[parse]) return PublicKeyCredential[parse](raw)
  const opts={...raw,challenge:bytes(raw.challenge)}
  if (create) opts.user={...raw.user,id:bytes(raw.user.id)}
  for (const k of ['allowCredentials','excludeCredentials']) {
    if (raw[k]) opts[k]=raw[k].map(v=>({...v,id:bytes(v.id)}))
  }
  return opts
}
function serialize(key) {
  if (key.toJSON) return key.toJSON()
  const data=key.response
  const response={clientDataJSON:encoded(data.clientDataJSON)}
  if(data.attestationObject) {
    response.attestationObject=encoded(data.attestationObject)
    response.transports=data.getTransports?.() || []
  } else {
    response.authenticatorData=encoded(data.authenticatorData)
    response.signature=encoded(data.signature)
    if(data.userHandle)response.userHandle=encoded(data.userHandle)
  }
  return {id:key.id,rawId:encoded(key.rawId),type:key.type,clientExtensionResults:key.getClientExtensionResults(),response}
}

function el(name,txt,css) {
  const element=document.createElement(name)
  element.textContent=txt
  if(css)element.className=css
  return element
}
function action(title,fn,css) {
  const b=el('button',title,css)
  if(b.classList.contains('passkey'))b.prepend(by('passkey-icon').content.cloneNode(true))
  b.type='button'
  b.onclick=fn
  return b
}

export function playerAccount({install,guest,repaint,playing,pause,resume,currentSnapshot}) {
  const modal=by('account'), options=by('account-options'), error=by('account-feedback')
  let user=null, days={}, pending=null, remote=null, saving=null, timer, reading=false
  let busy=false, mustSaveKey=false, revision=0, lastCheck=0, expired=false
  const supported=!!(window.isSecureContext && window.PublicKeyCredential && navigator.credentials)
  const active=()=>Boolean(user)
  const status=()=>expired?'Sign in again':remote?'Review saves':pending?'Sync pending':'Saved'
  function notice(text=''){
    by('save-notice').textContent=text
    by('save-notice').hidden=!text
  }
  function render(){
    by('player-name').textContent=user?'My account':'Sign in'
    by('player-open').classList.toggle('linked-player',active())
    repaint()
  }
  function screen(title,description,...nodes){
    by('account-title').textContent=title
    by('account-description').textContent=description
    error.textContent=''
    options.replaceChildren(...nodes)
    if(!modal.open)modal.showModal()
    if(!busy) options.querySelector('input,button')?.focus({preventScroll:true})
    modal.scrollTop=0
  }
  function working(on){
    busy=on
    options.inert=on
    by('account-close').disabled=on||mustSaveKey
    modal.setAttribute('aria-busy',String(on))
  }
  async function task(fn){
    if(busy)return
    working(true)
    error.textContent='Connecting…'
    try{await fn()}
    catch(e){
      const cancelled=['NotAllowedError','AbortError'].includes(e.name)
      error.textContent=cancelled?'No passkey was used. Try again or select another device.':
        e.name==='InvalidStateError'?'A passkey is already registered here. Try signing in.':
        errors[e.message]||errors.unavailable
    }finally{working(false)}
  }

  function flushSoon(ms=600){
    clearTimeout(timer)
    if(user && pending && !remote)timer=setTimeout(()=>flush(),ms)
  }
  function queue(snapshot){
    if(!user)return
    pending={...snapshot,days:{...days}}
    if(!store(cacheKey(user.id),{revision,progress:pending}))notice('Device storage unavailable. Stay online until your changes sync.')
    render()
    flushSoon()
  }
  function flush(background=false){
    if(saving)return saving
    if(!user||!pending||remote)return Promise.resolve()
    const value=pending,id=user.id
    saving=(async()=>{
      let written=false
      try{
        const result=await api({op:'save',id,revision,progress:value},background)
        if(user?.id!==id)return
        revision=result.revision
        written=true
        if(pending===value){
          pending=null
          store(cacheKey(id),null)
        }else store(cacheKey(id),{revision,progress:pending})
        notice()
      }catch(e){
        if(user?.id!==id)return
        if(e.message==='conflict'){
          try {
            const copy=await api({op:'read',id})
            if(copy.id===user?.id)remote=copy
          }catch{ /* keep local changes */ }
          notice(remote?'Another save exists. Open My account to choose a copy.':'Sync pending. Try again when connected.')
        } else if(e.message==='signed-out'){
          expired=true
          notice('Session ended. Sign in again through My account to sync.')
        } else notice('Cloud save pending. Reconnect to finish syncing.')
      }finally{
        saving=null
        if(user?.id===id){
          render()
          if(written && pending)flushSoon(0)
        }
      }
    })()
    return saving
  }

  function apply(data){
    expired=false
    user={id:data.id,name:data.name,passkeys:data.passkeys}
    revision=data.revision
    days=mergeDays({},data.progress.days)
    pending=null
    remote=null
    install(data.progress)
    store(playerMarker,data.id)
    lastCheck=Date.now()
    render()
    notice()
  }
  function leave(){
    expired=false
    clearTimeout(timer)
    user=null
    pending=remote=null
    days={}
    mustSaveKey=false
    install(guest())
    store(playerMarker,null)
    if(modal.open)modal.close()
    render()
    notice()
  }
  function enter(data){
    const local=readLocal(cacheKey(data.id))
    apply(data)
    if(local?.progress){
      days=mergeDays(days,local.progress.days)
      if(local.revision!==revision){
        remote=data
        notice('Another save exists. Choose a copy in My account.')
      }
      install(local.progress)
      queue(local.progress)
    }
  }
  async function refresh(initial=false){
    if(reading||busy||playing()||modal.open||by('journal').open||by('menu').open||(document.hidden&&!initial))return
    if(pending) {await flush();return}
    if(!user&&!readLocal(playerMarker))return
    reading=true
    const id=user?.id
    try{
      const data=await api({op:'read'})
      if(user?.id!==id||busy||playing()||pending||modal.open||by('journal').open||by('menu').open)return
      lastCheck=Date.now()
      if(data.id!==id)enter(data)
      else if(data.revision!==revision)apply(data)
      else {user.passkeys=data.passkeys;notice()}
    }catch(e){
      if(!playing()&&!busy&&!pending&&e.message==='signed-out'){
        leave()
        notice('Your session ended. Sign in again to resume.')
      }else if(!user)notice('Offline. You can play as a guest until you reconnect.')
    }finally{reading=false}
  }
  function copySummary(s){
    const boards=Object.values(s.games||{}).map(b=>{
      const moves=b.cells.filter((v,i)=>v&&!b.puzzle[i]).length
      return b.label+' · '+moves+' entries · '+Math.floor(b.elapsed/60)+':'+String(b.elapsed%60).padStart(2,'0')
    })
    return boards.length?boards.join('\n'):'No unfinished puzzles'
  }
  function conflicts(){
    if(!remote)return open()
    screen('Choose your save','Another device changed your progress. Choose which set of boards to keep. Daily results will merge.',
      el('strong','This browser'),el('p',copySummary(pending),'board-list'),
      el('strong','Cloud copy'),el('p',copySummary(remote.progress),'board-list'),
      action('Use this browser',()=>resolve(true),'primary'),
      action('Use cloud copy',()=>resolve(false)),action('Decide later',()=>modal.close(),'subtle'))
  }
  function resolve(local){
    const chosen=local?pending:remote.progress
    const backup=local?remote.progress:pending
    if(!store('neon.player.backup.'+user.id,backup)){
      error.textContent='Enable browser storage to keep a backup before choosing.'
      return
    }
    days=mergeDays(days,remote.progress.days)
    revision=remote.revision
    remote=null
    install(chosen)
    queue(chosen)
    open()
    flush().then(()=>{if(modal.open)open()})
  }

  async function ceremony(action,code){
    if(!supported)throw new Error('unsupported')
    const info=await api({op:'begin',action,code,id:user?.id})
    error.textContent='Follow your device’s passkey prompt.'
    const method=info.registration?'create':'get'
    const key=await navigator.credentials[method]({publicKey:optionsFor(info.options,info.registration)})
    if(!key)throw new DOMException('Cancelled','NotAllowedError')
    return api({op:'finish',action,credential:serialize(key)})
  }
  function showBackup(code){
    mustSaveKey=true
    const display=el('code',code.match(/.{6}/g).join('-'),'backup-code')
    const copy=action('Copy recovery key',async()=>{
      try{await navigator.clipboard.writeText(display.textContent);copy.textContent='Copied'}
      catch{error.textContent='Select the key and copy it manually.'}
    })
    screen('Keep your recovery key','Save this one-use key somewhere safe, separate from this device. Anyone with it can replace your passkeys. We can’t retrieve it for you.',
      display,copy,action('I’ve saved my key',()=>{
        mustSaveKey=false
        working(false)
        if(remote)conflicts()
        else if(user && revision===0 && hasGuest())importOffer()
        else open()
      },'primary'))
  }
  const hasGuest=()=>{
    const g=guest()
    return !!(Object.keys(g.games).length||Object.keys(g.days).length)
  }
  function importOffer(){
    const g=guest()
    screen('Bring your guest progress?','Copy this browser’s guest puzzles and calendar into your account. The guest copy and any Daily Sync code stay separate.',
      el('p',copySummary(g),'board-list'),
      action('Copy guest progress',()=>task(async()=>{
        await flush()
        if(pending||remote){open();return}
        const now=await api({op:'read',id:user.id})
        if(now.revision!==revision){apply(now);open();error.textContent='The account was updated. Review your saves first.';return}
        const source=guest()
        days=mergeDays(days,source.days)
        if(Object.keys(now.progress.games).length && Object.keys(source.games).length){
          pending={...source,days}
          remote=now
          conflicts()
          return
        }
        const value=Object.keys(source.games).length?source:now.progress
        install(value)
        queue(value)
        await flush()
        open()
      }),'primary'),action('Keep separate',open,'subtle'))
  }
  function sign(actionName,code){
    task(async()=>{
      if(user && !expired){
        await flush()
        if((pending||remote)&&!['erase','login'].includes(actionName)){
          open()
          error.textContent='Resolve pending saves before managing passkeys.'
          return
        }
      }
      let account
      try{account=await ceremony(actionName,code)}
      catch(e){
        if(actionName!=='add'||e.message!=='verify')throw e
        await ceremony('confirm')
        account=await ceremony('add')
      }
      if(actionName==='erase'){
        store(cacheKey(user.id),null)
        store('neon.player.backup.'+user.id,null)
        leave()
        tabChannel?.postMessage('logout')
        notice('Account deleted. Guest saves are unchanged.')
        return
      }
      enter(account)
      tabChannel?.postMessage('changed')
      if(account.code)showBackup(account.code)
      else if(remote)conflicts()
      else if(actionName==='login')modal.close()
      else {open();error.textContent=actionName==='add'?'Passkey added.':'Other sessions signed out.'}
    })
  }
  function recover(){
    const input=el('input','')
    input.type='password'
    input.autocomplete='off'
    input.placeholder='Paste recovery key'
    input.setAttribute('aria-label','Recovery key')
    input.maxLength=80
    const next=action('Set a replacement passkey',()=>{
      const code=input.value.toLowerCase().replace(/[-\s]/g,'')
      if(!/^[0-9a-f]{48}$/.test(code)){error.textContent=errors.recovery;return}
      input.value=''
      sign('recover',code)
    },'primary')
    screen('Recover your account','Enter the recovery key you saved when you joined. Replacing your passkey signs out other devices and retires all previous keys.',input,next,action('Back to sign in',open,'subtle'))
    input.focus()
  }
  function signOut(){
    task(async()=>{
      await flush()
      if(pending&&!confirm('Unsynced changes will be lost on sign-out. Continue?')){open();return}
      await api({op:'logout'})
      store(cacheKey(user.id),null)
      store('neon.player.backup.'+user.id,null)
      leave()
      tabChannel?.postMessage('logout')
    })
  }
  function manage(){
    const restore=readLocal('neon.player.backup.'+user.id)
    const nodes=[
      action('Add a passkey',()=>sign('add')),
      action('Replace recovery key',()=>{if(confirm('Replace your current recovery key? You’ll need to save the new one.'))sign('rotate')}),
      action('Sign out other devices',()=>sign('revoke')),
      action('Export progress',()=>{
        const a=el('a','')
        a.href=URL.createObjectURL(new Blob([JSON.stringify({games:snapshotGames(),days},null,2)],{type:'application/json'}))
        a.download='sudoku-progress.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
      }),
      action('Delete account',()=>screen('Delete account?','This permanently deletes this player’s cloud progress and passkeys from our service. Guest saves and separate Daily Sync profiles remain.',
        action('Verify and delete account',()=>sign('erase'),'danger'),action('Cancel',open))),
      action('Back',open,'subtle'),
    ]
    if(restore)nodes.unshift(action('Review previous backup',()=>task(async()=>{
      await flush()
      if(pending){open();return}
      const data=await api({op:'read',id:user.id})
      if(data.id!==user.id)throw new Error('signed-out')
      pending=restore
      remote=data
      conflicts()
    })))
    screen('Account settings',user.name+' · '+user.passkeys+(user.passkeys===1?' passkey':' passkeys'),...nodes)
  }
  function createAccount(){
    screen('Create an account','Save a passkey on your device to sync your games. No email or password needed.',
      action('Create passkey',()=>sign('signup'),'primary'),
      action('Already have an account? Sign in',open,'subtle'))
  }
  function signInHelp(){
    screen('Trouble signing in?','If your passkey is on your phone, choose another device in the sign-in prompt and scan the QR code with your phone.',
      action('Try again',()=>sign('login'),'primary'),
      action('Use a recovery key',recover),
      action('Back to sign in',open,'subtle'))
  }
  function open(){
    if(playing())pause()
    if(mustSaveKey)return
    if(user&&expired){
      screen('Sign in again','Use the same passkey to save your pending changes.',action('Sign in with a passkey',()=>sign('login'),'primary'),action('Sign out',signOut,'subtle'))
      return
    }
    if(!user){
      if(!supported){
        screen('Passkeys unavailable',errors.unsupported,action('Continue playing',()=>modal.close(),'primary'))
        return
      }
      const signup=el('div','New here? ','join-line')
      signup.append(action('Create free account',createAccount,'subtle'))
      screen('Sign in','Pick up where you left off in another browser.',
        action('Continue with a passkey',()=>sign('login'),'primary passkey'),
        action('Trouble signing in?',signInHelp,'subtle'),signup)
      return
    }
    if(remote)return conflicts()
    const choices=[action('Continue playing',()=>modal.close(),'primary'),
      action('Sync now',()=>task(async()=>{
        await flush()
        if(pending){open();error.textContent='Save pending. Try again when online.';return}
        apply(await api({op:'read',id:user.id}));open()
        error.textContent='Up to date.'
      }))]
    if(hasGuest())choices.push(action('Import guest progress',importOffer))
    choices.push(action('Account settings',manage),action('Sign out',signOut,'subtle'))
    screen(user.name,status()+' · Your regular, daily and shared puzzles sync automatically on the web.',...choices)
  }
  function snapshotGames(){return pending?.games || currentSnapshot().games}
  by('account-close').onclick=()=>modal.close()
  modal.oncancel=e=>{if(busy||mustSaveKey)e.preventDefault()}
  modal.onclose=()=>{
    if(!modal.open){
      options.replaceChildren()
      resume()
    }
  }
  by('player-open').onclick=open
  window.addEventListener('online',()=>{if(pending)flush();else refresh()})
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
  window.addEventListener('pageshow',e=>{if(e.persisted)refresh()})
  tabChannel?.addEventListener('message',event=>{
    if(event.data==='logout'&&user){store(cacheKey(user.id),null);leave()}
    else if(event.data==='changed'&&!playing())refresh()
  })
  setInterval(()=>{if(!document.hidden && !playing() && user && Date.now()-lastCheck>60000)refresh()},60000)
  return {
    active,days:()=>user?days:null,status,queue,flush,open,
    complete:(d,n)=>{days=mergeDays(days,{[d]:Math.max(1,n)})},
    async start(){
      if(readLocal(playerMarker)){
        by('home').inert=true
        notice('Checking saved games…')
        await refresh(true)
        by('home').inert=false
      }
      by('player-open').disabled=false
    }
  }
}
