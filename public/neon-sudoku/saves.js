import { mergeDays } from './daily.js?v=accounts2'

const sameList=(a,b)=>Array.isArray(a)&&a.length===81&&a.every((item,i)=>item===b?.[i])

// Only reconcile copies with the same puzzles and the same work in every slot.
// Ignore object key order, the last viewed tab and transient UI fields.
export function matchingProgress(local,cloud){
  const games={}
  const slots=Object.keys(local.games)
  if(slots.length!==Object.keys(cloud.games).length)return null
  let needsSave=false
  for(const slot of slots){
    const a=local.games[slot],b=cloud.games[slot]
    if(!b||a.label!==b.label||a.hints!==b.hints||a.mistakes!==b.mistakes||
      a.target?.seconds!==b.target?.seconds||a.target?.assisted!==b.target?.assisted||
      !['puzzle','cells','notes'].every(k=>sameList(a[k],b[k])))return null
    games[slot]={...a,elapsed:Math.max(a.elapsed,b.elapsed)}
    if(games[slot].elapsed!==b.elapsed)needsSave=true
  }
  const days=mergeDays(local.days,cloud.days)
  if(Object.keys(days).length!==Object.keys(cloud.days).length||
    Object.keys(days).some(day=>days[day]!==cloud.days[day]))needsSave=true
  return {progress:{games,slot:local.slot,days},needsSave}
}
