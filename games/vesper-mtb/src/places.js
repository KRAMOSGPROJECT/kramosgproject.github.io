import {details} from './detail.js';
import {T,V,canvas,texture,geometry,mesh,material,seeded,smooth,clamp} from './engine.js';
import {field} from './surface.js';

function surface(kind,base,size,seed) {
 const ctx=canvas(512),rng=seeded(seed),tile=kind==='tiles'||kind==='pool'||kind==='candy';
 const grass=kind==='grass',paper=kind==='paper';
 ctx.fillStyle=base;ctx.fillRect(0,0,512,512);
 if(tile||paper){
   const candy=['#fcadaa','#80c9dd','#efde96','#ebe5ce','#91d7bd','#f6c0db'];
   const dx=kind==='candy'?128:paper?32:64;
   for(let x=0;x<512;x+=dx)for(let y=0;y<512;y+=dx){
     ctx.fillStyle=kind==='candy'?candy[Math.floor(rng()*6)]:rng()<.5?'#ffffff14':'#0a203015';
     ctx.fillRect(x,y,dx,dx);
     if(paper){
       ctx.strokeStyle='#57430d42';ctx.beginPath();ctx.moveTo(x,y+8);ctx.lineTo(x+16,y+26);ctx.lineTo(x+32,y+8);ctx.stroke();
     }else{
       ctx.strokeStyle='#38312a88';ctx.strokeRect(x,y,dx,dx);ctx.strokeStyle='#ffffff88';ctx.strokeRect(x+1,y+1,dx-2,dx-2);
     }
   }
 }
 if(grass)for(let i=0;i<65000;i++){
   const x=rng()*512,y=rng()*512;
   ctx.strokeStyle=rng()<.5?'#ddd17766':'#14372c77';ctx.lineWidth=.25+rng()*1.4;
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-4+rng()*8,y-1-rng()*9);ctx.stroke();
 }
 const data=ctx.getImageData(0,0,512,512),n=canvas(512),norm=n.createImageData(512,512);
 const noise=field(512,rng,8,.73);
 for(let j=0;j<512*512;j++){
   const a=noise[j],b=(rng()-.5)*(tile?6:26),index=j*4;
   for(let k=0;k<3;k++)data.data[index+k]+=b+(grass?94:tile?12:42)*a;
   const strength=tile?9:85;
   norm.data.set([128+(a-noise[(j+1)%262144])*strength+b,128+(a-noise[(j+512)%262144])*strength-b,249,255],index);
 }
 ctx.putImageData(data,0,0);n.putImageData(norm,0,0);
 const albedo=texture(ctx),normal=texture(n,false);
 albedo.repeat.set(1/size,1/size);normal.repeat.copy(albedo.repeat);
 const m=new T.MeshStandardMaterial({map:albedo,normalMap:normal,roughness:tile?.25:.87,metalness:tile?.09:0});
 return m;
}

function sheen(mat,water,clock,colour) {
 mat.customProgramCacheKey=()=>water?'flood':'gloss';
 mat.onBeforeCompile=sh=>{
   sh.uniforms.elapsed=clock;sh.uniforms.lightColour={value:new T.Color(colour)};
   sh.vertexShader='varying vec3 floorPos;\n'+sh.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n floorPos=(modelMatrix*vec4(transformed,1.)).xyz;');
   sh.fragmentShader='varying vec3 floorPos;uniform float elapsed;uniform vec3 lightColour;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
     vec2 p=floorPos.xz;
     vec3 ray=normalize(floorPos-cameraPosition);
     float fresnel=pow(1.-abs(ray.y),3.);
     ${water?`float wave=sin(p.x*14.+elapsed*1.9+sin(p.y*7.))+sin(p.y*24.-elapsed*2.6+sin(p.x*4.));
       p+=.08*wave;
       outgoingLight+=lightColour*(.08+.14*fresnel+.05*sin(wave*3.));`:''}
     vec2 reflected=p+ray.xz*5./max(.085,abs(ray.y));
     float ribbon=exp(-abs(sin(reflected.y*.392699))*6.)*exp(-abs(reflected.x)*.38);
     outgoingLight+=lightColour*(.03+1.24*ribbon)*(.46+fresnel);
     #include <opaque_fragment>
   `);
 };
}

function horizon(root,map) {
 const dome=mesh(root,new T.SphereGeometry(1670,40,22),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:{topCol:{value:new T.Color(map.top)},low:{value:new T.Color(map.horizon)}},
   vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec3 dir; uniform vec3 topCol, low;
   float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
   void main(){
    vec3 d=normalize(dir);
    vec3 col=mix(low,topCol,smoothstep(-.04,.56,d.y));
    float sun=pow(max(0.,dot(d,normalize(vec3(.6,.38,-1.)))),48.);
    vec2 p=d.xz/(.11+abs(d.y))*2.1;
    float n=noise(p)*.55+noise(p*2.2)*.24+noise(p*5.)*.13+noise(p*11.)*.08;
    col=mix(col,vec3(1.55,1.6,1.85),smoothstep(.62,.83,n)*smoothstep(.04,.27,d.y)*${[5,9,10,11,12].includes(map.id)?'0.':'1.'});
    col+=sun*vec3(1.4,1.14,.86)*${[10,11,12].includes(map.id)?'0.':'1.'};
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 }));
 dome.renderOrder=-10;
 return dome;
}

// Instancing is local to a stretch of street, so distant interiors and props
// can be culled as groups. All parts share their primitives and materials.
export function places(root,map,clock) {
 const id=map.id,rng=seeded(711*id),dome=horizon(root,map);
 const art=details(id);
 const parts=[],solids=[],box=new T.BoxGeometry(),ball=new T.SphereGeometry(1,12,9),
 tube=new T.CylinderGeometry(1,1,1,12),cone=new T.ConeGeometry(1,1,10),roof=new T.ConeGeometry(1,1,4);
 roof.rotateY(Math.PI*.25);
 const plain=material(0xffffff,0,.75),glow=new T.MeshBasicMaterial({color:0xffffff}),metal=material(0xffffff,.38,.32);
 const paints=[0xe2ae9a,0x73acbf,0xf3d7a6,0xa8c9a2,0xf1b4c8,0xdeddeb,0x8792ba];
 const shades=[0x724e52,0x475768,0xb65e43,0x3d5f6a];
 const pick=a=>a[Math.floor(rng()*a.length)];
 const dummy=new T.Object3D(),axis=V(0,1,0);
 const surfaces=new Map();
 function tex(kind,colour,size=5){
   const key=kind+colour;
   if(!surfaces.has(key))surfaces.set(key,surface(kind,colour,size,id*293+surfaces.size));
   return surfaces.get(key);
 }
 let part,batches;
 function begin(s,reach=0){part=new T.Group();root.add(part);parts.push({s,part,reach});batches=new Map();}
 function put(g,m,color,x,y,s,w,h,d,rx=0,ry=0,rz=0,frame=null){
   const key=g.id+'/'+m.id;
   if(!batches.has(key))batches.set(key,{g,m,items:[]});
   dummy.position.set(x,y,-s);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.updateMatrix();
   if(frame)dummy.matrix.premultiply(frame);
   batches.get(key).items.push([dummy.matrix.clone(),color]);
 }
 function end(){
   const c=new T.Color();
   for(const {g,m,items} of batches.values()){
     const block=new T.InstancedMesh(g,m,items.length);
     items.forEach(([a,b],i)=>{block.setMatrixAt(i,a);block.setColorAt(i,c.setHex(b));});
     block.castShadow=m!==glow&&g!==ball&&m!==art.flower&&m!==art.cloud;block.receiveShadow=m!==glow;
     block.computeBoundingSphere();part.add(block);
   }
 }
 const B=(x,y,s,w,h,d,c,m=plain,rz=0,frame)=>put(box,m,c,x,y,s,w,h,d,0,0,rz,frame);
 const S=(x,y,s,w,h,d,c,m=plain)=>put(ball,m,c,x,y,s,w,h,d);
 const P=(x,y,s,r,h,c,m=plain)=>put(tube,m,c,x,y,s,r,h,r);
 function bar(a,b,r,col,m=metal){
   const p=V(...a),q=V(...b),v=q.clone().sub(p),mid=p.lerp(q,.5);
   const rot=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(axis,v.clone().normalize()),'YXZ');
   put(tube,m,col,mid.x,mid.y,mid.z,r,v.length(),r,-rot.x,-rot.y,rot.z);
 }
 function wall(x,y,s,w,h,d,c){
   B(x,y,s,w,h,d,c);solids.push([x,s,w/2,d/2]);
 }
 function lamp(x,s,h=5) {
   P(x,h/2,s,.064,h,0x3e424d,metal);
   bar([x,h,s],[x-Math.sign(x)*.97,h+.3,s],.055,0x54595f);
   B(x-Math.sign(x),h+.26,s,.57,.13,.38,0xffefbd,glow);
   P(x,.28,s,.135,.56,0x252839);
 }
 function house(x,y,s,sign,scale=1,night=false,tall=1){
   const w=5.3*scale,d=7.5*scale,h=3.45*scale,wallCol=id===3?0xfefbeb:night&&id===11?0x26243b:pick(paints);
   B(x,y+tall*h/2,s,w,h*tall,d,wallCol,art.siding);
   const side=x-sign*(w/2+.055);
   for(let floor=0;floor<tall;floor++){
     const Y=y+h*floor;
     B(x,Y+.12,s,w+.22,.24,d+.25,0xe6ded1);
     B(x,Y+h-.12,s,w+.33,.2,d+.35,0xf8e9d9);
     for(const u of [-1,0,1]){
       const entrance=!floor&&!u;
       const center=Y+h*(entrance?.34:.54),z=s+u*2.46*scale;
       B(side,center,z,.13,h*(entrance?.71:.49),1.49*scale,0xfff3e6);
       B(side-sign*.08,center,z,.12,h*(entrance?.68:.43),1.32*scale,entrance?0x625454:night?pick([0xffc480,0x90ecff,0x98caff]):0x365a72,night&&!entrance?glow:plain);
       if(!entrance){
         B(side-sign*.15,center,z,.043,.065,1.34*scale,0xfff8e2);
         B(side-sign*.15,center,z,.044,h*.45,.06,0xfff8e2);
       }else B(side-sign*.35,Y+.14,z,.79,.25,1.72*scale,0xcac2b4);
     }
     for(const u of [-1,1]){
       B(x+u*w*.23,Y+h*.55,s-d*.5-.04,w*.25,h*.39,.13,night?0xffeaaa:0x52758e,night?glow:plain);
     }
   }
   const Y=y+tall*h;
   put(roof,art.roof,pick(shades),x,Y+.84*scale,s,(w+.8)*.708,1.8*scale,(d+.85)*.708);
   for(const k of [-1,1]){
     B(x+k*(w*.5-.043),y+h*tall*.5,s-d*.5,.126,h*tall,.132,0xf0e9d8);
     B(x+k*w*.23,y+h*.55,s-d*.5-.119,.052,h*.39,.055,0xffefdf);
     B(x+k*w*.23,y+h*.55,s-d*.5-.119,w*.25,.05,.055,0xffefdf);
     B(x+k*w*.23,y+h*.34,s-d*.5-.14,w*.29,.081,.33,0xfff0de);
   }
   B(x+scale,Y+1.42*scale,s-1.95*scale,.53*scale,1.51*scale,.63*scale,0x9e725f);
   if(id===3||id===4)solids.push([x,s,w*.51,d*.51]);
 }
 function clouds(s,n){
   for(let k=0;k<n;k++){
     const x=(rng()-.5)*465,y=-28-.04*s+rng()*18,z=s+rng()*65;
     const size=12+rng()*28;
     for(let j=0;j<3;j++)put(art.plane,art.cloud,pick([0xffc4dc,0xffe3ea,0xffc1da]),x+j*15,y+rng()*7,z+j*6,size*2.65,size,1,-.24,rng()*.64-.32);
     if(Math.abs(x)>27)put(art.plane,art.cloud,0xffcae3,x,y+9,z,139,36,1,-.41,-.7*Math.sign(x));
   }
 }
 function arch(x,y,s,r,depth,colour){
   for(let k=0;k<18;k++){
     const a=Math.PI*(k+.5)/18;
     B(x+r*Math.cos(a),y+r*Math.sin(a),s,r*.187,.35,depth,colour,plain,a-Math.PI/2);
   }
 }
 function balloon(x,s){
   for(let k=0;k<5;k++){
     const r=.26,a=k*2.4,X=x+Math.cos(a)*.48,z=s+Math.sin(a)*.43,y=1.9+rng()*1.1;
     S(X,y,z,r,r*1.24,r,pick([0xfb535a,0x66bfed,0x64ef72,0xfed049,0xc767df]));
     bar([x,.28,s],[X,y-r,z],.008,0xe7d9c7);
   }
 }
 function panel(x,y,s,w,h,d,mat){
   const g=new T.BoxGeometry(w,h,d);
   const uv=g.attributes.uv;
   for(let i=0;i<uv.count;i++){
     const face=Math.floor(i/4);
     uv.setXY(i,uv.getX(i)*(face<2?d:w),uv.getY(i)*(face===2||face===3?d:h));
   }
   const m=mesh(part,g,mat,x,y,-s);m.receiveShadow=true;return m;
 }
 // Variable-height ribbons, with continuous world-space UVs at section seams.
 function ribbon(s0,len,mat,center,width,height,nx=2,nz=16){
   const p=[],uv=[],ix=[];
   for(let j=0;j<=nz;j++){
     const s=s0+j*len/nz;
     for(let i=0;i<=nx;i++){
       const u=i/nx*2-1,x=center(s)+u*width(s);
       p.push(x,height(x,s,u),-s);uv.push(x,s);
       const k=p.length/3-1;
       if(i&&j)ix.push(k-nx-2,k-nx-1,k,k-nx-2,k,k-1);
     }
   }
   const m=mesh(part,geometry(p,ix,{uv:[uv,2]}),mat);m.receiveShadow=true;
 }
 function cylinder(){
   const R=156;
   begin(510,2300);
   const drum=new T.CylinderGeometry(R,R,3300,160,1,true);
   drum.rotateX(Math.PI/2);
   const turf=tex('grass','#63995a',22);turf.side=T.BackSide;
   drum.attributes.uv.array.forEach((v,k,a)=>a[k]=v*(k%2?3300:975));
   mesh(part,drum,turf,0,R,-950);
   end();
   for(let q=-2;q<22;q++){
     const s=q*80;begin(s,620);
     for(let k=1;k<58;k++){
       const a=k/58*2*Math.PI,rot=new T.Matrix4().makeRotationZ(a);
       rot.setPosition(R*Math.sin(a),R-R*Math.cos(a),0);
       B(-7,.01,s,2,.075,80,0x9aaba4,plain,0,rot);
       for(let j=0;j<5;j++){
         const z=s+j*16-31,y=2+rng()*2.6;
         B(0,y*.5,z,8,y,10,pick(paints),plain,0,rot);
         put(roof,plain,pick(shades),0,y+1,z,6.2,2.1,7.9,0,0,0,rot);
         B(0,y*.59,z-5.05,5.6,1,.1,0x55798c,plain,0,rot);
       }
     }
     for(let k=0;k<4;k++){
       const a=rng()*6.28;
       for(let j=0;j<4;j++)put(art.plane,art.cloud,0xf3faff,Math.sin(a)*103+9*j,R+Math.cos(a)*104+rng()*6,s+4*j,53,24,1,.2,rng()*.84-.42);
     }
     end();
   }
 }
 if(id===2)cylinder();
 const road=map.road,ground=map.ground;
 const detailed=matchMedia('(any-pointer:coarse)').matches?1:1.45;
 function suburb(s,indoor=false,night=false){
   for(const sign of [-1,1]){
     const x=sign*(indoor?10:13);
     house(x,0,s,sign,indoor?.86:1,night||indoor,indoor?3+Math.floor(rng()*4):1);
     if(!indoor&&!night){
       B(sign*7.35,.049,s,1.48,.1,12,0xd5cbbb);
       B(sign*8.9,.108,s,2,.21,1.65,0xbab4ac);
       if(rng()<.5){
         P(sign*6,1.1,s+2,.115,2.2,0x715747);
         for(let j=0;j<6;j++)put(art.plane,art.canopy,pick([0x9ace6f,0xb6dc89,0x8db572]),sign*6+rng()*.49,3.84+rng()*.99,s+2+rng()*.4,3.35,4.3,1,0,j*.59);
       }
     }
     if(indoor){
       for(let j=1;j<4;j++){
         B(sign*7.33,j*3.3,s,1.26,.21,7.4,0x8d8b82);
         B(sign*6.8,j*3.3+.76,s,.06,.08,7.4,0x212435);
         for(let u=-3;u<=3;u++)B(sign*6.8,j*3.3+.38,s+u,.04,.79,.04,0x382e28);
       }
     }
   }
 }
 function tiles(s,h,w,c=0xdcd5ce){
   B(0,h,s,w,.2,8,c);
   for(let i=-w/2;i<=w/2;i+=2)B(i,h-.12,s,.044,.04,8,0x676b68);
   for(let i=-4;i<4;i+=2)B(0,h-.11,s+i,w,.056,.044,0x737276);
 }
 function corridor(s){
   const cream=0xffecd7,mint=0x70b8ad;
   if(id===6){
     const zone=s<240?0:s<520?1:2;
     tiles(s,7,25,zone===1?0x6b9d91:0xffdbe6);
     B(0,6.85,s,2.15,.07,1.1,0xfff8ce,glow);
     if(!zone)arch(0,1.6,s,5.1,.74,0xffa4b5);
     for(const k of [-1,1]){
       B(k*9,3.3,s,.24,7,8,zone===2?0xf1c781:0xf9ccd2);
       if(!zone){
         P(k*5.12,1.31,s,.38,2.62,0x82becf);
         for(const y of [.16,1.7,2.46])P(k*5.12,y,s,.45,.19,cream);
         B(k*8.8,2.1,s,.15,3.9,6.9,0x6e96a3);
         for(let j=-2;j<=2;j++)B(k*8.63,2,s+j*1.48,.12,4,.088,cream);
       }else if(zone===1){
         const x=k*6.95;
         for(const j of [-2,2])P(x,2.35,s+j,.145,4.7,pick(paints));
         B(x,3.79,s,3,.23,5,0xe97e89);
         put(tube,plain,pick([0x40bf91,0xf0a1d9,0x66c5e8]),x,4.2,s,.78,8,.78,Math.PI/2);
         if((s-4)%24===0)for(let j=0;j<24;j++){
           const t=j/24,a=t*Math.PI;
           const X=k*(6.95-2.33*t),y=2+1.8*Math.cos(a),z=s+5*t;
           const pitch=-Math.atan(Math.sin(a)*1.13);
           put(box,plain,0x55e3a3,X,y,z,1.62,.12,.39,pitch);
           for(const sign of [-1,1])put(box,plain,0x36ad88,X+.8*sign,y+.145,z,.13,.39,.47,pitch);
         }
       }else{
         B(k*5.5,2.47,s,.22,5.42,8,0xfce49f);B(k*5.34,1.85,s,.18,3.86,2.72,cream);
         B(k*5.19,1.76,s,.18,3.52,2.37,0xe89a82);balloon(k*3.95,s+1.3);
       }
     }
   }
   if(id===7||id===8){
     const school=id===7,w=school?4.05:3.5,h=school?4.55:3.87;
     tiles(s,h,2*w+.3,school?0xe9e4d9:0x90d6c3);
     B(0,h-.22,s,.46,.11,3,0xffffea,glow);
     for(const k of [-1,1]){
       const x=w*k,frame=school?0xb6bec3:mint;
       for(const dz of [-4,-2,0,2]){
         const z=s+dz,open=!school&&(dz===0||dz===-2);
         B(x,h*.5,z,.17,h,.13,frame);
         B(x,h-.44,z+1,.16,.85,2.02,frame);
         B(x,h-.36,z+1,.23,.21,1.81,0xffebb5,glow);
         if(!open) {
           B(x,.56,z+1,.17,1.11,2,frame);
           B(x,1.1,z+1,.31,.095,2,cream);
           if(school&&k<0){
             B(x,2.2,z+1,.15,2.42,2,0x455879);
             B(x+.09,2.1,z+1,.11,1.72,1.67,0x8999ab);
             B(x+.17,2.1,z+1,.063,1.8,.07,0xc6ceda);
           }else B(x,2.69,z+1,.081,.069,2,0xd7e5e2);
           if(!school){
             B(k*2.96,.56,z+1,.82,.34,1.93,0x489b99);
             B(k*3.26,1.03,z+1,.23,.76,1.93,0x407e85);
             P(k*2.46,h*.5,z,.047,h,0xc9dad6,metal);
             B(k*2.58,h-.72,z+1,.075,.081,2,0xd5dacc,metal);
             if(dz===-2)put(newRing,metal,0xfff7ca,k*2.58,h-1.01,z,.14,.14,.14,0,Math.PI/2);
           }
         }else B(k*3.49,.03,z+1,.6,.07,2,0xedc151);
       }
     }
     if(!school&&((s-4)%24===0)){
       for(const k of [-1,1]){
         B(k*2.4,1.73,s,1.96,3.5,.16,0x86c0af);
         B(k*2.4,2.14,s-.1,1.45,1.77,.1,0x45888b);
         B(k*1.51,1.69,s-.15,.085,3.37,.085,0xdde4d4,metal);
       }
       B(0,3.39,s,6.89,.54,.28,0x488b84);
       B(0,-.41,s,7.4,.74,24.02,0x647980);
     }else if(school){
       for(let i=0;i<768*detailed;i++){
         const x=(rng()-.5)*7.98,z=s+rng()*8-4,h=(.055+rng()*.39)*(.28+.72*smooth(.19,1.38,Math.abs(x)));
         put(art.plane,art.flower,pick([0x9994ff,0xc3b8ff,0x8286df,0xbebfff,0xfff9f2]),x,h*.45,z,.32,h*1.7,1,0,rng()*2.5-1.25);
       }
     }
   }
   if(id===9){
     tiles(s,18,86,0x44454b);
     for(let x=-40;x<=40;x+=2)for(let j=0;j<4;j++)
       if(rng()<.26)B(x+1,17.84,s+2*j-3,1.96,.03,1.91,0xf6faff,glow);
   }
   if(id===10){
     tiles(s,21,34,0x1a1b27);
     for(let j=0;j<3;j++)B((j-1)*6,20.8,s,2.8,.13,1.12,0xffe8b6,glow);
     if((s-4)%32===0){B(0,10,s,15,.48,3,0x957d68);B(0,11,s,15,.11,.08,cream);}
     if(s>320&&s<610){
       for(let k of [-1,1]){
         B(k*5,.15,s,3,.28,8,0x697842);
         S(k*5,.7,s,1.1,.8,1.61,0x4b6138);
       }
     }
   }
   if(id===11&&s<432){
     tiles(s,4.45,24,0xb1aa69);
     for(const x of [-7,0,6])B(x,4.3,s,.92,.07,2.8,0xfffdc4,glow);
     for(const sign of [-1,1])B(sign*10.6,2.2,s,.54,4.4,8,0xd4c36e);
     if((s-4)%16===0&&s>0){
       const x=road(s),k=(s-4)%32===0?1:-1;
       const start=x+k*2.86,end=k*10;
       const w=Math.abs(end-start);
       const wallMat=tex('paper','#c8ba69',2.75);
       panel((start+end)*.5,2.2,s,w,4.4,1.18,wallMat);
       solids.push([(start+end)*.5,s,w/2,.59]);
       const branch=x-k*4.48;
       panel(branch,2.2,s+3,1.58,4.4,7.2,wallMat);
       solids.push([branch,s+3,.79,3.6]);
     }
   }
   if(id===12&&s<624){
     const bright=s>=184,station=s>=400;
     const marble=tex('tiles',station?'#ded8ba':bright?'#bbded5':'#496c72',3.5);
     if(station)tiles(s,5.6,17,0x999ca3);
     else {
       arch(0,1.95,s,5.53,8.05,bright?0xa9c9bd:0x375e65);
       arch(0,1.83,s,5.3,.72,bright?0xdddfc7:0x547780);
     }
     for(const sign of [-1,1]){
       panel(sign*6.4,2.9,s,.54,6.4,8,marble);
       panel(sign*5.2,1.5,s,1.2,3.02,1.27,marble);
       if(station){
         B(sign*5.65,2.47,s,.2,1.95,3.13,0x446075);
         B(sign*4.57,1.13,s,.069,.071,8,0xcb9136,metal);
         B(sign*3.9,.045,s,.36,.045,8,0xeab035);
       }
     }
     if(bright||(s-4)%24===0)B(0,station?5.42:6.46,s,station?1.5:2.36,.15,.45,0xf3fff1,glow);
   }
 }
 const newRing=new T.TorusGeometry(1,.155,6,12);
 const zero=()=>0;
 if(id===4||id===8||id===7){
   begin(450,2300);
   const sea=tex('sea',id===4?'#d49cb9':'#138aa4',38);
   sheen(sea,true,clock,id===4?0xffb4c9:0x73eaff);
   panel(0,id===4?-110:id===8?-2.5:-31,540,2800,.2,3200,sea);end();
 }
 for(let s=-48;s<map.length+96;s+=48){
   begin(s);
   if(id===3||id===4){
     const ridge=id===4,w=ridge?9:178;
     ribbon(s,48,tex('grass',ridge?'#889844':'#88b735'),road,()=>w,(x,t,u)=>ground(x,t)-(ridge?Math.pow(u,12)*26:0),ridge?38:96,52);
     ribbon(s,48,tex('dirt',ridge?'#c7966e':'#dbc498',4),road,t=>1.32+.12*Math.sin(.26*t),(x,t)=>ground(x,t)+.039,8,60);
     if(ridge)clouds(s,27);
     for(let j=0;j<3;j++){
       const z=s+j*16,sign=rng()<.5?-1:1,x=road(z)+sign*(ridge?4.9:8+rng()*22);
       if(!ridge||j===1)house(x,ground(x,z)-.41,z,sign,ridge?.64:.94);
     }
     if(!ridge){
       for(let i=0;i<1400;i++){
         const z=s+rng()*48,x=road(z)+(rng()<.5?1:-1)*(1.55+Math.pow(rng(),2)*25);
         put(art.plane,art.flower,pick([0xfff18b,0xffdf5a,0xf4eda5]),x,ground(x,z)+.09,z,.27,.32,1,0,rng()*2);
       }
       if(s%240===0){
         const x=road(s+44)+18,t=s+44,y=ground(x,t);
         for(let j=0;j<6;j++){const a=j*Math.PI/3;P(x+2*Math.cos(a),y+6,t+2*Math.sin(a),.12,13,0xe9ece7);}
         P(x,y+13.7,t,2.9,4.4,0xf5eee6);put(cone,plain,0xc15f46,x,y+16.81,t,3.22,2.1,3.22);
         solids.push([x,t,2.6,2.6]);
       }
     }
   }else{
     const night=id===11&&s>=432,violet=id===12&&s>=624;
     const residential=[2,5,9,10].includes(id)||night||violet;
     if(residential){
       const grass=id===10?'#84826e':night?'#43823c':violet?'#57506c':id===9?'#65734b':'#70a94c';
       ribbon(s,48,tex(id===10?'paving':'grass',grass),zero,()=>id===2?13:56,(x,t)=>ground(x,t)+.021,18);
       ribbon(s,48,tex('asphalt',night?'#bbb8bf':violet?'#977faa':id===9?'#b2ad9f':'#8f9295',4),road,()=>night||id===9?1.85:4.58,(x,t)=>ground(x,t)+.066,8);
       for(let j=0;j<4;j++){
         const z=s+j*12+6;suburb(z,id===10,night||violet);
         lamp(j%2?-5:5,z,night?3.6:5.1);
         if(night&&(j===1||j===3)){balloon(3.6,z);B(3.6,.58,z,.76,.14,.7,0xd7d6d4);B(3.6,1.06,z+.33,.76,.9,.1,0xeae8e1);
           for(let k of [-1,1])for(let t of [-1,1])P(3.6+k*.31,.27,z+t*.3,.039,.56,0xccccce);}
       }
     }else{
       const floor=id===6?tex('candy','#ead7af',5):id===7?tex('grass','#658340'):
         id===8?tex('paving','#62aba3'):id===11?tex('carpet','#9b8749'):tex('pool',s<192?'#17565b':'#60ada8',3.8);
       if([6,8,12].includes(id))sheen(floor,id===12,clock,id===12?0x9df5ef:0xfff1d9);
       ribbon(s,48,floor,zero,()=>id===8?3.52:id===7?4.24:12,zero);
     }
     if(id>=6)for(let j=0;j<6;j++)corridor(s+j*8+4);
   }
   end();
 }
 return {blocked(x,s,r){return solids.some(([X,Z,w,d])=>Math.abs(Z-s)<d+r&&Math.abs(X-x)<w+r);},
   update(camera,s,ultra){
    dome.position.copy(camera.position);
    for(const b of parts)b.part.visible=Math.abs(b.s+24-s)<(b.reach||((id<=5||id===8)?ultra?545:335:ultra?228:154));
   }};
}
