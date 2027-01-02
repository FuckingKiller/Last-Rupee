// A driver crossing any intermediate gate must have a forward exit.
import {story,dir,route,places as P} from '../.playtest/test.mjs'
import assert from 'node:assert/strict'
let count=0
for (const m of story.filter(m=>m.race)){
 const stops=[P[m.from],...m.steps.map(st=>P[st.p])]
 for(let j=1;j<stops.length-1;j++){
  const p=stops[j],back=route(p,stops[j-1])[1],ahead=route(p,stops[j+1])[1]
  const angle=Math.acos(Math.cos(dir(p,back)-dir(p,ahead)))*180/Math.PI
  assert(angle>=89.9,m.id+' hairpin at '+p.id+' · '+angle)
  count++
 }
}
console.log(count,'intermediate race gates with forward or right-angle exits.')
