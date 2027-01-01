import json,subprocess,glob,os,sys,wave,imageio_ffmpeg
from concurrent.futures import ThreadPoolExecutor
ff=imageio_ffmpeg.get_ffmpeg_exe(); D='/tmp/tts/'; os.makedirs(D+'mp3',exist_ok=True); L=json.load(open(D+'lines.json'))
def enc(l):
    f=D+'mp3/'+l['id']+'.mp3'
    if not os.path.exists(f): subprocess.run([ff,'-v','error','-y','-i',D+'out/'+l['id']+'.wav','-ac','1','-ar','24000','-c:a','libmp3lame','-b:a','24k','-write_xing','0','-id3v2_version','0',f],check=True)
with ThreadPoolExecutor(2) as ex: list(ex.map(enc,[l for l in L if os.path.exists(D+'out/'+l['id']+'.wav')]))
b=b'';ix={}
for l in L:
    f=D+'mp3/'+l['id']+'.mp3'
    if not os.path.exists(f): continue
    d=open(f,'rb').read(); w=wave.open(D+'out/'+l['id']+'.wav'); ix[l['id']]=[len(b),len(d),round(w.getnframes()/w.getframerate(),2)]; b+=d
o=sys.argv[1]+'/src/assets/voice/'; os.makedirs(o,exist_ok=True); open(o+'voices.bin','wb').write(b); json.dump(ix,open(o+'voices.json','w'),separators=(',',':')); print(len(ix),'lines',len(b),'bytes',round(sum(v[2] for v in ix.values())/60,1),'min')
for f in glob.glob(sys.argv[1]+'/src/assets/music/*.mp3'):
    if os.path.getsize(f)>330000: subprocess.run([ff,'-v','error','-y','-i',f,'-ac','1','-ar','32000','-c:a','libmp3lame','-b:a','56k','/tmp/m.mp3'],check=True); os.replace('/tmp/m.mp3',f) if os.path.getsize('/tmp/m.mp3')<os.path.getsize(f) else None
os.system('du -sh '+sys.argv[1]+'/src/assets/*')
