"""The calm and elegant songs. Melodies are written as steps of the scale, one text per bar: step:beats, ' is an octave up, , an octave down, - a rest.
usage: make_calm.py OUTDIR [song ...]   (needs fluidsynth, the FluidR3 sounds, ffmpeg, and numpy, scipy, mido)"""
import sys, os, json, subprocess
from make_music import Track, chord, near, voicing, mix, N
MAJ=[0,2,4,5,7,9,11]; MIN=[0,2,3,5,7,8,10]
def tune(bars,key,minor,octave):
    """[(bar, beat, length, pitch)]"""
    out=[]
    for b,s in enumerate(bars.split('|')):
        at=0
        for w in s.split():
            n,d=w.split(':'); d=float(d); k=n.strip("',")
            if k!='-': out.append((b,at,d,12*(octave+1)+N[key]+(MIN if minor else MAJ)[int(k)-1]+12*(n.count("'")-n.count(','))))
            at+=d
    return out
def check(name,chords,notes,at,meter):
    """Long notes and notes on strong beats belong to the chord."""
    for b,bt,d,p in notes:
        c=chords[at+b]; pcs=chord(c)[1]
        if (bt in(0,2 if meter==4 else 0) or d>=2) and p%12 not in pcs: print('  !',name,'bar',at+b,c,'beat',bt,'note',p%12)
def song(name,key,minor,bpm,meter,form,parts,end,endtune,octave,build,lv):
    ch=[c for f in form for c in parts[f][0].split()]; outro=len(ch); ch+=end.split(); T=Track(bpm,meter,len(ch),len(name)); levels=[l for l in lv for _ in range(8)]+[0]*(len(ch)-outro)
    M=[]
    for i,f in enumerate(form):
        t=tune(parts[f][1],key,minor,octave); check(name,ch,t,i*8,meter); M+=[(i*8+b,bt,d,p,levels[i*8]) for b,bt,d,p in t]
    t=tune(endtune,key,minor,octave); check(name,ch,t,outro,meter); M+=[(outro+b,bt,d,p,0) for b,bt,d,p in t]
    build(T,ch,levels,M,outro); e=[.18,.32,.42,.52]
    return T,[[i*8,8,e[l]] for i,l in enumerate(lv)]+[[outro,len(ch)-outro,.18]],outro
def bed(T,part,b,ch,c,v,n=3):
    for q in voicing(ch,c,n): T.note(part,b,0,T.m+.06,q,v,.02)
def roll(T,part,b,ch,c,v,order,step,ring,low=None,quiet=0):
    """A broken chord over the bar."""
    a=voicing(ch,c); u=[a[0],a[1],a[2],a[0]+12,a[1]+12,a[2]+12]; n=int(T.m/step)
    for i in range(n):
        if low is not None and i==0: T.note(part,b,0,T.m,near(chord(ch)[2],low),v+8); continue
        if quiet and i%2: continue
        T.note(part,b,i*step,ring,u[order[i%len(order)]],v-(5 if i%2 else 0))
def last(T,part,b,ch,c,v): p=voicing(ch,c); T.strum(part,b,0,T.m*1.6,[near(chord(ch)[2],c-20)]+p+[p[0]+12],v,.11)

def still_water():   # felt piano over quiet strings
    def build(T,ch,L,M,o):
        T.part('pno',0,1.1,-.1,.4).lp=2400; T.part('mel',0,1.1,.1,.5).lp=3200; T.part('str',49,.4,0,.6).lp=3000; T.part('cel',42,.32,.2,.5)
        for b,c in enumerate(ch):
            if b==len(ch)-1: last(T,'pno',b,c,60,44)
            else: roll(T,'pno',b,c,55,42+L[b]*4,[0,2,3,2,4,2,3,2],.5,1.8,40,L[b]==0)
            if L[b]>=1 or b>=o: bed(T,'str',b,c,62,40+L[b]*6)
            if L[b]>=2: T.note('cel',b,0,4.05,near(chord(c)[2],45),50+L[b]*4,.02)
        for b,bt,d,p,l in M: T.note('mel',b,bt,d+.5,p,54+l*5,.015); l>=3 and T.note('mel',b,bt,d,p+12,34)
    A=('Ebadd9 Bb/D Cm7 Abmaj7 Eb/G Abmaj7 Bbsus4 Bb',"5:3 3:1|2:3 3:1|1:2 5:2|3:3 2:1|5:2 1':2|1':3 6:1|5:4|2:3 -:1")
    C=('Ebadd9 Bb/D Cm7 Abmaj7 Fm7 Bb Eb Eb',"5:3 3:1|2:2 5:2|1':3 5:1|3:3 1:1|4:2 6:2|5:2 2:2|1:4|1:3 -:1")
    B=('Cm7 Abmaj7 Eb Bb Cm7 Abmaj7 Fm7 Bbsus4',"5:2 1':1 2':1|3':3 1':1|5:3 3:1|2:3 5:1|3':2 2':1 1':1|1':3 6:1|6:2 1':2|2':3 -:1")
    return song('still_water','Eb',0,66,4,'ACBC',dict(A=A,B=B,C=C),'Abmaj7 Bb Eb Eb',"1':4|2':4|1':4|5:4",4,build,[0,1,3,2])
def moonlit():       # harp and cello, minor
    def build(T,ch,L,M,o):
        T.part('hrp',46,1.1,-.2,.45); T.part('vc',42,1,.15,.45); T.part('str',49,.42,0,.6).lp=3200; T.part('pno',0,.5,.3,.45).lp=3000; T.part('bas',43,.3,0,.3)
        for b,c in enumerate(ch):
            if b==len(ch)-1: last(T,'hrp',b,c,62,52)
            else: roll(T,'hrp',b,c,58,50+L[b]*4,[0,1,2,3,4,3],.5,1.6,43)
            if L[b]>=1 or b>=o: bed(T,'str',b,c,62,38+L[b]*7)
            if L[b]>=2: T.note('bas',b,0,3,near(chord(c)[2],36),50,.02); T.note('pno',b,1,1.5,voicing(c,74)[2],38); T.note('pno',b,2,1.5,voicing(c,74)[1],34)
        for b,bt,d,p,l in M: T.note('vc',b,bt,d+.08,p,58+l*7,.02)
    A=('Gm Eb Bb F Gm Cm7 D D',"5:2 3:1|3:2 4:1|5:3|4:1 3:1 2:1|1:2 3:1|4:2 3:1|2:3|2:2 5:1")
    C=('Gm Eb Bb F Cm7 D Gm Gm',"5:2 3:1|6:2 5:1|5:3|4:2 2:1|3:1 4:1 6:1|5:2 2:1|1:3|1:2 -:1")
    B=('Eb F Bb Gm Eb Cm7 D D',"1':2 6:1|2':2 7:1|3':3|1':2 5:1|6:2 1':1|4':2 3':1|2':3|5:2 -:1")
    return song('moonlit','G',1,88,3,'ACACBCBC',dict(A=A,B=B,C=C),'Eb Cm Gm Gm',"3:3|4:3|5:3|1:3",3,build,[0,1,1,2,3,2,3,2])
def quiet_garden():  # nylon guitar and flute
    def build(T,ch,L,M,o):
        T.part('gtr',24,1.15,-.2,.28); T.part('fl',73,.7,.15,.5); T.part('str',49,.36,0,.6).lp=3200; T.part('gt2',24,.4,.4,.35); T.part('bas',32,.34,0,.1)
        for b,c in enumerate(ch):
            if b==len(ch)-1: last(T,'gtr',b,c,60,58)
            else: roll(T,'gtr',b,c,57,54+L[b]*3,[0,2,3,1,4,2,3,1],.5,1.4,43)
            if L[b]>=2 or b>=o: bed(T,'str',b,c,62,40+L[b]*5)
            if L[b]>=2: T.note('bas',b,0,3.6,near(chord(c)[2],36),56)
            if L[b]>=3: [T.note('gt2',b,x,1,voicing(c,71)[y],44) for x,y in((1.5,1),(2.5,2),(3.5,1))]
        for b,bt,d,p,l in M: T.note('gtr' if l==0 and b<8 else 'fl',b,bt,d*.97,p,60+l*4,.015)
    A=('D Bm7 G A D/F# G Asus4 D',"3:1.5 2:.5 1:2|6:3 -:1|1':1.5 7:.5 6:2|5:3 -:1|3:1.5 4:.5 5:2|6:2 4:2|2:2 1:1 2:1|1:3 -:1")
    B=('G A F#m Bm G Em7 Asus4 A',"6:2 1':2|2':3 7:1|7:2 5:2|6:3 -:1|1':2 6:1 1':1|6:2 4:1 2:1|5:4|2:3 -:1")
    return song('quiet_garden','D',0,80,4,'AABABA',dict(A=A,B=B),'G A D D',"6:4|5:4|3:4|1:4",4,build,[0,1,2,2,3,1])
def soft_focus():    # warm pads and electric piano
    def build(T,ch,L,M,o):
        T.part('pad',89,.75,0,.5).lp=2600; T.part('ep',4,.8,-.2,.4).lp=3600; T.part('mel',11,.8,.2,.55); T.part('bas',39,.4,0,.05).lp=500; T.part('chr',52,.22,0,.7).lp=2600
        for b,c in enumerate(ch):
            bed(T,'pad',b,c,58,50+L[b]*5,4); v=voicing(c,64,4)
            if b==len(ch)-1: last(T,'ep',b,c,62,46)
            else:
                T.strum('ep',b,0,3.6,v,44+L[b]*4,.03)
                if L[b]>=1: T.strum('ep',b,2.5,1.4,v[1:],34+L[b]*4,.03)
            if L[b]>=1: T.note('bas',b,0,3.7,near(chord(c)[2],36),60,.01)
            if L[b]>=3: bed(T,'chr',b,c,66,44)
        for b,bt,d,p,l in M: T.note('mel',b,bt,d+.4,p,50+l*5,.015)
    A=('Fmaj7 Em7 Dm7 Cmaj7 Fmaj7 Em7 Dm7 Gsus4',"1':3 7:1|7:2 5:2|6:3 4:1|3:4|1':2 3':2|2':3 7:1|1':2 6:2|5:3 -:1")
    B=('Am7 Fmaj7 Cmaj7 Gsus4 Am7 Fmaj7 Dm7 Gsus4',"3':3 2':1|1':3 6:1|5:2 7:2|1':2 2':2|3':3 5':1|3':2 1':2|2':2 1':1 6:1|2':3 -:1")
    return song('soft_focus','C',0,72,4,'AABAB',dict(A=A,B=B),'Fmaj7 Gsus4 Cmaj7 Cmaj7',"6:4|1':4|7:4|5:4",4,build,[0,1,2,1,3])
def morning_letters(): # string quartet
    def build(T,ch,L,M,o):
        T.part('piz',45,.8,-.1,.35); T.part('vln',40,.75,-.25,.5).lp=5200; T.part('str',48,.5,.1,.5).lp=4200; T.part('vc',42,.5,.3,.4); T.part('hrp',46,.35,.3,.5)
        for b,c in enumerate(ch):
            v=voicing(c,62)
            if b==len(ch)-1: last(T,'hrp',b,c,62,56)
            elif b<o:
                T.note('piz',b,0,.5,near(chord(c)[2],43),64); [T.note('piz',b,x,.4,q,46+L[b]*3) for x in(1,2) for q in v[1:]]
            if L[b]>=1 or b>=o: bed(T,'str',b,c,61,44+L[b]*5); T.note('vc',b,0,3.05,near(chord(c)[2],45),52+L[b]*4,.02)
            if L[b]>=2 and b<o: roll(T,'hrp',b,c,67,40+L[b]*3,[0,1,2,3,2,1],.5,1.2)
        for b,bt,d,p,l in M: T.note('vln',b,bt,d+.05,p,56+l*6,.02)
    A=('G D/F# Em C G/B C D D',"3:2 5:1|2:3|3:2 1:1|6,:2 1:1|5:2 3:1|4:2 6:1|5:3|2:2 -:1")
    C=('G D/F# Em C Am7 D G G',"3:2 5:1|5:2 2:1|1':2 7:1|6:3|6:2 4:1|5:1 4:1 2:1|1:3|1:2 -:1")
    B=('C D Bm Em C Am7 Dsus4 D',"6:2 1':1|2':2 7:1|7:2 5:1|6:2 3:1|1':2 6:1|4:2 6:1|5:3|2:2 -:1")
    return song('morning_letters','G',0,96,3,'ACACBCBC',dict(A=A,B=B,C=C),'C D G G',"1':3|7:3|1':3|5:3",4,build,[0,1,1,2,2,1,3,2])
def evening_tide():  # piano and cello, very slow
    def build(T,ch,L,M,o):
        T.part('pno',0,1.1,-.12,.4).lp=3600; T.part('vc',42,1,.18,.5); T.part('str',49,.4,0,.6).lp=3000; T.part('top',0,.45,.1,.6).lp=4000
        for b,c in enumerate(ch):
            if b==len(ch)-1: last(T,'pno',b,c,60,46)
            else: roll(T,'pno',b,c,57,44+L[b]*4,[0,1,2,3,4,3,2,1],.5,1.8,40)
            if L[b]>=2 or b>=o: bed(T,'str',b,c,62,40+L[b]*6)
            if L[b]>=1: T.note('top',b,1.5,2.4,voicing(c,79)[1],38); T.note('top',b,3,1.6,voicing(c,79)[2],34)
        for b,bt,d,p,l in M: T.note('vc',b,bt,d+.1,p,58+l*6,.02)
    A=('Fadd9 C/E Dm7 Bbmaj7 F/A Bbmaj7 Gm7 Csus4',"3:3 2:1|2:2 5,:2|1:3 3:1|6:3 5:1|5:2 3:2|1:3 4:1|2:3 1:1|5:3 -:1")
    C=('F C/E Dm7 Bbmaj7 Gm7 C F F',"3:3 5:1|5:2 2:2|1':3 5:1|6:3 4:1|2:2 4:2|5:2 2:2|1:4|1:3 -:1")
    B=('Dm7 Bbmaj7 F C Dm7 Bbmaj7 Gm7 C',"1':3 6:1|6:2 4:2|5:3 3:1|2:4|3':2 1':2|6:3 1':1|6:2 2':2|2':3 -:1")
    return song('evening_tide','F',0,60,4,'ACBC',dict(A=A,B=B,C=C),'Bbmaj7 C F F',"4:4|2:4|3:4|1:4",3,build,[0,1,3,2])
def lantern():       # music box lullaby
    def build(T,ch,L,M,o):
        T.part('box',10,1.1,.12,.5).lp=6500; T.part('hrp',46,.9,-.2,.45); T.part('str',49,.42,0,.6).lp=2800; T.part('cel',8,.4,.3,.5).lp=5500; T.part('bas',43,.28,0,.3)
        for b,c in enumerate(ch):
            if b==len(ch)-1: last(T,'hrp',b,c,62,50)
            else: roll(T,'hrp',b,c,59,48+L[b]*3,[0,2,3,4,3,2],.5,1.6,45,L[b]==0)
            if L[b]>=1 or b>=o: bed(T,'str',b,c,61,38+L[b]*6)
            if L[b]>=2: T.note('bas',b,0,3,near(chord(c)[2],36),46,.02)
        for b,bt,d,p,l in M: T.note('box',b,bt,d+.5,p,52+l*4,.012); l>=2 and T.note('cel',b,bt,d,p-12,44)
    A=('A E/Ab F#m D A/C# Bm7 E E',"5:2 3:1|2:2 5:1|6:2 5:1|4:3|3:2 5:1|4:2 2:1|2:3|5:2 -:1")
    C=('A E/Ab F#m D Bm7 E A A',"5:2 3:1|2:2 5:1|1':2 6:1|6:2 4:1|4:1 3:1 2:1|5:1 2:2|1:3|1:2 -:1")
    B=('D E C#m F#m D Bm7 E E',"1':2 6:1|7:2 5:1|5:2 3:1|6:3|1':1 2':1 1':1|6:2 4:1|5:3|7:2 -:1")
    return song('lantern','A',0,84,3,'ACBCBC',dict(A=A,B=B,C=C),'D E A A',"6:3|5:3|3:3|1:3",5,build,[0,1,2,1,3,2])
def slow_dance():    # soft jazz ballad
    def build(T,ch,L,M,o):
        T.part('pno',0,.9,-.15,.35).lp=3800; T.part('cla',71,.62,.15,.45); T.part('bas',32,.75,0,.1); T.part('vib',11,.35,.35,.5); T.part('str',49,.3,0,.6).lp=3000
        for b,c in enumerate(ch):
            v=voicing(c,61,4); r=near(chord(c)[2],36)
            if b==len(ch)-1: last(T,'pno',b,c,60,46); T.note('bas',b,0,4,r,60); continue
            T.strum('pno',b,0,2.4,v,44+L[b]*4,.025); T.strum('pno',b,2.66,1.2,v[1:],36+L[b]*4,.02)
            T.note('bas',b,0,1.9,r,64); T.note('bas',b,2,1.8,r+7 if chord(c)[0]+7 and (r+7)%12 in chord(c)[1] else r,54)
            if L[b]>=2: T.note('vib',b,1,2,v[1]+12,40); T.note('vib',b,2,2,v[2]+12,36)
            if L[b]>=2 or b>=o: bed(T,'str',b,c,64,36+L[b]*5)
        for b,bt,d,p,l in M: T.note('cla' if b>=8 else 'pno',b,bt,d+.05,p,58+l*5,.02)
    A=('Bbmaj7 Gm7 Cm7 F7 Dm7 Gm7 Cm7 F7',"5:3 3:1|5:2 3:2|4:3 2:1|2:3 -:1|5:2 7:2|1':3 6:1|6:2 4:2|5:3 -:1")
    C=('Bbmaj7 Gm7 Cm7 F7 Cm7 F7 Bb6 Bb6',"5:3 3:1|1':2 5:2|6:3 4:1|2:3 -:1|4:2 6:2|5:2 2:2|1:4|1:3 -:1")
    B=('Ebmaj7 Dm7 Cm7 Bbmaj7 Ebmaj7 Dm7 Cm7 F7',"1':3 6:1|7:2 5:2|6:3 4:1|5:3 -:1|3':3 1':1|2':2 7:2|1':2 6:2|5:3 -:1")
    return song('slow_dance','Bb',0,76,4,'ACBCC',dict(A=A,B=B,C=C),'Cm7 F7 Bb6 Bb6',"6:4|5:4|3:4|1:4",4,build,[0,1,3,2,1])
ALL=dict(still_water=still_water,moonlit=moonlit,quiet_garden=quiet_garden,soft_focus=soft_focus,morning_letters=morning_letters,evening_tide=evening_tide,lantern=lantern,slow_dance=slow_dance)
if __name__=='__main__':
    out=sys.argv[1]
    for n in sys.argv[2:] or ALL:
        T,sec,outro=ALL[n](); f=os.path.join(out,n.replace('_','-')); mix(T,f,tail=4.5,rsec=3.4)
        subprocess.run(['ffmpeg','-y','-v','error','-i',f+'.wav','-c:a','aac','-b:a','112k','-movflags','+faststart',f+'.m4a'],check=True)
        print(json.dumps(dict(n=n,bpm=T.bpm,meter=T.m,bars=T.bars,outro=outro,sections=sec,dur=round(T.bars*T.m*T.b+4.5,1))),flush=True)
