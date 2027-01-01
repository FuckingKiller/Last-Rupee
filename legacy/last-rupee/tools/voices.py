# Records every line with Kokoro-82M (Apache 2.0). Each character is a different blend of voices.
import json, os, sys, time, numpy as np, soundfile as sf
import onnxruntime as rt
from kokoro_onnx import Kokoro
D='/tmp/tts/'; os.makedirs(D+'out', exist_ok=True)
o=rt.SessionOptions(); o.intra_op_num_threads=2
k=Kokoro.from_session(rt.InferenceSession(D+'kokoro.onnx', o, providers=['CPUExecutionProvider']), D+'voices.bin')
V={ # voice blend, speed, language
 'veer':({'am_michael':.62,'hm_omega':.38},1.02,'en-us'), 'bunty':({'hm_psi':.5,'am_puck':.5},1.12,'en-us'),
 'dada':({'am_onyx':.6,'hm_omega':.4},.9,'en-gb'), 'rohan':({'bm_daniel':.7,'am_fenrir':.3},1.02,'en-gb'),
 'meher':({'hf_alpha':.5,'af_heart':.5},.98,'en-us'), 'gauri':({'hf_beta':.45,'af_kore':.55},1.06,'en-us'),
 'ananya':({'af_nicole':.22,'hf_alpha':.38,'bf_emma':.4},.96,'en-gb'), 'roxy':({'af_bella':.75,'af_sky':.25},1.06,'en-us'),
 'tanya':({'bf_isabella':.75,'hf_beta':.25},.95,'en-gb'), 'kiara':({'af_sarah':.6,'bf_alice':.4},.98,'en-us'),
 'aaji':({'hf_beta':.55,'bf_lily':.45},.84,'en-gb'), 'guard':({'am_onyx':.55,'am_adam':.45},.98,'en-us'),
 'koli':({'bm_lewis':.65,'hm_omega':.35},.92,'en-gb'), 'riderm':({'bm_george':.6,'hm_psi':.4},1.02,'en-gb'),
 'riderf':({'af_nova':.6,'hf_beta':.4},1.03,'en-us'), 'manm':({'am_echo':.5,'hm_psi':.5},1.08,'en-us'),
 'manf':({'af_jessica':.6,'hf_alpha':.4},1.08,'en-us'), 'goon':({'am_fenrir':.7,'hm_omega':.3},1.02,'en-us') }
S={w:sum(k.get_voice_style(n)*np.float32(p) for n,p in b.items()) for w,(b,_,_) in V.items()}
L=json.load(open(D+'lines.json')); t0=time.time(); n=0; tot=0
for l in L:
    f=D+'out/'+l['id']+'.wav'
    if os.path.exists(f): continue
    b,sp,lang=V[l['who']]
    x=l['text'].replace('’',"'").replace('“','').replace('”','').replace('K. Mehta','Kay Mehta')
    try: a,r=k.create(x,voice=S[l['who']],speed=sp,lang=lang)
    except Exception as e: print('ERR',l,e,flush=True); continue
    e=np.where(np.abs(a)>.012)[0]
    if len(e): a=a[max(0,e[0]-700):e[-1]+2600]
    rms=np.sqrt((a[np.abs(a)>.02]**2).mean()+1e-9); a=np.tanh(a*min(6,.13/rms)*1.05)*.95
    a[:240]*=np.linspace(0,1,240); a[-1200:]*=np.linspace(1,0,1200)
    sf.write(f+'.tmp',a,r,format='WAV',subtype='PCM_16'); os.rename(f+'.tmp',f); n+=1; tot+=len(a)/r
    if n%20==0: print(n,'of',len(L),round(tot),'s audio',round(time.time()-t0),'s',flush=True)
print('ALL DONE',n,round(tot),flush=True)
