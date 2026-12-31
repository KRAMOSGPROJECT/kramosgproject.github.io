import {T,clamp} from './engine.js';
import {terrain,LENGTH,altitude} from './terrain.js';
import {megastructure} from './megastructure.js';
import {Bike,cockpit,dust} from './bike.js';
import {rival,hikers} from './rival.js';
import {sky} from './sky.js';
import {Soundscape} from './audio.js';

const $=id=>document.getElementById(id),screen=$('game');
const mobile=matchMedia('(any-pointer:coarse)').matches;
const renderer=new T.WebGLRenderer({canvas:screen,alpha:false,antialias:true,powerPreference:'high-performance'});
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.03;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.autoClear=false;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(77,1,.08,3000);
scene.fog=new T.FogExp2(0x99c6ea,.00197);
const sun=new T.DirectionalLight(0xffebc9,2.66);
scene.add(sun,sun.target,new T.HemisphereLight(0xd0e3ff,0xb29975,1.12));
sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-23,right:23,top:23,bottom:-23,near:1,far:155});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.normalBias=.026;sun.shadow.bias=-.00019;
const sounds=new Soundscape(),bike=new Bike(),leader=rival(scene),rig=cockpit(),trailDust=dust(scene);
hikers(scene);
let state='loading',ultra=false,scale=1,prev=0,rideTime=0,noticeTime=0,odometer=0,frames=0,sampleTime=0;
let best=Infinity;
try{best=Number(localStorage.getItem('vesper.best'))||Infinity;}catch{}
const step=async n=>{
  $('loadbar').style.transform='scaleX('+n/100+')';
  $('status').textContent=n<62?'Preparing the ridge':n<80?'Carving the singletrack':n<95?'Raising the sky city':'Warming up the renderer';
  await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
};
function resize() {
  const w=innerWidth,h=innerHeight;
  camera.aspect=w/h;camera.updateProjectionMatrix();
  const budget=ultra?3850000:1940000;
  const ratio=Math.min(devicePixelRatio,Math.sqrt(budget/(w*h)),ultra?2:1.45)*scale;
  renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);
}
function quality() {
  scale=1;sampleTime=frames=0;
  const size=ultra?2048:mobile?1024:1536;
  sun.shadow.mapSize.set(size,size);
  if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}
  $('quality').textContent=ultra?'Ultra':'High';
  resize();
}
quality();
await step(6);
const skyUpdate=sky(scene);
await step(13);
const ridge=await terrain(scene,step);
await step(81);
const city=megastructure(scene);
await step(96);

const keys=new Set(),pointers=new Map();
const bindings={KeyW:'pedal',ArrowUp:'pedal',KeyS:'brake',ArrowDown:'brake',
  KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right'};
const held=k=>keys.has(k)||Array.from(pointers.values()).includes(k);
function clearControls() {
  keys.clear();pointers.clear();
  document.querySelectorAll('.held').forEach(el=>el.classList.remove('held'));
}
function mode(s) {
  state=document.body.dataset.state=s;
  $('label').textContent=s==='paused'?'Resume':s==='finished'?'Ride again':'Start descent';
  if(s!=='finished')$('result').textContent='';
  if(s!=='playing')clearControls();
  sounds.tick(bike,s==='playing');
  prev=performance.now();
}
function reset(play=true) {
  bike.reset();leader.reset();trailDust.reset();
  rideTime=odometer=noticeTime=0;$('notice').textContent='';
  clearControls();
  mode(play?'playing':'ready');
}
function start(){
  sounds.unlock();
  if(state==='finished') reset();
  if(state!=='loading')mode('playing');
}
function pause(){if(state==='playing')mode('paused');}
$('pause').onclick=pause;
$('restart').onclick=()=>reset();
$('start').onclick=start;
$('quality').onclick=()=>{ultra=!ultra;quality();draw(0);};
$('sound').onclick=()=>{
  sounds.unlock();sounds.muted=!sounds.muted;
  $('sound').classList.toggle('off',sounds.muted);
  $('sound').setAttribute('aria-label',sounds.muted?'Enable audio':'Mute audio');
  sounds.tick(bike,state==='playing');
};
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.code==='KeyR'&&!e.repeat){sounds.unlock();reset();return;}
  if(e.code==='Escape'||e.code==='KeyP'){if(!e.repeat)state==='paused'?start():pause();return;}
  if(e.code==='Space'||e.code==='Enter'){
    if(e.target.tagName==='BUTTON')return;
    e.preventDefault(); if(!e.repeat&&state!=='playing')start();return;
  }
  const key=bindings[e.code];
  if(!key)return;
  e.preventDefault();
  if(state==='ready')start();
  if(state==='playing')keys.add(key);
});
window.addEventListener('keyup',e=>keys.delete(bindings[e.code]));
for(const button of document.querySelectorAll('[data-key]')){
  button.addEventListener('pointerdown',e=>{
    e.preventDefault();button.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,button.dataset.key);button.classList.add('held');
  });
  for(const event of ['lostpointercapture','pointercancel','pointerup'])button.addEventListener(event,e=>{
    pointers.delete(e.pointerId);if(!held(button.dataset.key))button.classList.remove('held');
  });
}
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
window.addEventListener('resize',()=>{resize();draw(0);});
screen.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();$('notice').textContent='Graphics interrupted. Restoring…';});
screen.addEventListener('webglcontextrestored',()=>{$('notice').textContent='';quality();draw(0);});
const format=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':')+'.'+Math.floor(t*10)%10;
function hud() {
  $('speed').textContent=Math.round(bike.speed*3.6);
  $('distance').textContent=odometer<1000?Math.floor(odometer)+' M':(odometer/1000).toFixed(2)+' KM';
  $('time').textContent=format(rideTime);
  $('progress').style.transform='scaleX('+bike.s/LENGTH+')';
}
function simulate(dt) {
  const input={turn:+held('right')-held('left'),pedal:held('pedal'),brake:held('brake')};
  const count=Math.ceil(dt*100),step=dt/count;
  for(let i=0;i<count;i++) {
    rideTime+=step;odometer+=bike.speed*step;
    const missed=bike.step(step,input);
    if(missed) {
      bike.reset(Math.max(0,bike.s-2),bike.branch);
      rideTime+=3;noticeTime=rideTime+1.65;
      $('notice').textContent='Back on trail  +3 s';trailDust.reset();
    }
    leader.update(step,bike);
    if(bike.s>=LENGTH){
      const record=rideTime<best;
      if(record) {
        best=rideTime;
        try{localStorage.setItem('vesper.best',String(best));}catch{}
      }
      $('result').textContent=format(rideTime)+'  ·  '+(record?'Personal best':'Best '+format(best));
      $('notice').textContent='';mode('finished');break;
    }
  }
  if(noticeTime&&rideTime>=noticeTime){noticeTime=0;$('notice').textContent='';}
  sounds.tick(bike,state==='playing');hud();
}
function draw(dt) {
  bike.camera(camera);skyUpdate(camera);ridge(bike.s,ultra);city(bike.s,ultra);
  trailDust.update(dt,bike,leader,screen.height);
  const focus=Math.round((bike.s+10)*2)/2;
  sun.target.position.set(Math.round(bike.x),altitude(focus),-focus);
  sun.position.copy(sun.target.position).add(sunOffset);
  rig.update(bike,camera.aspect);
  renderer.clear();renderer.render(scene,camera);
  renderer.clearDepth();renderer.render(rig.scene,rig.camera);
}
const sunOffset=new T.Vector3(-41,58,21);
function frame(now) {
  const raw=Math.max(0,(now-prev)/1000);prev=now;
  if(state==='playing'&&raw>0) {
    const dt=Math.min(raw,.1);
    simulate(dt);draw(dt);
    sampleTime+=raw;frames++;
    if(sampleTime>2) {
      const fps=frames/sampleTime;
      if(!ultra&&fps<45&&scale>.71){scale=Math.max(.7,scale-.1);resize();}
      else if(fps>57&&scale<1){scale=Math.min(1,scale+.05);resize();}
      sampleTime=frames=0;
    }
  }
  requestAnimationFrame(frame);
}
leader.update(0,bike);draw(0);hud();mode('ready');requestAnimationFrame(frame);
