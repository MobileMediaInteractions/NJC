import {draw,renderer} from './kit.js';const s=new URLSearchParams(location.search).get('film');const film=await (await import(`./${s}.js`)).default();
window.film={length:film.length};window.shoot=(t,fps,sub,q)=>{draw(film,t,fps,sub);return renderer.domElement.toDataURL('image/jpeg',q)};window.ready=true;
