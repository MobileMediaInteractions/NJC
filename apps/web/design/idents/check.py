# I can't listen, so check what the notes add up to: strongest pitch classes at each beat, clicks, and level over time.
import numpy as np; from orch import load,SR,_c; N="C C# D D# E F F# G G# A A# B".split()
for f,ts in(("njc",(2.2,2.8,3.4,4.5)),("njc-plus",(1.2,2.4,2.9,3.4,4.1,5)),("njc-special",(1.2,2.4,3.0,3.6,4.2,4.5,4.8,6.0)),("njc-films",(.8,1.7,3.2,4.6,5.35,6.05,7.5,9.6))):
    a=load(f+".wav"); m=a.mean(1); print(f,"length %.2f"%(len(m)/SR),"biggest sample jump %.3f"%np.abs(np.diff(m)).max(),"L/R balance %.2f dB"%(20*np.log10(a[:,0].std()/a[:,1].std())))
    print("  level per half second",[round(20*np.log10(np.sqrt((m[i:i+SR//2]**2).mean())+1e-9)) for i in range(0,len(m),SR//2)])
    for t in ts:
        s=m[int((t+.12)*SR):int((t+.5)*SR)]; S=np.abs(np.fft.rfft(s*np.hanning(len(s)),1<<18))**2; fr=np.fft.rfftfreq(1<<18,1/SR); c=np.zeros(12); b=(fr>110)&(fr<2200); mi=69+12*np.log2(fr[b]/440); w=(np.abs(mi-np.round(mi))<.35); np.add.at(c,(np.round(mi[w]).astype(int))%12,np.sqrt(S[b][w])/fr[b][w]**.2); o=c.argsort()[::-1][:5]; print("  %.2fs"%t," ".join(f"{N[i]}:{c[i]/c.max():.2f}" for i in o))
