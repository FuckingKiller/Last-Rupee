import * as T from 'three'

// Reusable small stage properties. Geometry is built once for the session.
export function equipment(city) {
  const parts = new Map()
  for (const key of ['case','speaker','panel','switch','bench','proof','float','flask','lens']) {
    const g = new T.Group()
    parts.set(key,g)
    const part=(geo,color,x,y,z)=>{
      let mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.64}))
      mesh.position.set(x,y,z)
      mesh.castShadow=mesh.receiveShadow=true
      g.add(mesh)
      return mesh
    }
    const box=(w,h,d,...a)=>part(new T.BoxGeometry(w,h,d),...a)
    const cyl=(r,h,...a)=>part(new T.CylinderGeometry(r,r,h,18),...a)
    const ink='#15222e', metal='#adad9e', amber='#ffc757'
    if (key==='lens') {
      for(const x of [-1,1])for(const z of [-1,1]){
        box(.58,.045,.095,amber,.67*x,.055,.83*z)
        box(.095,.045,.58,amber,.91*x,.055,.6*z)
      }
    } else if (key==='float') {
      cyl(.055,1.5,metal,0,.75,0)
      part(new T.TorusGeometry(.38,.098,10,26),'#f84419',0,1,.13)
      for(let side of [-1,1])box(.2,.202,.22,'#fff1cb',.38*side,1,.13)
    } else if (key==='case') {
      box(.88,.38,.43,'#9b3920',0,.23,0)
      box(.9,.075,.46,ink,0,.35,0)
      box(.31,.085,.086,metal,0,.455,0)
      for(const x of [-.28,.28])box(.083,.17,.49,amber,x,.3,0)
    } else if(key==='speaker'){
      box(.83,1.47,.58,ink,0,.75,0)
      for(const y of [.48,1.12]){
        const r=y<1?.314:.195
        cyl(r,.62,metal,0,y,0).rotation.x=1.571
        cyl(r-.035,.645,'#27252a',0,y,0).rotation.x=1.571
        cyl(r*.3,.669,ink,0,y,0).rotation.x=1.571
      }
    } else if(key==='proof'){
      cyl(.049,1.7,metal,0,.86,0)
      box(1.24,.95,.14,ink,0,1.55,0)
      for(const k of [-1,1]){
        box(1.08,.79,.02,'#f4deb4',0,1.55,.077*k)
        for(let i=0;i<6;i++)box(i%3?.72:.48,.038,.02,i===0?'#bb4c22':ink,0,1.79-i*.099,.092*k)
        box(.19,.14,.02,'#be3c19',.32,1.29,.096*k).rotation.z=-.17
      }
    } else if(key==='bench'||key==='flask'){
      box(1.45,.087,.68,'#986742',0,.87,0)
      for(let x of [-.6,.6]) for(let z of [-.28,.28])box(.06,.87,.06,ink,x,.44,z)
      if(key==='flask'){
        cyl(.14,.47,metal,0,1.14,0)
        cyl(.1,.063,ink,0,1.4,0)
        for(let x of [-.45,.45])cyl(.063,.14,'#ad5933',x,.98,.12)
      } else {
        box(.84,.042,.49,'#8f2935',0,.941,0)
        box(.63,.025,.32,'#e6c58f',-.18,.978,0).rotation.y=.2
        cyl(.06,.15,'#eb9031',.59,.99,0)
      }
    } else {
      box(.94,1.32,.56,ink,0,.68,0)
      box(.88,.91,.6,'#687979',0,.83,0)
      for(let j=0;j<3;j++){
        box(.54,.066,.63,j===0?'#56ffb4':amber,0,1.12-j*.105,0)
        cyl(.079,.69,j===2?'#cf4222':ink,-.23+.23*j,.58,0).rotation.x=Math.PI/2
      }
    }
    g.visible=false
    city.add(g)
  }
  return stop=>{
    for(const [type,g] of parts){
      g.visible=stop?.type===type
      if(g.visible){g.position.set(stop.x,.029,stop.z);g.rotation.y=stop.h}
    }
  }
}
