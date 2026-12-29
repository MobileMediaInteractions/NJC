import numpy as np, json, sys
import orch; from orch import Mix, load, pitch, SR, NOTE
P=orch.build()
for k in ("harp","glock"):
    med=np.median([x["mid"]-x["label"] for x in P[k]])
    for x in P[k]:
        if abs(x["mid"]-x["label"]-med)>.35: x["mid"]=x["label"]+med
json.dump(P,open("pitch.json","w"))
def n(s): 
    i=2 if s[1]=="#" else 1; return 12*(int(s[i:])+1)+NOTE[s[:i]]
TIMP={1:41.5,2:46.9,3:49.5,4:52.4,5:54.5}  # principal tones, from their 2:3:4 overtones
def timp(m,note,t,g,v=4,rr=1):
    d=min(TIMP,key=lambda k:abs(TIMP[k]-n(note))); v=3 if d==1 else v; m.hit(f"Percussion/Timpani/Timpani{d}_Hit_v{v}_rr{rr}_Sum.wav",t,g*1.9,.1,1.1,n(note)-TIMP[d])
def troll(m,note,t,dur,g,shape):
    a=[d for d in TIMP if not(d==5 and False)]; d=min(a,key=lambda k:abs(TIMP[k]-n(note))); a=load(f"samples/Percussion/Timpani/Rolls/Timpani{d}_Roll_v3_rr1_Sum.wav").copy(); r=2**((n(note)-TIMP[d])/12); q=np.arange(min(int(dur*SR),int(len(a)/r)-2))*r; k=q.astype(int); a=a[k]/np.abs(a).max(); a*=np.interp(np.linspace(0,1,len(a)),np.linspace(0,1,len(shape)),shape)[:,None]; m.put(a,t,g*.5,.15,1)
CY="VSCO 1 Percussion/varMetal/Cymbals/"; BD="VSCO 1 Percussion/drums/bass/"
def swell(m,end,dur,g):  # suspended cymbal recorded backwards in time: rises into the hit
    a=load("samples/"+CY+"susp/susp_hit_softmall_roll4_fff_long.wav"); a=a[:int(dur*SR)]/np.abs(a).max(); a=a*(np.linspace(0,1,len(a))**2.6)[:,None]; a[-int(.03*SR):]*=np.linspace(1,0,int(.03*SR))[:,None]; m.put(a,end-len(a)/SR,g*.5,-.2,1)
def strings(m,ch,t,d,v,shape=None,att=.12,rel=.5):
    for i,(ins,p) in enumerate(ch): m.note(ins,n(p),t,d,v,att,rel,{"vln":-.5,"trem":-.45,"vla":.12,"vc":.3,"cb":.35}[ins],1,shape)
def brass(m,ch,t,d,v,shape=None,att=.03,rel=.4):
    for ins,p in ch: m.note(ins,n(p),max(0,t-(.05 if att<=.05 else 0)),d+.05,v,att,rel,{"hn":-.3,"tpt":.2,"tbn":.3,"tuba":.3}[ins],1.15,shape)
def gliss(m,names,t0,t1,v,curve=1.0):
    for i,p in enumerate(names): m.note("harp",n(p),t0+(t1-t0)*(i/len(names))**curve,2.2,v*(.6+.4*i/len(names)),.002,1,-.6,1.2)
SCALE=["D","E","F#","A","B"]; run=lambda a,b:[f"{s}{o}" for o in range(a,b+1) for s in SCALE]
SW=[.1,.35,.8,1]; HOLD=[1,.92,.8,.62,.4]

def njc():   # the press: a machine rhythm, three strikes, a D major landing. 7 s
    m=Mix(7.5); T=(2.2,2.8,3.4)
    pat=["D3","A3","D3","E3","D3","A3","D4","A3"]; step=.15
    for i in range(int(2.1/step)):
        t=.1+i*step; v=.35+.45*t/2.1; p=pat[i%8]; m.note("cspic",n(p),t,.12,v,.002,.12,.4); m.note("laspic",n(p)+12,t,.12,v*.8,.002,.12,.1)
        if i%4==0: m.note("cspic",n("D2"),t,.2,v,.002,.2,.5); m.hit(BD+"bdrum_muted_mf_1.wav",t,.25+.3*t/2.1,0,.8)
        if i>=6 and i%2==0: m.note("vspic",n(p)+24,t,.12,v*.55,.002,.12,-.5)
    strings(m,[("cb","D2"),("vc","D3"),("vc","A3")],0,2.2,.5,SW)
    swell(m,T[0],1.2,.3); swell(m,T[2],1.0,.75)
    for t,mel,low,har in((T[0],"A4","A#1",["A#2","F3","D4"]),(T[1],"E5","C2",["C3","G3","E4"]),(T[2],"D5","D2",["D3","A3","F#4"])):
        last=t==T[2]; d=2.6 if last else .56; sh=HOLD if last else None; v=1 if last else .8
        brass(m,[("tpt",mel)],t,d,v*.75,sh); brass(m,[("hn",mel[:-1]+str(int(mel[-1])-1)),("hn",har[2]),("tbn",har[1]),("tbn",har[0])],t,d,v*.8,sh); brass(m,[("tuba",low)],t,d,v*.75,sh)
        strings(m,[("vln",mel),("vln",mel[:-1]+str(int(mel[-1])+1)),("vla",har[2]),("vc",har[1]),("vc",har[0]),("cb",low)],t,d+.1,v*.8,sh,.04,.5 if last else .15)
        timp(m,{"A#1":"A#2","C2":"C3","D2":"D3"}[low],t,.95 if last else .7); m.hit(BD+("bdrum_fff_1.wav" if last else "bdrum_f_1.wav"),t,1.9*(.9 if last else .6),0,1)
    m.hit(CY+"clash/crash_hit_fff_loose.wav",T[2],0.94,-.2,1,0,3.6,2.6); timp(m,"A2",T[2]+.6,.4,3); timp(m,"D3",T[2]+.9,.55,3)
    m.note("glock",n("D6"),T[2],2.5,.35,.002,1,.3); m.render("njc.wav",.27,2.3,auto=[(0,-12),(2.05,-7),(2.13,-5),(2.7,-5),(2.75,-3.5),(3.25,-4.5),(3.34,0),(8,0)])

def plus():  # the dial: a bright ostinato that finds its station, then one note more. 7.5 s
    m=Mix(8); T=(2.4,2.9,3.4,4.1); pat=["D5","A4","E5","A4","F#5","A4","E5","A4"]; step=.125
    for i in range(int(4.0/step)):
        t=.1+i*step; v=.22+.5*(t/4)**1.3; b="A#" if T[0]<=t<T[1] else "C" if T[1]<=t<T[2] else "D"
        p=pat[i%8]; p="F5" if p=="F#5" and b=="A#" else "G5" if p=="F#5" and b=="C" else p
        m.note("vspic",n(p),t,.1,v,.002,.12,-.55); 
        if i%2==0: m.note("laspic",n(p)-12,t,.1,v*.8,.002,.12,.1); m.note("harp",n(p)+12,t,1,v*.4,.002,.6,-.6,1.3)
        if t>1 and i%4==0: m.note("cspic",n(b+"3"),t,.15,v,.002,.15,.45); m.note("cspic",n(b+"2"),t,.15,v,.002,.15,.45)
    strings(m,[("cb","D2"),("vc","D3")],0,2.4,.45,SW); strings(m,[("trem","A5"),("trem","D5")],.6,1.8,.35,SW)
    swell(m,T[3],1.7,.9); gliss(m,run(3,6),T[3]-.85,T[3],.6,.9); troll(m,"D3",T[2],.72,.5,[.2,.5,1])
    for t,d,mel,low,har in((T[0],.5,"A4","A#1",["A#2","F3","D4"]),(T[1],.5,"E5","C2",["C3","G3","E4"]),(T[2],.7,"D5","D2",["D3","A3","E4"])):
        brass(m,[("hn",mel[:-1]+str(int(mel[-1])-1)),("hn",har[2]),("tbn",har[1])],t,d,.62); brass(m,[("tpt",mel)],t,d,.5); strings(m,[("vln",mel),("vla",har[2]),("vc",har[0]),("cb",low)],t,d+.05,.65,None,.05,.18); timp(m,{"A#1":"A#2","C2":"C3","D2":"D3"}[low],t,.45,3); m.note("glock",n(mel)+12,t,1.5,.35,.002,1,.3)
    t=T[3]; d=2.5; brass(m,[("tpt","F#5"),("tpt","D5"),("hn","A4"),("hn","F#4"),("hn","D4"),("tbn","A3"),("tbn","D3")],t,d,.72,HOLD); brass(m,[("tuba","D2")],t,d,.75,HOLD)
    strings(m,[("vln","F#6"),("vln","F#5"),("vln","E5"),("vla","A4"),("vla","D4"),("vc","A3"),("vc","D3"),("cb","D2")],t,d+.3,.75,HOLD,.03,.7)
    m.hit(CY+"clash/crash_hit_ff_loose.wav",t,0.85,-.2,1,0,3.4,2.6); m.hit(BD+"bdrum_fff_2.wav",t,1.9*(.9)); timp(m,"D3",t,.95)
    for p,o in(("F#6",0),("A6",.14),("D7",.28),("E7",.42),("F#7",.56)): m.note("glock",n(p),t+o,2.5,.34-.2*o,.002,1,.3,1.3)
    gliss(m,["D6","A5","F#5","E5","D5","A4","F#4","D4"],t+1.5,t+2.5,.3); m.render("njc-plus.wav",.30,2.6,auto=[(0,-3),(2.3,-3),(3.3,-3.5),(3.95,-4.5),(4.03,0),(9,0)])

def films(): # the lighthouse: a horn over dark water, two turns of the lamp, then the light arrives. 11 s
    m=Mix(11.5); T=(1.5,3.0,4.5,6.0)
    strings(m,[("cb","D2"),("cb","A2"),("vc","D2"),("vc","A2")],0,3.1,.5,[.05,.5,.75,.8],.6,.6); strings(m,[("vla","F4"),("vla","A3")],.8,2.3,.35,[.05,.5,.8,.7],.6,.5)
    m.hit(BD+"bdrum_roll-quietest.wav",0,.35,0,1.2,0,3,1.5); m.hit(CY+"susp/susp_hit_softmall_p.wav",.4,.18,-.3,1.4)
    m.note("hn",n("A3"),T[0],1.45,.5,.09,.35,-.3,1.7); m.note("hn",n("E4"),T[1],1.45,.5,.06,.35,-.3,1.7)
    for t in(T[0],T[1]): m.note("harp",n("D3") if t==T[0] else n("C3"),t,2.5,.4,.002,1,-.6,1.4); m.hit(BD+"bdrum_mp_1.wav",t,.5,0,1.2); m.note("harp",n("A5") if t==T[0] else n("E6"),t,2.5,.25,.002,1,-.6,1.5)
    strings(m,[("cb","C2"),("vc","C3"),("vc","G3"),("vla","E4"),("vln","C5"),("trem","G5")],T[1],1.55,.5,[.35,.6,.8,1],.25,.25)
    strings(m,[("cb","A#1"),("vc","A#2"),("vc","F3"),("vla","D4"),("vln","A4"),("vln","D5"),("trem","A5"),("trem","D6")],T[2],.8,.7,[.55,1],.12,.15); strings(m,[("cb","C2"),("vc","C3"),("vc","G3"),("vla","E4"),("vln","E5"),("vln","G5"),("trem","C6"),("trem","E6")],T[2]+.75,.75,.8,[.7,1],.08,.12)
    brass(m,[("hn","D4"),("hn","A3"),("tbn","F3"),("tbn","A#2"),("tuba","A#1")],T[2],.8,.7,[.5,1],.08,.12); brass(m,[("hn","G4"),("hn","E4"),("tbn","G3"),("tbn","C3"),("tuba","C2"),("tpt","E5")],T[2]+.75,.75,.8,[.65,1],.05,.1)
    troll(m,"D3",T[2]-.3,1.8,1.0,[.05,.25,.55,1]); swell(m,T[3],2.4,1.1); m.hit(BD+"bdrum_roll1.wav",T[2],.5,0,1,0,1.5,.1); gliss(m,run(3,6),T[3]-.7,T[3],.5)
    t=T[3]; d=2.7; H=[1,.95,.85,.7,.45]
    brass(m,[("tpt","D5"),("tpt","A4"),("hn","F#4"),("hn","D4"),("hn","A4"),("tbn","A3"),("tbn","F#3"),("tbn","D3"),("tuba","D2")],t,d,.9,H); strings(m,[("vln","D6"),("vln","D5"),("vln","A5"),("vla","F#4"),("vla","A4"),("vc","A3"),("vc","D3"),("cb","D2")],t,d+.4,.9,H,.03,1)
    m.hit(CY+"clash/crash_hit_fff_loose_2.wav",t,1.19,-.2,1,0,4.5,3.4); m.hit(BD+"bdrum_fff_1.wav",t,1.9*(1)); timp(m,"D3",t,1.1); timp(m,"A2",t+.75,.5,3); timp(m,"D3",t+1.1,.7,4,2)
    strings(m,[("vln","A5"),("vla","D4"),("vc","D3"),("cb","D2")],t+2.8,1.6,.32,[1,.7,.3],.4,.8)
    for i,(p,o) in enumerate((("A4",2.6),("E5",2.95),("D5",3.3),("D6",3.3))): m.note("harp",n(p),t+o,2.2,.38,.002,1,-.5,1.5)
    m.note("glock",n("D6"),t,2.5,.3,.002,1,.3); m.render("njc-films.wav",.36,3.2,fade=1.1,auto=[(0,0),(4.4,-1),(5.4,-6),(5.85,-7),(5.93,0),(12,0)])
def special(): # the map: a wire-room pulse in D minor, the three notes, then two hard steps down to the title. 9 s
    m=Mix(9.4); T=(2.4,3.0,3.6); L=4.8; step=.15; pat=["D3","D3","A3","D3","F3","D3","E3","D3"]
    for i in range(int(4.65/step)):
        t=.1+i*step; v=.34+.5*min(1,t/4.4); b=("A#" if T[0]<=t+.01<T[1] else "C" if T[1]<=t+.01<T[2] else "G" if 4.2<=t+.01<4.5 else "A" if t+.01>=4.5 else "D"); p=pat[i%8]
        if b=="C": p={"D3":"C3","A3":"G3","F3":"E3"}.get(p,p)
        if b=="G": p={"A3":"G3","F3":"G3","E3":"D3"}.get(p,p)
        if b=="A": p={"D3":"A2","F3":"E3"}.get(p,p)
        m.note("cspic",n(p),t,.11,v,.002,.12,.4); m.note("laspic",n(p)+12,t,.11,v*.7,.002,.12,.1)
        if i%4==0: m.note("cspic",n(b+"2"),t,.2,v,.002,.2,.5); m.hit(BD+"bdrum_muted_mf_1.wav",t,.35+.3*t/4.6,0,.7)
        if i%4 in(0,3) and t>.6: m.note("vspic",n("A5" if b!="C" else "G5"),t,.09,v*.5,.002,.1,-.55)
    strings(m,[("cb","D2"),("vc","D3"),("vc","A3")],0,2.4,.55,SW); strings(m,[("trem","D5"),("trem","F5")],.9,1.5,.35,SW); m.note("hn",n("A3"),1.2,1.1,.4,.2,.2,-.3,1.5,[.3,.7,1])
    swell(m,T[0],1.3,.45); m.hit(BD+"bdrum_roll-quietest.wav",0,.4,0,1,0,2.4,.4)
    for t,d,mel,low,har,v in((T[0],.55,"A4","A#1",["A#2","F3","D4"],.74),(T[1],.55,"E5","C2",["C3","G3","E4"],.78),(T[2],.6,"D5","D2",["D3","A3","F4"],.86),(4.2,.27,"G4","G1",["G2","D3","A#3"],.78),(4.5,.27,"E5","A1",["A2","E3","C#4"],.88)):
        brass(m,[("tpt",mel)],t,d,v*.75); brass(m,[("hn",mel[:-1]+str(int(mel[-1])-1)),("hn",har[2]),("tbn",har[1]),("tbn",har[0])],t,d,v*.82); brass(m,[("tuba",low[:-1]+"2" if low in("G1",) else low)],t,d,v*.7)
        strings(m,[("vln",mel),("vln",mel[:-1]+str(int(mel[-1])+1)),("vla",har[2]),("vc",har[1]),("vc",har[0]),("cb",low[:-1]+"2" if low in("G1",) else low)],t,d+.05,v*.8,None,.03,.15); timp(m,{"A#1":"A#2","C2":"C3","D2":"D3","G1":"G2","A1":"A2"}[low],t,.75*v); m.hit(BD+"bdrum_f_1.wav",t,1.1*v,0,1)
    strings(m,[("trem","D6"),("trem","A5")],T[2],1.2,.6,[.3,.6,1],.1,.08); troll(m,"A2",T[2]+.1,1.12,.9,[.1,.35,1]); swell(m,L,1.5,1.05)
    H=[1,.93,.82,.62,.36]; d=2.9; brass(m,[("tpt","D5"),("tpt","A4"),("hn","A4"),("hn","F4"),("hn","D4"),("tbn","A3"),("tbn","D3"),("tuba","D2")],L,d,.92,H); strings(m,[("vln","D6"),("vln","D5"),("vln","A5"),("vla","A4"),("vla","F4"),("vc","A3"),("vc","D3"),("cb","D2")],L,d+.4,.92,H,.03,.9)
    m.hit(CY+"clash/crash_hit_fff_loose_2.wav",L,1.05,-.2,1,0,4,3); m.hit(BD+"bdrum_fff_1.wav",L,1.95); timp(m,"D3",L,1.1); timp(m,"D3",L+.6,.55,3); timp(m,"A2",L+.9,.55,3); timp(m,"D3",L+1.2,.8,4,2); m.hit(BD+"bdrum_f_1.wav",L+1.2,.8)
    for i in range(12): m.note("cspic",n(pat[i%8]),L+1.2+i*step,.11,.5*(1-i/13),.002,.12,.4)
    m.dry*=[1.36,1.0]; m.wet*=[1.36,1.0]; m.render("njc-special.wav",.31,2.8,fade=1.0,auto=[(0,-5),(2.3,-5),(3.5,-4.5),(4.15,-5),(4.7,-5.5),(4.75,0),(10,0)])
for f in (njc,plus,films,special):
    if len(sys.argv)<2 or f.__name__ in sys.argv: f()
