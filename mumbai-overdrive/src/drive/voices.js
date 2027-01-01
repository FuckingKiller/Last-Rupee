import url from '../assets/drive/dialogue.bin?url'
import records from './cast.json'
import { bytes } from '../game/people'
import { sound } from '../game/audio'

let bank,active,analyser,ticket=0,mouth=0,spoken=null,current,watchdog
const wave=new Uint8Array(512)
const roles={veer:[0,.93,.98],asha:[1,1.04,1],meena:[2,.98,.9],meher:[3,1.07,.94],gauri:[4,.97,.97],roxy:[5,1.01,1.09],kiara:[6,1.03,.93],ananya:[7,1.1,.96],tanya:[8,1.05,1.04],damle:[9,.81,.91],bunty:[10,.91,1.06]}
const synth=()=>globalThis.speechSynthesis
function available(){
  try{return synth()?.getVoices().filter(v=>v.localService!==false&&/^en/i.test(v.lang)).sort((a,b)=>Number(/IN/i.test(b.lang))-Number(/IN/i.test(a.lang)))||[]}catch{return []}
}
export function prepareVoice(){
  available()
  bank??=bytes(url).catch(()=>null)
  return bank
}
export const speaking=line=>spoken===line
export function silence(){
  ticket++
  clearTimeout(watchdog)
  try{active?.stop()}catch{}
  if(current)try{synth()?.cancel()}catch{}
  active=current=spoken=null
  mouth=0
}
function device(line,settings,turn){
  if(turn!==ticket)return
  const finish=()=>{
    if(ticket!==turn)return
    clearTimeout(watchdog)
    current=spoken=null
  }
  try{
    const engine=synth()
    if(!engine||typeof SpeechSynthesisUtterance==='undefined')return finish()
    const u=current=new SpeechSynthesisUtterance(line.text)
    const [id,pitch,rate]=roles[line.who]||[0,1,1]
    const voices=available()
    if(voices.length)u.voice=voices[id%voices.length]
    u.lang=u.voice?.lang||'en-IN'
    u.pitch=pitch
    u.rate=rate
    u.volume=settings.volume??.8
    u.onend=u.onerror=finish
    // Some Android engines lose their completion event when the app is backgrounded.
    watchdog=setTimeout(()=>{if(turn===ticket&&current===u)silence()},Math.max(12000,line.text.length*180+5000))
    if(engine.paused)engine.resume()
    engine.speak(u)
  }catch{finish()}
}
export async function voice(line,settings){
  silence()
  if(!line?.text||settings.voices===false||settings.volume===0)return
  const turn=ticket,c=sound.ctx
  spoken=line
  const rec=records.find(r=>r.who===line.who&&r.text===line.text)
  if(rec&&c&&c.state==='running'){
    try{
      const all=await prepareVoice()
      if(turn!==ticket)return
      const buffer=await c.decodeAudioData(all.slice(rec.offset,rec.offset+rec.size).buffer)
      if(turn!==ticket)return
      if(!analyser||analyser.context!==c){
        analyser=c.createAnalyser()
        analyser.fftSize=512
        analyser.connect(sound.voiceBus)
      }
      active=c.createBufferSource()
      active.buffer=buffer
      active.connect(analyser)
      active.onended=()=>{if(ticket===turn)active=spoken=null}
      active.start()
      return
    }catch{}
  }
  device(line,settings,turn)
}
export function amplitude(){
  if(current&&synth()?.speaking)return .26+.24*Math.sin(performance.now()*.032)
  if(!active)return(mouth*=.68)
  analyser.getByteTimeDomainData(wave)
  let v=0
  for(let i=0;i<wave.length;i+=2)v+=(wave[i]-128)**2
  return(mouth+=.58*(Math.min(1,Math.sqrt(v/256)/22)-mouth))
}
