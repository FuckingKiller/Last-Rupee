"""Build byte-addressed game speech banks from private WAVs and timed line sheets.
Usage: python tools/pack-dialogue.py /path/to/takes. Requires numpy and ffmpeg.
Each sheet is a JSON list of {start,end,text}. Same-stem WAV required.
Never include a saved voice identity, private service receipt or continuation."""
from pathlib import Path
import json,sys,re,subprocess
import numpy as np
root=Path(sys.argv[1])
target=Path('src/assets/drive')
rate=24000
lines={}
for p in sorted(root.glob('*.json'),key=lambda f: ('6' in f.stem, 'pick' in f.stem, f.stem)):
    who=re.split(r'\d',p.stem)[0]
    rows=json.loads(p.read_text())
    data=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',str(p.with_suffix('.wav')),'-ac','1','-ar',str(rate),'-f','s16le','pipe:1']),'<i2').astype(np.float32)
    for i,row in enumerate(rows):
        a=round(rate*((row['start']+rows[i-1]['end'])*.5 if i else 0))
        b=round(rate*((row['end']+rows[i+1]['start'])*.5 if i+1<len(rows) else row['end']+.7))
        clip=data[a:b].copy()
        # Keep air either side of the spoken phrase and let plosives decay.
        voiced=np.flatnonzero(np.abs(clip)>max(49,np.max(abs(clip))*.007))
        assert len(voiced)>rate*.05,(p,i)
        clip=clip[max(0,voiced[0]-2400):voiced[-1]+5100]
        clip *= min(27100/np.max(abs(clip)),3210/np.sqrt(np.mean(clip**2)))
        clip[:145]*=np.linspace(0,1,145)
        clip[-380:]*=np.linspace(1,0,380)
        lines[who,row['text']]=clip
manifest=[]
banks=[bytearray()]
for (who,text),clip in lines.items():
    mp3=subprocess.run(['ffmpeg','-v','error','-ar',str(rate),'-ac','1','-f','s16le','-i','-','-codec:a','libmp3lame','-b:a','48k','-write_xing','0','-map_metadata','-1','-id3v2_version','0','-f','mp3','-'],input=clip.astype('<i2').tobytes(),stdout=subprocess.PIPE,check=True).stdout
    if len(banks[-1])+len(mp3)>1000000:banks.append(bytearray())
    manifest.append(dict(who=who,text=text,bank=len(banks)-1,offset=len(banks[-1]),size=len(mp3),secs=round(len(mp3)/6000,3)))
    banks[-1].extend(mp3)
for i,data in enumerate(banks):
    (target / ('dialogue'+(str(i) if i else '')+'.bin')).write_bytes(data)
Path('src/drive/cast.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
print(len(lines),'lines',len(set(k for k,t in lines)),'speakers',round(sum(m['secs'] for m in manifest),2),'seconds',[len(b) for b in banks])
