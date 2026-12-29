import * as THREE from 'three'; import {TTFLoader} from 'three/addons/loaders/TTFLoader.js'; import {Font} from 'three/addons/loaders/FontLoader.js'; import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
export {THREE}; const Q=new URLSearchParams(location.search);
// Cinema scope: 4096 x 1716, the DCI 4K frame. Smaller widths are for test stills.
export const W=+(Q.get('w')??4096),H=Math.round(W*1716/4096/2)*2;
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ramp=(t,a,b)=>clamp((t-a)/(b-a)),smooth=x=>x*x*(3-2*x),out=(x,p=3)=>1-Math.pow(1-clamp(x),p),io=x=>{x=clamp(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2},mix=(a,b,k)=>a+(b-a)*k,hit=(t,a,d)=>t<a?0:Math.exp(-(t-a)/d);
export const fontOf=async u=>new Font(await new TTFLoader().loadAsync('/fonts/'+u));
/** Extruded letters centred on their own width. */
export function glyph(font,ch,size,depth,bevel){const g=new THREE.ExtrudeGeometry(font.generateShapes(ch,size),{depth,curveSegments:24,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel*.7,bevelSegments:5});g.computeBoundingBox();const b=g.boundingBox;g.translate(-(b.min.x+b.max.x)/2,0,0);g.userData.w=b.max.x-b.min.x;return g}
export const renderer=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});renderer.setPixelRatio(1);renderer.setSize(W,H);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.NoToneMapping;renderer.outputColorSpace=THREE.LinearSRGBColorSpace;document.body.append(renderer.domElement);
const opt={type:THREE.HalfFloatType,depthBuffer:true},shot=new THREE.WebGLRenderTarget(W,H,opt),sumA=new THREE.WebGLRenderTarget(W,H,{type:THREE.FloatType,depthBuffer:false}),glow=new THREE.WebGLRenderTarget(W,H,opt),SW=1024,SH=430,small=()=>new THREE.WebGLRenderTarget(SW,SH,{type:THREE.HalfFloatType,depthBuffer:false}),lights=small(),sA=small(),sB=small();
const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2)),qs=new THREE.Scene().add(quad),qc=new THREE.OrthographicCamera(-1,1,1,-1,0,1),vs='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const add=new THREE.ShaderMaterial({vertexShader:vs,fragmentShader:'uniform sampler2D a;uniform float k;varying vec2 v;void main(){gl_FragColor=vec4(min(texture2D(a,v).rgb,vec3(40.))*k,1.);}',uniforms:{a:{value:null},k:{value:1}},blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,depthTest:false,depthWrite:false});
const copy=add.clone();copy.blending=THREE.NoBlending;
const pass=(uniforms,fragmentShader)=>new THREE.ShaderMaterial({vertexShader:vs,depthTest:false,depthWrite:false,uniforms,fragmentShader:'varying vec2 v;'+fragmentShader});
const bright=pass({a:{value:null},cut:{value:1.1}},'uniform sampler2D a;uniform float cut;void main(){vec3 c=vec3(0.);for(int y=0;y<4;y++)for(int x=0;x<4;x++)c+=min(texture2D(a,v+(vec2(float(x),float(y))-1.5)*vec2(1./4096.,1./1716.)).rgb,vec3(12.));c/=16.;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(cut,cut*2.2,l),1.);}');
const smear=pass({a:{value:null},s:{value:1}},'uniform sampler2D a;uniform float s;void main(){vec3 c=vec3(0.);float n=0.;for(int i=-4;i<=4;i++){float w=1.-abs(float(i))/5.;c+=texture2D(a,v+vec2(float(i)*s/1024.,0.)).rgb*w;n+=w;}gl_FragColor=vec4(c/n,1.);}');
/** Shared with the specks, so an out-of-focus one is a smooth disc however few samples there are. */
const lens={open:{value:0},focus:{value:20},n:{value:56}};
export const post={strength:.5,radius:.7,threshold:.9,vig:.35,streak:.5,tint:[.45,.7,1],cut:1.1,halation:.05,shadow:[0,0,0],warm:[1,1,1],sat:1};
const grade=pass({a:{value:null},st:{value:null},li:{value:null},seed:{value:0},fade:{value:1},vig:{value:.35},streak:{value:0},hal:{value:0},px:{value:W/2048},tint:{value:new THREE.Vector3()},sh:{value:new THREE.Vector3()},hi:{value:new THREE.Vector3()},sat:{value:1}},`uniform sampler2D a,st,li;uniform float seed,fade,vig,streak,hal,px,sat;uniform vec3 tint,sh,hi;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031+seed*.137);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 d=v-.5;float r=dot(d*vec2(1.,.62),d*vec2(1.,.62));vec2 u=.5+d*(1.-.035*(.25-r)*-1.)/(1.+.035*.25);
  vec3 c=vec3(texture2D(a,u+d*r*.0045).r,texture2D(a,u).g,texture2D(a,u-d*r*.0045).b);
  vec3 s=texture2D(st,u).rgb;c+=mix(vec3(dot(s,vec3(.3,.5,.2))),s,.35)*tint*streak;
  vec3 g=vec3(0.);for(int i=0;i<16;i++){float q=float(i)*2.399,k=sqrt(float(i)+.5)/4.;g+=texture2D(li,u+vec2(cos(q),sin(q)*2.387)*k*.011).rgb;}c+=vec3(1.,.28,.08)*dot(g,vec3(.33))/16.*hal;
  c*=1.-vig*smoothstep(.03,.30,r)*1.5;float l=dot(c,vec3(.25,.6,.15));c=max(mix(vec3(l),c,sat),0.);c=c*mix(vec3(1.),hi,smoothstep(.1,1.2,l))+sh*exp(-l*14.);c=aces(c*fade);
  c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
  float y=dot(c,vec3(.3,.6,.1)),n=(vn(gl_FragCoord.xy/px*.85)+vn(gl_FragCoord.xy/px*.85+91.)+h(gl_FragCoord.xy)*.5-1.25);c+=n*(.030*(1.-.6*y))*smoothstep(0.,.05,fade);gl_FragColor=vec4(c,1.);}`);
const bloom=new UnrealBloomPass(new THREE.Vector2(2048,858),.5,.7,.9);bloom.renderToScreen=false;
const run=(m,to)=>{quad.material=m;renderer.setRenderTarget(to);renderer.render(qs,qc)};
/** One finished frame. Many moments are averaged, each through a different point of an oval lens opening: shutter blur, depth of field and smooth edges all come from the same samples. */
export function draw(film,t,fps,sub){
  const R=new THREE.Vector3(),U=new THREE.Vector3(),F=new THREE.Vector3(),spin=(Math.round(t*fps)*.381966)%1;
  renderer.setRenderTarget(sumA);renderer.setClearColor(0,1);renderer.clear();
  for(let i=0;i<sub;i++){const g=((i*.7548776662+spin)%1),e=((i*.5698402910+spin*.7)%1);film.at(t+((i+.5)/sub-.5)*.5/fps);film.gloss?.((i*.8191725134+spin)%1-.5,(i*.6710436067+spin)%1-.5);const cam=film.camera;
    if(cam.isPerspectiveCamera){cam.setViewOffset(W,H,g-.5,e-.5,W,H);const L=film.lens;if(L){lens.open.value=L.open;lens.focus.value=L.focus;lens.n.value=sub;cam.updateMatrix();cam.matrix.extractBasis(R,U,F);const q=((i+.5)*2.39996323+spin*6.283),k=Math.sqrt((i+.5)/sub)*L.open,x=Math.cos(q)*k*.6,y=Math.sin(q)*k,P=cam.projectionMatrix;P.elements[8]-=P.elements[0]*x/L.focus;P.elements[9]-=P.elements[5]*y/L.focus;cam.projectionMatrixInverse.copy(P).invert();cam.position.addScaledVector(R,x).addScaledVector(U,y)}}
    renderer.setRenderTarget(shot);renderer.setClearColor(film.clear??0,1);renderer.clear();renderer.render(film.scene,cam);renderer.autoClear=false;add.uniforms.a.value=shot.texture;add.uniforms.k.value=1/sub;run(add,sumA);renderer.autoClear=true}
  film.at(t);copy.uniforms.a.value=sumA.texture;copy.uniforms.k.value=1;run(copy,glow);
  bright.uniforms.a.value=glow.texture;bright.uniforms.cut.value=post.cut;run(bright,lights);let from=lights,to=sA;for(const s of[1,5,24,96]){smear.uniforms.a.value=from.texture;smear.uniforms.s.value=s;run(smear,to);[from,to]=[to,to===sA?sB:sA]}
  bloom.strength=post.strength;bloom.radius=post.radius;bloom.threshold=post.threshold;renderer.autoClear=false;bloom.render(renderer,null,glow,0,false);renderer.autoClear=true;
  const u=grade.uniforms;u.a.value=glow.texture;u.st.value=from.texture;u.li.value=lights.texture;u.seed.value=Math.round(t*fps)%97;u.fade.value=film.fade(t);u.vig.value=post.vig;u.streak.value=post.streak;u.hal.value=post.halation;u.tint.value.set(...post.tint);u.sh.value.set(...post.shadow);u.hi.value.set(...post.warm);u.sat.value=post.sat;run(grade,null)}
/** Specks that hang in the air or fly from a strike. `move(i, r, t, p)` places one and returns its brightness. */
export function specks(n,color,size,move,seed=7){let s=seed;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<9;i++)rnd();const r=Array.from({length:n},()=>Array.from({length:7},rnd)),g=new THREE.BufferGeometry(),pos=new Float32Array(n*3),lum=new Float32Array(n);g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('lum',new THREE.BufferAttribute(lum,1));
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{c:{value:new THREE.Color(color)},...lens},vertexShader:`attribute float lum;uniform float open,focus,n;varying float l;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;float s=${(size*H*1.866).toFixed(3)}/-p.z;float b=2.4*open*${(2*H*1.866).toFixed(1)}*abs(1./max(-p.z,.2)-1./focus)/sqrt(n),z=max(max(s,1.5),b);gl_PointSize=z;l=lum*s*s/(z*z);}`,fragmentShader:'uniform vec3 c;varying float l;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c*l*smoothstep(.5,.1,d),1.);}'});
  const o=new THREE.Points(g,m),p=new THREE.Vector3();o.frustumCulled=false;o.at=t=>{for(let i=0;i<n;i++){lum[i]=move(i,r[i],t,p);p.toArray(pos,i*3)}g.attributes.position.needsUpdate=g.attributes.lum.needsUpdate=true};return o}
/** Studio lighting for metal: a few soft boxes in a dark room. */
export function studio(boxes,base=0x050505){const s=new THREE.Scene();s.background=new THREE.Color(base);for(const [x,y,z,w,h,c,i] of boxes){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(i),side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m)}const p=new THREE.PMREMGenerator(renderer);return p.fromScene(s,.02).texture}
