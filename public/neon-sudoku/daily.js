const endpoint = 'https://9o1zcs1a4a.execute-api.us-east-1.amazonaws.com/daily'
const byId = id => document.getElementById(id)
const key = 'neon-sudoku.daily.v1'
const format = n => Math.floor(n/60) + ':' + String(n%60).padStart(2, '0')
const pad = n => String(n).padStart(2, '0')
const stamp = d => [d.getFullYear(), pad(d.getMonth()+1), pad(d.getDate())].join('-')
export const today = () => stamp(new Date())
export function mergeDays(a,b) {
  const result = { ...a }
  for (const [day,n] of Object.entries(b || {})) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isInteger(n) || n < 0 || n > 31536000) continue
    if (!(day in result) || (n && (!result[day] || result[day]>n))) result[day] = n
  }
  return Object.fromEntries(Object.keys(result).sort().slice(-730).map(d=>[d,result[d]]))
}
export function stats(days, now = new Date()) {
  const cursor = new Date(now.getFullYear(),now.getMonth(),now.getDate(),12)
  const prior = () => cursor.setDate(cursor.getDate()-1)
  let streak = 0
  if (!(stamp(cursor) in days)) prior()
  while (stamp(cursor) in days) { streak++; prior() }
  const times=Object.values(days).filter(t=>t>0)
  return {streak, total:Object.keys(days).length, best:times.length?format(Math.min(...times)):'—'}
}

// Store the profile credential separately from exported games, never in a URL.
async function vault(value) {
  const db = await new Promise((resolve,reject)=>{
    const open = indexedDB.open('neon-sudoku-private',1)
    open.onupgradeneeded=()=>open.result.createObjectStore('devices')
    open.onsuccess=()=>resolve(open.result)
    open.onerror=()=>reject(open.error)
  })
  try {
    const access=(write,record)=>new Promise((resolve,reject)=>{
      const tx=db.transaction('devices',write?'readwrite':'readonly')
      const store=tx.objectStore('devices')
      const q=write?(record?store.put(record,'daily'):store.delete('daily')):store.get('daily')
      tx.oncomplete=()=>resolve(q.result)
      tx.onabort=()=>reject(tx.error)
    })
    if (value === null) return await access(true,null)
    if (value) {
      const device=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])
      const iv=crypto.getRandomValues(new Uint8Array(12))
      const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},device,new TextEncoder().encode(value))
      return await access(true,{iv,data,device})
    }
    const rec=await access(false)
    return rec ? new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:rec.iv},rec.device,rec.data)) : null
  } finally { db.close() }
}

async function request(op,token,extra={}) {
  const headers={'content-type':'application/json'}
  if(token) headers.authorization='Bearer '+token
  const r=await fetch(endpoint,{method:'POST',headers,credentials:'omit',redirect:'error',
    referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000),
    body:JSON.stringify({op,platform:'web',day:today(),...extra})})
  if (!r.ok) throw new Error(String(r.status))
  return r.json()
}

export function journal({current,load,update,account}) {
  const dialog=byId('journal'), message=byId('sync-message')
  let days={},token=null,cloud=null,day=today(),month,queued=Promise.resolve()
  const historyDays=()=>account.days() ?? days
  const isDone=()=>today() in historyDays()
  function read() {
    try {days=mergeDays(days,JSON.parse(localStorage.getItem(key)))} catch { /* in-memory progress */ }
  }
  function remember(incoming) {
    read()
    days=mergeDays(days,incoming)
    try {localStorage.setItem(key,JSON.stringify(days))}
    catch {byId('home-message').textContent='Storage unavailable. Daily results will only last for this tab.'}
  }
  function paint() {
    read()
    const result=stats(historyDays())
    for (const k of ['streak','total','best']) byId(k).textContent=result[k]
    byId('today-date').textContent=today()
    byId('sync').classList.toggle('connected',account.active())
    byId('sync-title').textContent=account.active()?account.status():''
    byId('sync').hidden=!account.active()
    byId('daily-link').hidden=account.active()
    byId('unlinked').hidden=!!token
    byId('linked').hidden=!token
    byId('send').disabled=!current() || isDone() || !cloud
    byId('receive').disabled=cloud?.save?.day!==today() || isDone()
    if(dialog.open && !byId('calendar').hidden) draw()
    update(isDone())
  }
  function summary(data) {
    if(!data || data.day!==today()) return
    const {starts,solves,average}=data
    byId('community').textContent=starts?
      starts+' linked '+(starts===1?'player':'players')+' · '+Math.round(100*solves/starts)+'% solved'+
      (average?' · '+format(average)+' avg':''):'Medium · No linked players yet today'
  }
  function hideCode() {
    byId('link-key').textContent=''
    byId('private-code').hidden=true
    byId('reveal').textContent='Show private code'
    byId('secret').value=''
  }
  function perform(action) {
    queued=queued.then(async()=>{
      const panel=byId('cloud-panel')
      panel.inert=true
      try { await action() }
      catch(e) {
        message.textContent=({'404':'Profile not found. Check the code or disconnect this device.','409':'The saved board changed. Sync results and check the other device before sending again.','400':'Check your device date and saved puzzle.'})[e.message] || 'Sync unavailable. Your local progress is safe. Try again.'
        if(!dialog.open && token) byId('home-message').textContent='Sync unavailable. Playing on this device.'
      } finally { panel.inert=false;paint() }
    })
    return queued
  }
  function apply(data) {
    cloud=data
    remember(data.days)
    summary(data.summary)
    byId('home-message').textContent=''
    message.textContent='Results synced.'+(data.save?.day===today()?' Saved board · '+format(data.save.elapsed):'')
  }
  function sync(event='',seconds=0) {
    const when=today(), who=token
    return perform(async()=>{
      if(when!==today())return
      if (!token || account.active()) {summary((await request('summary')).summary);return}
      if (who && who!==token)return
      const local=Object.fromEntries(Object.entries(days).filter(([d])=>d<=when))
      apply(await request('sync',token,{days:local,event,seconds}))
    })
  }
  function connect(create) {
    const code=create ? crypto.randomUUID().replaceAll('-','') : byId('secret').value.toLowerCase().replace(/[\s-]/g,'')
    if(!/^[a-f0-9]{32}$/.test(code)){message.textContent='Enter a 32-character private code.';return}
    perform(async()=>{
      if (token) return
      message.textContent='Connecting…'
      const data=await request(create?'create':'read',code)
      try { await vault(code) } catch {
        if(create) await request('delete',code)
        throw new Error('storage')
      }
      token=code
      hideCode()
      apply(data)
      if(create && dialog.open) reveal()
      sync()
    })
  }
  function reveal() {
    if(!byId('private-code').hidden)return hideCode()
    byId('link-key').textContent=token.match(/.{4}/g).join('-')
    byId('private-code').hidden=false
    byId('reveal').textContent='Hide private code'
  }
  function disconnect(remove) {
    if(!confirm(remove?'Delete this profile and its synced history and board on the server? Device records and group totals stay.':'Disconnect this browser? Keep your private code to reconnect. Local results will stay.'))return
    perform(async()=>{
      if(remove)await request('delete',token)
      await vault(null)
      token=cloud=null
      hideCode()
      message.textContent=remove?'Profile deleted.':'Disconnected.'
    })
  }
  function draw() {
    const days=historyDays()
    const dates=byId('dates')
    const y=month.getFullYear(),m=month.getMonth()
    byId('month').textContent=month.toLocaleDateString('en-US',{month:'long',year:'numeric'})
    byId('next').disabled=stamp(month).slice(0,7)>=today().slice(0,7)
    const node=t=>{const s=document.createElement('span');s.textContent=t;dates.append(s);return s}
    dates.replaceChildren()
    for(const d of ['Su','Mo','Tu','We','Th','Fr','Sa'])node(d)
    for(let i=0;i<month.getDay();i++)node('')
    let count=0
    for(let i=1;i<=new Date(y,m+1,0).getDate();i++){
      const k=stamp(new Date(y,m,i)),s=node(i)
      if(k===today())s.classList.add('today-cell')
      if(k in days){
        count++
        s.classList.add('solved')
        s.textContent=i+'✓'
        s.title=k+' solved'+(days[k]?' in '+format(days[k]):'')
        s.setAttribute('aria-label',s.title)
      }
    }
    byId('record').textContent=count+' solved this month · Best daily '+stats(days).best+'. Replays count once. Older unfinished days are practice.'
  }
  function open(history) {
    hideCode()
    byId('journal-title').textContent=history?'Daily history':'Daily Sync'
    byId('calendar').hidden=!history
    byId('cloud-panel').hidden=history
    const now=new Date()
    month=new Date(now.getFullYear(),now.getMonth(),1)
    if(!dialog.open)dialog.showModal()
    paint()
    if(token && !account.active())sync()
  }
  byId('prev').onclick=()=>{month.setMonth(month.getMonth()-1);draw()}
  byId('next').onclick=()=>{month.setMonth(month.getMonth()+1);draw()}
  byId('journal-close').onclick=()=>dialog.close()
  dialog.onclose=hideCode
  byId('history').onclick=()=>open(true)
  byId('sync').onclick=()=>account.open()
  byId('daily-link').onclick=()=>open(false)
  byId('daily-back').onclick=()=>open(true)
  byId('create').onclick=()=>connect(true)
  byId('connect').onclick=()=>connect(false)
  byId('disconnect').onclick=()=>disconnect(false)
  byId('delete-profile').onclick=()=>disconnect(true)
  byId('reveal').onclick=reveal
  byId('copy-key').onclick=async()=>{
    try {await navigator.clipboard.writeText(byId('link-key').textContent);message.textContent='Private code copied.'}
    catch {message.textContent='Select and copy the code manually.'}
  }
  byId('refresh').onclick=()=>sync()
  byId('send').onclick=()=>perform(async()=>{
    const save=current()
    if(!save || !cloud)return
    if(cloud.save?.day===today() && !confirm('Replace the synced board with this device’s board?'))return
    apply(await request('save',token,{version:cloud.version,save,event:'start'}))
    message.textContent='Board sent. Open Daily Sync on your other device to load it.'
  })
  byId('receive').onclick=()=>perform(async()=>{
    apply(await request('read',token))
    if(cloud.save?.day!==today() || isDone())return
    if(load(cloud.save))dialog.close()
  })
  let ready=perform(async()=>{token=await vault()})
  ready.then(()=>sync())
  paint()
  window.addEventListener('storage',e=>{if(e.key===key)paint()})
  setInterval(()=>{
    if(today()!==day){ day=today();paint();sync() }
  },15000)
  return {paint,guestDays:()=>({...days}),started(d){if(d===today()&&token&&!account.active())sync('start')},
    finish(d,n){
      if(d!==today())return
      if(account.active()) { account.complete(d,n);paint();return }
      remember({[d]:Math.max(1,n)})
      paint()
      if(token)sync('finish',Math.max(1,Math.min(n,86400)))
    }}
}
