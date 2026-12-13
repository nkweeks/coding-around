import { mergeDays } from './daily.js?v=accounts2'
import { matchingProgress } from './saves.js?v=saves1'

const endpoint = 'https://sudoku-auth.coding-around.com/account'
const by = id => document.getElementById(id)
const playerMarker = 'neon.player.active'
const profileKey = 'neon.player.googleDisplay'
const cacheKey = id => 'neon.player.pending.' + id
const connecting=location.pathname.replace(/(\.html|\/)$/,'').endsWith('/connect')
const tabChannel = !connecting&&'BroadcastChannel' in window ? new BroadcastChannel('neon.player') : null
const storage=()=>connecting?sessionStorage:localStorage
const readLocal = k => { try { return JSON.parse(storage().getItem(k)) } catch { return null } }
function store(k, value) {
  try {
    if (value == null) storage().removeItem(k)
    else storage().setItem(k, JSON.stringify(value))
    return true
  } catch { return false }
}

const errors = {
  'google-verification':'Google couldn’t verify this sign-in. Please try again.',
  'google-mismatch':'Choose the Google account linked to this player.',
  'google-linked':'That Google account already has a player. Your saves are still separate.',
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
let googleSDK
function loadGoogle(){
  if(window.google?.accounts?.id)return Promise.resolve(window.google.accounts.id)
  if(!googleSDK)googleSDK=new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.src='https://accounts.google.com/gsi/client'
    script.async=true
    const timeout=setTimeout(()=>script.onerror(),12000)
    script.onload=()=>{clearTimeout(timeout);resolve(window.google?.accounts?.id)}
    script.onerror=()=>{
      clearTimeout(timeout)
      script.remove()
      googleSDK=null
      reject(new Error('unavailable'))
    }
    document.head.append(script)
  })
  return googleSDK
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
// Private display hints only. Authentication and account selection happen on the server.
function displayFields(value){
  const clean=typeof value?.name==='string'?value.name.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu,'').trim():''
  const name=Array.from(clean).slice(0,120).join('')
  let picture=''
  try{
    const url=new URL(value?.picture)
    if(/^https:\/\/lh[3-6]\.googleusercontent\.com$/.test(url.origin)&&
       !url.username&&!url.password&&url.href.length<=2048)picture=url.href
  }catch{ /* A Google account can have no picture. */ }
  return {name,picture}
}
function googleDisplay(id,credential){
  let fields
  try{fields=JSON.parse(new TextDecoder().decode(bytes(credential.split('.')[1])))}
  catch{ /* Missing optional profile fields must never prevent sign-in. */ }
  return {id,...displayFields(fields),expires:Date.now()+30*86400000}
}
function avatar(profile){
  const letters=profile.name.split(/\s+/u).slice(0,2).map(part=>Array.from(part)[0]).join('')
  const badge=el('span',letters.toUpperCase()||'G','player-avatar')
  badge.setAttribute('aria-hidden','true')
  if(profile.picture){
    const image=document.createElement('img')
    image.alt=''
    image.referrerPolicy='no-referrer'
    image.onerror=()=>image.remove()
    image.src=profile.picture
    badge.append(image)
  }
  return badge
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

export function playerAccount({install,guest,repaint,playing,pause,resume,currentSnapshot,alignTimers,native}) {
  const modal=by('account'), options=by('account-options'), error=by('account-feedback')
  let user=null, days={}, pending=null, remote=null, saving=null, timer, reading=false
  let busy=false, mustSaveKey=false, revision=0, lastCheck=0, expired=false
  let stopGoogle=()=>{}
  let profile=null, renderedProfile=null
  const displayName=()=>profile?.name||(user.google?'My account':user.name)
  function restoreProfile(data){
    const saved=readLocal(profileKey)??profile
    if(data.google&&saved?.id===data.id&&saved.expires>Date.now()){
      if(profile?.id===saved.id&&profile.expires===saved.expires)return
      profile={id:data.id,expires:saved.expires,...displayFields(saved)}
    }else{
      profile=null
      store(profileKey,null)
    }
  }
  const supported=!!(window.isSecureContext && window.PublicKeyCredential && navigator.credentials)
  const active=()=>Boolean(user)
  const reviewing=()=>!!remote
  const status=()=>expired?'Sign in again':remote?'Review saves':pending?'Sync pending':'Saved'
  function notice(text=''){
    by('save-notice').textContent=text
    by('save-notice').hidden=!text
  }
  function render(){
    const button=by('player-open')
    by('player-name').textContent=remote?'Review saves':profile?.name||(user?'My account':'Sign in')
    button.classList.toggle('linked-player',active())
    button.classList.toggle('needs-review',reviewing())
    by('sync').classList.toggle('needs-review',reviewing())
    button.title=remote?'Sync paused. Compare unfinished puzzles.':profile?.name?'My account · '+profile.name:''
    if(profile!==renderedProfile){
      renderedProfile=profile
      button.querySelector('.player-avatar')?.remove()
      const mark=modal.querySelector('.account-mark')
      mark.querySelector('.player-avatar')?.remove()
      if(profile){
        button.prepend(avatar(profile))
        mark.append(avatar(profile))
      }
    }
    repaint()
  }
  function screen(title,description,...nodes){
    stopGoogle()
    modal.classList.toggle('save-review',nodes.some(node=>node.classList.contains('save-choice')))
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
  function cachePending(){
    if(!store(cacheKey(user.id),{version:2,review:!!remote,revision,progress:pending})){
      notice('Device storage unavailable. Stay online until your changes sync.')
    }
  }
  function queue(snapshot){
    if(!user)return
    pending={...snapshot,days:{...days}}
    cachePending()
    render()
    flushSoon()
  }
  function reconcile(local,copy){
    const match=matchingProgress(local,copy.progress)
    if(!match)return false
    revision=copy.revision
    days=match.progress.days
    alignTimers(match.progress)
    if(match.needsSave)queue(match.progress)
    else{
      pending=null
      store(cacheKey(user.id),null)
      render()
    }
    return true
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
        }else cachePending()
        notice()
      }catch(e){
        if(user?.id!==id)return
        if(e.message==='conflict'){
          try {
            const copy=await api({op:'read',id})
            if(copy.id!==user?.id)return
            notice()
            if(!reconcile(pending,copy))remote=copy
          }catch{notice('Sync pending. Try again when connected.')}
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
    user={id:data.id,name:data.name,passkeys:data.passkeys,google:data.google,recovery:data.recovery}
    restoreProfile(data)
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
    profile=null
    store(profileKey,null)
    pending=remote=null
    days={}
    mustSaveKey=false
    install(guest())
    store(playerMarker,null)
    by('account-title').textContent='My account'
    by('account-description').textContent=''
    if(modal.open)modal.close()
    render()
    notice()
  }
  function enter(data){
    const local=readLocal(cacheKey(data.id))
    apply(data)
    if(local?.progress){
      install(local.progress)
      if(reconcile(local.progress,data))return
      days=mergeDays(days,local.progress.days)
      // Old clients sometimes recorded the cloud revision before the player made a choice.
      const uncertain=local.version!==2&&revision>0&&Object.keys(data.progress.games).length>0
      if(uncertain||local.review||local.revision!==revision){
        remote=data
        // A reload must not treat the newer cloud revision as a decision to overwrite it.
        revision=local.revision
      }
      queue(local.progress)
    }
  }
  async function refresh(initial=false){
    if(reading||busy||playing()||modal.open||by('journal').open||by('menu').open||(document.hidden&&!initial))return
    if(pending) {await flush();return}
    if(native||(!user&&!readLocal(playerMarker)))return
    reading=true
    const id=user?.id
    try{
      const data=await api({op:'read'})
      if(user?.id!==id||busy||playing()||pending||modal.open||by('journal').open||by('menu').open)return
      lastCheck=Date.now()
      if(data.id!==id)enter(data)
      else if(data.revision!==revision)apply(data)
      else {
        Object.assign(user,{passkeys:data.passkeys,google:data.google,recovery:data.recovery})
        restoreProfile(data)
        render()
        notice()
      }
    }catch(e){
      if(!playing()&&!busy&&!pending&&e.message==='signed-out'){
        leave()
        notice('Your session ended. Sign in again to resume.')
      }else if(!user)notice('Offline. You can play as a guest until you reconnect.')
    }finally{reading=false}
  }
  function copySummary(s,other){
    const boards=Object.entries(s.games||{}).map(([slot,b])=>{
      const moves=b.cells.filter((v,i)=>v&&!b.puzzle[i]).length
      const notes=b.notes.reduce((total,mask)=>total+mask.toString(2).replaceAll('0','').length,0)
      const diff=other?.games[slot]
      const detail=diff&&diff.cells.filter((v,i)=>v&&!diff.puzzle[i]).length===moves?boardDifference(b,diff):''
      return b.label+' · '+moves+(moves===1?' entry':' entries')+
        (notes?' · '+notes+(notes===1?' note':' notes'):'')+
        ' · '+Math.floor(b.elapsed/60)+':'+String(b.elapsed%60).padStart(2,'0')+detail
    })
    return boards.length?boards.join('\n'):'No unfinished puzzles'
  }
  function boardDifference(b,other){
    if(b.puzzle.some((n,i)=>n!==other.puzzle[i]))return ' · Different puzzle'
    const i=b.cells.findIndex((n,i)=>n!==other.cells[i]||b.notes[i]!==other.notes[i])
    if(i>=0){
      const marks=Array.from({length:9},(_,n)=>n+1).filter(n=>b.notes[i]&(1<<n))
      const value=b.cells[i]||(marks.length?'notes '+marks.join(', '):'empty')
      return '\nRow '+(Math.floor(i/9)+1)+', column '+(i%9+1)+' · '+value
    }
    if(b.hints!==other.hints||b.mistakes!==other.mistakes)return '\nHints '+b.hints+' · Mistakes '+b.mistakes
    return ''
  }
  function conflicts(local=pending,cloud=remote,source='browser'){
    if(!cloud)return open()
    const paused=source==='browser'
    const label={browser:'Keep browser saves',guest:'Import guest puzzles',backup:'Restore backup'}[source]
    function choice(title,progress,description,useLocal){
      const button=action('',()=>resolve(useLocal,local,cloud,source),'save-choice')
      const other=useLocal?cloud.progress:local
      if(!Object.keys(progress.games).length&&paused)description=useLocal?
        'Clears unfinished puzzles on other devices when they sync.':'Clears unfinished puzzles in this browser.'
      button.append(el('strong',title),el('span',copySummary(progress,other),'save-details'),el('span',description))
      return button
    }
    const later=action(paused?'Decide later · Sync stays paused':'Cancel',()=>modal.close(),'subtle')
    screen(paused?'Review saves':source==='guest'?'Import guest puzzles?':'Restore backup?',
      paused?'Sync paused. Pick the unfinished puzzles to keep everywhere.':
        'Choose which unfinished puzzles to keep in your account.',
      choice(label,local,'Replaces cloud saves on all devices when they sync.',true),
      choice('Keep cloud saves',cloud.progress,
        paused?'Replaces the puzzles saved in this browser.':
          source==='guest'?'Keeps guest puzzles separate on this device.':'Leaves your backup in this browser.',false),
      el('p','Daily best times are kept. Find the other copy in Account settings here until you sign out or choose again.','save-footnote'),
      later)
    if(!busy)later.focus({preventScroll:true})
  }
  function resolve(useLocal,local,cloud,source){
    if(!useLocal&&source!=='browser'){open();return}
    const chosen=useLocal?local:cloud.progress
    const backup=useLocal?cloud.progress:local
    if(!store('neon.player.backup.'+user.id,backup)){
      error.textContent='Enable browser storage to keep a backup before choosing.'
      return
    }
    days=mergeDays(mergeDays(days,local.days),cloud.progress.days)
    revision=cloud.revision
    remote=null
    if(!useLocal||source!=='browser')install(chosen)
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
        if(Object.keys(now.progress.games).length && Object.keys(source.games).length){
          conflicts(source,now,'guest')
          return
        }
        days=mergeDays(days,source.days)
        const value=Object.keys(source.games).length?source:now.progress
        install(value)
        queue(value)
        await flush()
        open()
      }),'primary'),action('Keep separate',open,'subtle'))
  }
  // Serialize challenge requests so a late response cannot replace a newer HttpOnly flow cookie.
  let googleRequest=Promise.resolve()
  function googleButton(purpose='login',after){
    const refreshProfile=purpose==='profile'
    const intent=refreshProfile?'confirm':purpose
    const holder=el('div','Loading Google…','google-signin')
    const current=()=>holder.isConnected&&modal.open
    function retry(){
      stopGoogle()
      holder.replaceChildren(action('Retry Google sign-in',()=>holder.replaceWith(googleButton(intent,after))))
    }
    async function setup(){
      if(!current())return
      const sdk=await loadGoogle()
      if(!current())return
      const {clientId,nonce}=await api({op:'google-begin',action:intent,id:user?.id})
      if(!current())return
      sdk.initialize({client_id:clientId,nonce,auto_select:false,ux_mode:'popup',callback:({credential})=>{
        if(!current()||busy)return
        task(async()=>{
          try{
            const account=await api({op:'google-finish',action:intent,credential})
            if(account.google&&['login','link','confirm'].includes(intent)){
              profile=googleDisplay(account.id,credential)
              store(profileKey,profile)
            }
            if(refreshProfile){
              // Refresh the profile in place. Do not install a cloud snapshot over an active puzzle.
              render()
              open()
              if(!profile?.name&&!profile?.picture)error.textContent='Google didn’t return a name or photo.'
              return
            }
            if(after){enter(account);await after();return}
            completeSignIn(intent,account)
          }catch(e){if(current())retry();throw e}
        })
      }})
      let width
      function draw(){
        if(!current()||width===options.clientWidth)return
        width=options.clientWidth
        holder.replaceChildren()
        sdk.renderButton(holder,{type:'standard',text:'signin_with',theme:'filled_black',size:'large',
          shape:'pill',logo_alignment:'center',width})
      }
      draw()
      const observer=new ResizeObserver(draw)
      observer.observe(options)
      const timeout=setTimeout(()=>{if(current()&&!busy)retry()},300000)
      stopGoogle=()=>{observer.disconnect();clearTimeout(timeout);stopGoogle=()=>{}}
    }
    googleRequest=googleRequest.then(setup).catch(()=>{if(current())retry()})
    return holder
  }
  function verifyGoogle(intent,after){
    const message={
      link:'Choose a Google account to use with this player. Your current saves will stay here.',
      erase:'Sign in with the linked Google account to permanently delete this player and cloud saves.',
      confirm:'Confirm your Google account to add a passkey.',
      revoke:'Confirm your Google account to sign out other devices.',
      rotate:'Confirm your Google account to issue a new recovery key.',
    }
    screen(intent==='link'?'Link Google':'Verify with Google',message[intent],googleButton(intent,after),action('Cancel',manage,'subtle'))
  }
  function completeSignIn(actionName,account){
    if(actionName==='erase'){
      store(cacheKey(user.id),null)
      store('neon.player.backup.'+user.id,null)
      leave()
      tabChannel?.postMessage('logout')
      notice('Account deleted. Guest saves are unchanged.')
      native?.deleted()
      return
    }
    enter(account)
    tabChannel?.postMessage('changed')
    if(account.code)showBackup(account.code)
    else if(remote)modal.close()
    else if(native)open()
    else if(actionName==='login'){
      const g=guest()
      const played=Object.values(g.games).some(b=>b.cells.some((v,i)=>v!==b.puzzle[i])||b.notes.some(Boolean)||b.hints||b.mistakes)
      if(account.created&&(played||Object.keys(g.days).length))importOffer()
      else modal.close()
    }else{
      open()
      error.textContent={link:'Google linked.',unlink:'Google disconnected.',add:'Passkey added.',revoke:'Other sessions signed out.'}[actionName]||''
    }
  }
  function sign(actionName,code){
    task(async()=>{
      if(user && !expired){
        await flush()
        if((pending||remote)&&!['erase','login'].includes(actionName)){
          open()
          error.textContent='Resolve pending saves before changing sign-in methods.'
          return
        }
      }
      if(actionName==='link'){
        await ceremony('confirm')
        verifyGoogle('link')
        return
      }
      if(user?.google&&(!user.passkeys||!supported)&&['erase','rotate','revoke'].includes(actionName)){
        verifyGoogle(actionName)
        return
      }
      let account
      try{account=await ceremony(actionName,code)}
      catch(e){
        if(actionName!=='add'||e.message!=='verify')throw e
        if(!user.passkeys&&user.google){
          verifyGoogle('confirm',async()=>completeSignIn('add',await ceremony('add')))
          return
        }
        await ceremony('confirm')
        account=await ceremony('add')
      }
      completeSignIn(actionName,account)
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
    screen('Recover your account','Your recovery key replaces all previous passkeys, disconnects Google and signs out other devices.',input,next,action('Back to sign in',open,'subtle'))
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
      ...(supported?[action('Add a passkey',()=>sign('add'))]:[]),
      user.recovery?action('Replace recovery key',()=>{if(confirm('Replace your current recovery key? You’ll need to save the new one.'))sign('rotate')}):
        action('Create recovery key',()=>sign('rotate')),
      action('Sign out other devices',()=>sign('revoke')),
      action('Export progress',()=>{
        const a=el('a','')
        a.href=URL.createObjectURL(new Blob([JSON.stringify({games:snapshotGames(),days},null,2)],{type:'application/json'}))
        a.download='sudoku-progress.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
      }),
      action('Delete account',()=>screen('Delete account?','This removes this player’s sign-in methods and permanently deletes their cloud saves. Your Google account, guest saves and separate Daily Sync profiles remain.',
        action('Verify and delete account',()=>sign('erase'),'danger'),action('Cancel',open))),
      action('Back',open,'subtle'),
    ]
    if(restore)nodes.unshift(action('Review previous backup',()=>task(async()=>{
      await flush()
      if(pending){open();return}
      const data=await api({op:'read',id:user.id})
      if(data.id!==user.id)throw new Error('signed-out')
      conflicts(restore,data,'backup')
    })))
    if(supported&&user.passkeys)nodes.unshift(user.google?
      action('Disconnect Google',()=>{if(confirm('Keep your passkeys and sign out other devices?'))sign('unlink')}):
      action('Link Google',()=>sign('link')))
    if(user.google)nodes.unshift(action('Refresh Google profile',()=>screen('Refresh profile','Choose the same Google account to update your name and photo in this browser.',googleButton('profile'),action('Cancel',manage,'subtle'))))
    screen('Account settings',[displayName(),user.google?'Google linked':'',user.passkeys?user.passkeys+(user.passkeys===1?' passkey':' passkeys'):''].filter(Boolean).join(' · '),...nodes)
  }
  function createAccount(){
    screen('Create an account','Use Google or create a passkey without an email address.',
      googleButton(),action('Create passkey',()=>sign('signup'),'passkey'),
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
      screen('Sign in again','Use the same account to save your pending changes.',
        ...(user.google?[googleButton()]:[]),...(user.passkeys?[action('Sign in with a passkey',()=>sign('login'),'passkey')]:[]),action('Sign out',signOut,'subtle'))
      return
    }
    if(!user){
      if(!supported){
        screen('Sign in','Sync your puzzles for free with Google.',googleButton(),action('Continue playing',()=>modal.close(),'subtle'))
        return
      }
      const signup=el('div','New here? ','join-line')
      signup.append(action('Create free account',createAccount,'subtle'))
      screen('Sign in','Sync puzzles for free. Already use a passkey? Sign in with it first to link Google.',
        googleButton(),action('Continue with a passkey',()=>sign('login'),'passkey'),
        action('Trouble signing in?',signInHelp,'subtle'),signup)
      return
    }
    if(remote)return conflicts()
    if(native){
      const confirm=action('Continue to the app',()=>task(async()=>{
        const {code}=await api({op:'native-grant',challenge:native.challenge,id:user.id})
        await native.complete(code,profile)
        error.textContent='Return to Neon Sudoku Showdown.'
      }),'primary')
      screen(displayName(),'Allow Neon Sudoku Showdown on this device to sync your puzzles and daily history.',
        confirm,action('Account settings',manage),action('Sign out',signOut,'subtle'))
      if(native.manage&&native.id===user.id){native.manage=false;manage()}
      return
    }
    const choices=[action('Continue playing',()=>modal.close(),'primary'),
      action('Sync now',()=>task(async()=>{
        await flush()
        if(pending){open();error.textContent='Save pending. Try again when online.';return}
        apply(await api({op:'read',id:user.id}));open()
        error.textContent='Up to date.'
      }))]
    if(hasGuest())choices.push(action('Import guest progress',importOffer))
    choices.push(action('Account settings',manage),action('Sign out',signOut,'subtle'))
    if(user.google&&!profile){
      screen('My account','Confirm your linked Google account once to show your name and photo in this browser.',googleButton('profile'),...choices)
    }else screen(displayName(),status()+' · Your regular, daily and shared puzzles sync automatically.',...choices)
  }
  function snapshotGames(){return pending?.games || currentSnapshot().games}
  by('account-close').onclick=()=>modal.close()
  modal.oncancel=e=>{if(busy||mustSaveKey)e.preventDefault()}
  modal.onclose=()=>{
    if(!modal.open){
      stopGoogle()
      options.replaceChildren()
      resume()
    }
  }
  by('player-open').onclick=open
  window.addEventListener('storage',event=>{
    if(event.key!==profileKey||!user?.google)return
    const saved=readLocal(profileKey)
    if(saved?.id===user.id)restoreProfile(user)
    else profile=null
    render()
  })
  window.addEventListener('online',()=>{if(pending)flush();else refresh()})
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
  window.addEventListener('pageshow',e=>{if(e.persisted)refresh()})
  tabChannel?.addEventListener('message',event=>{
    if(event.data==='logout'&&user){store(cacheKey(user.id),null);leave()}
    else if(event.data==='changed'&&!playing())refresh()
  })
  setInterval(()=>{if(!document.hidden && !playing() && user && Date.now()-lastCheck>60000)refresh()},60000)
  return {
    active,days:()=>user?days:null,status,queue,flush,open,reviewing,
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
