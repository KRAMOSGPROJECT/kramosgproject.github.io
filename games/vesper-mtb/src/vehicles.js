import {T,V,material,mesh,rod,hose,oval,mergeParts,geometry,clamp} from './engine.js';
import {rival} from './rival.js';
import {cockpit} from './bike.js';

const tyre=material(0x171b22),steel=material(0xafb9c5,.45,.29),trim=material(0x252833,.3,.42);
const leather=material(0x773a28),skin=material(0xd5926e),cream=material(0xffedcd);
const red=new T.MeshBasicMaterial({color:0xff392a}),head=new T.MeshBasicMaterial({color:0xfff2cd});
const paints=[0xf64524,0xff621e,0x61c8ae,0xd63339];
function box(parent,m,center,x,y,z){
 return mesh(parent,new T.BoxGeometry(x,y,z),m,...center);
}
function wheel(parent,x,z,r,width,moto){
 const group=new T.Group();parent.add(group);group.position.set(x,r,z);
 const side=Math.sign(x)||1;
 const hub=r*.61;
 rod(group,tyre,[-width*.47,0,0],[width*.47,0,0],r*.95,r*.95,40);
 mesh(group,new T.TorusGeometry(r*.875,r*.127,10,40),tyre).rotation.y=Math.PI/2;
 for(const k of [-1,1]){
   const a=k*width*.485;
   rod(group,trim,[a,0,0],[a*1.012,0,0],hub,hub,36);
   mesh(group,new T.TorusGeometry(hub,.013,6,40),steel,a,0,0).rotation.y=Math.PI/2;
   for(let j=0;j<(moto?20:10);j++){
     const t=j*Math.PI/(moto?10:5);
     rod(group,steel,[a*1.06,0,0],[a*1.06,Math.sin(t)*hub,Math.cos(t)*hub],moto?.005:.016,moto?.005:.024,6);
   }
   rod(group,steel,[a,0,0],[a*1.14,0,0],.047,.047,14);
 }
 if(moto)for(let i=0;i<40;i++){
   const a=i*Math.PI/20;
   box(group,trim,[0,r*Math.cos(a),r*Math.sin(a)],width,.024,.035).rotation.x=a;
 }
 mergeParts(group);return group;
}

function driver(body,type){
 const helmet=material(type===3?0x35404d:0xffebca),coat=material(type===2?0x316384:0x263447);
 const car=type===3,x=car?-.35:0,hip=car?.55:.858,z=car?.29:.14;
 oval(body,coat,[x,hip+.257,z],.205,.356,.164).rotation.x=-.16;
 oval(body,helmet,[x,hip+.68,z-.082],.15,.172,.166);
 oval(body,tyre,[x,hip+.69,z-.183],.144,.084,.096);
 for(const k of [-1,1]){
   hose(body,coat,[[x+k*.155,hip+.426,z],[x+k*.274,hip+.24,z-.199],[x+k*(car?.17:.32),hip+.241,z-.53]],.059);
   oval(body,tyre,[x+k*(car?.17:.32),hip+.241,z-.53],.055,.052,.065);
   if(!car){
     hose(body,trim,[[.108*k,hip,z],[.188*k,.604,-.19],[.195*k,.352,.09]],.078);
     oval(body,tyre,[k*.192,.325,.04],.073,.074,.146);
   }
 }
 mergeParts(body);
}
function roadster(parent,paint,wheels){
 // Swept body sections form the flared fenders, sills and boot lip.
 const p=[],indices=[],sections=[[-1.99,.61,.55],[-1.91,.79,.63],[-1.58,.91,.714],[-1.23,.94,.795],[-.69,.87,.747],[-.35,.833,.765],[.46,.845,.72],[.93,.9,.79],[1.32,.946,.838],[1.69,.911,.777],[1.96,.808,.729]];
 sections.forEach(([z,w,h],j)=>{
   const cross=[[-w*.86,.184],[-w,.356],[-w,.54],[-w*.935,h-.027],[-w*.795,h],[w*.795,h],[w*.935,h-.027],[w,.54],[w,.356],[w*.86,.184]];
   cross.forEach(([x,y],i)=>{
     p.push(x,y,z);const k=p.length/3-1;
     if(i&&j)indices.push(k-11,k-1,k,k-11,k,k-10);
   });
 });
 paint.side=T.DoubleSide;
 mesh(parent,geometry(p,indices),paint);
 for(const k of [-1,1]){
   box(parent,paint,[0,.43,1.92*k],1.52,.409,.113);
   box(parent,trim,[0,.24,1.93*k],1.65,.112,.127);
   for(const z of [-1.22,1.24]){
     wheels.push(wheel(parent,.856*k,z,.353,.254,false));
     const points=[];
     for(let j=0;j<=16;j++){const t=j*Math.PI/16;points.push([k*.937,.327+.4*Math.sin(t),z+.409*Math.cos(t)]);}
     hose(parent,paint,points,.043,20);
   }
   oval(parent,head,[.52*k,.571,-1.964],.195,.068,.046);
   box(parent,red,[.54*k,.564,1.987],.34,.093,.047);
   box(parent,trim,[.874*k,.25,0],.074,.101,1.7);
   box(parent,trim,[.836*k,.676,.358],.04,.035,.152);
   rod(parent,trim,[.771*k,.762,-.395],[.984*k,.86,-.377],.024);
   oval(parent,paint,[1.02*k,.864,-.393],.118,.066,.072);
   oval(parent,steel,[1.02*k,.864,-.345],.101,.054,.03);
   rod(parent,trim,[.745*k,.729,-.64],[.683*k,1.166,-.196],.037);
   oval(parent,leather,[k*.36,.836,.535],.284,.321,.117);
   oval(parent,tyre,[k*.36,1.112,.58],.15,.123,.075);
   hose(parent,steel,[[k*.115,.781,.752],[k*.17,1.15,.758],[k*.507,1.15,.758],[k*.59,.778,.754]],.03);
   rod(parent,steel,[k*.618,.245,1.92],[k*.618,.245,2.051],.06);
 }
 box(parent,trim,[0,.762,.052],1.383,.074,1.21);
 rod(parent,trim,[-.704,1.163,-.196],[.704,1.163,-.196],.031);
 box(parent,tyre,[0,.393,-1.994],.849,.153,.038);
 for(let i=0;i<4;i++)box(parent,trim,[0,.337+i*.036,-2.015],.793,.014,.016);
 const glass=new T.MeshPhongMaterial({color:0x86dced,transparent:true,opacity:.29,side:T.DoubleSide,depthWrite:false});
 mesh(parent,new T.PlaneGeometry(1.38,.602),glass,0,.952,-.408).rotation.x=.78;
 mesh(parent,new T.TorusGeometry(.166,.02,10,28),tyre,-.344,.924,-.265).rotation.x=-.36;
}

export function model(scene,type){
 if(type===0){
   const rider=rival(scene,0xf94921);
   return {base:rider.base,show(t){rider.setPerson(false);rider.base.position.set(0,0,0);
     rider.base.rotation.set(0,t,0);rider.rig.rotation.z=0;},
     ride(b,dt){rider.setPerson(true);rider.pose(b.x,b.floor+b.bob,b.s,b.heading,b.pitch,b.lean,b.distance,b.speed,dt);}};
 }
 const base=new T.Group(),chassis=new T.Group(),body=new T.Group(),wheels=[];
 scene.add(base);base.add(chassis,body);
 const paint=material(paints[type],.23,.24);
 if(type===3)roadster(chassis,paint,wheels);
 else{
   const moto=type===1,r=moto?.338:.246;
   for(const z of [-.679,.661])wheels.push(wheel(base,0,z,r,moto?.124:.133,moto));
   for(const k of [-1,1]){
     rod(chassis,steel,[k*.073,r,-.68],[k*.073,1.09,-.404],.027);
     rod(chassis,trim,[k*.078,r,-.68],[k*.078,.621,-.556],.041);
     rod(chassis,trim,[k*.058,r,.661],[k*.11,.39,.043],.045);
     rod(chassis,tyre,[k*.28,1.1,-.396],[k*.414,1.1,-.396],.026);
     rod(chassis,trim,[0,1.06,-.43],[k*.351,1.1,-.396],.017);
     if(moto){
       box(chassis,paint,[k*.31,1.11,-.466],.195,.087,.059);
       rod(chassis,steel,[k*.119,.377,.065],[k*.13,.639,.497],.042);
       oval(chassis,paint,[k*.099,.727,-.11],.1,.176,.318);
     }else{
       hose(chassis,steel,[[k*.247,1.09,-.44],[k*.283,1.274,-.44],[k*.363,1.32,-.44]],.011);
       oval(chassis,trim,[k*.363,1.32,-.433],.081,.06,.029);
     }
   }
   if(moto){
     rod(chassis,paint,[0,.349,.058],[0,.931,-.405],.083);
     oval(chassis,trim,[0,.482,.006],.18,.201,.218);
     for(let i=0;i<7;i++)box(chassis,steel,[0,.46+i*.024,-.111],.323,.009,.128);
     oval(chassis,paint,[0,.79,.41],.145,.079,.477);
     oval(chassis,tyre,[0,.856,.111],.139,.068,.424);
     box(chassis,cream,[0,.986,-.521],.245,.288,.081).rotation.x=.21;
     oval(chassis,paint,[0,.77,-.705],.107,.05,.4);
   }else{
     oval(chassis,paint,[0,.55,.395],.282,.283,.484);
     oval(chassis,leather,[0,.795,.29],.221,.1,.387);
     oval(chassis,paint,[0,.669,-.327],.277,.44,.144).rotation.x=.22;
     oval(chassis,paint,[0,1.077,-.425],.29,.132,.144);
     rod(chassis,steel,[0,1.103,-.469],[0,1.103,-.58],.112);
     rod(chassis,head,[0,1.103,-.578],[0,1.103,-.593],.093);
     oval(chassis,paint,[0,.518,-.692],.118,.065,.265);
     box(chassis,trim,[0,.319,-.022],.392,.077,.547);
     box(chassis,red,[0,.609,.856],.196,.08,.044);
   }
   rod(chassis,steel,[.181,.36,.097],[.198,moto?.72:.359,.804],.063);
   rod(chassis,tyre,[.198,moto?.72:.359,.804],[.198,moto?.73:.359,.834],.047);
 }
 for(const w of wheels)base.add(w);
 driver(body,type);mergeParts(chassis);
 base.traverse(m=>{if(m.isMesh)m.castShadow=true;});
 return {base,show(t){body.visible=false;base.position.set(0,0,0);base.rotation.set(0,t,0);chassis.position.y=0;},
   ride(b,dt){body.visible=true;base.position.set(b.x,b.floor+b.bob+.035,-b.s);
     base.rotation.set(-b.pitch,-b.heading,type===3?b.lean*.09:-b.lean,'YXZ');
     chassis.position.y=-b.shock*.46;body.position.y=chassis.position.y;
     for(const w of wheels){w.rotation.x=-b.distance/(type===2?.246:.35);if(w.position.z<0)w.rotation.y=-b.steer*.24;}
   }};
}
export function interior(type){
 if(type<3)return cockpit(type);
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(80,1,.012,5),root=new T.Group(),wheel=new T.Group();
 scene.add(root,new T.HemisphereLight(0xe4f4ff,0xdbaca5,1.64));
 const sun=new T.DirectionalLight(0xffedcd,2.31);sun.position.set(-1,1,1);scene.add(sun);
 root.add(wheel);wheel.position.set(0,-.273,-.545);
 mesh(wheel,new T.TorusGeometry(.188,.022,12,56),tyre);
 oval(wheel,trim,[0,0,0],.065,.057,.029);
 oval(wheel,steel,[0,0,.028],.023,.022,.005);
 const hand=new T.Group();wheel.add(hand);
 for(const k of [-1,1]){
   rod(wheel,steel,[0,0,0],[k*.188,.022,0],.017,.012);
   hose(root,trim,[[k*1.05,-.34,-.897],[k*.89,.24,-.817],[k*.855,.6,-.718]],.046);
   oval(hand,skin,[k*.184,.038,.008],.038,.052,.049);
   rod(hand,skin,[k*.189,.021,.025],[k*.335,-.199,.307],.033,.064,18);
   for(let i=0;i<4;i++)oval(hand,skin,[k*.166,.008+.018*i,.012],.017,.011,.023);
 }
 rod(wheel,steel,[0,0,0],[0,-.181,0],.014);
 oval(root,material(0xb12c2f),[.3,-.36,-1.14],1.18,.127,.516);
 oval(root,trim,[.16,-.384,-.801],1.44,.225,.247);
 const needles=[];
 for(const x of [-.105,.105]){
   const g=new T.Group();root.add(g);g.position.set(x,-.218,-.676);g.rotation.x=-.32;
   mesh(g,new T.TorusGeometry(.085,.007,8,36),steel);
   oval(g,tyre,[0,0,0],.086,.086,.014);
   for(let i=0;i<23;i++){const a=i*.21-2.31;box(g,cream,[.072*Math.sin(a),.072*Math.cos(a),.018],.003,.009,.004).rotation.z=-a;}
   const needle=new T.Group();g.add(needle);needles.push(needle);
   box(needle,red,[0,.033,.021],.004,.064,.004);
 }
 return {scene,camera,update(b,aspect){
   camera.aspect=aspect;camera.updateProjectionMatrix();
   root.scale.x=clamp(aspect*1.35,.64,1);wheel.rotation.z=-b.steer*.49;
   needles.forEach((n,i)=>n.rotation.z=2.15-Math.abs(b.speed)*(i?.096:.083));
   root.position.y=b.bob-b.shock*.33;
 }};
}
