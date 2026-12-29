import {THREE,W,H,clamp,ramp,smooth,out,io,mix,hit,fontOf,glyph,studio,post} from './kit.js';
export default async function(){
  const font=await fontOf('Newsreader-500.ttf'),scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(30,W/H,.1,200),T=[2.2,2.8,3.4],HIT=T[2];
  Object.assign(post,{strength:.16,radius:.55,threshold:1.1,vig:.55});
  scene.environment=studio([[0,14,6,18,4,0xfff1d8,7],[-16,4,8,3,12,0xffe2b0,4],[14,6,-4,4,10,0xbfe8d2,2.2],[0,-6,14,20,3,0x2f6654,1]],0x06100c);scene.environmentIntensity=.55;
  const cv=document.createElement('canvas');cv.width=cv.height=1024;const x=cv.getContext('2d'),im=x.createImageData(1024,1024);let s=3;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<im.data.length;i+=4){const v=118+rnd()*22;im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255}x.putImageData(im,0,0);x.globalAlpha=.10;for(let i=0;i<5000;i++){x.strokeStyle=rnd()>.5?'#fff':'#000';x.beginPath();const a=rnd()*1024,b=rnd()*1024,r=rnd()*6.28;x.moveTo(a,b);x.lineTo(a+Math.cos(r)*18,b+Math.sin(r)*18);x.stroke()}
  const bump=new THREE.CanvasTexture(cv);bump.wrapS=bump.wrapT=THREE.RepeatWrapping;bump.repeat.set(14,14);bump.anisotropy=8;
  const sheet=new THREE.Mesh(new THREE.PlaneGeometry(120,120),new THREE.MeshStandardMaterial({color:0x123a2c,roughness:.82,metalness:0,bumpMap:bump,bumpScale:1.1}));sheet.receiveShadow=true;scene.add(sheet);
  const key=new THREE.SpotLight(0xfff0d6,1500,80,.5,.9,2);key.position.set(-12,13,15);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.radius=6;key.shadow.bias=-.0004;key.shadow.normalBias=.03;scene.add(key,key.target);
  const strike=new THREE.PointLight(0xffd79a,0,30,2);scene.add(strike);
  const ivory=new THREE.MeshStandardMaterial({color:0xf3ead8,roughness:.42,metalness:.0}),brass=new THREE.MeshStandardMaterial({color:0xd29c45,roughness:.3,metalness:.75,emissive:0xc4913d,emissiveIntensity:.13});
  const line=brass.clone();
  const letters=['N','J','C'].map(c=>{const m=new THREE.Mesh(glyph(font,c,4.4,.9,.07),[ivory,brass]);m.castShadow=m.receiveShadow=true;scene.add(m);return m});
  const cap=letters[0].geometry.boundingBox.max.y,barY=cap/2+.62,gap=.34,ws=letters.map(m=>m.geometry.userData.w),total=ws.reduce((a,b)=>a+b)+gap*2;let px=-total/2;letters.forEach((m,i)=>{m.position.set(px+ws[i]/2,-cap/2+.35,0);px+=ws[i]+gap});
  const bars=[1,-1].map(k=>{const m=new THREE.Mesh(new THREE.BoxGeometry(1,.17,.34),brass);m.position.set(0,k*barY+.35,.1);m.castShadow=true;scene.add(m);return m});
  // Route lines: long runs with a 45 degree jog, drawn ahead of the strikes.
  const routes=[];for(let i=0;i<13;i++){const y=-6.6+i*1.1,j=(i%4-1.5)*.9,bx=-9+((i*37)%17),pts=[[-15,y],[bx,y],[bx+Math.abs(j),y+j],[34,y+j]],segs=[];let L=0;for(let k=0;k<3;k++){const [a,b]=pts[k],[c,d]=pts[k+1],l=Math.hypot(c-a,d-b);if(l<.01)continue;const m=new THREE.Mesh(new THREE.BoxGeometry(1,.055,.05),line);m.rotation.z=Math.atan2(d-b,c-a);m.receiveShadow=true;scene.add(m);segs.push({m,a,b,c,d,l,L});L+=l}
    const head=new THREE.Mesh(new THREE.SphereGeometry(.1,16,12),new THREE.MeshBasicMaterial({color:new THREE.Color(0xffd890).multiplyScalar(5)}));scene.add(head);routes.push({segs,L,head,start:-.35+((i*5)%13)*.075,speed:15+((i*7)%5)*2.5})}
  const place=(r,d)=>{for(const s of r.segs)if(d<=s.L+s.l||s===r.segs.at(-1)){const k=clamp((d-s.L)/s.l);return[mix(s.a,s.c,k),mix(s.b,s.d,k)]}};
  // The full name, set small beneath.
  const nameGeo=new THREE.ShapeGeometry(font.generateShapes('The New Jersey Courier',.62),16);nameGeo.computeBoundingBox();nameGeo.translate(-(nameGeo.boundingBox.max.x+nameGeo.boundingBox.min.x)/2,0,0);const nameMat=new THREE.MeshBasicMaterial({color:0xd9cba9,transparent:true,opacity:0});const name=new THREE.Mesh(nameGeo,nameMat);name.position.set(0,-barY-.95,.06);scene.add(name);
  return{scene,camera,clear:0x020604,length:7.38,fade:t=>smooth(ramp(t,0,.25))*(1-smooth(ramp(t,6.35,7.25))),
    at(t){
      const k=io(ramp(t,.9,HIT-.1)),drift=out(ramp(t,HIT,7.4),2),shake=T.reduce((a,h,i)=>a+hit(t,h,.09)*Math.sin((t-h)*95)*(i===2?.075:.04),0);
      camera.position.set(mix(-9.5,0,k)+shake,mix(-7.8,-.2,k)+shake*.7,mix(4.6,22.5,k)-drift*1.0);camera.up.set(0,mix(.25,1,k),mix(1,0,k)).normalize();camera.lookAt(mix(-6+t*2.6,0,k),mix(.6,-.12,k),0);
      letters.forEach((m,i)=>{const h=T[i],f=ramp(t,h-.2,h);m.visible=t>h-.2;m.position.z=mix(7,0,f*f*f)-hit(t,h,.05)*.12;m.rotation.x=(1-f)*.35});
      const bar=out(ramp(t,HIT,HIT+.5),4);bars.forEach((b,i)=>{b.visible=t>HIT;b.scale.x=Math.max(.001,bar*(total+.5));b.position.x=(i?1:-1)*(1-bar)*(total+.5)/2});
      for(const r of routes){const d=clamp((t-r.start)*r.speed,0,r.L);for(const s of r.segs){const l=clamp(d-s.L,0,s.l);s.m.visible=l>0;s.m.scale.x=Math.max(.001,l);const q=l/s.l/2;s.m.position.set(mix(s.a,s.c,q),mix(s.b,s.d,q),.02)}const [hx,hy]=place(r,d);r.head.position.set(hx,hy,.08);r.head.visible=d>0&&d<r.L}
      const last=T.findLast(h=>t>=h),i=T.indexOf(last);strike.intensity=last===undefined?0:hit(t,last,.16)*(i===2?210:90);if(i>=0)strike.position.set(i===2?0:letters[i].position.x,-.2,3.2);
      key.position.x=mix(-13,mix(-7,8,ramp(t,HIT,6.6)),ramp(t,1.6,HIT));key.target.position.set(mix(-2,0,k),0,0);{const q=1-.72*smooth(ramp(t,HIT+.1,4.4));line.color.setHex(0xd29c45).multiplyScalar(q);line.emissiveIntensity=.13*q}nameMat.opacity=smooth(ramp(t,3.95,4.7))}}
}
