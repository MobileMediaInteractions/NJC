import * as THREE from 'three'; import {TTFLoader} from 'three/addons/loaders/TTFLoader.js'; import {Font} from 'three/addons/loaders/FontLoader.js'; import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
export {THREE}; export const W=1920,H=1080;
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ramp=(t,a,b)=>clamp((t-a)/(b-a)),smooth=x=>x*x*(3-2*x),out=(x,p=3)=>1-Math.pow(1-clamp(x),p),io=x=>{x=clamp(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2},mix=(a,b,k)=>a+(b-a)*k,hit=(t,a,d)=>t<a?0:Math.exp(-(t-a)/d);
export const fontOf=async u=>new Font(await new TTFLoader().loadAsync('/fonts/'+u));
/** Extruded letters centred on their own width. */
export function glyph(font,ch,size,depth,bevel){const g=new THREE.ExtrudeGeometry(font.generateShapes(ch,size),{depth,curveSegments:24,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel*.7,bevelSegments:5});g.computeBoundingBox();const b=g.boundingBox;g.translate(-(b.min.x+b.max.x)/2,0,0);g.userData.w=b.max.x-b.min.x;return g}
export const renderer=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});renderer.setPixelRatio(1);renderer.setSize(W,H);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.NoToneMapping;renderer.outputColorSpace=THREE.LinearSRGBColorSpace;document.body.append(renderer.domElement);
const opt={type:THREE.HalfFloatType,depthBuffer:true},shot=new THREE.WebGLRenderTarget(W,H,{...opt,samples:4}),sumA=new THREE.WebGLRenderTarget(W,H,{type:THREE.FloatType,depthBuffer:false}),glow=new THREE.WebGLRenderTarget(W,H,opt);
const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2)),qs=new THREE.Scene().add(quad),qc=new THREE.OrthographicCamera(-1,1,1,-1,0,1),vs='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const add=new THREE.ShaderMaterial({vertexShader:vs,fragmentShader:'uniform sampler2D a;uniform float k;varying vec2 v;void main(){gl_FragColor=vec4(min(texture2D(a,v).rgb,vec3(40.))*k,1.);}',uniforms:{a:{value:null},k:{value:1}},blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,depthTest:false,depthWrite:false});
const copy=add.clone();copy.blending=THREE.NoBlending;
const grade=new THREE.ShaderMaterial({vertexShader:vs,depthTest:false,uniforms:{a:{value:null},seed:{value:0},fade:{value:1},vig:{value:.35}},fragmentShader:`uniform sampler2D a;uniform float seed,fade,vig;varying vec2 v;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031+seed*.137);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 d=v-.5;float r=dot(d,d);vec3 c=vec3(texture2D(a,v+d*r*.004).r,texture2D(a,v).g,texture2D(a,v-d*r*.004).b);c*=1.-vig*smoothstep(.05,.55,r)*1.6;c=aces(c*fade);c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));float g=h(gl_FragCoord.xy)+h(gl_FragCoord.xy+17.)-1.;c+=g*(.012*(1.-.5*c.g))*step(.002,fade);gl_FragColor=vec4(c,1.);}`});
const bloom=new UnrealBloomPass(new THREE.Vector2(W,H),.5,.7,.9);bloom.renderToScreen=false;
export const post={strength:.5,radius:.7,threshold:.9,vig:.35};
/** One finished frame: several moments inside the shutter are averaged, which gives motion blur and smooth edges. */
export function draw(film,t,fps,sub){
  renderer.setRenderTarget(sumA);renderer.setClearColor(0,1);renderer.clear();
  for(let i=0;i<sub;i++){const u=t+(i+.5)/sub*.5/fps;film.at(u);const cam=film.camera;if(cam.isPerspectiveCamera)cam.setViewOffset(W,H,((i*.618)%1)-.5,((i*.382+.21)%1)-.5,W,H);renderer.setRenderTarget(shot);renderer.setClearColor(film.clear??0,1);renderer.clear();renderer.render(film.scene,cam);renderer.setRenderTarget(sumA);renderer.autoClear=false;add.uniforms.a.value=shot.texture;add.uniforms.k.value=1/sub;quad.material=add;renderer.render(qs,qc);renderer.autoClear=true}
  film.at(t);quad.material=copy;copy.uniforms.a.value=sumA.texture;copy.uniforms.k.value=1;renderer.setRenderTarget(glow);renderer.render(qs,qc);
  bloom.strength=post.strength;bloom.radius=post.radius;bloom.threshold=post.threshold;renderer.autoClear=false;bloom.render(renderer,null,glow,0,false);renderer.autoClear=true;
  grade.uniforms.a.value=glow.texture;grade.uniforms.seed.value=Math.round(t*fps)%97;grade.uniforms.fade.value=film.fade(t);grade.uniforms.vig.value=post.vig;quad.material=grade;renderer.setRenderTarget(null);renderer.render(qs,qc)}
/** Studio lighting for metal: a few soft boxes in a dark room. */
export function studio(boxes,base=0x050505){const s=new THREE.Scene();s.background=new THREE.Color(base);for(const [x,y,z,w,h,c,i] of boxes){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(i),side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m)}const p=new THREE.PMREMGenerator(renderer);return p.fromScene(s,.02).texture}
