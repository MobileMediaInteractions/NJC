import {THREE,W,H,clamp,ramp,smooth,out,io,mix,hit,fontOf,glyph,studio,post} from './kit.js';
export default async function(){
  const font=await fontOf('Archivo-ExpandedBold.ttf'),scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(30,W/H,.1,300),T=[2.4,2.9,3.4,4.1],PLUS=T[3];
  Object.assign(post,{strength:.22,radius:.7,threshold:1.05,vig:.4});scene.fog=new THREE.Fog(0x030408,18,70);
  scene.environment=studio([[0,12,8,22,3,0xffffff,6],[-14,3,6,2,10,0x63e6ff,5],[14,3,6,2,10,0xb9ff4a,4]],0x020306);scene.environmentIntensity=1.25;
  const lime=new THREE.Color(0xb9ff4a),cyan=new THREE.Color(0x63e6ff),white=new THREE.Color(0xf6f8fb);
  const letters=['N','J','C'].map(c=>{const mat=new THREE.MeshStandardMaterial({color:0xf6f8fb,roughness:.35,metalness:.05,emissive:0xf6f8fb,emissiveIntensity:0}),m=new THREE.Mesh(glyph(font,c,3.2,.6,.05),mat);scene.add(m);return m});
  const gap=.2,ws=letters.map(m=>m.geometry.userData.w),plusW=2.7,total=ws.reduce((a,b)=>a+b)+gap*2+.42+plusW;let px=-total/2;letters.forEach((m,i)=>{m.position.set(px+ws[i]/2,0,0);px+=ws[i]+gap});const plusX=px-gap+.42+plusW/2,capH=letters[0].geometry.boundingBox.max.y,midY=capH/2;
  // The dial.
  const N=720,step=.24,ticks=new THREE.InstancedMesh(new THREE.BoxGeometry(.035,1,.035),new THREE.MeshBasicMaterial({color:0xffffff}),N);ticks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);ticks.frustumCulled=false;scene.add(ticks);const col=new THREE.Color(),M=new THREE.Matrix4();for(let i=0;i<N;i++)ticks.setColorAt(i,col);
  const glowMat=c=>new THREE.MeshBasicMaterial({color:c.clone().multiplyScalar(1.5)}),needle=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),glowMat(lime)),arm=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),glowMat(lime)),rule=new THREE.Mesh(new THREE.BoxGeometry(1,.13,.06),new THREE.MeshBasicMaterial({color:cyan.clone().multiplyScalar(.95)}));scene.add(needle,arm,rule);
  const lamp=new THREE.PointLight(0xb9ff4a,60,22,2),flood=new THREE.PointLight(0xe8ffd0,0,60,2);scene.add(lamp,flood);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(260,80),new THREE.MeshStandardMaterial({color:0x05070c,roughness:1,metalness:0}));floor.rotation.x=-Math.PI/2;floor.position.set(0,-1.35,0);scene.add(floor);
  // Mirror images stand in for the wet reflection.
  const mirror=new THREE.Group();mirror.scale.y=-1;mirror.position.y=-2.7;scene.add(mirror);const ghosts=letters.map(m=>{const g=new THREE.Mesh(m.geometry,new THREE.MeshBasicMaterial({color:0xf6f8fb,transparent:true,opacity:0,side:THREE.BackSide,depthTest:false,blending:THREE.AdditiveBlending}));g.position.copy(m.position);mirror.add(g);return g});const gm=c=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.07,depthTest:false,blending:THREE.AdditiveBlending}),gn=new THREE.Mesh(needle.geometry,gm(lime)),ga=new THREE.Mesh(arm.geometry,gm(lime));mirror.add(gn,ga);
  const stops=[[0,-62],[1.9,-14],[T[0],letters[0].position.x],[T[1],letters[1].position.x],[T[2],letters[2].position.x],[PLUS-.02,plusX]];
  const where=t=>{for(let i=1;i<stops.length;i++)if(t<stops[i][0]){const [a,x]=stops[i-1],[b,y]=stops[i],k=(t-a)/(b-a);return mix(x,y,i===1?1-Math.pow(1-k,1.35):i===2?k:smooth(k))}return plusX};
  return{scene,camera,clear:0x030408,length:7.85,fade:t=>smooth(ramp(t,0,.3))*(1-smooth(ramp(t,6.85,7.75))),
    at(t){
      const nx=where(t),beat=Math.pow(1-((t+.025)%.125)/.125,1.5),calm=out(ramp(t,PLUS,PLUS+.9),3),lit=T.map(h=>hit(t,h,.35));
      const f=io(ramp(t,1.7,PLUS+.1)),push=out(ramp(t,PLUS,7.85),2);camera.position.set(mix(nx-5.5,0,f),mix(1.1,.95,f)+0*push,mix(8.5,25.2,f)-push*1.5);camera.lookAt(mix(nx+3.4,0,f),mix(.75,.98,f),0);
      for(let i=0;i<N;i++){const x=(i-N/2)*step,major=i%8===0,d=x-nx,wave=Math.exp(-d*d/7)*(1.5+.9*beat)*Math.abs(Math.sin(x*2.1+t*19)*.55+Math.sin(x*4.7-t*13)*.45),h=(major?.62:.3)+wave*(1-calm)*(1-.55*f),back=mix(0,-1.6,f);M.makeScale(1,h,1);M.setPosition(x,-1.33+h/2,back);ticks.setMatrixAt(i,M);const g=Math.exp(-d*d/5)*(1-calm);col.copy(white).multiplyScalar((major?.42:.17)*(1-.55*calm)).lerp(lime,g*.9);if(g>.1)col.multiplyScalar(1+g*1.2);ticks.setColorAt(i,col)}ticks.instanceMatrix.needsUpdate=true;ticks.instanceColor.needsUpdate=true;
      letters.forEach((m,i)=>{const on=out(ramp(t,T[i]-.06,T[i]+.12));m.visible=on>0;m.material.emissiveIntensity=.1*on+lit[i]*.75+lit[3]*.25;m.material.color.copy(white).multiplyScalar(on);m.position.y=(1-on)*-.5;m.scale.set(mix(.55,1,out(ramp(t,T[i]-.06,T[i]+.28),4)),1,1);ghosts[i].material.opacity=.034*on+.05*lit[i]});
      // The needle thickens into the upright of the plus; the crossbar shoots through it.
      const j=out(ramp(t,PLUS-.04,PLUS+.16),4),th=.72,nh=mix(4.4,plusW-.15,j),nw=mix(.055,th,j);needle.scale.set(nw,nh,mix(.055,.5,j));needle.position.set(nx,mix(.85,midY,j),0);const a=out(ramp(t,PLUS-.02,PLUS+.14),4),over=1+7*hit(t,PLUS,.09);arm.visible=t>PLUS-.02;arm.scale.set((plusW-.15)*a*over,th*mix(.25,1,a),.5);arm.position.set(plusX,midY,0);
      const g=1.02+1.6*hit(t,PLUS,.28);for(const q of[needle,arm])q.material.color.copy(lime).multiplyScalar(mix(1.7,g,j));gn.scale.copy(needle.scale);gn.position.copy(needle.position);ga.scale.copy(arm.scale);ga.position.copy(arm.position);ga.visible=arm.visible;
      const r=out(ramp(t,PLUS+.12,PLUS+.75),4),rw=total-.1;rule.visible=r>0;rule.scale.x=Math.max(.001,rw*r);rule.position.set(-total/2+rw*r/2+.05,-.62,.1);lamp.position.set(nx,.9,1.6);lamp.intensity=26+40*lit[3];flood.position.set(plusX,2,6);flood.intensity=260*hit(t,PLUS,.2)}}
}
