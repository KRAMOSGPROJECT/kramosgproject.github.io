import {T,V,mesh,material,clamp,seeded,damp,canvas,texture} from './engine.js';
import {rival} from './rival.js';
import {dust} from './bike.js';

export const format=t=>[Math.floor(t/60),Math.floor(t%60)].map(v=>String(v).padStart(2,'0')).join(':')+'.'+Math.floor(t*10)%10;

// Animated pedestrians use one instanced draw for fabric and one for rounded parts.
export function population(group,map){
 const people=[],rng=seeded(map.id*826);
 for(let s=10;s<map.length;s+=9+rng()*9){
   const k=rng()<.5?1:-1;
   const count=rng()<.26?3:1;
   for(let j=0;j<count;j++){
     const z=s+j*1.46;
     const side=[0,2.69,7.15,3.3,3.97,7.19,3.64,3.16,2.11,6.79,5.25,2.28,3.68][map.id];
     people.push({s:z,k,x:k*(side+rng()*.37),t:rng()*6.28,walking:j===0&&rng()<.52,scale:.79+.32*rng(),
       skin:[0xd9926c,0x9e5d43,0x753e2c,0xe9b68e][Math.floor(rng()*4)],
       coat:[0xd9a944,0x216b87,0xe3d5bb,0xa2333b,0x3d414c,0x60865c][Math.floor(rng()*6)]});
   }
 }
 const body=new T.InstancedMesh(new T.SphereGeometry(1,9,7),material(0xffffff),1200);
 const limbs=new T.InstancedMesh(new T.CylinderGeometry(.8,1,1,7),material(0xffffff),1200);
 const obj=new T.Object3D(),color=new T.Color(),center=new T.Object3D();
 for(const batch of [body,limbs]){
   group.add(batch);batch.frustumCulled=false;batch.castShadow=true;batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
 }
 return (s,t)=>{
   body.count=limbs.count=0;
   function draw(batch,x,y,z,w,h,d,c,angle=0){
     obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(angle,0,0);
     obj.updateMatrix();obj.matrix.premultiply(center.matrix);
     const i=batch.count++;batch.setMatrixAt(i,obj.matrix);batch.setColorAt(i,color.setHex(c));
   }
   for(const p of people)if(Math.abs(p.s-s)<96){
     const phase=t*.35+p.t,z=p.s+(p.walking?Math.sin(phase)*3:0),x=map.road(z)+p.x;
     const stride=p.walking?Math.sin(t*4.9+p.t)*.31:0;
     center.position.set(x,map.ground(x,z)+.04,-z);center.scale.setScalar(p.scale);
     center.rotation.y=p.walking?(Math.cos(phase)>0?Math.PI:0):-p.k*1.18+.19*Math.sin(phase);center.updateMatrix();
     const bob=Math.abs(stride)*.081+.013*Math.sin(2*phase);
     draw(body,0,1.156+bob,0,.232,.399,.156,p.coat);
     draw(body,0,1.642+bob,.022,.118,.154,.132,p.skin);
     draw(body,0,1.722+bob,-.011,.128,.101,.144,0x30252a);
     if(p.walking)draw(body,0,1.21+bob,-.141,.18,.264,.081,0x574038);
     for(const k of [-1,1]){
       const z=k*stride,arm=z+.07*Math.sin(phase*3);
       draw(limbs,k*.095,.489,z*.44,.092,.876,.088,0x283147,z);
       draw(body,k*.1,.081,z*.83+.043,.093,.075,.149,0x201d23);
       draw(limbs,k*.235,1.179+bob,-arm*.22,.068,.466,.073,p.coat,arm);
       draw(limbs,k*.23,.932+bob,-arm*.5+.052,.05,.29,.054,p.skin,arm-.36);
     }
   }
   for(const b of [body,limbs]){
     b.instanceMatrix.needsUpdate=true;if(b.instanceColor)b.instanceColor.needsUpdate=true;
   }
 };
}

function lightGate(group,map,s,offset,col,kind) {
 const parent=new T.Group();group.add(parent);
 const x=map.road(s)+offset,y=map.ground(x,s);
 parent.position.set(x,y,-s);
 const light=new T.MeshBasicMaterial({color:col,toneMapped:false}),isShard=kind==='shard';
 if(isShard){
   mesh(parent,new T.OctahedronGeometry(.375),light,0,1.1,0).scale.y=1.53;
   mesh(parent,new T.TorusGeometry(.61,.019,6,32),light,0,1.1,0);
 }else if(kind==='portal'){
   for(let i=0;i<3;i++)mesh(parent,new T.TorusGeometry(1.36-i*.136,.049,8,42),light,0,1.37,-i*.195);
   mesh(parent,new T.CircleGeometry(1.34,40),new T.MeshBasicMaterial({color:col,transparent:true,opacity:.19,side:T.DoubleSide}),0,1.37,0);
 }else{
   for(const a of [-1,1])mesh(parent,new T.CylinderGeometry(.081,.095,3.18,10),light,a*2,1.52,0);
   mesh(parent,new T.BoxGeometry(4.18,.115,.129),light,0,3.09,0);
   mesh(parent,new T.BoxGeometry(3.94,.13,.37),light,0,.079,0);
 }
 const ctx=canvas(80),g=ctx.createRadialGradient(40,40,0,40,40,40);
 g.addColorStop(0,'#ffffffbf');g.addColorStop(.36,'#ffffff44');g.addColorStop(1,'#ffffff00');
 ctx.fillStyle=g;ctx.fillRect(0,0,80,80);
 const glow=new T.Sprite(new T.SpriteMaterial({map:texture(ctx),color:col,blending:T.AdditiveBlending,depthWrite:false,transparent:true}));
 glow.position.y=isShard?1.15:1.54;glow.scale.setScalar(isShard?2.9:5.1);parent.add(glow);
 return {parent,kind,x,s,got:false};
}

export function run(scene,map,vehicle,mode,notice){
 const group=new T.Group();scene.add(group);
 const actors=[],items=[],dustCloud=dust(group),colors=[0xee3628,0x2588ff,0xffbe25,0x4cb48a];
 const count=mode===1?4:mode===0?2:0;
 for(let j=0;j<count;j++){
   const rider=rival(group,colors[j]);
   actors.push({s:mode===1?2+j*2:28+j*68,x:0,y:0,speed:0,rider,j,done:false});
 }
 let time=0,rank=1,score=0,locked=0,next=0;
 const interval=map.length/10,allowance=interval/(vehicle.top*(map.id===1||map.id===11?.4:.58))+2;
 let remaining=allowance+6;
 if(mode===0){
   for(let i=0;i<12;i++){
     const s=(i+.43)*map.length/12;
     const offset=(i%2?1:-1)*([1,7,8,11].includes(map.id)?1.44:map.id===3?5.25:2.29);
     items.push(lightGate(group,map,s,offset,0x68ffff,'shard'));
   }
   for(const f of [.18,.76])items.push(lightGate(group,map,map.length*f,map.id===8?1.13:1.81,0xe295ff,'portal'));
 }else if(mode===2){
   for(let i=1;i<=10;i++)items.push(lightGate(group,map,i*interval,0,i===10?0xff925c:0x6affdc,'gate'));
 }else if(map.id!==1)items.push(lightGate(group,map,map.length,0,0xff6b36,'finish'));
 function ai(dt,bike){
   for(const a of actors){
     const {j}=a,b=map.id===1&&j%2?-1:1;
     const yaw=map.tangent(a.s,b);
     const curve=map.tangent(a.s+3,b)-yaw;
     const fraction=mode===1?.56+.052*j:.38;
     const pace=(mode===1?vehicle.top:18)*fraction/(1+Math.abs(curve)*2);
     a.speed=damp(a.speed,pace,1.1,dt);
     a.s+=dt*a.speed*Math.cos(yaw);
     if(a.s>=map.length&&!a.done){a.done=true;a.finish=time;}
     a.x=map.road(a.s,b)+(j%2?-.59:.59)+.19*Math.sin(a.s*.27+j);
     a.y=map.ground(a.x,a.s);
     a.rider.base.visible=Math.abs(a.s-bike.s)<93&&!a.done;
     if(a.rider.base.visible){
       const pitch=Math.atan((a.y-map.ground(map.road(a.s+1,b),a.s+1))*Math.cos(yaw));
       a.rider.pose(a.x,a.y+.055,a.s,yaw,pitch,clamp(curve*1.87,-.54,.54),a.s,a.speed,dt);
     }
   }
 }
 function tick(dt,bike){
   time+=dt;ai(dt,bike);
   if(mode===0){
     for(const item of items){
       if(item.got||Math.hypot(bike.x-item.x,bike.s-item.s)>(item.kind==='shard'?1.31:1.12))continue;
       if(item.kind==='shard'){
         item.got=true;score++;notice(score===12?'All 12 light shards found':score+' / 12   Light shards');
       }else if(time>locked){
         const other=items.find(v=>v.kind==='portal'&&v!==item);
         bike.place(other.s,other.x,bike.heading);locked=time+3;
         notice('Portal crossed');
       }
     }
     if(bike.s>=map.length){bike.place(0,map.road(0),bike.heading);notice('Crossed the horizon');}
   }else if(mode===1){
     rank=1+actors.filter(a=>a.done||a.s>bike.s).length;
     if(bike.s>=map.length)return {title:rank===1?'Race won':'Finished '+rank+' / 5',time};
   }else{
     remaining-=dt;
     const item=items[next];
     if(remaining<=0)return {title:'Time expired',failed:true,time};
     if(Math.abs(bike.s-item.s)<1&&Math.abs(bike.x-item.x)<2.1){
       item.got=true;next++;
       if(next===items.length)return {title:'All gates cleared',time};
       remaining+=allowance;notice('Gate '+next+'   +'+allowance.toFixed(1)+' s');
     }else if(bike.s>item.s+1.5){
       bike.place(item.s-6);remaining-=2;notice('Gate missed   −2 s');
     }
   }
 }
 return {group,actors,tick,
   recover(bike){
     const station=clamp(bike.s-1,0,map.length-.5);
     bike.place(station);
     if(mode===2)remaining-=2;
     if(mode===1)time+=3;
     notice(mode===1?'Recovered   +3 s':mode===2?'Recovered   −2 s':'Recovered');
   },
   status(){return mode===0?score+' / 12  SHARDS':mode===1?rank+' / 5   ·   '+format(time):next+' / 10   ·   '+format(Math.max(remaining,0));},
   animate(dt,bike,res){
     dustCloud.update(dt,bike,actors.filter(a=>!a.done),res);
     for(const item of items){
       item.parent.visible=!item.got&&Math.abs(item.s-bike.s)<160;
       if(item.kind==='shard'){item.parent.rotation.y=time*1.7;item.parent.position.y=map.ground(item.x,item.s)+Math.sin(time*2+item.s)*.16;}
     }
   }
 };
}
