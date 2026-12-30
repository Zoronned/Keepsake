const H = `#version 300 es
precision highp float; precision highp int;
in vec2 v; out vec4 o;`;
export const VS = `#version 300 es
in vec2 p; uniform vec2 uRes; uniform float uDown; uniform vec4 uRect; uniform float uRot; uniform float uPad; out vec2 v; out vec2 l;
// uRect: centre and size in pixels, y pointing down. v: 0..1 over the quad, l: pixels from its centre.
void main(){ vec2 h=uRect.zw*.5+uPad; l=p*h; float c=cos(uRot),s=sin(uRot); vec2 q=uRect.xy+vec2(l.x*c-l.y*s,l.x*s+l.y*c);
 v=p*.5+.5; vec2 n=q/uRes*2.-1.; gl_Position=vec4(n.x,uDown>.5?n.y:-n.y,0.,1.); }`;

export const COPY = `${H} uniform sampler2D a; uniform float k; void main(){ o=texture(a,v)*k; }`;

/** One picture inside one cell: crop, rounded corners, border, shadow. Output is premultiplied. */
export const QUAD = `#version 300 es
precision highp float; in vec2 v; in vec2 l; out vec4 o;
uniform sampler2D a; uniform mat3 uM; uniform vec2 uHalf; uniform float uRad,uBorder,uShadow,uAlpha,uEdge; uniform vec4 uBorderCol; uniform vec4 uFill; uniform float uPre; uniform vec4 uKey; uniform float uSoft;
float box(vec2 p,vec2 h,float r){ vec2 q=abs(p)-h+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
void main(){
  float d=box(l,uHalf,uRad), cov=uEdge>.5?clamp(.5-d,0.,1.):1.;
  vec2 inner=uHalf-uBorder; float di=box(l,inner,max(0.,uRad-uBorder)), ci=uBorder>0.?clamp(.5-di,0.,1.):1.;
  vec2 uv=(uM*vec3(l,1.)).xy; vec2 fw=fwidth(uv); vec2 e=smoothstep(vec2(0.),fw+1e-6,uv)*smoothstep(vec2(0.),fw+1e-6,1.-uv);
  vec4 c=texture(a,clamp(uv,0.,1.)); if(uPre<.5) c.rgb*=c.a; c*=e.x*e.y;
  if(uKey.a>0.){ vec3 z=c.rgb/max(c.a,1e-3); vec2 cz=vec2(dot(z,vec3(-.169,-.331,.5)),dot(z,vec3(.5,-.419,-.081))),ck=vec2(dot(uKey.rgb,vec3(-.169,-.331,.5)),dot(uKey.rgb,vec3(.5,-.419,-.081))); float k=smoothstep(uKey.a*.42,uKey.a*.42+.03+uSoft*.2,distance(cz,ck)); vec2 kd=normalize(ck+1e-5); float sp=max(0.,dot(cz,kd)-.02)*(1.-smoothstep(uKey.a*.42,uKey.a*.42+.22,distance(cz,ck))); vec2 cc=-kd*sp; z+=vec3(1.402*cc.y,-.344*cc.x-.714*cc.y,1.772*cc.x); c=vec4(clamp(z,0.,1.),1.)*c.a*k; }
  c=c+uFill*(1.-c.a);
  c=mix(uBorderCol,c,ci); c*=cov;
  float sh=uShadow>0.?(1.-smoothstep(-uShadow*.4,uShadow,box(l-vec2(0.,uShadow*.28),uHalf,uRad+uShadow*.2)))*.5:0.;
  o=(c+vec4(0.,0.,0.,sh)*(1.-c.a))*uAlpha;
}`;

export const BLUR = `${H} uniform sampler2D a; uniform vec2 d;
void main(){ vec4 c=texture(a,v)*.1964; c+=(texture(a,v+d*1.41)+texture(a,v-d*1.41))*.2969; c+=(texture(a,v+d*3.29)+texture(a,v-d*3.29))*.0945; c+=(texture(a,v+d*5.18)+texture(a,v-d*5.18))*.0104; o=c; }`;

const LIB = `
float h1(float n){ return fract(sin(n)*43758.5453); }
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return ns(p)*.55+ns(p*2.03+7.)*.28+ns(p*4.1+3.)*.17; }
vec3 scr(vec3 a,vec3 b){ return 1.-(1.-clamp(a,0.,1.))*(1.-clamp(b,0.,1.)); }
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
vec3 leak(vec2 uv,float t,float s){ float n=fbm(vec2(uv.x*1.3-t*.35+s,uv.y*.9+t*.12)); float b=smoothstep(.42,.95,n+.38*pow(abs(uv.x-.5)*2.,1.6)); return b*mix(vec3(1.,.36,.12),vec3(1.,.78,.42),n); }
`;

export const GRADE = `${H} ${LIB}
uniform sampler2D a; uniform sampler2D b; uniform vec2 uRes; uniform float t; uniform float p;
uniform float uA[11]; uniform float uL[8]; uniform vec3 uSh; uniform vec3 uHi; const int fx=KIND; const bool hs=MIX; uniform vec3 uC[6]; uniform float fa; uniform float seed;
vec3 grade(vec3 c,float ex,float co,float sa,float wa,float ti,float fd,vec3 sh,vec3 hi,float bw){
  c*=exp2(ex*1.35);
  c*=vec3(1.+wa*.26+ti*.07,1.+wa*.03-ti*.12,1.-wa*.3+ti*.07);
  c=c/(1.+max(c-.8,0.)*.55);
  float L=lum(c); c=mix(vec3(L),c,(1.+sa)*(1.-bw));
  vec3 s=c*c*(3.-2.*clamp(c,0.,1.)); c=co>=0.?mix(c,s,min(co*1.25,1.)):mix(c,vec3(.48)+(c-.48)*.45,-co);
  L=clamp(lum(c),0.,1.); c+=sh*(1.-L)*(1.-L)*1.3+hi*L*1.1;
  return mix(c,c*(1.-.22)+.13,fd);
}
vec3 mixer(vec3 c){ // each of six colours can be turned, strengthened or lightened
  float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),d=mx-mn; if(d<.004) return c;
  float h=mx==c.r?mod((c.g-c.b)/d,6.):mx==c.g?(c.b-c.r)/d+2.:(c.r-c.g)/d+4.; vec3 k=vec3(0.);
  for(int i=0;i<6;i++){ float x=abs(h-float(i)); x=min(x,6.-x); k+=uC[i]*max(0.,1.-x); }
  float g=smoothstep(.02,.16,d); h+=k.x*.9*g; float S=clamp(d/max(mx,1e-4)*(1.+k.y*g),0.,1.),V=mx*(1.+k.z*.6*g);
  vec3 r=clamp(abs(mod(h+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); return V*mix(vec3(1.),r,S);
}
float hrt0(vec2 q){ q.y=-q.y+.1; q*=1.15; float x=q.x*q.x+q.y*q.y-.25; return x*x*x-q.x*q.x*q.y*q.y*q.y; }
float disc(vec2 q,float r,float s){ return 1.-smoothstep(r-s,r+s,length(q)); }
void main(){
  vec2 uv=v; float asp=uRes.x/uRes.y; vec2 q=vec2((v.x-.5)*asp,v.y-.5);
  if(fx==11){ float k=pow(abs(sin(t*3.1416)),6.)*.05*fa; uv=.5+(uv-.5)*(1.-k); }
  if(fx==12){ vec2 w=vec2(ns(vec2(t*1.3,seed))-.5,ns(vec2(seed,t*1.1))-.5)*.035*fa; float r=(ns(vec2(t*.9,9.+seed))-.5)*.03*fa; vec2 z=vec2(q.x*cos(r)-q.y*sin(r),q.x*sin(r)+q.y*cos(r)); uv=vec2(z.x/asp,z.y)*(1.-.055*fa)+.5+w; }
  if(fx==8){ uv.y+=(h1(floor(t*18.)+seed)-.5)*.004*fa; uv.x+=(h1(floor(t*18.)*1.7+seed)-.5)*.002*fa; }
  vec3 c;
  if(fx==10){ float k=.012*fa*(.6+.4*sin(t*1.7)); vec2 d=(uv-.5)*k*2.; c=vec3(texture(a,uv+d).r,texture(a,uv).g,texture(a,uv-d).b); vec3 g=texture(a,.5+(uv-.5)*vec2(-1.,1.)*.9+vec2(.02*sin(t),0.)).rgb; c=scr(c,g*vec3(.5,.2,.6)*.35*fa*smoothstep(.15,.6,abs(uv.x-.5))); }
  else if(fx==9){ float w=(ns(vec2(uv.y*90.,t*9.))-.5)*.004*fa+step(.985,ns(vec2(t*5.,uv.y*4.)))*.02*fa; vec2 u2=uv+vec2(w,0.); vec2 px=vec2(2.2/uRes.x*uRes.y/540.,0.); c.r=texture(a,u2+px).r; c.g=(texture(a,u2).g+texture(a,u2+px*.7).g)*.5; c.b=texture(a,u2-px*1.4).b; c=mix(vec3(lum(c)),c,.86)*(1.-.09*fa*step(.5,fract(uv.y*270.)))+.025*fa; }
  else if(fx==17){ uv.x=.5-abs(uv.x-.5); c=mix(texture(a,v).rgb,texture(a,uv).rgb,step(.02,fa)); }
  else if(fx==18){ vec3 z=vec3(0.); float j=h2(v*uRes+t); float w=.16*fa*(.75+.25*sin(t*3.1)); for(int i=0;i<12;i++) z+=texture(a,.5+(uv-.5)*(1.-w*(float(i)+j)/12.)).rgb; c=mix(texture(a,uv).rgb,z/12.,smoothstep(.12,.5,length(q))); }
  else c=texture(a,uv).rgb;
  float shp=uA[8]; if(shp>0.){ vec2 px=1.4/uRes; vec3 m=(texture(a,uv+vec2(px.x,0.)).rgb+texture(a,uv-vec2(px.x,0.)).rgb+texture(a,uv+vec2(0.,px.y)).rgb+texture(a,uv-vec2(0.,px.y)).rgb)*.25; c+=(c-m)*shp*1.6; }
  if(fx==2){ vec3 g=texture(b,uv).rgb; c=mix(c,scr(c,g*g*1.15),.75*fa); c=mix(c,g,.16*fa); }
  float L=lum(c); c+=c*(uA[5]*.5)*smoothstep(.35,1.,L); c+=(uA[6]*.34)*(1.-smoothstep(0.,.55,L))*(.25+c);
  c=grade(max(c,0.),uA[0],uA[1],uA[2],uA[3],uA[4],uA[7],vec3(0.),vec3(0.),0.);
  if(hs) c=mixer(clamp(c,0.,1.));
  vec3 g=grade(max(c,0.),uL[1],uL[2],uL[3],uL[4],uL[5],uL[6],uSh,uHi,uL[7]); c=mix(c,g,uL[0]);
  if(fx==1) c=scr(c,leak(v,t,seed)*.85*fa);
  if(fx==3){ vec2 s=vec2(-.55*asp,-.72); vec2 d=q-s; float an=atan(d.y,d.x); float r=ns(vec2(an*9.+t*.12,t*.16))*.6+ns(vec2(an*22.-t*.1,3.))*.4; float f=smoothstep(.35,.95,r)*exp(-length(d)*.95); c=scr(c,vec3(1.,.82,.55)*(f*1.1+exp(-length(d)*2.1)*.9)*fa); }
  if(fx==4||fx==7){ vec3 ad=vec3(0.); for(int i=0;i<3;i++){ float k=float(i); float z=6.+k*4.; vec2 g=q*z+(fx==7?vec2(sin(t*.5+k)*.5,-t*(1.5-.25*k)):vec2(sin(t*.21+k)*.8+t*.12,t*.22*(1.+k*.3))); vec2 id=floor(g); float r=h2(id+k*17.+seed); if(r>.52){ vec2 f=fract(g)-.5-(vec2(h2(id+3.),h2(id+9.))-.5)*.6; float tw=fx==7?.9:.35+.65*pow(.5+.5*sin(t*(1.+r*3.)+r*40.),2.); ad+=disc(f,(fx==7?.1:.05)*(.4+r*.6),.07)*tw*(fx==7?vec3(.95):vec3(1.,.78,.45)); } } c=scr(c,ad*fa); }
  if(fx==5){ vec3 ad=vec3(0.); for(int i=0;i<9;i++){ float k=float(i)+seed; vec2 ce=vec2((h1(k*3.1)-.5)*asp*1.2+sin(t*.2+k)*.06,(h1(k*7.7)-.5)*1.1-fract(t*.018+h1(k))*.15); float r=.05+h1(k*5.3)*.1; float d=length(q-ce); float m=(1.-smoothstep(r-.012,r+.012,d))*(.5+.5*smoothstep(0.,r,d)); ad+=m*mix(vec3(1.,.62,.36),vec3(1.,.84,.7),h1(k*2.))*.22*(.6+.4*sin(t*.7+k*2.)); } c=scr(c,ad*fa); }
  if(fx==6){ for(int i=0;i<14;i++){ float k=float(i)+seed; float sp=.09+h1(k*2.3)*.08; float y=fract(h1(k*5.1)+t*sp)*1.3-.65; float x=(h1(k*3.7)-.5)*asp*1.25+sin(t*(.5+h1(k))+k)*.12; vec2 d=q-vec2(x,y); float an=t*(.6+h1(k*9.))+k; d=mat2(cos(an),-sin(an),sin(an),cos(an))*d; float s=.012+h1(k*8.)*.016; d.y*=1.6+.9*sin(t*1.3+k); float m=1.-smoothstep(s*.8,s*1.15,length(d)+max(0.,d.x)*.4); c=mix(c,mix(vec3(.96,.66,.7),vec3(1.,.88,.87),h1(k*4.)+d.x/s*.3),m*.88*fa); } }
  if(fx==8){ float f=floor(t*18.); float x=h1(f*.13+seed); float s=smoothstep(.0016,0.,abs(v.x-x))*step(.55,h1(f*.7))*.28; float du=0.; for(int i=0;i<4;i++){ float k=float(i)*7.3+f*1.37+seed; vec2 dc=vec2((h1(k)-.5)*asp,h1(k+2.1)-.5); vec2 dd=q-dc; dd=mat2(cos(k),-sin(k),sin(k),cos(k))*dd; dd.y*=1.+h1(k+5.)*2.5; float rr=.0015+h1(k+4.)*.0045; du+=(1.-smoothstep(rr*.6,rr*1.3,length(dd)+(ns(dd*260.+k)-.5)*rr*.7))*step(.5,h1(k+8.))*.5; } c+=(s-du)*fa; c*=1.+(h1(f*1.9)-.5)*.07*fa; c=mix(c,vec3(lum(c))*vec3(1.08,.98,.82),.45*fa); float vg=smoothstep(.95,.35,length(q*vec2(1./asp*1.7,1.7)*.62)); c*=mix(1.,vg,.55*fa); }
  if(fx==13){ vec3 ad=vec3(0.); for(int i=0;i<3;i++){ float k=float(i); vec2 g=vec2(q.x*(26.+k*16.)+q.y*3.,(q.y-t*(1.9+k*.4))*(2.4+k)); vec2 id=floor(g); float r=h2(id+k*9.+seed); vec2 f=fract(g)-.5; ad+=step(.62,r)*smoothstep(.09,0.,abs(f.x+(r-.8)))*smoothstep(.5,0.,abs(f.y))*(.34-.07*k); } c=mix(c,c*vec3(.86,.93,1.02),.5*fa); c=scr(c,ad*vec3(.82,.9,1.)*fa); }
  if(fx==14||fx==15){ for(int i=0;i<22;i++){ float k=float(i)*1.7+seed; float sp=fx==14?.2+h1(k*2.3)*.18:-(.1+h1(k*2.3)*.1); float y=fract(h1(k*5.1)+t*sp)*1.3-.65; float x=(h1(k*3.7)-.5)*asp*1.15+sin(t*(1.+h1(k))+k)*.05; vec2 d=q-vec2(x,y); float an=fx==14?t*(1.5+h1(k*9.)*3.)+k:sin(t*1.4+k)*.3; d=mat2(cos(an),-sin(an),sin(an),cos(an))*d; float m; vec3 co; if(fx==14){ float s=.009+h1(k*8.)*.008; d.y/=max(.18,abs(sin(t*3.+k))); m=smoothstep(.0015,-.0015,max(abs(d.x)-s,abs(d.y)-s*.6)); co=.62+.38*cos(6.283*(h1(k*4.)+vec3(0.,.33,.67))); } else { float s=.035+h1(k*8.)*.05; m=smoothstep(.02,-.02,hrt0(d/s)); co=mix(vec3(1.,.42,.5),vec3(1.,.72,.74),h1(k*4.)); m*=smoothstep(-.65,-.4,y)*(1.-smoothstep(.45,.65,y)*.0); } c=mix(c,co,m*.92*fa); } }
  if(fx==16){ vec3 ad=vec3(0.); for(int i=0;i<16;i++){ float k=float(i)*2.3+seed; vec2 ce=vec2((h1(k)-.5)*asp*1.1+sin(t*(.3+h1(k*3.)*.4)+k)*.1,(h1(k*2.)-.5)*.95+cos(t*(.35+h1(k*4.)*.3)+k*2.)*.08); float d=length(q-ce); float tw=pow(.5+.5*sin(t*(1.+h1(k*5.)*1.6)+k*3.),2.); ad+=vec3(1.,.86,.4)*(exp(-d*d*9000.)+.42*exp(-d*28.))*tw; } c=mix(c,c*vec3(.72,.78,.95),.6*fa); c=scr(c,ad*fa); }
  if(fx==19){ float l=clamp(lum(c),0.,1.); vec3 d=mix(vec3(.13,.07,.36),vec3(1.,.72,.56),smoothstep(.02,.95,l)); c=mix(c,d,.9*fa); }
  float vi=uA[9]; if(vi!=0.){ float d=length((v-.5)*vec2(1.12,1.12)); c*=vi>0.?1.-vi*1.05*smoothstep(.28,.86,d):1.+(-vi)*.7*smoothstep(.28,.86,d); }
  float gr=uA[10]+(fx==8?.35*fa:0.); if(gr>0.){ vec2 gp=floor(v*uRes/max(1.,uRes.y/720.)); float n=h2(gp+vec2(h1(floor(t*24.))*311.,seed*13.))+h2(gp*1.3+vec2(9.,h1(floor(t*24.)+3.)*177.))-1.; c+=n*gr*.16*(1.-.6*clamp(lum(c),0.,1.)); }
  o=vec4(clamp(c,0.,1.),1.);
}`;

export const TRANSITION = `${H} ${LIB}
uniform sampler2D a; uniform sampler2D b; const int k=KIND; uniform float p; uniform vec2 uRes; uniform float seed;
vec3 A(vec2 u){ return texture(a,u).rgb; } vec3 B(vec2 u){ return texture(b,u).rgb; }
vec2 mir(vec2 u){ return abs(mod(u+1.,2.)-1.); }
float ez(float x){ return x*x*x*(x*(x*6.-15.)+10.); }
vec3 dirb(bool f,vec2 u,vec2 d){ vec3 s=vec3(0.); float j=h2(u*uRes)*.9; for(int i=0;i<12;i++){ vec2 q=mir(u+d*((float(i)+j)/12.-.5)); s+=f?B(q):A(q); } return s/12.; }
vec3 zb(bool f,vec2 u,float z,float w){ vec3 s=vec3(0.); float j=h2(u*uRes); for(int i=0;i<12;i++){ float q=z*(1.+w*((float(i)+j)/12.-.5)); vec2 c=mir(.5+(u-.5)*q); s+=f?B(c):A(c); } return s/12.; }
const float PI=3.14159265; bool inr(vec2 u){ return u.x>=0.&&u.x<=1.&&u.y>=0.&&u.y<=1.; }
float hrt(vec2 q){ q.y=-q.y+.1; q*=1.15; float x=q.x*q.x+q.y*q.y-.25; return x*x*x-q.x*q.x*q.y*q.y*q.y; }
void main(){
  float asp=uRes.x/uRes.y; vec2 q=vec2((v.x-.5)*asp,v.y-.5); float s=smoothstep(0.,1.,p); vec3 c;
  if(k==1){ vec3 x=A(v),y=B(v); c=sqrt(mix(x*x,y*y,s)); }
  else if(k==2){ float w=sin(p*3.14159)*.05; vec3 x=vec3(0.),y=vec3(0.); float j=h2(v*uRes)*6.28; for(int i=0;i<14;i++){ float r=sqrt((float(i)+.5)/14.)*w,an=float(i)*2.4+j; vec2 d=vec2(cos(an)/asp,sin(an))*r; x+=A(mir(v+d)); y+=B(mir(v+d)); } c=mix(x,y,smoothstep(.2,.8,p))/14.; }
  else if(k==3) c=p<.5?A(v)*(1.-smoothstep(0.,.48,p)):B(v)*smoothstep(.52,1.,p);
  else if(k==4) c=p<.5?mix(A(v),vec3(1.,.985,.96),smoothstep(0.,.46,p)):mix(vec3(1.,.985,.96),B(v),smoothstep(.54,1.,p));
  else if(k==5){ float w=sin(p*3.14159); vec3 x=A(v),y=B(v); float m=smoothstep(.0,.35,s*1.35-(1.-lum(x))*.35); c=mix(x,y,m); c=scr(c,c*c*w*.9+vec3(1.,.86,.7)*w*w*.14); }
  else if(k==6){ float w=sin(p*3.14159); c=mix(A(v),B(v),smoothstep(.3,.7,p+(v.x-.5)*.25)); vec3 l=leak(v+vec2(p*.9-.4,0.),p*2.,seed); float bd=exp(-pow((v.x-(1.3-1.6*p))*2.6,2.)); c=scr(c,(l*1.2+bd*vec3(1.,.62,.28))*w); }
  else if(k==7){ float n=fbm(q*1.7+seed)*.62+ns(q*7.+seed)*.07+(.5-v.x*.55-(1.-v.y)*.45)*-.42; float e=p*1.35-.28-n; float m=smoothstep(0.,.04,e); c=mix(A(v),B(v),m); float w=sin(p*3.14159); float r=exp(-pow(e/.03,2.)),r2=exp(-pow(e/.085,2.)); c=scr(c,(vec3(1.,.88,.6)*r+vec3(1.,.36,.08)*r2*.75)*min(1.,w*2.)); }
  else if(k==8){ float n=fbm(q*1.6+seed)*.6+length(q)*.55; float m=smoothstep(-.07,.07,p*1.75-.2-n+.0); c=mix(A(v),B(v),m); c*=1.-.3*m*(1.-m)*4.*sin(p*3.14159); }
  else if(k==9){ float f=exp(-pow((p-.35)*7.,2.)); c=p<.35?A(v):B(.5+(v-.5)*(1.-.06*(1.-s))); c=c+f*1.25*(.35+c); }
  else if(k==10){ float e=ez(p); float w=sin(p*3.14159); vec3 x=zb(false,v,1./(1.+e*1.9),.34*w),y=zb(true,v,1.+(1.-e)*.95,.34*w); c=mix(x,y,smoothstep(.38,.62,e)); }
  else if(k==11){ float e=ez(p); float w=sin(p*3.14159); vec3 x=zb(false,v,1.+e*.95,.3*w),y=zb(true,v,1./(1.+(1.-e)*1.9),.3*w); c=mix(x,y,smoothstep(.38,.62,e)); }
  else if(k==12||k==13||k==31||k==32){ float e=ez(p); vec2 d=k==12?vec2(1.,0.):k==13?vec2(0.,1.):k==31?vec2(0.,-1.):vec2(-1.,0.); float w=sin(p*3.14159); w*=w; vec2 u=v+d*e; bool f=u.x>1.||u.y>1.||u.x<0.||u.y<0.; c=dirb(f,f?u-d:u,d*.42*w); }
  else if(k==14){ float e=ez(p); float w=sin(p*3.14159); vec3 x=vec3(0.),y=vec3(0.); float j=h2(v*uRes); for(int i=0;i<10;i++){ float z=((float(i)+j)/10.-.5)*.36*w; float r1=e*1.7+z,r2=(e-1.)*1.7+z; vec2 q1=mat2(cos(r1),-sin(r1),sin(r1),cos(r1))*q*(1.-.25*w),q2=mat2(cos(r2),-sin(r2),sin(r2),cos(r2))*q*(1.-.25*w); x+=A(mir(vec2(q1.x/asp,q1.y)+.5)); y+=B(mir(vec2(q2.x/asp,q2.y)+.5)); } c=mix(x,y,smoothstep(.4,.6,e))/10.; }
  else if(k==15||k==16||k==34||k==35){ float e=ez(p); vec2 d=k==15?vec2(1.,0.):k==16?vec2(0.,1.):k==34?vec2(0.,-1.):vec2(-1.,0.); vec2 u=v+d*e; bool f=u.x>1.||u.y>1.||u.x<0.||u.y<0.; c=f?B(u-d):A(u); }
  else if(k==17){ float e=1.-pow(1.-p,3.6); float x=1.-e; if(v.x>x) c=B(vec2(v.x-x*.72-.0,v.y)*vec2(1.,1.)+vec2(0.)); else { c=A(vec2(v.x+e*.25,v.y)); c*=1.-.45*e-.35*exp(-(x-v.x)*18.)*(1.-e); } if(v.x>x) c=B(vec2(min(1.,v.x-x+x*.28),v.y)); }
  else if(k==18){ float e=p*1.5-.25; float m=smoothstep(-.2,.2,e-(v.x*.78+v.y*.22)); c=mix(A(v),B(v),m); }
  else if(k==19){ float r=s*length(vec2(asp,1.))*.56; float d=length(q)-r; float m=1.-smoothstep(-.015,.015,d); c=mix(A(v)*(1.-.35*s),B(.5+(v-.5)*(1.+.12*(1.-s))),m); }
  else if(k==20){ float z=mix(6.5,.0,1.-pow(1.-s,1.0)); float g=max(.02,s*s*4.2*max(asp,1.)); float m=1.-smoothstep(-.004,.004,hrt(q/g)*g); c=mix(A(v)*(1.-.4*s),B(v),max(m,smoothstep(.9,1.,p))); }
  else if(k==21){ float d=length(q); float w=sin(p*3.14159); vec2 u=v+(q/(d+.001))*sin(d*34.-p*22.)*.022*w*vec2(1./asp,1.); c=mix(A(mir(u)),B(mir(u)),smoothstep(.1,.9,p+(.5-d)*.35*w)); }
  else if(k==22){ float w=sin(p*3.14159); float f=floor(p*14.); float r=h2(vec2(floor(v.y*16.),f+seed)); float of=(r-.5)*.24*w*step(.55,h2(vec2(floor(v.y*9.),f))); vec2 u=mir(v+vec2(of,0.)); vec2 ch=vec2(.016*w,0.); bool nb=p+(r-.5)*.3*w>.5; c=nb?vec3(B(mir(u+ch)).r,B(u).g,B(mir(u-ch)).b):vec3(A(mir(u+ch)).r,A(u).g,A(mir(u-ch)).b); }
  else if(k==23){ float n=9.; float f=fract(v.x*n); float m=1.-smoothstep(-.06,.06,f-(p*1.9-.45-v.x*.45)); c=mix(A(v),B(v),m); }
  else if(k==24){ float w=sin(p*PI); vec2 u=mir(v+vec2(sin(v.y*9.+p*6.),cos(v.x*8.+p*5.))*.024*w); vec3 x=vec3(0.),y=vec3(0.); for(int i=0;i<8;i++){ float an=float(i)*.785; vec2 d=vec2(cos(an)/asp,sin(an))*.012*w; x+=A(mir(u+d)); y+=B(mir(u+d)); } c=mix(x,y,s)/8.; c=scr(c,c*c*w*.55); }
  else if(k==25){ float e=p*1.8-.4; c=mix(A(v),B(v),smoothstep(-.35,.35,e-v.y+(fbm(q*2.+seed)-.5)*.3*sin(p*PI))); }
  else if(k==26){ float w=sin(p*PI); vec2 ce=vec2(mix(-.75,.75,p)*asp,-.22+.1*p); float d=length(q-ce); c=mix(A(v),B(v),smoothstep(.36,.64,p+(ce.x-q.x)*.08)); vec3 g=vec3(1.,.8,.52)*(exp(-d*2.4)*1.35+exp(-abs(q.y-ce.y)*34.)*exp(-abs(q.x-ce.x)*1.6)*.7); for(int i=1;i<5;i++){ float f=float(i); vec2 z=-ce*(.32*f-.2); float r=.03+.022*f; g+=mix(vec3(1.,.5,.3),vec3(.5,.7,1.),f*.2)*.2*(1.-smoothstep(r*.86,r,length(q-z))); } c=scr(c,g*w*w); }
  else if(k==27){ float w=sin(p*PI); vec2 d=vec2(.055,.02)*w; vec2 u=.5+(v-.5)*(1.-.08*w); vec3 x=vec3(A(mir(u+d)).r,A(mir(u)).g,A(mir(u-d)).b),y=vec3(B(mir(u+d)).r,B(mir(u)).g,B(mir(u-d)).b); c=mix(x,y,s); vec3 rb=.5+.5*cos(6.283*(v.x*1.2+v.y*.5-p*1.2+vec3(0.,.33,.67))); c=scr(c,rb*rb*.38*w*smoothstep(.25,.75,ns(q*2.4+seed+p))); }
  else if(k==28){ vec2 g=q*22.; vec2 id=floor(g); float r=h2(id+seed); float e=p*1.35; c=mix(A(v),B(v),smoothstep(r,r+.3,e)); vec2 f=fract(g)-.5; float tw=exp(-pow((e-r-.15)/.11,2.))*step(.45,h2(id+7.)); float sp=(.0035/(abs(f.x*f.y)+.0035))*smoothstep(.5,.05,length(f))+exp(-dot(f,f)*60.); c=scr(c,vec3(1.,.9,.66)*sp*tw*sin(p*PI)); }
  else if(k==29){ float x=v.x+(v.y-.5)*.28; float e=p*1.7-.35-x; float w=min(1.,sin(p*PI)*3.); c=mix(A(v),B(v),smoothstep(-.012,.012,e)); c=scr(c,vec3(1.,.93,.8)*(exp(-pow(e/.022,2.))+.42*exp(-pow(e/.12,2.)))*w); }
  else if(k==30){ float e=ez(p)*3.; float w=sin(p*PI); vec3 z=vec3(0.); float j=h2(v*uRes); for(int i=0;i<12;i++){ float y=v.y+e+((float(i)+j)/12.-.5)*.36*w*w; float n=floor(y),f=fract(y); vec2 u=vec2(v.x+(ns(vec2(p*30.,1.))-.5)*.012*w,f); vec3 x=n<1.5?A(mir(u)):B(mir(u)); x*=1.-w*smoothstep(.03,.012,min(f,1.-f)); z+=x; } c=z/12.*(1.-.1*w); }
  else if(k==33){ float w=sin(p*PI); float r=dot(q,q); vec2 u=.5+(v-.5)*(1.-w*.72*(1.-min(1.,r*1.5))); vec3 x=vec3(0.),y=vec3(0.); float j=h2(v*uRes); for(int i=0;i<8;i++){ float z=1.+w*.14*((float(i)+j)/8.-.5); vec2 m=mir(.5+(u-.5)*z); x+=A(m); y+=B(m); } c=mix(x,y,smoothstep(.38,.62,p))/8.; }
  else if(k==36){ float w=sin(p*PI),e=ez(p); float sc=1.-.24*min(1.,w*1.4); vec2 u=.5+(v-.5)/sc; u.x+=e*1.1; vec3 g=dirb(p>.5,v,vec2(.12,.12))*.3; vec2 a2=u,b2=u-vec2(1.1,0.); c=inr(a2)?A(a2):inr(b2)?B(b2):g; if(sc>.9999) c=p<.5?A(v):B(v); }
  else if(k==37){ float e=ez(p),w=sin(p*PI); float th=e*PI*.5; vec3 o=vec3(0.,0.,-1.7),d=normalize(vec3(v-.5,0.)-o); vec3 ce=vec3(0.,0.,.5+.42*w); o-=ce; float cs=cos(th),sn=sin(th); o=vec3(o.x*cs-o.z*sn,o.y,o.x*sn+o.z*cs); d=vec3(d.x*cs-d.z*sn,d.y,d.x*sn+d.z*cs); c=vec3(.05,.035,.06); float bt=1e5; if(d.z>1e-4){ float t=(-.5-o.z)/d.z; vec3 h=o+d*t; vec2 u=h.xy+.5; if(inr(u)&&t>0.){ bt=t; c=A(u)*(1.-.55*e); } } if(d.x<-1e-4){ float t=(.5-o.x)/d.x; vec3 h=o+d*t; vec2 u=vec2(h.z,h.y)+.5; if(inr(u)&&t>0.&&t<bt) c=B(u)*(.45+.55*e); } }
  else if(k==38){ float e=ez(p),w=sin(p*PI); float th=e*PI,cs=cos(th),sn=sin(th); vec3 o=vec3(0.,0.,-1.7),d=vec3(v-.5,1.7); float z0=.5*w; float den=d.x*sn+d.z*cs; c=vec3(.05,.035,.06); vec3 oo=o-vec3(0.,0.,z0); float t=-(oo.x*sn+oo.z*cs)/(abs(den)<1e-4?1e-4:den); vec3 h=oo+d*t; float lx=h.x*cs-h.z*sn; vec2 u=vec2((cs>0.?lx:-lx)+.5,h.y+.5); if(inr(u)&&t>0.) c=(cs>0.?A(u):B(u))*(.45+.55*abs(cs)); }
  else if(k==39){ float e=ez(p); float x=abs(v.x-.5),of=e*.52; if(x<of){ c=B(.5+(v-.5)*(1.-.16*(1.-e)))*(.55+.45*e); } else { c=A(vec2(v.x<.5?v.x+of:v.x-of,v.y))*(1.-.3*e); c*=1.-.35*exp(-(x-of)*30.)*min(1.,e*6.); } }
  else if(k==40){ float r=.11; float x=v.x+(v.y-.5)*.22; float X=mix(1.13,-.13-PI*r,smoothstep(0.,1.,p)); float dx=x-X; c=B(v); if(dx>r) c*=1.-.5*exp(-(dx-r)*14.)*sin(p*PI); else { float f1=-1.,f2; if(dx>0.){ float th=asin(clamp(dx/r,0.,1.)); f1=X+th*r; f2=X+(PI-th)*r; } else { f1=x; f2=X+PI*r-dx; } vec2 u1=vec2(f1-(v.y-.5)*.22,v.y),u2=vec2(f2-(v.y-.5)*.22,v.y); if(inr(u2)){ float sh=dx>0.?.72+.28*sqrt(max(0.,1.-dx*dx/(r*r))):1.-.22*exp(dx*9.)*0.; c=mix(vec3(.95,.93,.9),A(u2),.22)*sh; } else if(inr(u1)){ c=A(u1); if(dx>0.) c*=1.-.35*dx/r; else c*=1.-.3*exp(-max(0.,-dx-max(0.,1.-X-PI*r))*22.)*step(X+PI*r,1.); } } }
  else if(k==41){ float r=s*(asp*.5+.5)*1.04; float d=abs(q.x)+abs(q.y)-r; c=mix(A(v)*(1.-.3*s),B(.5+(v-.5)*(1.-.1*(1.-s))),1.-smoothstep(-.006,.006,d)); if(p>.999) c=B(v); }
  else if(k==42){ float an=atan(q.x,-q.y)+(1.-s)*.9; float a5=mod(an+PI/5.,PI*.4)-PI*.2; float l=length(q); float R=s*s*1.75*length(vec2(asp,1.)); float sd=l*cos(a5)+l*abs(sin(a5))*1.376-R*.62; c=mix(A(v)*(1.-.3*s),B(v),max(1.-smoothstep(-.005,.005,sd),smoothstep(.92,1.,p))); }
  else if(k==43){ float an=fract(atan(q.x,-q.y)/6.28318); float e=p*1.03-.015; float m=1.-smoothstep(-.004,.004,(an-e)*min(1.,length(q)*6.)); c=mix(A(v),B(v),p<=.001?0.:m); }
  else if(k==44){ float x=v.x+(v.y-.5)*.3; float n=8.; float id=floor(x*n); float t=clamp(p*1.9-(id/n+.15)*.75,0.,1.); float e=1.-pow(1.-t,3.5); float dr=mod(id,2.)<.5?1.:-1.; float y=v.y+dr*(1.-e); c=(y>=0.&&y<=1.)?B(vec2(v.x,y)):A(v)*(1.-.35*e); }
  else if(k==45){ vec2 g=q*9.; vec2 r=vec2(1.,1.732),h=r*.5; vec2 a1=mod(g,r)-h,b1=mod(g-h,r)-h; vec2 f=dot(a1,a1)<dot(b1,b1)?a1:b1; vec2 id=g-f; float hd=max(abs(f.x),dot(abs(f),vec2(.5,.866))); float th=length(id/9.)*.55+h2(id+seed)*.22; float z=smoothstep(th,th+.34,p*1.45)*.56; float m=1.-smoothstep(z-.02,z+.02,hd+.02); if(p<=.001) m=0.; c=mix(A(v),B(v),m); c+=.22*(1.-smoothstep(0.,.05,abs(hd-z)))*step(.01,z)*step(z,.52); }
  else if(k==46){ float n=5.; float y=v.y*n+sin(v.x*5.)*.12; float id=clamp(floor(y),0.,n-1.); float dr=mod(id,2.)<.5?v.x:1.-v.x; float t=clamp(p*2.1-id*.24,0.,1.2)*1.25; float hair=(ns(vec2(dr*5.,v.y*190.))-.5)*.2+(ns(vec2(dr*2.,v.y*46.+seed))-.5)*.22; float m=smoothstep(0.,.03,t-dr*1.05+hair-.12); float ed=smoothstep(.0,.05,t-dr-.0+hair); c=mix(A(v),B(v),max(m,smoothstep(.95,1.,p))); c*=1.-.18*m*(1.-smoothstep(0.,.25,t-dr*1.05+hair-.12))*sin(p*PI); }
  else if(k==47){ float w=sin(p*PI); float n=mix(260.,11.,smoothstep(0.,.9,w)); vec2 g=vec2(n*asp,n); vec2 u=(floor((v-.5)*g)+.5)/g+.5; vec2 z=w<.06?v:clamp(u,0.,1.); c=mix(A(z),B(z),smoothstep(.42,.58,p)); }
  else if(k==48){ float w=smoothstep(0.,1.,sin(p*PI)); float an=atan(q.y,q.x)+p*2.2,l=length(q); float sg=PI/3.; an=abs(mod(an,sg)-sg*.5); vec2 u=mir(vec2(cos(an)*l/asp,sin(an)*l)*1.15+.5); vec3 x=mix(A(v),A(u),w),y=mix(B(v),B(u),w); c=mix(x,y,smoothstep(.35,.65,p)); }
  else if(k==49){ float w=sin(p*PI); float l=length(q); float an=w*w*5.2*pow(max(0.,1.-l*.95),2.); vec2 z=mat2(cos(an),-sin(an),sin(an),cos(an))*q; vec2 u=mir(vec2(z.x/asp,z.y)+.5); c=mix(A(u),B(u),smoothstep(.3,.7,p)); }
  else if(k==50){ float d=clamp(p*2.1-(ns(vec2(v.x*13.,seed))*.7+ns(vec2(v.x*47.,seed+3.))*.3)*1.,0.,1.1); d=d*d*1.15; c=v.y>d?A(vec2(v.x,v.y-d*.92)):B(v); c*=1.-.3*exp(-abs(v.y-d)*40.)*step(.001,d)*step(d,1.); if(p>.999) c=B(v); }
  else if(k==51){ float w=sin(p*PI); vec2 of=(vec2(ns(vec2(p*26.,1.+seed)),ns(vec2(p*26.,9.+seed)))-.5)*.2*w; vec2 u=.5+(v-.5)*(1.-.12*w)+of; vec2 bd=(vec2(ns(vec2(p*26.+1.,1.+seed)),ns(vec2(p*26.+1.,9.+seed)))-.5)*.16*w; c=dirb(p>.5,u,bd); }
  else if(k==52){ float w=sin(p*PI); float n=h2(floor(v*uRes/max(1.,uRes.y/240.))+floor(p*30.)*17.); float ln=step(.93,ns(vec2(v.y*24.,floor(p*30.))))*.5; vec2 u=mir(v+vec2((ns(vec2(v.y*40.,floor(p*30.)))-.5)*.1*w*w,0.)); vec3 x=p<.5?A(u):B(u); float m=smoothstep(.45,1.,w); c=mix(x,vec3(n*.75+ln*.4),m*.92); c*=1.-.15*w*step(.5,fract(v.y*uRes.y*.25)); }
  else if(k==53){ vec3 x=A(.5+(v-.5)*(1.-.025*s)),y=B(.5+(v-.5)*(1.-.025*(1.-s))); float m=smoothstep(0.,1.,s*1.4-.4*(1.-lum(y))*(1.-s)); c=sqrt(mix(x*x,y*y,m)); }
  else if(k==54){ vec3 x=A(.5+(v-.5)*(1.-.07*ez(p))),y=B(.5+(v-.5)*(1.-.07*(1.-ez(p)))); c=sqrt(mix(x*x,y*y,s)); }
  else if(k==55||k==56){ vec2 d=k==55?vec2(1.,0.):vec2(0.,-1.); vec3 x=A(.5+(v-.5)*(1.-.08*s)+d*.04*s),y=B(.5+(v-.5)*(1.-.08*(1.-s))-d*.04*(1.-s)); float g=k==55?1.-v.x:v.y; float m=smoothstep(0.,1.,p*1.7-.7*g); c=sqrt(mix(x*x,y*y,m)); }
  else if(k==57||k==58){ float w=sin(p*PI); vec3 x=A(v),y=B(v); c=sqrt(mix(x*x,y*y,smoothstep(.2,.8,p))); c=k==57?c*(1.-.42*w*w)*mix(vec3(1.),vec3(.94,.96,1.06),w):scr(c,vec3(1.,.8,.58)*.2*w*w*(1.25-v.y*.6)); }
  else if(k==59){ float n=fbm(q*1.3+seed+p*.25)*.62+.19; float m=smoothstep(0.,1.,(p*2.1-.55-n)*1.1+.0); m=mix(m,s,smoothstep(.85,1.,p)); m*=smoothstep(0.,.12,p); vec3 x=A(v),y=B(v); c=sqrt(mix(x*x,y*y,m)); }
  else if(k==60){ float d=length(q)/length(vec2(asp,1.)*.5); float m=smoothstep(0.,1.,p*1.9-.9*d); vec3 x=A(v),y=B(.5+(v-.5)*(1.-.03*(1.-s))); c=sqrt(mix(x*x,y*y,m)); }
  else if(k==61){ float g=v.x*.72+(1.-v.y)*.28; float m=smoothstep(0.,1.,p*1.8-.8*g); vec3 x=A(v),y=B(v); c=sqrt(mix(x*x,y*y,m)); }
  else if(k==62){ float w=sin(p*PI); vec3 x=A(v),y=B(v); c=sqrt(mix(x*x,y*y,smoothstep(.15,.85,p))); c=mix(c,vec3(lum(c)),.8*w); }
  else c=p<.5?A(v):B(v);
  if(p<=0.) c=A(v); if(p>=1.) c=B(v);
  o=vec4(c,1.);
}`;
