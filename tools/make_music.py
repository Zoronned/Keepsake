"""Composes and renders the built-in music. Notes are original; instruments are FluidR3 GM (MIT).
usage: make_music.py OUTDIR [track ...]"""
import sys, os, json, subprocess, tempfile, random
import numpy as np, mido
from scipy.signal import fftconvolve, butter, sosfilt
from scipy.io import wavfile
SR=48000; SF='/usr/share/sounds/sf2/FluidR3_GM.sf2'
N={'C':0,'Db':1,'D':2,'Eb':3,'E':4,'F':5,'Gb':6,'F#':6,'G':7,'Ab':8,'A':9,'Bb':10,'B':11,'C#':1}
def chord(s):
    root,_,bass=s.partition('/'); r=root[:2] if len(root)>1 and root[1] in 'b#' else root[:1]; q=root[len(r):]
    iv={'':[0,4,7],'m':[0,3,7],'7':[0,4,7,10],'maj7':[0,4,7,11],'m7':[0,3,7,10],'sus4':[0,5,7],'sus2':[0,2,7],'add9':[0,4,7,14],'m9':[0,3,7,10,14],'6':[0,4,7,9]}[q]
    return N[r],[ (N[r]+i)%12 for i in iv], N[bass] if bass else N[r]
def near(pc,c):  # pitch of class pc closest to c
    return min((p for p in range(pc,128,12)),key=lambda p:abs(p-c))
def voicing(ch,c,n=3):
    _,pcs,_=chord(ch); return sorted(set(near(p,c) for p in pcs[:max(n,3)]))[:n]
class Part:
    def __init__(s,prog,gain=1,pan=0,rev=.25,drum=False,ch=None): s.p=prog;s.g=gain;s.pan=pan;s.rev=rev;s.drum=drum;s.n=[];s.hp=0;s.lp=0;s.duck=0;s.wav=None;s.cc=[]
    def add(s,t,d,p,v): s.n.append((t,d,int(p),max(1,min(127,int(v)))))
class Track:
    def __init__(s,bpm,meter,bars,seed=1): s.b=60/bpm;s.bpm=bpm;s.m=meter;s.bars=bars;s.parts={};s.r=random.Random(seed);s.kicks=[]
    def part(s,name,*a,**k): s.parts[name]=Part(*a,**k); return s.parts[name]
    def t(s,bar,beat): return (bar*s.m+beat)*s.b
    def note(s,part,bar,beat,dur,p,v,hum=.008):
        s.parts[part].add(max(0,s.t(bar,beat)+s.r.gauss(0,hum)),dur*s.b,p,v+s.r.gauss(0,3))
    def strum(s,part,bar,beat,dur,ps,v,spread=.012,up=False):
        for i,p in enumerate(reversed(ps) if up else ps): s.parts[part].add(s.t(bar,beat)+i*spread+s.r.uniform(0,.004),dur*s.b,p,v-i*2+s.r.gauss(0,3))
def render_part(tr,p,total):
    mid=mido.MidiFile(ticks_per_beat=960); t=mido.MidiTrack(); mid.tracks.append(t); ch=9 if p.drum else 0
    if not p.drum: t.append(mido.Message('program_change',program=p.p,channel=0,time=0))
    ev=[]
    for a,d,n,v in p.n: ev.append((a,1,n,v)); ev.append((a+d,0,n,0))
    for a,c,v in p.cc: ev.append((a,2,c,v))
    ev.sort(key=lambda e:(e[0],e[1])); last=0
    for a,k,n,v in ev:
        tick=int(round(a/0.5*960)); dt=max(0,tick-last); last=max(last,tick)
        t.append(mido.Message('control_change',control=n,value=int(v),channel=ch,time=dt) if k==2 else mido.Message('note_on' if k else 'note_off',note=n,velocity=v,channel=ch,time=dt))
    with tempfile.TemporaryDirectory() as d:
        mid.save(d+'/a.mid'); subprocess.run(['fluidsynth','-ni','-q','-R','0','-C','0','-g','0.6','-r',str(SR),'-F',d+'/a.wav',SF,d+'/a.mid'],check=True,capture_output=True)
        _,w=wavfile.read(d+'/a.wav')
    w=w.astype(np.float32)/32768; o=np.zeros((total,2),np.float32); n=min(total,len(w)); o[:n]=w[:n]; return o
def ir(sec,seed,dark=5200):
    r=np.random.default_rng(seed); n=int(sec*SR); t=np.arange(n)/SR
    x=r.standard_normal((n,2)).astype(np.float32)*np.exp(-6.2*t/sec)[:,None]; x[:int(.02*SR)]*=.15
    x=sosfilt(butter(2,dark,'low',fs=SR,output='sos'),x,axis=0); x=sosfilt(butter(1,220,'high',fs=SR,output='sos'),x,axis=0)
    return (x/np.sqrt((x**2).sum(0))).astype(np.float32)
def mix(tr,out,tail=4,rsec=2.6):
    total=int((tr.bars*tr.m*tr.b+tail)*SR); dry=np.zeros((total,2),np.float32); wet=dry.copy()
    for name,p in tr.parts.items():
        w=render_part(tr,p,total) if p.wav is None else p.wav(total)
        rms=np.sqrt((w**2).mean()*len(w)/max(1,(np.abs(w).max(1)>1e-3).sum()))+1e-9; w=w*(.1/rms)*p.g
        if p.hp: w=sosfilt(butter(2,p.hp,'high',fs=SR,output='sos'),w,axis=0)
        if p.lp: w=sosfilt(butter(2,p.lp,'low',fs=SR,output='sos'),w,axis=0)
        if p.duck and tr.kicks:
            e=np.ones(total,np.float32); L=int(.28*SR); c=1-p.duck*(1-np.linspace(0,1,L)**1.4)
            for k in tr.kicks:
                a=int(k*SR); b=min(total,a+L); e[a:b]=np.minimum(e[a:b],c[:b-a])
            w=w*e[:,None]
        a=(p.pan+1)*np.pi/4; w=w*np.array([np.cos(a),np.sin(a)])*1.414
        dry+=w.astype(np.float32); wet+=(w*p.rev).astype(np.float32)
    v=np.stack([fftconvolve(wet[:,c],ir(rsec,7)[:,c])[:total] for c in (0,1)],1)
    x=dry+v*1.6; x=sosfilt(butter(2,32,'high',fs=SR,output='sos'),x,axis=0)
    x/=np.sqrt((x**2).mean())/.13; x=np.tanh(x*.9)/.9
    n=int(1.8*SR); x[-n:]*=(np.linspace(1,0,n)**1.5)[:,None]; x*=.89/np.abs(x).max()
    f=out+'.wav'; wavfile.write(f,SR,(x*32767).astype(np.int16))
    subprocess.run(['ffmpeg','-y','-v','error','-i',f,'-ar','48000','-c:a','aac','-b:a','144k','-movflags','+faststart',out+'.m4a'],check=True)
def synth_drum(tr,kind,hits,seed=3):
    """hits: [(time,vel)] ; electronic drums made from sine and noise."""
    def f(total):
        r=np.random.default_rng(seed); n=int(.5*SR); t=np.arange(n)/SR; z=r.standard_normal(n)
        if kind=='kick': s=np.sin(2*np.pi*(48*t+ (150/38)*(1-np.exp(-38*t))))*np.exp(-9*t)+.12*z*np.exp(-300*t)
        elif kind=='clap':
            e=sum(np.where(t>=d,np.exp(-(t-d)*q),0) for d,q in((0,140),(.011,140),(.022,18))); s=sosfilt(butter(2,[900,5200],'band',fs=SR,output='sos'),z)*e
        elif kind=='hat': s=sosfilt(butter(4,7500,'high',fs=SR,output='sos'),z)*np.exp(-55*t)
        else: s=sosfilt(butter(2,[4500,11000],'band',fs=SR,output='sos'),z)*np.sin(np.pi*np.clip(t/.09,0,1))
        o=np.zeros(total,np.float32)
        for a,v in hits:
            i=int(a*SR); j=min(total,i+n)
            if j>i: o[i:j]+=(s[:j-i]*v).astype(np.float32)
        return np.stack([o,o],1)
    return f

def first_light():
    # tender piano with strings, D major
    T=Track(76,4,52,1); T.part('piano',0,1.25,0,.35); T.part('mel',0,1.15,.08,.45); T.part('str',48,.62,-.15,.5); T.part('cel',42,.55,.25,.4); T.part('vln',49,.4,-.3,.6); T.part('harp',46,.4,.35,.5)
    A=['D','A/C#','Bm','G','D','A/C#','G','A']; B=['Bm','G','D','A','Bm','G','Em7','Asus4']
    seq=A+A+B+A+B+A; end=['D','G','D','D']; ch=(A[:8]+A+B+A+B+A)[:48]+end
    lev=[0]*8+[1]*8+[2]*8+[2]*8+[3]*8+[3]*8+[0]*4
    for b,c in enumerate(ch):
        r,p,ba=chord(c); L=lev[b]; low=near(ba,43); v=voicing(c,60); up=voicing(c,67)
        T.note('piano',b,0,3.8,low,56+L*5)
        if L>=2: T.note('piano',b,0,3.8,low-12,48+L*5)
        if b<50:
            pat=[low+12 if low+12<v[0] else v[0],v[1],up[1],v[2],up[2],v[2],up[1],v[1]]
            for i,q in enumerate(pat): 
                if L or i%2==0: T.note('piano',b,i*.5,1.4,q,(44 if i%2 else 50)+L*5)
        else:
            T.strum('piano',b,0,4,[low]+v+[up[-1]],50,.09 if b==51 else .04)
        if L>=1:
            for q in v: T.note('str',b,0,4.05,q,46+L*10,.02)
        if L>=2: T.note('cel',b,0,4.05,near(ba,48),60+L*8,.02)
    M=[(0,1.5,78),(1.5,.5,76),(2,2,74),(4,1.5,76),(5.5,.5,74),(6,2,73),(8,1.5,74),(9.5,.5,73),(10,1,71),(11,1,74),(12,3,71),(16,1.5,78),(17.5,.5,79),(18,2,81),(20,1.5,76),(21.5,.5,78),(22,2,76),(24,2,74),(26,2,71),(28,3,73)]
    M2=[(0,2,78),(2,1,81),(3,1,83),(4,2.5,79),(6.5,.5,78),(7,1,79),(8,2,81),(10,1,78),(11,1,74),(12,3,76),(16,2,78),(18,1,81),(19,1,86),(20,2.5,83),(22.5,.5,81),(23,1,79),(24,2,79),(26,2,78),(28,3,76)]
    for s,m,v in((8,M,66),(16,M2,74),(24,M,74),(32,M2,84),(40,M,80)):
        for bt,d,p in m:
            T.note('mel',s,bt,d+.3,p,v)
            if s>=32: T.note('vln',s,bt,d+.1,p,v-14,.02); T.note('mel',s,bt,d,p+12,v-26)
    for b in range(32,48):
        for i,q in enumerate(voicing(ch[b],74)): T.note('harp',b,2+i*.5,1.5,q,50)
    for bt,d,p in((0,2,78),(2,2,81),(4,2,83),(6,2,79),(8,4,78),(12,4,86)): T.note('mel',48,bt,d+.4,p,58)
    return T,[[0,8,.25],[8,8,.4],[16,8,.6],[24,8,.6],[32,8,.95],[40,8,.8],[48,4,.2]],48

def golden_hour():
    # fingerpicked guitar, G major
    T=Track(100,4,60,2); T.part('gtr',25,1.15,-.25,.2); T.part('gt2',24,.7,.4,.25); T.part('bass',32,.8,0,.05); T.part('glk',9,.32,.3,.5); T.part('mel',11,.0001,.1,.4); T.part('pno',0,.75,.1,.3); T.part('str',48,.42,0,.5)
    A=['G','D/F#','Em7','Cadd9']; B=['C','G','D','Em7','C','G','D','D']; ch=A*4+B+A*4+B+B; ch=ch[:56]+['C','D','G','G']
    lev=[0]*8+[1]*8+[2]*8+[1]*4+[2]*12+[3]*16+[0]*4; shk=[];kick=[];clap=[]
    for b,c in enumerate(ch):
        L=lev[b]; _,p,ba=chord(c); low=near(ba,43); v=voicing(c,59); u=voicing(c,67)
        pat=[(0,low),(.5,v[1]),(1,u[1]),(1.5,v[2]),(2,low+12 if low<43 else v[0]),(2.5,u[2]),(3,v[2]),(3.5,u[1])]
        if b<58:
            for bt,q in pat: T.note('gtr',b,bt,1.2,q,66 if bt%2==0 else 56)
            if L>=2:
                for bt,up in((0,0),(1,0),(1.5,1),(2.5,1),(3,0),(3.5,1)): T.strum('gt2',b,bt,.45,u,58+L*4 if bt in(1,3) else 48+L*3,.009,up)
        else: T.strum('gtr',b,0,4,[low]+v+u[1:],62,.05)
        if L>=1:
            for bt,d in((0,1.4),(1.5,.5),(2,1.9)): T.note('bass',b,bt,d,near(ba,36),70)
            for i in range(8): shk.append((T.t(b,i*.5),.5+.5*(i%2)))
        if L>=2:
            for bt in(0,2,2.5) if L==3 else(0,2): kick.append((T.t(b,bt),1))
            for bt in(1,3): clap.append((T.t(b,bt),.9))
            for q in v: T.note('str',b,0,4,q,50+L*6,.02)
    H=[(0,.5,74),(.5,.5,76),(1,1,79),(2,1.5,78),(3.5,.5,74),(4,1,76),(5,1,74),(6,2,69),(8,.5,71),(8.5,.5,74),(9,1,79),(10,1.5,78),(11.5,.5,76),(12,3,74)]
    H2=[(0,1,79),(1,.5,81),(1.5,1.5,83),(3,1,79),(4,1,83),(5,1,81),(6,2,79),(8,1,78),(9,.5,79),(9.5,1.5,81),(11,1,78),(12,3,79),(16,1,79),(17,.5,81),(17.5,1.5,83),(19,1,86),(20,1,83),(21,1,81),(22,2,79),(24,1,78),(25,1,81),(26,2,86),(28,3,81)]
    for s,m,v in((4,H,58),(8,H,62),(12,H,66),(16,H2,74),(24,H,66),(28,H,70),(32,H,72),(36,H,74),(40,H2,80),(48,H2,84)):
        for bt,d,p in m:
            T.note('pno',s,bt,d+.2,p,v)
            if s>=16: T.note('glk',s,bt,d,p+12,v-18)
    for bt,d,p in((0,2,76),(2,2,79),(4,2,78),(6,2,74),(8,6,79)): T.note('pno',56,bt,d,p,60)
    for n,k,h,g in(('shk','shaker',shk,.16),('kick','kick',kick,.8),('clap','clap',clap,.3)): T.part(n,0,g,0,.12).wav=synth_drum(T,k,h)
    T.parts.pop('mel'); return T,[[0,8,.3],[8,8,.5],[16,8,.8],[24,4,.5],[28,12,.7],[40,16,1],[56,4,.2]],56

def grand_day():
    # orchestral build, C minor to E flat
    T=Track(84,4,52,3); T.part('pno',0,.95,0,.35); T.part('ost',48,.75,-.3,.35); T.part('vla',48,.5,.3,.35); T.part('cel',42,.7,.25,.3); T.part('bas',43,.6,.1,.25); T.part('hrn',60,.6,-.2,.55); T.part('chr',52,.42,0,.7); T.part('vln',48,.7,-.25,.5); T.part('tmp',47,.75,.05,.45); T.part('tpt',61,.3,.2,.5)
    A=['Cm','Ab','Eb','Bb']; B=['Ab','Bb','Cm','Eb/G','Ab','Bb','Eb','Eb']; ch=A*4+B+A*2+B+B+['Ab','Bb','Eb','Eb']
    ch=ch[:48]+['Ab','Bb','Eb','Eb']; lev=[0]*8+[1]*8+[2]*8+[2]*8+[3]*8+[4]*8+[0]*4
    for b,c in enumerate(ch):
        L=lev[b]; _,p,ba=chord(c); v=voicing(c,60); u=voicing(c,67); low=near(ba,40)
        T.note('pno',b,0,3.9,low,60+L*6); T.note('pno',b,0,3.9,low+12,54+L*5)
        if b<48:
            for i in range(8): T.note('pno',b,i*.5,.9,[u[0],u[2],u[1],u[2]][i%4],46+L*6+(6 if i%4==0 else 0))
        else: T.strum('pno',b,0,4,v+u,58,.05)
        if L>=1:
            for i in range(16 if L>=2 else 8):
                st=.25 if L>=2 else .5; T.note('ost',b,i*st,st*.8,[v[0],v[1],v[2],v[1]][i%4],52+L*9+(12 if i%4==0 else 0))
            T.note('cel',b,0,4.05,near(ba,48),60+L*9,.02)
        if L>=2:
            for q in v: T.note('vla',b,0,4.05,q,52+L*8,.02)
            T.note('bas',b,0,4.05,near(ba,33),64+L*8,.02)
            T.note('tmp',b,0,1.5,near(ba,41),70+L*8)
            if L>=3:
                for bt in(2.5,3,3.5): T.note('tmp',b,bt,.4,near(ba,41),60+L*7)
        if L>=3 or b>=48:
            for q in u: T.note('chr',b,0,4.05,q,58+L*8,.03)
            for q in v[1:]: T.note('hrn',b,0,4,q-12 if q>62 else q,60+L*8,.02)
    M=[(0,3,75),(3,1,77),(4,3,72),(7,1,75),(8,2,79),(10,2,77),(12,3,74)]
    M2=[(0,2,72),(2,2,75),(4,2,77),(6,2,74),(8,3,75),(11,1,77),(12,3,79),(16,2,80),(18,2,79),(20,2,77),(22,2,74),(24,6,75)]
    for s,m,v,dbl in((4,M,60,0),(8,M,66,0),(12,M,70,1),(16,M2,76,1),(24,M,78,1),(28,M,80,1),(32,M2,92,2),(40,M2,104,2)):
        for bt,d,p in m:
            T.note('pno' if s<12 else 'vln',s,bt,d+.1,p,v,.015)
            if dbl: T.note('vln',s,bt,d+.1,p,v,.02)
            if dbl==2: T.note('vln',s,bt,d+.1,p+12,v-8,.02); T.note('tpt',s,bt,d,p,v-14,.02)
    for bt,d,p in((0,4,72),(4,4,74),(8,8,75)): T.note('vln',48,bt,d,p,62)
    return T,[[0,8,.2],[8,8,.4],[16,8,.65],[24,8,.65],[32,8,.9],[40,8,1],[48,4,.25]],48

def little_steps():
    # playful pizzicato and marimba, F major
    T=Track(120,4,68,4); T.part('piz',45,1,-.2,.22); T.part('mar',12,.7,.3,.22); T.part('gtr',24,.75,-.4,.15); T.part('bass',32,.75,0,.05); T.part('glk',9,.35,.35,.4); T.part('wh',73,.42,.05,.35); T.part('pno',0,.5,.1,.2); T.part('cla',71,.4,-.1,.3)
    A=['F','C/E','Dm','Bb']; B=['Bb','C','F','Dm','Bb','C','F','F']; ch=(A*4+B+A*4+B+B+A*2)[:64]+['Bb','C','F','F']; ch=ch if len(ch)==68 else (ch[:-4]+A*4)[:64]+['Bb','C','F','F']
    lev=[0]*8+[1]*8+[2]*8+[1]*8+[2]*8+[3]*24+[1]*4; clap=[];kick=[];shk=[]
    for b,c in enumerate(ch):
        L=lev[b]; _,p,ba=chord(c); v=voicing(c,65); u=voicing(c,72); low=near(ba,41)
        if b>=66:
            if b==66: 
                for pt in('piz','pno','gtr'): T.strum(pt,b,0,.6,[low]+v,84,.01)
                T.note('glk',b,0,2,89,70)
            continue
        T.note('piz',b,0,.4,low,80); T.note('piz',b,2,.4,near(ba+7,41),72)
        for bt in(1,3): 
            for q in v: T.note('piz',b,bt,.3,q,62)
        if L>=1:
            for bt,up in((.5,1),(1,0),(1.5,1),(2.5,1),(3,0),(3.5,1)): T.strum('gtr',b,bt,.3,v,56+L*5,.008,up)
            for bt in((0,1.5,2,3) if L>1 else(0,2)): T.note('bass',b,bt,.7,near(ba,36),72)
        if L>=2:
            for i in range(8): T.note('mar',b,i*.5,.4,[u[0],u[2],u[1],u[2],u[0]+12,u[2],u[1],u[2]][i],58)
            for bt in(0,2): kick.append((T.t(b,bt),1))
            for i in range(8): shk.append((T.t(b,i*.5),.5+.5*(i%2)))
        if L>=1:
            for bt in(1,3): clap.append((T.t(b,bt),1))
    M=[(0,.5,77),(.5,.5,79),(1,1,81),(2,.5,84),(2.5,1,81),(4,.5,79),(4.5,.5,81),(5,1,79),(6,1.5,76),(8,.5,77),(8.5,.5,79),(9,1,81),(10,.5,77),(10.5,1,74),(12,1,74),(13,1,77),(14,1.5,74)]
    M2=[(0,1,82),(1,.5,81),(1.5,.5,79),(2,2,82),(4,1,84),(5,.5,82),(5.5,.5,81),(6,2,79),(8,1,81),(9,1,84),(10,2,77),(12,1,81),(13,1,79),(14,2,77),(16,1,82),(17,.5,81),(17.5,.5,79),(18,2,82),(20,1,84),(21,1,86),(22,2,88),(24,1,89),(25,1,84),(26,4,81)]
    for s,m in((4,M),(8,M),(12,M),(16,M2),(24,M),(28,M),(32,M2),(40,M2),(48,M2),(56,M),(60,M)):
        for bt,d,p in m:
            T.note('glk' if s<8 else 'wh',s,bt,d*.9,p,68)
            if s>=16: T.note('glk',s,bt,d,p+(12 if p<84 else 0),56)
            if s>=40: T.note('cla',s,bt,d*.9,p-12,60)
    T.part('kick',0,.6,0,.05).wav=synth_drum(T,'kick',kick); T.part('clap',0,.34,.1,.2).wav=synth_drum(T,'clap',clap); T.part('shk',0,.13,-.3,.1).wav=synth_drum(T,'shaker',shk)
    return T,[[0,8,.35],[8,8,.55],[16,8,.8],[24,8,.6],[32,8,.8],[40,24,1],[64,4,.3]],64

def city_lights():
    # modern pop with a pulsing pad, A minor
    T=Track(112,4,68,5); T.part('pad',89,.6,0,.4).duck=.6; T.part('ep',4,.7,-.15,.3).duck=.3; T.part('plk',80,.3,.25,.4).lp=3800; T.part('arp',88,.45,-.35,.4).duck=.35; T.part('bass',38,.75,0,.02).duck=.5; T.parts['bass'].lp=900; T.part('pno',0,.75,.1,.3); T.part('sup',81,.3,0,.4).lp=5200; T.parts['sup'].duck=.6
    A=['Fmaj7','G','Am7','Cadd9']; ch=(A*16)[:64]+['Fmaj7','G','C','C']
    lev=[0]*8+[1]*8+[2]*16+[1]*8+[3]*24+[0]*4; k=[];cl=[];h=[]
    for b,c in enumerate(ch):
        L=lev[b]; _,p,ba=chord(c); v=voicing(c,60,4); u=voicing(c,72)
        for q in v: T.note('pad',b,0,4.05,q,60+L*6,.01)
        if b<66:
            for bt,d in((0,1.4),(1.5,1),(2.5,1.4)): 
                for q in v: T.note('ep',b,bt,d,q,58+L*4,.006)
        if L>=1 and b<64:
            for i in range(16): T.note('arp',b,i*.25,.3,[u[0],u[1],u[2],u[1]+12,u[2],u[1]][i%6],50+(10 if i%4==0 else 0)+L*4,.003)
        if L>=2:
            for i in range(8): T.note('bass',b,i*.5,.42,near(ba,36),84,.002)
            for q in range(4): k.append((T.t(b,q),1))
            for bt in(1,3): cl.append((T.t(b,bt),1))
            for i in range(8): h.append((T.t(b,i*.5),.4+.6*(i%2)))
            if L==3:
                for q in voicing(c,67): 
                    for bt,d in((0,1.4),(1.5,1),(2.5,1.4)): T.note('sup',b,bt,d,q,80,.003)
        elif L==1:
            T.note('bass',b,0,3.8,near(ba,36),74)
            if b>=12:
                k.append((T.t(b,0),.9)); k.append((T.t(b,2.5),.7)); cl.append((T.t(b,2),.6))
    for b in(15,39): 
        for i in range(16): cl.append((T.t(b,i*.25),.15+.05*i))
    M=[(0,.75,76),(.75,.75,79),(1.5,1.5,81),(3,1,79),(4,.75,74),(4.75,.75,76),(5.5,2,79),(8,.75,76),(8.75,.75,79),(9.5,1.5,84),(11,1,83),(12,.75,79),(12.75,.75,76),(13.5,2,74)]
    for s in range(4,64,4):
        L=lev[s]
        for bt,d,p in M:
            T.note('pno',s,bt,d+.2,p,60+L*6)
            if L>=2: T.note('plk',s,bt,d,p+(12 if L==3 else 0),70)
    for bt,d,p in((0,4,76),(4,4,79),(8,8,84)): T.note('pno',64,bt,d,p,62)
    T.kicks=[a for a,_ in k]
    T.part('kick',0,1.0,0,.03).wav=synth_drum(T,'kick',k); T.part('clap',0,.42,0,.25).wav=synth_drum(T,'clap',cl); T.part('hat',0,.16,.2,.08).wav=synth_drum(T,'hat',h)
    return T,[[0,8,.3],[8,8,.5],[16,16,.8],[32,8,.5],[40,24,1],[64,4,.2]],64

def old_film():
    # nostalgic waltz, B flat major
    T=Track(108,3,76,6); T.part('pno',0,1.1,-.05,.28); T.part('mel',0,1,.1,.35); T.part('bass',32,.7,.1,.08); T.part('acc',21,.3,-.3,.3); T.part('vln',40,.4,.25,.45); T.part('str',48,.4,0,.5); T.part('cel',42,.4,-.2,.4)
    A=['Bb','Gm','Eb','F','Bb','Gm','Cm7','F7']; B=['Eb','F','Dm','Gm','Cm7','F7','Bb','Bb']; ch=A+A+B+A+B+A+B+A+B; ch=ch[:72]+['Eb','F7','Bb','Bb']
    lev=[0]*8+[1]*8+[2]*16+[1]*8+[3]*32+[0]*4
    for b,c in enumerate(ch):
        L=lev[b]; _,p,ba=chord(c); v=voicing(c,61); low=near(ba,41)
        if b<74:
            T.note('pno',b,0,1.2,low,66+L*3)
            for bt in(1,2): T.strum('pno',b,bt,.7,v,50+L*4,.006)
        else: T.strum('pno',b,0,3,[low]+v+[74],58,.07)
        if L>=1: T.note('bass',b,0,1.6,near(ba,36),72)
        if L>=2:
            for q in v: T.note('str',b,0,3.05,q,46+L*7,.02)
            T.note('cel',b,0,3.05,near(ba,48),62,.02)
        if L>=3:
            for bt in(1,2):
                for q in voicing(c,70): T.note('acc',b,bt,.6,q,58)
    M=[(0,2,77),(2,1,74),(3,2,79),(5,1,77),(6,1,75),(7,1,74),(8,1,75),(9,3,72),(12,2,77),(14,1,74),(15,2,82),(17,1,79),(18,1,77),(19,1,75),(20,1,72),(21,3,75)]
    M2=[(0,2,79),(2,1,82),(3,2,81),(5,1,79),(6,2,77),(8,1,81),(9,3,79),(12,1,75),(13,1,77),(14,1,79),(15,2,81),(17,1,84),(18,6,82)]
    at=0
    for s in range(8,72,8):
        m=M if ch[s]=='Bb' else M2; L=lev[s]
        for bt,d,p in m:
            T.note('mel',s,bt,d+.1,p,64+L*5)
            if L>=2: T.note('vln',s,bt,d,p,60+L*5,.02)
            if L==3: T.note('mel',s,bt,d,p+12,50)
    for bt,d,p in((0,3,79),(3,3,81),(6,6,82)): T.note('mel',72,bt,d,p,58)
    return T,[[0,8,.3],[8,8,.45],[16,16,.7],[32,8,.5],[40,32,.95],[72,4,.2]],72

ALL=dict(first_light=first_light,golden_hour=golden_hour,grand_day=grand_day,little_steps=little_steps,city_lights=city_lights,old_film=old_film)
if __name__=='__main__':
    out=sys.argv[1]
    for n in sys.argv[2:] or ALL:
        T,sec,outro=ALL[n](); mix(T,os.path.join(out,n.replace('_','-')))
        json.dump(dict(bpm=T.bpm,meter=T.m,bars=T.bars,outro=outro,sections=sec),open(os.path.join(out,n+'.json'),'w'))
        print(n,'bars',T.bars,'sec',round(T.bars*T.m*T.b,1),flush=True)
