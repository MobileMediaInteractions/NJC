"""A small sampler for the VSCO 2 Community Edition recordings (CC0). Pitch is measured, not read from filenames."""
import numpy as np, subprocess, glob, os, re, json
SR=48000; FF=os.path.abspath("node_modules/ffmpeg-static/ffmpeg"); NOTE={n:i for i,n in enumerate(["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"])}
_c={}
def load(p):
    if p in _c: return _c[p]
    raw=subprocess.run([FF,"-v","error","-i",p,"-f","f32le","-ac","2","-ar",str(SR),"-t","14","-"],capture_output=True,check=True).stdout
    a=np.frombuffer(raw,dtype=np.float32).reshape(-1,2).astype(np.float64); e=np.abs(a).max(1); pk=e.max(); on=np.argmax(e>pk*0.03); a=a[max(0,on-int(.004*SR)):]; _c[p]=a; return a
def pitch(a,guess):
    """Finds the fundamental within about a semitone and a half of guess (in Hz), checking harmonics together."""
    m=a.mean(1); s=m[int(.25*SR):int(.25*SR)+65536]
    if len(s)<16384: s=m[:65536]
    n=1<<19; S=np.abs(np.fft.rfft(s*np.hanning(len(s)),n)); fs=guess*2**(np.linspace(-1.6,1.6,641)/12); sc=np.zeros(len(fs))
    for h in range(1,9): sc+=np.log(S[np.minimum((fs*h*n/SR).astype(int),len(S)-1)]+1e-6)/(h**.3)
    return fs[np.argmax(sc)],sc.max()
INST={}
SETS={"vln":("Strings/Violin Section/susVib/*_v{l}.wav",[1,2]),"trem":("Strings/Violin Section/Trem/*_v{l}.wav",[1,2]),"vspic":("Strings/Violin Section/Spic/*_v{l}_rr1.wav",[1,2]),"vla":("Strings/Viola Section/susvib/*_v{l}_1.wav",[1,2]),"laspic":("Strings/Viola Section/spic/*_v{l}_rr1.wav",[1,2]),"vc":("Strings/Cello Section/susvib/*_v{l}_1.wav",[1,3]),"cspic":("Strings/Cello Section/spic/*_v{l}_RR1.wav",[1,2]),"cb":("Strings/Solo Contrabass/SusVib/*_v{l}_rr1.wav",[1,3]),"hn":("Brass/F Horn/sus/*_v{l}_1.wav",[1,3]),"tbn":("Brass/Tenor Trombone/sus/*_v{l}_1.wav",[1,3]),"tpt":("Brass/Trumpet/susvib/*_v{l}_rr1.wav",[1,2]),"tuba":("Brass/Tuba/sus/*_v{l}_rr1_Mid.wav",[1,3]),"fl":("Woodwinds/Flute/susvib/*_v{l}_1.wav",[1]),"harp":("Strings/Harp/*.wav",[1]),"glock":("Percussion/Glock/*.wav",[1])}
def build():
    if os.path.exists("pitch.json"): return json.load(open("pitch.json"))
    out={}
    for k,(pat,layers) in SETS.items():
        out[k]=[]
        for li,l in enumerate(layers):
            for p in sorted(glob.glob("samples/"+pat.format(l=l))):
                m=re.search(r"_([A-G]#?)(\d)(?=[_.])",p); mid=12*(int(m[2])+2)+NOTE[m[1]]; a=load(p); f0=440*2**((mid-69)/12)
                f,_=pitch(a,f0); out[k].append(dict(p=p,l=li,mid=69+12*np.log2(f/440),label=mid,dur=len(a)/SR,rms=float(np.sqrt((a[:SR*2]**2).mean()))))
        d=[x["mid"]-x["label"] for x in out[k]]; print(k,len(d),"tuning offset median %.2f max %.2f"%(np.median(d),np.max(np.abs(np.array(d)-np.median(d)))),"shortest %.1fs"%min(x["dur"] for x in out[k]))
    json.dump(out,open("pitch.json","w")); return out
class Mix:
    def __init__(s,length): s.n=int(length*SR); s.dry=np.zeros((s.n+SR*4,2)); s.wet=np.zeros((s.n+SR*4,2)); s.P=build()
    def put(s,a,t,g,pan,send):
        i=int(t*SR); a=a*g; m=a.mean(1,keepdims=True); a=m+(a-m)*.8; l=np.cos((pan+1)*np.pi/4)*1.414; r=np.sin((pan+1)*np.pi/4)*1.414; a=a*[l,r]; e=min(len(a),len(s.dry)-i); s.dry[i:i+e]+=a[:e]; s.wet[i:i+e]+=a[:e]*send
    def note(s,inst,midi,t,dur,vel=.7,att=.03,rel=.35,pan=0,send=1,shape=None):
        c=[x for x in s.P[inst] if x["l"]==(max(x["l"] for x in s.P[inst]) if vel>.55 else 0)]; x=min(c,key=lambda x:abs(x["mid"]-midi)); a=load(x["p"]); r=2**((midi-x["mid"])/12); need=int((dur+rel)*SR); src=np.arange(need)*r
        L=len(a)-int(.35*SR)
        if src[-1]>=L and inst not in("harp","glock","vspic","laspic","cspic"):
            # loop the steady middle with a crossfade
            lo,hi=int(L*.35),int(L*.85); xf=int(.25*SR); body=a[lo:hi].copy(); w=np.linspace(0,1,xf)[:,None]; body[-xf:]=body[-xf:]*np.sqrt(1-w)+a[lo-xf:lo]*np.sqrt(w); reps=int(src[-1]//(hi-lo))+2; a=np.concatenate([a[:lo]]+[body]*reps)
        ok=src<len(a)-2; src=src[ok]; k=src.astype(int); fr=(src-k)[:,None]; y=a[k]*(1-fr)+a[k+1]*fr; n=len(y); env=np.ones(n); A=int(att*SR); env[:min(A,n)]*=np.sin(np.linspace(0,np.pi/2,A))[:n]**2; q=int(dur*SR)
        if n>q: env[q:]*=np.cos(np.linspace(0,np.pi/2,n-q))**2
        if shape is not None: env*=np.interp(np.arange(n)/SR/max(dur,.01),np.linspace(0,1,len(shape)),shape)
        s.put(y*env[:,None],t,vel*.085/max(x["rms"],1e-4),pan,send)
    def hit(s,p,t,g=1,pan=0,send=1,pitchsemi=0,length=None,rev=False,fade=.3):
        a=load("samples/"+p).copy(); a=a/np.abs(a).max()
        if pitchsemi:
            r=2**(pitchsemi/12); q=np.arange(int(len(a)/r)-2)*r; k=q.astype(int); f=(q-k)[:,None]; a=a[k]*(1-f)+a[k+1]*f
        if length: a=a[:int(length*SR)]; k=min(len(a),int(fade*SR)); a[-k:]*=np.linspace(1,0,k)[:,None]
        s.put(a,t,g*.5,pan,send)
    def render(s,path,wet=.30,rt=2.6,lufs=-18,fade=.8,auto=None):
        if auto:
            T,D=zip(*auto); k=(10**(np.interp(np.arange(len(s.dry))/SR,T,D)/20))[:,None]; s.dry*=k; s.wet*=k
        g=np.random.default_rng(7); N=int(rt*1.25*SR); t=np.arange(N)/SR; ir=np.zeros((N,2)); F=np.fft.rfftfreq(N,1/SR)
        for lo,hi,k in((60,400,1.1),(400,1600,1.0),(1600,5000,.72),(5000,12000,.42)):
            z=np.fft.rfft(g.standard_normal((N,2)),axis=0); z*=(((F>lo)&(F<hi))[:,None]); ir+=np.fft.irfft(z,N,axis=0)*np.exp(-6.9*t/(rt*k))[:,None]
        ir*=np.minimum(1,t/.03)[:,None]; ir/=np.sqrt((ir**2).sum(0)); n=1<<int(np.ceil(np.log2(len(s.wet)+N))); W=np.fft.irfft(np.fft.rfft(s.wet,n,axis=0)*np.fft.rfft(ir,n,axis=0),n,axis=0); pre=int(.022*SR); out=s.dry.copy(); out[pre:]+=W[:len(out)-pre]*wet*1.6; out=out[:s.n]
        Fo=np.fft.rfft(out,axis=0); fr=np.fft.rfftfreq(len(out),1/SR); Fo*=(1/(1+(24/np.maximum(fr,.1))**4))[:,None]; out=np.fft.irfft(Fo,len(out),axis=0)
        k=int(fade*SR); out[-k:]*=(np.cos(np.linspace(0,np.pi/2,k))**2)[:,None]; pk=np.abs(out).max(); out=out/pk*.9
        subprocess.run([FF,"-v","error","-y","-f","f32le","-ac","2","-ar",str(SR),"-i","-","-c:a","pcm_f32le",path+".raw.wav"],input=out.astype(np.float32).tobytes(),check=True)
        def meas(p):
            e=subprocess.run([FF,"-hide_banner","-i",p,"-af","ebur128=peak=true","-f","null","-"],capture_output=True,text=True).stderr; e=e[e.rindex("Summary"):]; return float(re.search(r"I:\s+(-?[\d.]+)",e)[1]),float(re.search(r"Peak:\s+(-?[\d.]+)",e)[1])
        I,_=meas(path+".raw.wav"); gain=lufs-I
        subprocess.run([FF,"-v","error","-y","-i",path+".raw.wav","-af",f"volume={gain}dB,alimiter=limit=0.8:attack=4:release=120:level=false","-c:a","pcm_s16le","-ar",str(SR),path],check=True); print(path,"gain %.1f dB"%gain,"loudness %.1f LUFS, true peak %.1f dBTP"%meas(path))
if __name__=="__main__": build()
