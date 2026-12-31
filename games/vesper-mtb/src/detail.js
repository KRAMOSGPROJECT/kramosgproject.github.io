import {T,seeded,canvas,texture} from './engine.js';

// Alpha-tested botanical sprays and foliage, shared by all instances in a world.
function paintPlant(tree,rng){
 const ctx=canvas(256);
 const leaf=(x,y,w,h,a,c)=>{
   ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,y,w,h,a,0,Math.PI*2);ctx.fill();
 };
 if(tree){
   for(let i=0;i<130;i++){
     const theta=rng()*6.28,r=90*Math.sqrt(rng());
     const x=128+Math.cos(theta)*r,y=128+Math.sin(theta)*r;
     const tone=53+rng()*84+(128-y)*.35;
     for(let j=0;j<120;j++){
       const a=rng()*6.28,d=27*Math.sqrt(rng()),l=tone+rng()*70-(j<66?42:0);
       leaf(x+Math.sin(a)*d,y+Math.cos(a)*d,2+rng()*4,1+rng()*2,rng()*6,'rgb('+l*.92+','+l+','+l*.71+')');
     }
   }
 }else{
   for(let i=0;i<36;i++){
     const x=24+rng()*210,y=60+rng()*110;
     ctx.beginPath();ctx.strokeStyle='rgb('+(90+rng()*73)+',150,86)';ctx.lineWidth=2.4;
     ctx.moveTo(128,260);ctx.quadraticCurveTo(x,203,x,y);ctx.stroke();
     leaf(x,155+rng()*67,4,28,rng()*1.75-.88,'#8aad51');
   }
   for(let i=0;i<12;i++){
     const x=35+rng()*185,y=27+rng()*121;
     for(let k=0;k<5;k++){
       const a=1.257*k;
       leaf(x+9*Math.cos(a),y+9*Math.sin(a),10,6.5,a,'rgba(255,255,255,.95)');
     }
     leaf(x,y,4,4,0,'#ffca66');
   }
 }
 return new T.MeshStandardMaterial({map:texture(ctx,true,1),alphaTest:.42,side:T.DoubleSide,roughness:.9});
}
function cloudBrush(rng){
 const c=canvas(512,256);
 for(let i=0;i<100;i++){
   const x=rng()*388+62,y=150-58*Math.sin((x-46)/420*Math.PI)+rng()*72,r=16+rng()*48;
   const grad=c.createRadialGradient(x,y-r*.25,0,x,y,r);
   grad.addColorStop(0,'#fff9f5d6');grad.addColorStop(.55,'#fff8f2ca');grad.addColorStop(.82,'#f2ddec6e');grad.addColorStop(1,'#cba3eb00');
   c.fillStyle=grad;c.fillRect(x-r,y-r,r*2,r*2);
 }
 return new T.MeshBasicMaterial({map:texture(c,false,1),transparent:true,opacity:.82,depthWrite:false,side:T.DoubleSide});
}
function cladding(roof,rng){
 const c=canvas(512);
 c.fillStyle=roof?'#dbdada':'#f8f5ed';c.fillRect(0,0,512,512);
 for(let y=0;y<512;y+=roof?16:24){
   c.fillStyle='#1a142840';c.fillRect(0,y,512,2);
   c.fillStyle='#ffffff88';c.fillRect(0,y+2,512,1);
   if(roof)for(let x=y%32;x<512;x+=32){
     c.fillStyle='rgba(18,17,23,'+rng()*.23+')';c.fillRect(x,y,31,15);
   }
 }
 for(let j=0;j<9800;j++){
   c.fillStyle=rng()<.5?'#ffffff1c':'#58342310';c.fillRect(rng()*512,rng()*512,rng()*6,1);
 }
 return new T.MeshStandardMaterial({map:texture(c),roughness:.82});
}
export function details(id){
 const rng=seeded(7333+id),outdoor=[2,3,4,5,9,10,11,12].includes(id);
 return {plane:new T.PlaneGeometry(1,1),
   roof:outdoor?cladding(true,rng):null,siding:outdoor?cladding(false,rng):null,
   canopy:[2,5,9].includes(id)?paintPlant(true,rng):null,
   flower:id===3||id===7?paintPlant(false,rng):null,
   cloud:id===2||id===4?cloudBrush(rng):null};
}
