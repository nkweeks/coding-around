import { dailySeed, decode, explain, generate, levels, pack, peers, solve } from './puzzle.js'
import { journal, today } from './daily.js?v=accounts2'
import { playerAccount } from './player.js?v=saves1'
import { celebrate } from './victory.js?v=motion1'
import { correctCounts, completedAt, celebrateMove, clearMilestone } from './milestones.js?v=motion1'
import { sound, setUpSound } from './sound.js?v=motion1'
import { menuScene } from './menu-scene.js?v=grid1'

const byId = id => document.getElementById(id)
const menu = byId('menu')
const key = 'neon-sudoku.games.v1'
const slots = ['solo', 'daily', 'shared']
const games = {}
setUpSound(byId('sound'))
const replayGrid=menuScene(byId('home'),byId('menu-scene'),byId('menu-grid'))
const clock = seconds => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
let slot
let game
let started
let selected = -1
let pencil = false
let step = null

function restore(saved) {
  if (!Array.isArray(saved?.puzzle) || !Array.isArray(saved.cells) || !Array.isArray(saved.notes) ||
      saved.cells.length !== 81 || saved.notes.length !== 81) return null
  const solution = solve(saved.puzzle)
  if (!solution || saved.cells.every((n, i) => n === solution[i])) return null
  if (saved.cells.some((n, i) => !Number.isInteger(n) || n < 0 || n > 9 || (saved.puzzle[i] && saved.puzzle[i] !== n))) return null
  if (saved.notes.some(n => !Number.isInteger(n) || n < 0 || n > 1022)) return null
  if (![saved.elapsed, saved.hints, saved.mistakes].every(n => Number.isSafeInteger(n) && n >= 0)) return null
  return { ...saved, solution, finished: false }
}

function unavailable() {
  byId('home-message').textContent = byId('storage').textContent = 'Browser storage unavailable. Keep this tab open to retain your progress.'
}

function seconds() {
  return game.elapsed + (started == null ? 0 : Math.floor((performance.now() - started) / 1000))
}

function currentSnapshot() {
  const snapshots = {}
  for (const name of slots) {
    const board = games[name]
    if (!board || board.finished) continue
    const {puzzle,cells,notes,hints,mistakes,label,target}=board
    snapshots[name] = { puzzle,cells:cells.slice(),notes:notes.slice(),hints,mistakes,label,target,
      elapsed: board === game ? seconds() : board.elapsed }
  }
  return {slot:slot||null,games:snapshots}
}

function save() {
  const snapshot=currentSnapshot()
  if(account.active()){
    account.queue(snapshot)
    return
  }
  try {
    localStorage.setItem(key, JSON.stringify(snapshot))
  } catch {
    unavailable()
  }
}

function switchTo(name, next, opening = false) {
  clearMilestone()
  byId('home').hidden=true
  byId('playing').hidden=false
  step = null
  if (game && !game.finished) game.elapsed = seconds()
  game = next
  slot = name
  games[name] = next
  selected = -1
  pencil = false
  started = document.hidden ? null : performance.now()
  menu.close()
  // Merely opening a tab must not replace a newer save or count as a new play.
  if (!opening) { save();sound('start') }
  render()
  if(!opening && name==='daily') progress.started(next.label.slice(-10))
  window.scrollTo(0,0)
}

function start(name, board, label) {
  switchTo(name, {
    ...board, label, cells: board.puzzle.slice(), notes: Array(81).fill(0),
    hints: 0, mistakes: 0, elapsed: 0, finished: false,
  })
}

function button(text, click) {
  const element = document.createElement('button')
  element.type = 'button'
  element.textContent = text
  element.addEventListener('click', click)
  return element
}

function show(title, description, ...actions) {
  menu.classList.remove('solved')
  byId('menu-title').textContent = title
  byId('description').textContent = description
  byId('menu-actions').replaceChildren(...actions)
  byId('message').textContent = ''
  if (!menu.open) menu.showModal()
  actions[0]?.focus()
}

function victory(winner,origin){
  celebrate(byId('board'),origin,()=>{
    if(game!==winner||!winner.finished)return
    const replay=button('Replay animation',()=>{
      menu.close()
      victory(winner,origin)
    })
    replay.className='replay'
    show('Solved!','',button('Challenge a friend',()=>share()),button('New game',newGame),button('Main menu',home),replay)
    menu.classList.add('solved')
    const summary=byId('description')
    for(const [label,value] of [['Time',clock(winner.elapsed)],['Mistakes',winner.mistakes],['Hints',winner.hints]]){
      const stat=document.createElement('span')
      const number=document.createElement('strong')
      number.textContent=value
      stat.append(number,label)
      summary.append(stat)
    }
    if(winner.target){
      const delta=winner.elapsed-winner.target.seconds
      const result=document.createElement('b')
      result.textContent=delta===0?'Tied':clock(Math.abs(delta))+(delta<0?' faster':' slower')
      summary.append(result)
    }
  })
}

function replace(name, create) {
  const old = games[name]
  if (!old || old.finished || (!old.hints && !old.mistakes && !old.notes.some(Boolean)
      && old.cells.every((value, i) => value === old.puzzle[i]))) return create()
  show('Replace saved puzzle?', old.label + ' · ' + clock(old === game ? seconds() : old.elapsed),
    button('Resume saved puzzle', () => switchTo(name, old)),
    button('Replace puzzle', create))
}

function newGame() {
  const options = Object.entries(levels).map(([label, clues]) =>
    button(label, () => replace('solo', () => start('solo', generate(clues), label))))
  if (games.solo && !games.solo.finished) {
    options.unshift(button('Resume ' + games.solo.label, () => switchTo('solo', games.solo)))
  }
  show('New game', 'Choose a difficulty.', ...options)
}

function daily() {
  const date = today()
  const label = 'Daily · ' + date
  if (games.daily?.label === label && !games.daily.finished) return switchTo('daily', games.daily)
  replace('daily', () => start('daily', generate(levels.Medium, dailySeed(date)), label))
}

function importCode() {
  const input = document.createElement('textarea')
  input.setAttribute('aria-label', 'Puzzle or challenge code')
  input.placeholder = 'Paste code here'
  input.maxLength = 96
  input.spellcheck = false
  const load = button('Load puzzle', () => {
    const board = decode(input.value)
    if (!board) {
      byId('message').textContent = 'Check the code. Use a puzzle or challenge code, not a room code.'
      return
    }
    replace('shared', () => start('shared', board, board.target ? 'Challenge' : 'Shared'))
  })
  const options = [input, load]
  if (games.shared && !games.shared.finished) {
    options.push(button('Resume shared puzzle', () => switchTo('shared', games.shared)))
  }
  show('Play a shared puzzle', 'Paste a puzzle or timed challenge from a friend.', ...options)
}

function share(board = game) {
  const code = pack(board.puzzle)
  const output = document.createElement('textarea')
  output.setAttribute('aria-label', 'Share code')
  output.readOnly = true
  output.value = board.finished ? 'NS1.' + code + '.' + board.elapsed + '.' + Number(board.hints > 0) : code
  show(board.finished ? 'Beat my time' : 'Share puzzle', 'Send this code to a friend to play the same board.',
    output, button('Copy code', async () => {
      try {
        await navigator.clipboard.writeText(output.value)
        byId('message').textContent = 'Copied'
      } catch {
        output.select()
        byId('message').textContent = 'Copy the selected code with your device’s copy command.'
      }
    }))
  output.select()
}

const cells = Array.from({ length: 81 }, (_, i) => {
  const cell = button('', () => {
    if (selected !== i) step = null
    selected = i
    render()
  })
  byId('board').append(cell)
  return cell
})
const digits = Array.from({ length: 9 }, (_, i) => {
  const digit = button(String(i + 1), () => place(i + 1))
  byId('numbers').append(digit)
  return digit
})

function updateTimer() {
  byId('timer').textContent = clock(seconds())
}

function render() {
  const counts=correctCounts(game)
  byId('explain').disabled = game.finished
  byId('explain').setAttribute('aria-expanded', String(Boolean(step)))
  byId('coach').hidden = !step
  byId('controls').hidden = Boolean(step)
  byId('level').textContent = game.label
  byId('mistakes').textContent = game.mistakes + (game.mistakes === 1 ? ' mistake' : ' mistakes')
  byId('mistakes').dataset.count = '× ' + game.mistakes
  byId('notes').setAttribute('aria-pressed', String(pencil))
  byId('share').textContent = game.finished ? 'Challenge' : 'Share'
  updateTimer()
  for (const [i, cell] of cells.entries()) {
    const value = game.cells[i]
    const wrong = value && value !== game.solution[i]
    const fixed = game.puzzle[i] !== 0
    cell.classList.toggle('given', fixed)
    cell.classList.toggle('wrong', Boolean(wrong))
    cell.classList.toggle('peer', step ? step.region.includes(i) : peers[i].includes(selected))
    cell.classList.toggle('evidence', Boolean(step?.evidence.includes(i)))
    cell.classList.toggle('same', Boolean(value && game.cells[selected] === value))
    cell.setAttribute('aria-pressed', String(i === selected))
    cell.replaceChildren()
    let label = value ? String(value) : 'empty'
    if (step?.index === i) {
      cell.textContent = '?'
      label = 'suggested cell'
    } else if (value) {
      cell.textContent = String(value)
      if (fixed) label += ', given'
      if (step?.evidence.includes(i)) label += ', marked'
      if (wrong) label += ', incorrect'
    } else if (game.notes[i]) {
      const marks = document.createElement('span')
      marks.className = 'marks'
      for (let n = 1; n <= 9; n++) {
        const mark = document.createElement('span')
        if (game.notes[i] & (1 << n)) mark.textContent = String(n)
        marks.append(mark)
      }
      label = 'notes ' + [...marks.textContent].join(', ')
      cell.append(marks)
    }
    cell.setAttribute('aria-label', 'Row ' + (Math.floor(i / 9) + 1) + ', column ' + (i % 9 + 1) + ', ' + label)
    cell.tabIndex = i === Math.max(0, selected) ? 0 : -1
  }
  for(const [i,digit] of digits.entries()){
    const complete=counts[i+1]===9
    digit.disabled=game.finished||complete
    digit.classList.toggle('complete',complete)
    digit.setAttribute('aria-label',complete?(i+1)+', all nine placed':String(i+1))
  }
  for (const element of [byId('notes'), byId('erase'), byId('hint')]) {
    element.disabled = game.finished
  }
  const filled = game.cells.filter((n, i) => n === game.solution[i]).length
  const target = game.target
  const progress = target ? 'Beat ' + clock(target.seconds) + (target.assisted ? ' · Friend used hints' : ' · No hints used by friend') : filled + ' of 81 cells solved'
  byId('status').textContent = game.finished ? 'Solved in ' + clock(game.elapsed) : progress
}

function place(n, hint = false, explained = false) {
  if (game.finished || (n && digits[n-1].disabled)) return
  if (selected < 0 || game.puzzle[selected]) {
    byId('status').textContent = 'Select an editable cell first.'
    return
  }
  step = null
  const marking=pencil && !hint && !explained && n
  if (marking) {
    if (game.cells[selected]) return
    game.notes[selected] ^= 1 << n
  } else {
    if (n && game.cells[selected] === n) return
    if (hint) game.hints++
    if (n && n !== game.solution[selected]) game.mistakes++
    game.cells[selected] = n
    game.notes[selected] = 0
    if (n) for (const i of peers[selected]) game.notes[i] &= ~(1 << n)
  }
  clearMilestone()
  if (game.cells.every((value, i) => value === game.solution[i])) {
    game.elapsed = seconds()
    started = null
    game.finished = true
    if(slot==='daily') progress.finish(game.label.slice(-10),game.elapsed)
  }
  save()
  render()
  if(game.finished){
    if(account.active())account.flush()
    victory(game,selected)
  }else if(!marking&&n&&n===game.solution[selected]){
    const complete=digits[n-1].disabled
    const units=completedAt(game,selected)
    sound(complete?'digit':units.some(Boolean)?'unit':'place',n)
    celebrateMove(game,selected,cells,digits[n-1],complete,units)
  }else{
    sound(marking?'note':n?'mistake':'erase',n)
  }
}

function dismissStep() {
  step = null
  render()
  byId('explain').focus({ preventScroll: true })
}

byId('explain').onclick = () => {
  clearMilestone()
  if (step) return dismissStep()
  const wrong = game.cells.findIndex((n, i) => n && n !== game.solution[i])
  if (wrong >= 0) {
    selected = wrong
    render()
    byId('status').textContent = 'Correct the highlighted cell first.'
    return
  }
  const move = explain(game.cells, selected)
  if (!move || move.digit !== game.solution[move.index]) {
    byId('status').textContent = 'No single is available. Try a regular hint.'
    return
  }
  step = move
  selected = move.index
  game.hints++
  save()
  const naked = move.reason === 'single'
  const location = 'R' + (Math.floor(selected / 9) + 1) + ' C' + (selected % 9 + 1)
  const why = move.evidence.length === 1 ? 'The marked ' + move.digit + ' rules' : 'The marked ' + move.digit + 's rule'
  byId('technique').textContent = (naked ? 'Naked single' : 'Hidden single') + ' · ' + location
  byId('reason').textContent = naked
    ? 'The highlighted row, column and box already contain every other digit. Only ' + move.digit + ' fits here.'
    : 'Only this cell in the highlighted ' + move.reason + ' can hold ' + move.digit + '. ' + why + ' out the other empty cells.'
  byId('apply').textContent = 'Place ' + move.digit
  render()
  byId('dismiss').focus({ preventScroll: true })
  byId('coach').scrollIntoView({ block: 'nearest' })
}
byId('dismiss').onclick = dismissStep
byId('apply').onclick = () => {
  if (!step || selected !== step.index || game.cells[selected] !== 0) return
  place(step.digit, false, true)
  if (!game.finished) cells[selected].focus({ preventScroll: true })
}
byId('notes').onclick = () => { pencil = !pencil; render() }
byId('erase').onclick = () => place(0)
byId('hint').onclick = () => {
  if (selected < 0 || game.cells[selected] === game.solution[selected]) {
    selected = game.cells.findIndex((n, i) => n !== game.solution[i])
  }
  if (selected >= 0) place(game.solution[selected], true)
}
byId('share').onclick = () => share()
byId('load').onclick = importCode
byId('daily').onclick = daily
byId('new').onclick = newGame

document.addEventListener('keydown', event => {
  if (menu.open || byId('account').open || !byId('audio-options').hidden || !game || game.finished || event.ctrlKey || event.metaKey || event.altKey) return
  const { key } = event
  if (step) {
    if (key === 'Escape') dismissStep()
    return
  }
  if (/^[0-9]$/.test(key)) place(Number(key))
  else if (key === 'Delete' || key === 'Backspace') place(0)
  else if (key.toLowerCase() === 'n') byId('notes').click()
  else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(key)) {
    const current = Math.max(selected, 0)
    let row = Math.floor(current / 9)
    let column = current % 9
    if (key === 'ArrowLeft') column = (column + 8) % 9
    if (key === 'ArrowRight') column = (column + 1) % 9
    if (key === 'ArrowUp') row = (row + 8) % 9
    if (key === 'ArrowDown') row = (row + 1) % 9
    selected = row * 9 + column
    render()
    cells[selected].focus()
  } else return
  event.preventDefault()
})

function restoredGames(saved) {
  const restored={}
  for (const name of slots) {
    if (saved?.games?.[name]) {
      const result=restore(saved.games[name])
      if(result)restored[name]=result
    }
  }
  return restored
}
function localGames(){
  try {return JSON.parse(localStorage.getItem(key))||{}}
  catch {unavailable();return {}}
}
function install(saved) {
  clearMilestone()
  for(const name of slots)delete games[name]
  Object.assign(games,restoredGames(saved))
  slot=slots.includes(saved?.slot)?saved.slot:undefined
  game=null
  step=null
  started=null
  selected=-1
  pencil=false
  menu.close()
  byId('playing').hidden=true
  byId('home').hidden=false
}
install(localGames())
byId('home').hidden=true
let difficulty=Object.hasOwn(levels,games.solo?.label) ? games.solo.label : 'Medium'
function pick(name){
  difficulty=name
  for(const chip of byId('levels').children) chip.setAttribute('aria-pressed',String(chip.textContent===name))
}
Object.keys(levels).forEach((name,i)=>{
  const chip=button(name,()=>{pick(name);replayGrid();sound('level',i+1)})
  chip.style.setProperty('--accent',['#34d399','#22d3ee','#b491ff','#f472b6'][i])
  byId('levels').append(chip)
})
pick(difficulty)
function home(){
  clearMilestone()
  sound('menu')
  menu.close()
  if(game && !game.finished)game.elapsed=seconds()
  started=null
  save()
  game=null
  step=null
  byId('playing').hidden=true
  byId('home').hidden=false
  progress.paint()
  if(account.active())account.flush()
  window.scrollTo(0,0)
}
byId('start').onclick=()=>replace('solo',()=>start('solo',generate(levels[difficulty]),difficulty))
byId('enter').onclick=importCode
byId('invite').onclick=()=>{
  if(!games.solo || games.solo.finished){
    replace('solo',()=>start('solo',generate(levels[difficulty]),difficulty))
  }
  share(games.solo)
}
byId('back-home').onclick=home
byId('game-menu').onclick=event=>{
  if(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return
  event.preventDefault()
  if(game)home()
  else byId('home').hidden=false
}
byId('today-play').onclick=daily
function pauseForAccount(){
  clearMilestone()
  if(!game || game.finished || started==null)return
  game.elapsed=seconds()
  started=null
  save()
  if(account.active())account.flush()
}
function resumeAfterAccount(){
  if(game && !game.finished && started==null && !document.hidden)started=performance.now()
}
const account=playerAccount({
  currentSnapshot,playing:()=>!!game,pause:pauseForAccount,resume:resumeAfterAccount,
  alignTimers(saved){
    for(const [name,copy] of Object.entries(saved.games)){
      const board=games[name]
      if(!board||board.finished)continue
      const elapsed=board===game?seconds():board.elapsed
      board.elapsed+=Math.max(0,copy.elapsed-elapsed)
    }
  },
  install(saved){
    install(saved)
    pick(Object.hasOwn(levels,games.solo?.label)?games.solo.label:'Medium')
  },
  guest(){
    const saved=localGames()
    const guest=restoredGames(saved)
    for(const item of Object.values(guest))delete item.solution
    return {games:guest,slot:saved.slot||null,days:progress.guestDays()}
  },
  repaint(){ progress.paint() },
})
const progress=journal({
  account,
  current(){
    const b=games.daily
    if(!b || b.finished || b.label!=='Daily · '+today())return null
    return {day:today(),cells:b.cells.join(''),notes:b.notes,elapsed:b.elapsed,hints:b.hints,mistakes:b.mistakes}
  },
  load(data){
    const {puzzle}=generate(levels.Medium,dailySeed(data.day))
    const board=restore({...data,puzzle,cells:Array.from(data.cells,Number),label:'Daily · '+data.day})
    if(!board)throw new Error('board')
    if(games.daily && !games.daily.finished && !confirm('Replace the daily puzzle on this device with the synced board?'))return false
    switchTo('daily',board)
    return true
  },
  update(done){
    const ongoing=games.daily?.label==='Daily · '+today() && !games.daily.finished
    byId('today-play').textContent=ongoing?(done?'Resume practice · Solved':'Resume Daily'):done?'Play again · Solved':'Play Today’s Puzzle'
    const resume=byId('resume')
    const name=[slot,'solo','shared','daily'].find(n=>games[n]&&!games[n].finished)
    resume.hidden=!name
    if (name){
      const b=games[name]
      resume.textContent='Continue '+b.label+' · '+clock(b.elapsed)
      resume.onclick=()=>switchTo(name,b)
    }
  }
})
async function enterSite(){
  await account.start()
  if(new URLSearchParams(location.search).has('menu') || game || menu.open ||
     byId('journal').open || byId('account').open || !byId('save-notice').hidden){
    if(!game)byId('home').hidden=false
    return
  }
  const name=[slot,...slots].find(n=>games[n]&&!games[n].finished)
  if(name)switchTo(name,games[name],true)
  else if(account.reviewing())byId('home').hidden=false
  else start('solo',generate(levels.Medium),'Medium')
}
enterSite()
setInterval(()=>{if(game)updateTimer()}, 1000)
window.addEventListener('pagehide', ()=>{
  if(game && !game.finished)save()
  if(account.active())account.flush(true)
})
document.addEventListener('visibilitychange', () => {
  if(!game) {if(!document.hidden)progress.paint();return}
  if (document.hidden && started != null) {
    game.elapsed = seconds()
    started = null
    save()
    if(account.active())account.flush(true)
  } else if (!document.hidden && !game.finished && started == null && !byId('account').open) {
    started = performance.now()
  }
})
