import {T,V,clamp,mesh,canvas,texture} from './engine.js';
import {maps,modes,menuMusic} from './maps.js';
import {vehicles,Drive} from './physics.js';
import {model,interior} from './vehicles.js';
import {world,disposeTree} from './world.js';
import {run,format} from './events.js';
import {Soundscape} from './audio.js';

const $=id=>document.getElementById(id),screen=$('game'),mobile=matchMedia('(any-pointer:coarse)').matches;
const renderer=new T.WebGLRenderer({canvas:screen,antialias:!mobile,powerPreference:'high-performance',alpha:false});
renderer.autoClear=false;renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
const cam=new T.PerspectiveCamera(80,1,.059,3100),sounds=new Soundscape();
const preview=new T.Scene(),lens=new T.PerspectiveCamera(32,1,.05,28);
preview.add(new T.HemisphereLight(0xe5f7ff,0xffdec1,1.93));
for(const [x,y,z,col,strength] of [[-4,6,3,0xffead3,3.34],[2,3,-3,0x99eaff,2.83]]){
 const light=new T.DirectionalLight(col,strength);
 light.position.set(x,y,z);preview.add(light);
}
const stand=new T.Group();preview.add(stand);
const deck=mesh(stand,new T.CylinderGeometry(1.37,1.41,.074,96),new T.MeshStandardMaterial({color:0x263642,metalness:.3,roughness:.57}),0,-.04,0);
mesh(stand,new T.TorusGeometry(1.265,.006,5,96),new T.MeshBasicMaterial({color:0x8fffee}),0,0,0).rotation.x=Math.PI/2;
const shadow=canvas(96),fade=shadow.createRadialGradient(48,48,2,48,48,47);
fade.addColorStop(0,'#01030ad9');fade.addColorStop(1,'#01040a00');shadow.fillStyle=fade;shadow.fillRect(0,0,96,96);
mesh(stand,new T.PlaneGeometry(2.53,1.92),new T.MeshBasicMaterial({map:texture(shadow),transparent:true,depthWrite:false}),0,.005,0).rotation.x=-Math.PI/2;
const garage=vehicles.map((v,i)=>{
 const obj=model(preview,i);
 obj.base.visible=false;return obj;
});
const rigs=new Map();
let state='loading',env,bike,race,rig,rider,ultra=false,pov=0,selected=0,mode=0,index=0;
let elapsed=0,last=0,lastDraw=0,scale=1,sample=0,frames=0,busy=false,noteTimer;
const keys=new Set(),pointers=new Map();
function clearInput(){
 keys.clear();pointers.clear();
 document.querySelectorAll('.held').forEach(el=>el.classList.remove('held'));
}
function notify(text){
 clearTimeout(noteTimer);$('notice').textContent=text;
 noteTimer=setTimeout(()=>$('notice').textContent='',2150);
}
function transition(to){
 state=document.body.dataset.state=to;clearInput();
 last=performance.now();lastDraw=0;
 if(bike)sounds.tick(bike,to==='playing');
}
function size(){
 const w=innerWidth,h=innerHeight,aspect=w/h;
 const pixels=ultra?3250000:mobile?1000000:1800000;
 renderer.setPixelRatio(Math.min(ultra?2:1.5,devicePixelRatio,Math.sqrt(pixels/(w*h)))*scale);
 renderer.setSize(w,h,false);cam.aspect=aspect;cam.updateProjectionMatrix();
 lens.aspect=aspect;lens.updateProjectionMatrix();
 if(env&&state!=='loading')draw(0);
}
function buttons(){
 const map=maps[index];
 $('worldCount').textContent='WORLD  '+String(map.id).padStart(2,'0')+'  /  12';
 $('worldName').textContent=map.name;
 $('worldName').classList.toggle('long',map.name.length>22);
 $('description').textContent=modes[mode][1];
 $('modelName').textContent=vehicles[selected].name;
 for(const [container,choice] of [['modes',mode],['dots',selected],['tiles',index]])
   [...$(container).children].forEach((b,i)=>b.classList.toggle('active',i===choice));
 garage.forEach((o,i)=>o.base.visible=i===selected);
}
for(const [i,[label]] of modes.entries()){
 const el=document.createElement('button');el.textContent=label;
 el.onclick=()=>{mode=i;buttons();};$('modes').append(el);
}
vehicles.forEach(()=>$('dots').append(document.createElement('i')));
for(const [i,map] of maps.entries()){
 const button=document.createElement('button');
 const picture=document.createElement(i?'img':'div');
 if(i){picture.src='./refs/'+map.photos[0]+'.jpg';picture.alt='';}
 else picture.className='photo';
 const num=document.createElement('small');num.textContent=String(i+1).padStart(2,'0');
 button.append(picture,num,document.createTextNode(map.name));
 button.onclick=()=>{$('gallery').close();if(index!==i)load(i);};
 $('tiles').append(button);
}
$('browse').onclick=()=>$('gallery').showModal();
$('close').onclick=()=>$('gallery').close();
$('gallery').addEventListener('click',e=>{if(e.target===$('gallery'))$('gallery').close();});
function choose(dir){
 selected=(selected+dir+4)%4;buttons();elapsed=0;
}
$('prev').onclick=()=>choose(-1);$('next').onclick=()=>choose(1);
async function load(i){
 if(busy)return;busy=true;
 transition('loading');index=i;buttons();
 $('loadingName').textContent=maps[i].name.toUpperCase();
 const step=async fraction=>{
   $('loadbar').style.transform='scaleX('+fraction/100+')';
   $('status').textContent='Preparing world   '+fraction+'%';
   await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
 };
 try{
   await step(3);
   if(env){disposeTree(env.scene);env=null;renderer.renderLists.dispose();}
   env=await world(maps[i],step);env.quality(ultra,mobile);
   bike=new Drive(env.map,vehicles[selected],env.blocked);
   await step(100);
   transition('menu');elapsed=0;draw(0);
 }catch(err){
   console.error(err);$('status').textContent='World unavailable. Tap to retry.';
   $('status').onclick=()=>{if(state==='loading')load(index);};
 }finally{busy=false;}
}
function clearRide(){
 if(race){disposeTree(race.group);race=null;}
 if(rider){preview.add(rider.base);rider=null;}
}
function menu(){
 clearRide();bike=new Drive(env.map,vehicles[selected],env.blocked);
 sounds.select(menuMusic);notify('');buttons();transition('menu');
}
function start(){
 if(busy||!env)return;
 clearRide();
 bike=new Drive(env.map,vehicles[selected],env.blocked);
 rider=garage[selected];env.scene.add(rider.base);
 if(!rigs.has(selected))rigs.set(selected,interior(selected));
 rig=rigs.get(selected);
 race=run(env.scene,env.map,vehicles[selected],mode,notify);
 sounds.select(env.map.track);sounds.unlock();
 notify('');transition('playing');hud();
}
function pause(){
 if(state!=='playing')return;
 transition('paused');$('title').textContent='Paused';
 $('subtitle').textContent=env.map.name;
 $('summary').textContent='Hold brake to reverse. Recover returns you to the trail.';
}
function resume(){if(state==='paused'){sounds.unlock();transition('playing');}}
function finish(result){
 transition('finished');
 const key='vesper.world.'+[index,selected,mode].join('.');
 let best=Infinity;
 try{
   best=Number(localStorage.getItem(key))||Infinity;
   if(!result.failed&&result.time<best)localStorage.setItem(key,String(result.time));
 }catch{}
 $('subtitle').textContent=env.map.name;
 $('title').textContent=result.title;
 $('summary').textContent=result.failed?race.status():format(result.time)+'  ·  '+(result.time<best?'Personal best':'Best '+format(best));
}
function recover(){if(race){race.recover(bike);resume();}}
function view(){pov=1-pov;notify(pov?'Chase view':'First person');}
$('ride').onclick=$('restart').onclick=start;
$('recover').onclick=recover;$('pause').onclick=pause;$('resume').onclick=resume;$('home').onclick=menu;
$('pov').onclick=view;
$('quality').onclick=()=>{
 ultra=!ultra;sample=frames=0;scale=1;
 $('quality').textContent=ultra?'Ultra':'High';
 env?.quality(ultra,mobile);size();
};
$('sound').onclick=()=>{
 sounds.muted=!sounds.muted;sounds.visibility();
 $('sound').classList.toggle('off',sounds.muted);
 $('sound').setAttribute('aria-label',sounds.muted?'Enable audio':'Mute audio');
};
$('full').onclick=async()=>{
 try{
   if(document.fullscreenElement||document.webkitFullscreenElement){
     window.screen.orientation?.unlock?.();
     if(document.exitFullscreen)await document.exitFullscreen();else document.webkitExitFullscreen();
     return;
   }
   const el=document.documentElement;
   if(el.requestFullscreen)await el.requestFullscreen();
   else if(el.webkitRequestFullscreen)await el.webkitRequestFullscreen();
   else throw Error('fullscreen unavailable');
   if(mobile||innerWidth<innerHeight){
     try{await window.screen.orientation.lock('landscape');}
     catch{notify('Rotate your device for landscape');}
   }
 }catch{notify('Rotate your device or use browser fullscreen');}
 size();
};
const binds={KeyW:'gas',ArrowUp:'gas',KeyS:'brake',ArrowDown:'brake',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',ShiftLeft:'boost',ShiftRight:'boost'};
const held=k=>keys.has(k)||[...pointers.values()].includes(k);
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||$('gallery').open)return;
 sounds.unlock();
 if(state==='menu'){
   if(e.code==='ArrowLeft')choose(-1);
   if(e.code==='ArrowRight')choose(1);
   if(e.code==='Enter'&&e.target.tagName!=='BUTTON')start();
   return;
 }
 if(!e.repeat){
   if(e.code==='KeyP'||e.code==='Escape')state==='paused'?resume():pause();
   if(e.code==='KeyC'&&state==='playing')view();
   if(e.code==='KeyR'&&state==='playing')recover();
 }
 if(binds[e.code]&&state==='playing'){keys.add(binds[e.code]);e.preventDefault();}
});
window.addEventListener('keyup',e=>keys.delete(binds[e.code]));
window.addEventListener('pointerdown',()=>sounds.unlock(),{capture:true});
for(const btn of document.querySelectorAll('[data-key]')){
 btn.onpointerdown=e=>{
   e.preventDefault();btn.setPointerCapture(e.pointerId);pointers.set(e.pointerId,btn.dataset.key);btn.classList.add('held');
 };
 for(const event of ['pointercancel','pointerup','lostpointercapture'])btn.addEventListener(event,e=>{
   pointers.delete(e.pointerId);if(!held(btn.dataset.key))btn.classList.remove('held');
 });
}
window.addEventListener('resize',size);window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();sounds.visibility();});
screen.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();notify('Graphics interrupted');});
screen.addEventListener('webglcontextrestored',()=>{env?.quality(ultra,mobile);size();});
function hud(){
 $('speed').textContent=(bike.speed<0?'R ':'')+Math.round(Math.abs(bike.speed)*3.6);
 $('progress').style.transform='scaleX('+clamp(bike.s/env.map.length)+')';
 $('charge').style.transform='scaleX('+bike.charge+')';
 $('stat').textContent=race.status();
}
function simulate(dt){
 const input={turn:+held('right')-held('left'),gas:held('gas'),brake:held('brake'),boost:held('boost')};
 const count=Math.ceil(dt*100);
 for(let i=0;i<count;i++){
   const hit=bike.hit;
   bike.step(dt/count,input);
   if(bike.hit&&!hit)notify('Hold brake to reverse · Recover in pause');
   const result=race.tick(dt/count,bike);
   if(result){finish(result);break;}
 }
 hud();
}

function draw(dt){
 const menu=state==='menu',aspect=cam.aspect,wide=aspect>1;
 if(menu){
   const a=env.map.tangent(0)+Math.sin(elapsed*.135)*.19;
   cam.position.set(env.map.road(0),bike.floor+(index===0?2.61:1.94),.85);
   cam.rotation.set(index===0?-.27:-.074,-a,0,'YXZ');cam.fov=wide?71:79;
   const vehicle=garage[selected],turn=1.17+elapsed*.255;
   vehicle.show(turn);
   const car=selected===3,sz=car?1.86:1;
   stand.scale.setScalar(sz);
   const target=car?.65:.56;
   lens.position.set(0,target+1.03*sz,5.47*sz);lens.lookAt(0,target,0);
   const small=innerHeight<660;
   lens.fov=wide?Math.max(31,30/aspect):Math.max(32,32/aspect);
   lens.updateProjectionMatrix();
   lens.projectionMatrix.elements[8]=wide?-.44:0;
   lens.projectionMatrix.elements[9]=wide?-.065:small?-.55:-.45;
   lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert();
 }else{
   const a=bike.heading,back=selected===3?5.1:3.42;
   const chase=pov===1;
   cam.position.set(bike.x,bike.y+bike.bob-bike.shock*.38,-bike.s);
   if(chase){
     const dist=back*(wide?1:1.26);
     cam.position.x-=Math.sin(a)*dist;cam.position.z+=Math.cos(a)*dist;
     cam.position.y+=Math.min(1.86,1.14+Math.max(-.54,bike.pitch*dist));
     const ground=env.map.ground(cam.position.x,-cam.position.z);
     cam.position.y=Math.max(cam.position.y,ground+.89);
   }
   cam.rotation.set(chase?-.39-bike.pitch*.57:-.11-bike.pitch*.8,-a,-bike.lean*(chase?.18:selected===3?.14:.58),'YXZ');
   cam.fov=(wide?83:76)+(chase?-9:0)+clamp(Math.abs(bike.speed)/bike.v.top)*6+(bike.boost?3:0);
   rider.base.visible=chase;rider.ride(bike,dt);
   race.animate(dt,bike,screen.height);
   if(!chase)rig.update(bike,aspect);
 }
 cam.updateProjectionMatrix();env.render(cam,bike,dt,ultra);
 renderer.clear();renderer.render(env.scene,cam);renderer.clearDepth();
 if(menu)renderer.render(preview,lens);
 else if(!pov)renderer.render(rig.scene,rig.camera);
}
function frame(now){
 requestAnimationFrame(frame);
 if(document.hidden||!env||state==='loading')return;
 if(state==='menu'&&now-lastDraw<40)return;
 const raw=Math.max(0,(now-last)/1000),dt=Math.min(.12,raw);last=now;
 if(state==='playing'){
   simulate(dt);sample+=raw;frames++;
   if(sample>2){
     const fps=frames/sample;
     const next=ultra?1:fps<44?Math.max(.62,scale-.09):fps>57?Math.min(1,scale+.045):scale;
     if(next!==scale){scale=next;size();}
     sample=frames=0;
   }
 }
 sounds.tick(bike,state==='playing');
 if(state==='playing'||state==='menu'||lastDraw===0){
   elapsed+=dt;draw(dt);lastDraw=now;
 }
}
size();buttons();sounds.select(menuMusic);
await load(0);requestAnimationFrame(frame);
