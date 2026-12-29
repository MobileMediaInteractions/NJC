import {THREE,W,H,clamp,ramp,smooth,out,io,mix,hit,post} from './kit.js';
export default async function(){
  const face=new FontFace('News','url(/fonts/Newsreader-500.ttf)');await face.load();document.fonts.add(face);Object.assign(post,{strength:.34,radius:.85,threshold:.9,vig:.5,streak:1.7,tint:[.62,.82,1.1],cut:6.5,halation:.10,shadow:[.0002,.0014,.0026],warm:[1.05,1,.92],sat:1.06});
  const cv=document.createElement('canvas');cv.width=4096;cv.height=1024;const x=cv.getContext('2d');x.fillStyle='#000';x.scale(2,2);x.fillRect(0,0,2048,512);x.fillStyle='#fff';x.font='330px News';x.letterSpacing='34px';x.textAlign='center';x.textBaseline='alphabetic';x.fillText('NJC FILMS',1024+17,392);const mask=new THREE.CanvasTexture(cv);mask.generateMipmaps=true;mask.minFilter=THREE.LinearMipmapLinearFilter;mask.anisotropy=8;
  const u={t:{value:0},theta:{value:0},lx:{value:15},show:{value:0},flash:{value:0},cam:{value:new THREE.Vector3()},pitch:{value:0},mask:{value:mask},amb:{value:1},after:{value:0}};
  const mat=new THREE.ShaderMaterial({depthTest:false,uniforms:u,vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`precision highp float;varying vec2 v;uniform float t,theta,lx,show,flash,pitch,amb,after;uniform vec3 cam;uniform sampler2D mask;
const float LZ=74.,LY=15.5;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return s;}
float n3(vec3 p){float z=floor(p.y),f=fract(p.y);f=f*f*(3.-2.*f);return mix(ns(p.xz+z*37.),ns(p.xz+(z+1.)*37.),f);}
vec3 lamp(){return vec3(lx,LY,LZ);}
float beam(vec3 p,vec2 dir){vec3 d=p-lamp();float a=dot(d.xz,dir);float s=abs(a);vec2 q=d.xz-dir*a;float w=.32+s*.052;float r2=(dot(q,q)+d.y*d.y)/(w*w);return exp(-r2*1.6)*smoothstep(150.,74.,p.z)/(1.+s*.045)*(a>0.?1.:.8);}
float letters(vec2 p){vec2 c=vec2(p.x/27.+.5,(p.y+1.65)/6.75);if(c.x<0.||c.x>1.||c.y<0.||c.y>1.)return 0.;return textureLod(mask,c,0.).r;}
vec3 world(vec3 ro,vec3 rd,bool full){
  float up=max(rd.y,0.);vec3 c=mix(vec3(.010,.019,.028),vec3(.0015,.003,.007),pow(up,.45)*1.15)*amb;
  vec2 cl=rd.xz/(up+.12);float f=smoothstep(.45,.95,fbm(cl*1.1+vec2(t*.012,0.)));c+=vec3(.010,.015,.021)*f*amb*(1.+2.2*exp(-pow((rd.x/rd.z+.32)*2.2,2.)))*smoothstep(.0,.2,up);
  if(full){vec2 sc=rd.xy/rd.z*420.,sp=floor(sc);float s=h1(sp);s*=smoothstep(.36,.08,length(fract(sc)-.5))>.0?1.:0.;c+=vec3(.7,.8,1.)*pow(max(s-.9975,0.)/.0025,3.)*.16*(1.-f)*smoothstep(.02,.25,up)*(.7+.3*sin(t*3.+h1(sp+3.)*90.))*smoothstep(.36,.08,length(fract(sc)-.5))*1.7;}
  vec2 dir=vec2(sin(theta),-cos(theta));float acc=0.;int M=full?44:16;float j=h1(gl_FragCoord.xy+fract(t)*61.);
  for(int i=0;i<44;i++){if(i>=M)break;float z=mix(3.,150.,pow((float(i)+j)/float(M),1.6));vec3 p=ro+rd*z;if(p.y<0.)break;float dz=147.*1.6*pow((float(i)+j)/float(M),.6)/float(M);acc+=beam(p,dir)*dz*(.45+1.1*n3(p*vec3(.16,.22,.16)+vec3(t*.35,0.,-t*.2)));}
  c+=vec3(1.,.83,.56)*acc*.040;
  // The tower stands on a low spit of land.
  vec3 q=ro+rd*((LZ-ro.z)/rd.z);float dx=q.x-lx;if(rd.z>0.){float land=.55*smoothstep(34.,0.,abs(dx-6.))*(.8+.5*ns(vec2(q.x*.8,1.)));float hw=mix(1.75,.98,clamp(q.y/13.2,0.,1.));float tower=step(abs(dx),hw)*step(q.y,13.2);tower=max(tower,step(abs(dx),1.55)*step(13.2,q.y)*step(q.y,13.65));tower=max(tower,step(abs(dx),1.05)*step(16.75,q.y)*step(q.y,17.0+.9*(1.-abs(dx)/1.05)));float bars=step(abs(dx),.86)*step(13.65,q.y)*step(q.y,16.75);
    vec3 tc=mix(vec3(.030,.010,.008),vec3(.030,.030,.028),step(6.6,q.y))*(.35+.65*smoothstep(1.,-1.,dx/hw))*amb;c=mix(c,tc,tower);c=mix(c,vec3(.004,.006,.007)*amb,step(q.y,land)*step(0.,q.y));
    float facing=pow(max(dot(normalize(vec2(ro.x-lx,ro.z-LZ)),dir),0.),70.);float d=length(vec2(dx,q.y-LY));float on=.35+facing*9.;c+=vec3(1.,.86,.6)*bars*.9*(.6+facing*6.);c+=vec3(1.,.84,.58)*on*(.10/(d*d+.12)+.012/(d*.5+.4));
    c+=vec3(1.,.9,.7)*facing*22.*exp(-d*d*9.);float st=abs(q.y-LY);c+=vec3(1.,.8,.5)*facing*.22*exp(-st*st*3.)*exp(-abs(dx)*.045);}
  if(show>0.){vec3 a=ro+rd*((38.-ro.z)/rd.z);float m=letters(a.xy);
    // Light pours from the lamp through the letters towards the lens.
    vec2 src=vec2(lx*.52,LY*.56);float ray=0.;if(full){for(int i=0;i<30;i++){float k=(float(i)+j)/30.;ray+=letters(mix(a.xy,src,k*.42))*(1.-k);}ray/=15.;}
    c+=vec3(1.,.80,.52)*ray*.55*show*(.25+after)*smoothstep(0.,.045,rd.y);vec3 face=mix(vec3(1.,.93,.80),vec3(1.,.80,.50),smoothstep(0.,4.6,a.y)*.45);c=mix(c,face*(1.02+1.6*flash),m*show);}
  return c;}
// Dune grass close to the lens, out of focus, bending in the wind.
float grass(vec2 p){float m=0.;for(int i=0;i<34;i++){float f=float(i),a=h1(vec2(f,3.)),b=h1(vec2(f,8.));float side=a<.62?-1.:1.;float x=side*(.62-.36*b*b)+.0*a;float hgt=(.09+.19*h1(vec2(f,5.)))*(1.-.75*b);float y=(p.y+.255)/hgt;if(y>1.)continue;float bend=(.05+.08*h1(vec2(f,6.)))*(1.+.35*sin(t*1.3+f*1.7+a*3.))*hgt*4.;float cx=x+bend*y*y;float w=.0042*(1.-y*.8)+.0012;m=max(m,smoothstep(w+.0045,w*.4,abs(p.x-cx))*smoothstep(1.,.86,y));}return m;}
vec3 sea(vec2 p,float d){float e=.02+d*.0016;float A=0.;vec2 g=vec2(0.);float a=1.;vec2 q=p*.42;for(int i=0;i<6;i++){float ang=float(i)*1.9+.4;vec2 k=vec2(cos(ang),sin(ang));float ph=dot(q,k)*1.35+t*(.8+.27*float(i))+ns(q*.8+float(i)*7.)*3.;g+=k*cos(ph)*a*.5;q*=1.72;a*=.62;}float n=ns(p*3.1+t*.7)-.5,m=ns(p*3.1+19.-t*.6)-.5;g+=vec2(n,m)*.9;return normalize(vec3(-g.x*.055,1.,-g.y*.055));}
void main(){vec2 p=v*vec2(2.387,1.)*.236;vec3 rd=normalize(vec3(p.x,p.y+pitch,1.));vec3 c;
  if(rd.y<-.0004){float d=cam.y/-rd.y;vec3 hp=cam+rd*d;vec3 nrm=sea(hp.xz,d);nrm=normalize(mix(nrm,vec3(0,1,0),smoothstep(30.,400.,d)*.8));vec3 r=reflect(rd,nrm);r.y=abs(r.y)+.002;float fr=.04+.96*pow(1.-max(dot(-rd,nrm),0.),5.);c=world(vec3(hp.x,.02,hp.z),r,false)*fr*.9+vec3(.0012,.004,.0055)*amb;c=mix(c,vec3(.010,.019,.028)*amb,smoothstep(150.,900.,d));if(show>0.&&hp.z>38.){vec3 a=cam+rd*((38.-cam.z)/rd.z);c=mix(c,vec3(1.,.93,.80)*(1.02+1.6*flash),letters(a.xy)*show);}}
  else c=world(cam,rd,true);
  if(show<.5){float g=grass(p);c=mix(c,vec3(.0035,.0055,.006)*amb+vec3(.05,.036,.02)*flash,g*.96);}
  c+=vec3(1.,.90,.72)*flash*(1.2+2.5*exp(-dot(p,p)*14.));gl_FragColor=vec4(c,1.);}`});
  const scene=new THREE.Scene().add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),mat)),camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1),HIT=6.0,P=Math.PI*2;
  // The lamp faces the lens at 1.5 s, 3 s and 6 s, as the horn calls and the full orchestra lands.
  const turn=t=>t<3?(t-1.5)/1.5*P:t<HIT?P+P*Math.pow((t-3)/3,1.55):0;
  return{scene,camera,clear:0,length:11.06,fade:t=>smooth(ramp(t,0,1.1))*(1-smooth(ramp(t,9.7,10.95))),
    at(t){const a=t>=HIT,s=ramp(t,HIT,11);u.t.value=t;u.lx.value=a?-5.3:15;const cx=a?0:mix(1.2,5.2,t/6);u.cam.value.set(cx,a?2.1:mix(.9,2.2,smooth(t/6)),a?mix(-6.5,-2.5,out(s,2)):mix(-9,8,smooth(t/6)));u.pitch.value=a?.062:.095;
      const face=Math.atan2(cx-u.lx.value,74-u.cam.value.z);u.theta.value=(a?0:turn(t))+face;u.show.value=a?1:0;u.after.value=.35+.9*hit(t,HIT,1.3);u.amb.value=a?1.5:1.25;
      const soft=[1.5,3].reduce((k,h)=>k+Math.exp(-Math.pow((t-h)/.055,2))*.03,0);u.flash.value=soft+(a?hit(t,HIT,.2)*1.7:Math.pow(ramp(t,5.78,HIT),4)*1.7)}}
}
