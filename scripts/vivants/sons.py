"""Sound bank: CC0 field recordings (ESC-50 / Freesound), Piper speech, and physically inspired synthesis."""
import numpy as np, soundfile as sf, scipy.signal as S, os, csv, re, subprocess, json, sys
from fractions import Fraction
SR=44100; rs=np.random.RandomState(11); OUT={}
ESC='https://raw.githubusercontent.com/karolpiczak/ESC-50/master/audio/'
def clip(n):
    p='esc/'+n; os.makedirs('esc',exist_ok=True)
    if not os.path.exists(p): subprocess.run(['curl','-sfL','--retry','3',ESC+n,'-o',p],check=True)
    x,sr=sf.read(p); assert sr==SR; return x.astype('f4')
def db(x): return 10**(x/20)
def fade(x,a=.004,b=.02):
    x=x.copy(); n=int(a*SR); m=min(len(x),int(b*SR)); x[:n]*=np.linspace(0,1,n); x[-m:]*=np.linspace(1,0,m)**1.5; return x
def norm(x,p=.89): return x/(np.abs(x).max()+1e-9)*p
def bp(x,lo,hi,o=2):
    if lo and hi: s=S.butter(o,[lo,hi],'band',fs=SR,output='sos')
    elif lo: s=S.butter(o,lo,'high',fs=SR,output='sos')
    else: s=S.butter(o,hi,'low',fs=SR,output='sos')
    return S.sosfilt(s,x)
def speed(x,r): f=Fraction(1/r).limit_denominator(60); return S.resample_poly(x,f.numerator,f.denominator)
def env(x,w=.01): n=int(w*SR); return np.sqrt(np.convolve(x*x,np.ones(n)/n,'same'))
def events(x,thr=-24,gap=.16,minl=.12,pad=.04):
    e=env(x,.02); on=e>e.max()*db(thr); idx=np.flatnonzero(on); out=[]
    if not len(idx): return out
    s=p=idx[0]
    for i in idx[1:]:
        if i-p>gap*SR: out.append((s,p)); s=i
        p=i
    out.append((s,p)); return [(max(0,int(a-pad*SR)),min(len(x),int(b+pad*2*SR))) for a,b in out if b-a>minl*SR]
def centroid(x): f,P=S.welch(x,SR,nperseg=2048); return (f*P).sum()/P.sum()
def snr(x): e=env(x,.03); return 20*np.log10(np.percentile(e,95)/(np.percentile(e,5)+1e-6))
def scan(cat):
    lic={}
    for m in re.finditer(r'\[(\d-\d+-[A-Z])\.ogg\]: (.*?)\[(CC0)\]\s*$',open('LICENSE').read(),re.M): lic[m.group(1)]=m.group(2)
    r=[]
    for x in csv.DictReader(open('esc50.csv')):
        if x['category']!=cat or '-'.join(x['filename'][:-4].split('-')[:3]) not in lic: continue
        w=clip(x['filename'])
        for a,b in events(w):
            y=w[a:b]; r.append((x['filename'],a,b,(b-a)/SR,centroid(y),snr(w),np.abs(y).max()))
    return r
def N(d): return rs.randn(int(d*SR)).astype('f4')
def T(d): return np.arange(int(d*SR))/SR
def reverb(x,d=1.2,mix=.25,lo=200,hi=5000,pre=.012):
    t=T(d); ir=bp(N(d)*np.exp(-t*6.9/d),lo,hi); ir/=np.sqrt((ir**2).sum()); y=S.fftconvolve(np.concatenate([x,np.zeros(int(d*SR))]),ir); p=int(pre*SR)
    z=np.concatenate([x,np.zeros(len(y)+p-len(x))]); z[p:]+=y*mix; return z
def mix(*L):
    n=max(int(a*SR)+len(x) for a,x,g in L); o=np.zeros(n)
    for a,x,g in L: i=int(a*SR); o[i:i+len(x)]+=x*g
    return o
def put(name,x,peak=.89,q=5): OUT[name]=(norm(np.nan_to_num(x),peak),q)
if __name__=='__main__' and len(sys.argv)>1 and sys.argv[1]=='scan':
    for c in sys.argv[2:]:
        r=scan(c); r.sort(key=lambda z:-z[5]); print('##',c,len(r))
        for z in r[:26]: print(z[0],round(z[1]/SR,2),'dur',round(z[3],2),'cent',int(z[4]),'snr',int(z[5]),'pk',round(float(z[6]),2))
def cut(n,a,d): x=clip(n); return fade(x[int(a*SR):int((a+d)*SR)],.006,.05)
def animals():
    for i,(n,a,d) in enumerate([('3-257858-A-2.wav',.2,.89),('2-158746-B-2.wav',0,.75),('2-158746-C-2.wav',0,1.0),('2-158746-C-2.wav',1.07,1.05)]): put(f'porc_grogne{i+1}',bp(cut(n,a,d),90,9000))
    for i,(n,a,d) in enumerate([('1-260640-B-2.wav',0,1.1),('3-233151-A-2.wav',0,1.45),('1-260640-B-2.wav',4.24,.62)]): put(f'porc_cri{i+1}',bp(cut(n,a,d),200,11000))
    for i,(n,a,d) in enumerate([('2-158746-A-2.wav',0,1.6),('2-158746-A-2.wav',2.43,1.3),('2-166644-C-2.wav',0,1.5)]):
        x=speed(cut(n,a,d),.68); x=np.tanh(norm(x,1.9)); put(f'sanglier_grogne{i+1}',reverb(bp(x,55,6000),.5,.12))
    x=speed(cut('1-260640-B-2.wav',1.58,1.3),.74); put('sanglier_cri1',np.tanh(norm(bp(x,120,9000),1.6)))
    # chamois alarm: a short nasal hiss-whistle sliding down
    for i,(f0,d) in enumerate([(3550,.55),(3250,.42)]):
        t=T(d); f=f0*(1-.30*(t/d)**1.4)+60*np.sin(TAU*23*t); ph=np.cumsum(TAU*f/SR); a=np.minimum(t/.03,1)*np.exp(-((t-.12)/.27)**2)
        n=N(d); w=np.zeros_like(n); k=1500
        for j in range(0,len(n),k//2):
            c=f[min(j,len(f)-1)]; seg=n[j:j+k]
            if len(seg)>64: w[j:j+len(seg)]+=bp(seg,c*.86,min(c*1.16,16000))*np.hanning(len(seg))
        put(f'chamois_siffle{i+1}',reverb((np.sin(ph)*.34+norm(w)*.75+.12*np.sin(2*ph))*a,1.1,.22,700,7000),.7)
    for i,(n,a,d) in enumerate([('5-200329-A-8.wav',0,.86),('5-200329-A-8.wav',.95,1.5)]): put(f'chamois_bele{i+1}',bp(speed(cut(n,a,d),1.12),250,9000))
    # stag: cattle calls lowered, roughened by a slow vocal-fold flutter
    for i,(n,a,d) in enumerate([('5-194899-C-3.wav',.74,1.83),('3-163727-A-3.wav',0,2.0),('4-174860-B-3.wav',0,2.1)]):
        x=speed(cut(n,a,d),.80); t=np.arange(len(x))/SR; x=x*(1+.55*S.sawtooth(TAU*(31+4*np.sin(5*t))*t,.3)); x=np.tanh(norm(x,1.7)); put(f'cerf_brame{i+1}',reverb(bp(x,70,5200),1.6,.3))
    d=.8; put('cerf_souffle',bp(N(d),300,3800)*np.exp(-((T(d)-.12)/.13)**2)+.3*bp(N(d),90,300)*np.exp(-T(d)*9))
    for i,(n,a,d) in enumerate([('4-120160-A-5.wav',1.33,.78),('5-177614-A-5.wav',.32,.5),('4-133047-B-5.wav',1.47,.7)]):
        x=speed(cut(n,a,d),.64); t=np.arange(len(x))/SR; x=x*(1+.4*np.sin(TAU*38*t)); put(f'lynx_feule{i+1}',np.tanh(norm(bp(x,110,8500),1.5)))
    x=cut('4-133047-B-5.wav',2.28,1.4); put('lynx_cri1',speed(x,.62))
    # capercaillie display: accelerating double clicks, a cork pop, then whetting
    L=[];t0=0;g=.34
    for k in range(14):
        for e in(0,.035): q=T(.03); L.append((t0+e,(np.sin(TAU*1650*q)+.6*np.sin(TAU*2900*q)+.5*N(.03))*np.exp(-q*230),.5+.03*k))
        t0+=g; g*=.84
    q=T(.14); L.append((t0+.05,np.sin(TAU*(420*np.exp(-q*9)+190)*q)*np.exp(-q*24),1.5))
    for k in range(16): q=.052; L.append((t0+.24+k*.066,bp(N(q),2600,7200)*np.hanning(int(q*SR)),.55*(1-.02*k)))
    put('tetras_chant',reverb(mix(*L),1.0,.2,500,7000),.75)
    for i,(n,a,d) in enumerate([('3-187549-B-6.wav',0,1.05),('3-187549-B-6.wav',4.08,.9),('3-187549-B-6.wav',1.43,.74)]): put(f'tetras_cri{i+1}',speed(cut(n,a,d),.70))
    L=[(k*.088+rs.rand()*.006,bp(N(.075),90,1900)*np.hanning(int(.075*SR))**1.3,1-.035*k) for k in range(17)]; put('tetras_vol',mix(*L),.8)
TAU=2*np.pi
def objects():
    # freewheel, bell, brake
    for i in(0,):
        L=[(k/38+rs.rand()*.001,(np.sin(TAU*4300*T(.012))+.5*np.sin(TAU*6900*T(.012))+.5*N(.012))*np.exp(-T(.012)*600),.6+.25*rs.rand()) for k in range(76)]; put('vtt_roue',mix(*L)[:2*SR],.6)
    q=T(1.1); b=sum(a*np.sin(TAU*f*q+p)*np.exp(-q*k) for f,a,k,p in((2093,1,4,0),(2101,.8,4.2,1),(5310,.5,8,2),(8870,.25,13,1),(12100,.12,20,0))); put('vtt_sonnette',mix((0,b,1),(.16,b,.8)),.6)
    q=T(.6); f=2350+130*np.sin(TAU*6*q); put('vtt_frein',(np.tanh(2*np.sin(np.cumsum(TAU*f/SR)))*.4+.25*bp(N(.6),1800,5200))*np.minimum(q/.05,1)*np.exp(-q*3.2)*(1+.5*np.sin(TAU*47*q)),.55)
    for i,(n,a,d) in enumerate([('1-51147-A-25.wav',.45,.36),('1-51147-A-25.wav',1.42,.36),('1-51147-A-25.wav',2.0,.36),('1-51147-A-25.wav',.0,.31)]): put(f'pas{i+1}',.7*norm(bp(cut(n,a,d),250,7000))+.5*np.pad(norm(cut('5-51149-A-25.wav',[.54,1.08,1.66,2.22][i],min(d,.31))),(0,max(0,len(cut(n,a,d))-len(cut('5-51149-A-25.wav',[.54,1.08,1.66,2.22][i],min(d,.31))))))[:len(cut(n,a,d))],.7)
    def whoosh(d,lo,hi,p): 
        t=T(d); n=N(d); out=np.zeros_like(n); k=900
        for j in range(0,len(n),k//2):
            u=j/len(n); c=lo+(hi-lo)*np.exp(-((u-p)/.2)**2); s=n[j:j+k]
            if len(s)>64: out[j:j+len(s)]+=bp(s,c*.6,min(c*1.6,17000))*np.hanning(len(s))
        return out*np.exp(-((t/d-p)/.2)**2)
    put('lancer1',whoosh(.30,350,1500,.45),.7); put('lancer2',whoosh(.34,300,1250,.5),.7); put('hache',whoosh(.42,180,950,.55),.8)
    # rifle: supersonic crack, muzzle blast, valley echo
    def shot(d,low,bright):
        t=T(d); crack=bp(N(d),1800,15000)*np.exp(-t*210)*bright; blast=bp(N(d),120,2600)*np.exp(-t*34); boom=np.sin(TAU*(low+95*np.exp(-t*42))*t)*np.exp(-t*17); body=bp(N(d),50,420)*np.exp(-t*13)
        return np.tanh(2.6*(norm(crack)*1.0+norm(blast)*.9+boom*.8+norm(body)*.6))
    x=shot(.9,55,1.1); x=reverb(x,2.1,.55,110,3200); e=np.zeros_like(x); 
    for dl,g in((.31,.17),(.52,.11),(.83,.07)): k=int(dl*SR); e[k:]+=bp(x,None,1500)[:-k]*g
    put('tir',x+e,.95,4)
    q=T(.03); ck=lambda f:(np.sin(TAU*f*q)+.7*np.sin(TAU*f*2.7*q)+.9*N(.03))*np.exp(-q*150); put('verrou',mix((0,ck(1500),.7),(.11,ck(1100),.9),(.27,ck(1300),.8),(.36,ck(1900),1)),.5)
    def boum(d,f,seed):
        global rs; rs=np.random.RandomState(seed); t=T(d); sub=np.sin(TAU*np.cumsum((f+75*np.exp(-t*16)))/SR)*np.exp(-t*3.6); a=bp(N(d),35,260)*np.exp(-t*3.2); b=bp(N(d),200,2200)*np.exp(-t*9); c=bp(N(d),1500,14000)*np.exp(-t*60)
        x=np.tanh(3.1*(sub+norm(a)*1.0+norm(b)*.75+norm(c)*.7)); L=[(0,x,1)]
        for k in range(46): w=.012+.03*rs.rand(); L.append((.18+rs.exponential(.42),bp(N(w),700+2500*rs.rand(),9000)*np.exp(-T(w)*130),.05+.1*rs.rand()))
        return reverb(mix(*L),2.4,.42,60,2400)
    put('explosion1',boum(1.6,36,3),.97,4); put('explosion2',boum(1.4,43,9),.97,4)
    thud=lambda f,d,k:np.sin(TAU*(f+f*1.1*np.exp(-T(d)*60))*T(d))*np.exp(-T(d)*k)
    modal=lambda F,d:sum(a*np.sin(TAU*f*T(d)+f)*np.exp(-T(d)*k) for f,a,k in F)
    for i in(1,2):
        j=1+.12*(i-1); put(f'corps{i}',thud(88*j,.26,19)+.55*norm(bp(N(.26),200,1500))*np.exp(-T(.26)*48)+.2*norm(bp(N(.26),1800,6000))*np.exp(-T(.26)*110))
        put(f'tete{i}',modal([(610*j,1,42),(980*j,.7,55),(1740*j,.4,80)],.2)+.7*norm(bp(N(.2),900,6000))*np.exp(-T(.2)*120)+.6*thud(130*j,.2,30))
        put(f'bois{i}',modal([(212*j,1,26),(437*j,.8,34),(745*j,.6,48),(1290*j,.35,70)],.3)+.5*norm(bp(N(.3),600,7000))*np.exp(-T(.3)*130))
        put(f'pierre{i}',modal([(1830*j,.5,70),(3120*j,.5,85),(5240*j,.35,110)],.35)+norm(bp(N(.35),900,12000))*np.exp(-T(.35)*85)+.35*np.pad(norm(bp(N(.2),1500,9000))*np.exp(-T(.2)*40),(int(.06*SR),int(.09*SR)))[:len(T(.35))])
        put(f'terre{i}',thud(64*j,.3,17)+.8*norm(bp(N(.3),120,1300))*np.exp(-T(.3)*27)+.25*norm(bp(N(.3),1500,5000))*np.exp(-T(.3)*34))
        L=[(0,thud(105*j,.2,26),.8),(0,norm(bp(N(.13),300,3200))*np.exp(-T(.13)*36),.9)]
        for k in range(12): w=.02+.02*rs.rand(); f=350+900*rs.rand(); L.append((.01+.15*rs.rand(),np.sin(TAU*(f+f*3*T(w)/w*.35)*T(w))*np.hanning(len(T(w))),.35))
        put(f'ecrase{i}',mix(*L))
    L=[(0,thud(120,.25,14),.8),(0,norm(bp(N(.7),500,6000))*np.minimum(T(.7)/.03,1)*np.exp(-T(.7)*5),.8)]
    for k in range(40): w=.02+.05*rs.rand(); f=160+520*rs.rand(); L.append((.55*rs.rand(),np.sin(TAU*(f*T(w)+f*1.2*T(w)**2/w))*np.hanning(len(T(w))),.33))
    put('eau',mix(*L))
    q=1.7; L=[(0,modal([(415,1,5),(1130,.8,7),(2210,.6,10),(3550,.4,15)],1.2),.8),(0,thud(95,.25,15),.8),(.05,norm(bp(N(q),2500,12000))*np.exp(-T(q)*2.2)*(.6+.4*np.abs(bp(N(q),None,60))/.02).clip(0,1.4),.45)]; put('marmite',mix(*L))
    q=1.3; put('munster',mix((0,OUT['ecrase2'][0],1),(.04,norm(bp(N(q),900,5200))*np.minimum(T(q)/.05,1)*np.exp(-T(q)*2.6),.5)))
    put('ramasse',mix((0,norm(bp(N(.12),800,6000))*np.hanning(int(.12*SR)),.5),(.09,modal([(880,1,16),(1320,.7,18)],.35),.5),(.17,modal([(1175,1,14),(1760,.6,16)],.4),.5)),.55)
    put('tarte',mix(*[(k*.17+rs.rand()*.03,norm(bp(N(.1),500,5200))*np.exp(-T(.1)*40),.7) for k in range(4)]),.6)
    put('declic',modal([(1900,1,120),(2900,.5,160)],.05),.35)
    x=clip('3-94355-A-33.wav'); put('porte',reverb(fade(x[int(.23*SR):int(2.7*SR)]),.7,.2),.7)
    # alphorn: natural harmonics of F, breathy attack, valley echo
    def horn(notes):
        L=[];t0=0
        for h,d in notes:
            f=87.3*h; t=T(d+.25); a=np.minimum(t/.09,1)*np.where(t<d,1,np.exp(-(t-d)*14)); v=f*(1+.0035*np.sin(TAU*4.7*t)*np.minimum(t/.5,1)); ph=np.cumsum(TAU*v/SR)
            L.append((t0,(sum(g*np.sin(k*ph) for k,g in((1,1),(2,.62),(3,.42),(4,.22),(5,.12),(6,.07)))+.05*bp(N(d+.25),200,1500))*a,1)); t0+=d*.94
        return reverb(mix(*L),2.8,.5,150,2600,.09)
    put('vague',horn([(2,.35),(3,.35),(4,.8)]),.7); put('boss',horn([(2,.9),(1.5,1.5)])+.0,.85); put('record',horn([(3,.22),(4,.22),(5,.22),(6,.9)]),.7)
    # ambience beds with matched ends
    def bed(x,k=.8): n=int(k*SR); y=x[:-n].copy(); y[:n]=y[:n]*np.sqrt(np.linspace(0,1,n))+x[-n:]*np.sqrt(np.linspace(1,0,n)); return y
    b=bp(clip('4-187769-B-14.wav'),1200,11000); c=bp(clip('2-122616-A-14.wav'),1500,11000); w=bp(clip('5-179496-A-16.wav'),60,900)
    base=np.concatenate([b,b[::1]])[:int(9.8*SR)]; y=norm(base)*.45; y[int(4.2*SR):int(4.2*SR)+len(c)]+=norm(c)*.5; ww=np.concatenate([w,w[::-1]])[:len(y)]; put('ambiance_foret',bed(y+norm(ww)*.28),.6)
    t=T(9); br=np.cumsum(N(9)); br=bp(br,140,900); s=norm(br)*.7+.5*norm(bp(N(9),900,5200))*(.75+.25*np.sin(TAU*.31*t)); L=[(0,s,1)]
    for k in range(420): w=.015+.05*rs.rand(); f=300+1000*rs.rand(); L.append((8.8*rs.rand(),np.sin(TAU*(f*T(w)+f*T(w)**2/w*.8))*np.hanning(len(T(w))),.05+.09*rs.rand()))
    put('ambiance_eau',bed(mix(*L)[:9*SR]),.6)
VOIX={ # speaker, speed, pitch, room
 'marcaire':('g',1.18,.90,['Hé, toi là-bas !','Touche pas à mes tofailles !','Je vais t’apprendre à vivre !'],['Aïe !','Oh la vache !'],['Ah, ma soupe !']),
 'lanceur':('g',1.32,1.04,['Je te vois !','Tiens, attrape ça !','Prends ça dans la tête !'],['Aïe, aïe, aïe !','Bien visé !'],['Je suis touché !']),
 'bucheron':('g',1.08,.89,['Dégage de ma forêt !','Je vais te débiter en bûches !','Viens par ici, gamin !'],['Ça chatouille !','Hé, mon casque !'],['Oh, mon dos !']),
 'traileur':('g',1.48,1.12,['Pardon, je suis en course !','À gauche, à gauche !','Allez, plus que vingt bornes !'],['Aïe, ma cheville !','Hé, mon chrono !'],['J’abandonne !']),
 'vtt':('s',1.30,1.0,['Chaud devant !','Attention, je freine plus !','Dégage du sentier !'],['Eh, ça va pas ?','Aïe, mon genou !'],['Oh non, mon vélo !']),
 'patron':('g',.98,.82,['C’est moi le patron ici !','Au travail, les gars !'],['Tu vas me le payer !'],['Je démissionne !'])}
def voices():
    from piper import PiperVoice,SynthesisConfig
    def tts(d,onnx): return PiperVoice.load(f'{d}/{onnx}')
    E={'g':tts('upmc-medium','fr_FR-upmc-medium.onnx'),'s':tts('siwis-medium','fr_FR-siwis-medium.onnx')}; T_={}
    for who,(v,sp,pi,a,b,c) in VOIX.items():
        for tag,L in(('dit',a),('mal',b),('fin',c)):
            for i,s in enumerate(L):
                # shift the pitch by resampling; the synthesis speed makes up for it
                r=E[v].config.sample_rate; x=np.concatenate([c.audio_float_array for c in E[v].synthesize(s,SynthesisConfig(length_scale=pi/sp,speaker_id=1 if v=='g' else None))]).astype('f4'); f=Fraction(SR,r); x=S.resample_poly(x,f.numerator,f.denominator); x=speed(x,pi)
                e=env(x,.03); on=np.flatnonzero(e>e.max()*.02); x=x[max(0,on[0]-900):on[-1]+2500]
                x=bp(x,110,None); en=env(x,.04); x=x/(en+.18*en.max())*en.max()   # shouted: strong compression
                x=np.tanh(1.7*norm(x,1)); x=x+.35*bp(x,1800,5200); n=f'{who}_{tag}{i+1}'; put(n,reverb(fade(x,.004,.03),.45,.10,300,4000),.9,4); T_[n]=s
    json.dump(T_,open('textes.json','w'),ensure_ascii=False,indent=1)
def save(folder):
    os.makedirs(folder,exist_ok=True); tot=0
    for n,(x,q) in OUT.items():
        sf.write('/tmp/s.wav',x.astype('f4'),SR); p=f'{folder}/{n}.mp3'; subprocess.run(['ffmpeg','-y','-loglevel','error','-i','/tmp/s.wav','-ac','1','-ar','32000' if n.startswith('amb') else '44100','-c:a','libmp3lame','-q:a',str(q),p],check=True); tot+=os.path.getsize(p)
    print(len(OUT),'sons',tot//1024,'Ko')
if __name__=='__main__' and len(sys.argv)>1 and sys.argv[1]=='tout':
    animals(); objects(); voices(); save(sys.argv[2])
