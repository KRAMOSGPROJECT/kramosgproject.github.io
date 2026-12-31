import {T,V,smooth} from './engine.js';
import {terrain} from './terrain.js';
import {sky} from './sky.js';
import {places} from './places.js';
import {megastructure} from './megastructure.js';
import {population} from './events.js';

// Includes hidden groups, custom shader maps and per-instance buffers.
export function disposeTree(root){
 if(!root)return;
 const resources=new Set();
 root.traverse(o=>{
   if(o.isInstancedMesh)resources.add(o);
   if(o.shadow)o.shadow.dispose();
   if(o.geometry)resources.add(o.geometry);
   for(const mat of (Array.isArray(o.material)?o.material:[o.material])){
     if(!mat)continue;
     resources.add(mat);
     for(const val of Object.values(mat))if(val?.isTexture)resources.add(val);
     for(const u of Object.values(mat.uniforms||{}))if(u.value?.isTexture)resources.add(u.value);
     for(const tex of mat.userData.maps||[])resources.add(tex);
   }
 });
 resources.forEach(r=>r.dispose());root.removeFromParent();root.clear();
}
export async function world(map,step){
 const scene=new T.Scene(),clock={value:0};
 const sun=new T.DirectionalLight([4,10].includes(map.id)?0xffb99e:0xffebd0,map.sun);
 const fill=new T.HemisphereLight(map.id===11?0xfff7cb:0xe6f2ff,0xb59077,map.fill);
 const indoor=[6,7,8,9,10,11,12].includes(map.id);
 const headlamp=new T.PointLight(0xfff0c4,indoor?20:0,17,1.6);
 scene.fog=new T.FogExp2(map.fog,map.density);
 scene.add(sun,sun.target,fill,headlamp);sun.castShadow=true;
 Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22,near:1,far:155});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00027;sun.shadow.normalBias=.035;
 const offset=map.id===7||map.id===8?V(55,23,16):V(-41,58,21);
 let update,blocked=()=>false;
 if(map.id===1) {
   const dome=sky(scene);await step(11);
   const ridge=await terrain(scene,step);await step(82);
   const city=megastructure(scene);
   update=(camera,s,ultra)=>{dome(camera);ridge(s,ultra);city(s,ultra);};
 }else {
   await step(20);
   const env=places(scene,map,clock);update=env.update;blocked=env.blocked;
 }
 await step(93);
 const crowd=population(scene,map);
 const fogA=new T.Color(map.fog),fogB=new T.Color(map.id===11?0x060614:0xa475c1);
 return {map,scene,blocked,
   quality(ultra,mobile){
     const size=ultra?2048:mobile?768:1280;
     sun.shadow.mapSize.set(size,size);sun.shadow.map?.dispose();sun.shadow.map=null;
   },
   render(camera,b,dt,ultra){
     clock.value+=dt;
     crowd(b.s,clock.value);
     update(camera,b.s,ultra);
     sun.target.position.set(Math.round(b.x),Math.round(b.floor),-Math.round(b.s));
     sun.position.copy(sun.target.position).add(offset);
     headlamp.position.set(b.x,b.floor+2.41,-b.s-2);
     if(map.id===11||map.id===12){
       const midnight=map.id===11;
       const a=midnight?smooth(409,447,b.s):smooth(595,650,b.s);
       const day=midnight?0:smooth(168,212,b.s)*(1-a);
       scene.fog.color.copy(fogA).lerp(fogB,a).lerp(new T.Color(0xb0e3db),day*.84);
       scene.fog.density=map.density*(1-.56*a);
       fill.intensity=map.fill*(1-.76*a)+day*.77;
       sun.intensity=map.sun*(1-.72*a);
       headlamp.intensity=midnight?15+8*a:11+day*25;
     }
   }
 };
}
