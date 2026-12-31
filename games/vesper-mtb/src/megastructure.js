import {T,V,seeded,canvas,texture,geometry,mesh} from './engine.js';
import {altitude} from './terrain.js';

function facadeAtlas() {
  const ctx=canvas(2048),rnd=seeded(506);
  const walls=['#d6b899','#ceb78d','#c37d61','#e0d5ba','#dda961','#ba6651','#a2aba2','#cfc6ae','#98877a','#d9c1a6'];
  const roofs=['#933f27','#aa5134','#48505a','#495d5c','#643a31','#864737'];
  function rect(x,y,w,h,color) {ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
  for(let cell=0;cell<32;cell++) {
    ctx.save();ctx.translate((cell%8)*256,(cell>>3)*512);
    const masonry=walls[Math.floor(rnd()*walls.length)];
    rect(0,0,256,512,masonry);
    rect(0,0,256,144,roofs[Math.floor(rnd()*roofs.length)]);
    for(let y=0;y<144;y+=7) {
      rect(0,y,256,2,'#140e184d');
      for(let x=(y%2)*5;x<256;x+=12) rect(x,y,1,7,'#fce5c52b');
    }
    for(let y=147;y<512;y+=12) {
      rect(0,y,256,1,'#3c211f28');
      for(let x=(y%8)*4;x<256;x+=28) rect(x,y,1,12,'#362d2928');
    }
    const stories=4+cell%3,bays=4+(cell%4),step=354/stories,span=238/bays;
    for(let f=0;f<stories;f++) {
      const y=154+f*step;
      rect(0,y,256,5,'#25172079');rect(0,y-3,256,4,'#f7ecd5b5');
      for(let j=0;j<bays;j++) {
        const x=8+span*(j+.22),yt=y+step*.22,w=span*.52,h=step*.62;
        rect(x-4,yt-5,w+9,h+13,'#fff8dab3');
        rect(x-2,yt-2,w+5,h+5,'#564339');
        rect(x,yt,w,h,rnd()<.18?'#526171':'#18232b');
        rect(x,yt,w,6,'#0a0d16a1');
        if(rnd()<.32)rect(x+2,yt+4,w*.34,h*.87,'#acbaaf5e');
        rect(x+w*.48,yt,1.9,h,'#aa9880');rect(x,yt+h*.36,w,2,'#b2a797');
        if(cell%4===1||cell%4===2) {
          for(const a of [-.34,1.05]) {
            rect(x+w*a,yt,w*.28,h,'#30463e');
            for(let k=2;k<h;k+=4)rect(x+w*a,yt+k,w*.28,1,'#0c1719');
          }
        }
        rect(x-6,yt+h+4,w+13,6,'#291c1b7d');rect(x-6,yt+h+2,w+13,4,'#e6d5b9');
        if((cell+j+f)%3===0) {
          rect(x-7,yt+h-11,w+15,2.7,'#1c2023');
          for(let k=-6;k<w+9;k+=5) rect(x+k,yt+h-11,1.8,14,'#2b2521');
          rect(x-8,yt+h+6,w+17,7,'#120f1a79');
        }
      }
    }
    const shade=ctx.createLinearGradient(0,145,0,512);
    shade.addColorStop(0,'#1a1518a3');shade.addColorStop(.12,'#23253300');
    shade.addColorStop(.66,'#17181c15');shade.addColorStop(1,'#11151bce');
    rect(0,145,256,367,shade);
    for(const x of [0,248]) {
      rect(x,145,8,367,'#372d2aae');
      for(let y=145;y<512;y+=16)rect(x,y,7,14,'#f5e6ce93');
    }
    for(let i=0;i<1200;i++)rect(256*rnd(),512*rnd(),1+rnd()*5,1+rnd()*12,rnd()<.5?'#35231714':'#fff8e415');
    ctx.restore();
  }
  return texture(ctx,true,4);
}

// Local X follows the beam, Y is outward, Z crosses the face.
function townhouse(tower,balcony=false) {
  const p=[],uv=[],idx=[];
  function wall(a,b,c,d,top=.704,bottom=.012) {
    const i=p.length/3;
    p.push(...a,...b,...c,...d);
    uv.push(.012,bottom,.988,bottom,.988,top,.012,top);
    idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  function tier(y1,y2,w,d,w2,d2,top,bottom) {
    const base=[[-w,y1,d],[w,y1,d],[w,y1,-d],[-w,y1,-d]];
    const next=[[-w2,y2,d2],[w2,y2,d2],[w2,y2,-d2],[-w2,y2,-d2]];
    for(let k=0;k<4;k++)wall(base[k],base[(k+1)%4],next[(k+1)%4],next[k],top,bottom);
  }
  tier(-.06,.79,.49,.49,.49,.49);
  if(balcony||tower)tier(.79,.83,.52,.52,.52,.52,.71,.665);
  tier(tower||balcony?.83:.79,balcony?1.13:1.04,.52,.52,balcony?.515:.31,.002,.988,.73);
  if(balcony||tower){
    for(const h of [.26,.53,.74])tier(h,h+.023,.52,.53,.52,.53,.712,.67);
    for(const h of [.26,.53]){
      wall([-.36,h,.49],[.36,h,.49],[.36,h,.69],[-.36,h,.69],.67,.64);
      wall([-.36,h,.69],[.36,h,.69],[.36,h+.05,.69],[-.36,h+.05,.69],.51,.4);
      wall([-.38,h+.05,.69],[.38,h+.05,.69],[.38,h+.071,.69],[-.38,h+.071,.69],.69,.64);
    }
  }
  if(tower) {
    tier(.9,1.32,.26,.27,.26,.27,.69,.32);
    tier(1.32,1.43,.31,.32,.19,.2,.97,.76);
    tier(1.43,1.96,.19,.2,.012,.012,.98,.73);
    tier(1.96,2.04,.022,.021,0,0,.92,.8);
  }
  return geometry(p,idx,{uv:[uv,2]});
}
export function megastructure(scene) {
  const atlas=facadeAtlas();
  // A varied, baked street wall for the distant spans.
  const street=canvas(2048,512),random=seeded(807);
  for(let row=0;row<4;row++){
    let x=0;
    while(x<2048){
      const w=60+random()*62,k=Math.floor(random()*32);
      street.drawImage(atlas.image,(k%8)*256,(k>>3)*512+128,256,384,x,row*128,w,128);
      street.fillStyle='rgba(15,22,30,'+random()*.42+')';
      street.fillRect(x,row*128,w,128);x+=w-1;
    }
  }
  const coreTex=texture(street);
  coreTex.repeat.set(1.33,1);coreTex.needsUpdate=true;
  const coreMat=new T.MeshStandardMaterial({map:coreTex,color:0xbdbbbe,roughness:.94});
  const cityMat=new T.MeshStandardMaterial({map:atlas,roughness:.87});
  cityMat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec2 cell;\n'+shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\nvMapUv=(cell+uv)*vec2(.125,.25);');
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.rgb*=.70+.42*smoothstep(.0,.18,fract(vMapUv.y*4.));');
  };
  const forms=[townhouse(false),townhouse(true),townhouse(false,true)];
  const unit=new T.BoxGeometry(1,1,1),segments=[],bands=new Map();
  const farMat=coreMat;
  const lowPower=matchMedia('(any-pointer:coarse)').matches;
  // Batch the distant masonry by depth so the skyline needs few draw calls.
  function addCore(center,matrix){
    const band=Math.round(-center.z/222);
    if(!bands.has(band))bands.set(band,[]);
    bands.get(band).push(matrix);
  }
  const mat=new T.Matrix4(),c=new T.Color();
  function beam(a,b,size,seed) {
    const axis=b.clone().sub(a),length=axis.length(); axis.normalize();
    const center=a.clone().lerp(b,.5);
    const vertical=Math.abs(axis.y)>.9;
    const y=vertical?V(1,0,0):V().crossVectors(Math.abs(axis.z)>.9?V(1,0,0):V(0,0,1),axis).normalize();
    const z=V().crossVectors(axis,y);
    const dist=-center.z;
    if(dist< -240||dist>2850) return;
    const basis=new T.Matrix4().makeBasis(axis,y,z);
    addCore(center,basis.scale(V(length,size,size)).setPosition(center));
    if(Math.abs(center.x)>405||Math.abs(center.y-altitude(dist))>395||dist>2050)return;
    const rand=seeded(seed);
    const group=new T.Group();
    const near=Math.abs(center.x)<230&&Math.abs(center.y-altitude(dist))<285&&dist<2040;
    const records=[[],[],[]];
    const cols=near?Math.round(length/5.25):Math.round(length/14);
    const rows=near?3:2,step=length/cols;
    for(let f=0;f<4;f++) {
      const n=[y,z,y.clone().negate(),z.clone().negate()][f];
      const cross=V().crossVectors(axis,n);
      for(let row=0;row<rows;row++) for(let i=0;i<cols;i++) {
        const position=a.clone().addScaledVector(axis,(i+.5)*step)
          .addScaledVector(n,size*.5-.35).addScaledVector(cross,((row+.5)/rows-.5)*size);
        const height=near?3.05+rand()*4.1:4+rand()*4;
        const outward=Math.abs(n.y)>.65 || rand()<.084;
        const tower=rand()<(outward?.145:.034);
        const span=size/rows;
        if(outward) {
          mat.makeBasis(axis,n,cross).scale(V(step*1.018,height,span*1.03)).setPosition(position);
        } else {
          // The street-facing walls wrap the steep sides of each beam.
          // Vary depth independently of storey count for stepped cornices.
          const up=vertical?axis:cross.clone().multiplyScalar(Math.sign(cross.y)||1);
          const right=V().crossVectors(up,n);
          const floor=vertical?step:span,front=vertical?span:step;
          position.addScaledVector(up,-floor*.52).addScaledVector(n,height*.24);
          mat.makeBasis(right,up,n).scale(V(front*1.014,floor*1.24,height*.79)).setPosition(position);
        }
        const shade=(.72+.53*rand())*(n.y<-.5?.71:n.y>.5?1.17:.91);
        records[tower?1:!outward&&i%3===0?2:0].push([mat.clone(),c.setRGB(shade,shade*.98,shade*.96).clone(),
          Math.floor(rand()*8),Math.floor(rand()*4)]);
      }
    }
    for(let i=0;i<3;i++) {
      const entries=records[i]; if(!entries.length)continue;
      const g=new T.InstancedBufferGeometry();
      g.index=forms[i].index;
      for(const [key,val] of Object.entries(forms[i].attributes))g.setAttribute(key,val);
      const cells=new Float32Array(2*entries.length);
      const blocks=new T.InstancedMesh(g,cityMat,entries.length);
      entries.forEach(([m,t,u,v],k)=>{
        blocks.setMatrixAt(k,m);blocks.setColorAt(k,t);cells.set([u,v],2*k);
      });
      g.setAttribute('cell',new T.InstancedBufferAttribute(cells,2));
      blocks.computeBoundingSphere();group.add(blocks);
    }
    scene.add(group);
    segments.push({group,dist,x:center.x,y:center.y,near});
  }

  let id=4682;
  const pitch=192,depth=222;
  const pt=(x,y,s)=>V(x-17,y,-s-x*.24);

  for(let j=0;j<=12;j++) {
    const s=92+j*depth;
    for(let i=-3;i<=3;i++) {
      const x=(i-.5)*pitch;
      for(let k=-3;k<=1;k++) {
        const h=47+k*172;
        if(h>45&&Math.abs(x)>310||h< -411&&s<640)continue;
        if(k<1 && (j<4 || (i+j)%3!==0))beam(pt(x,h,s),pt(x,h+172,s),21,id++);
        if((i===0||i===1)&&k>-3&&j%3!==1&&h-altitude(s)>35&&h-altitude(s)<175){
          const dir=i===0?1:-1;
          beam(pt(x,h-40,s),pt(x+dir*40,h,s),13,id++);
        }
        if(i<3) {
          const clearance=h-altitude(s);
          if((i!==0||Math.abs(clearance)>37)&&!(k===1&&j%3===1))
            beam(pt(x,h,s),pt(x+pitch,h,s),22,id++);
        }
        if(Math.abs(x)<460 && (j<4 || (j+k)%3!==0))beam(pt(x,h,s),pt(x,h,s+depth),20,id++);
      }
    }
  }
  // Segmented masonry ribs follow the underside of each central span.
  const voussoirs=[];
  for(let j=0;j<10;j++) {
    const s=92+j*depth;
    for(let k=-2;k<=0;k++){
      const h=47+k*172;
      if(h-altitude(s)<49||h-altitude(s)>212)continue;
      for(let u=0;u<40;u++){
        const a=u*Math.PI/40,b=(u+1)*Math.PI/40;
        const at=t=>pt(87*Math.cos(t),h-62+48*Math.sin(t),s);
        const start=at(a),end=at(b),delta=end.clone().sub(start);
        const right=delta.clone().normalize(),front=V(.24,0,1).normalize();
        const normal=V().crossVectors(front,right).normalize();
        voussoirs.push(new T.Matrix4().makeBasis(right,normal,front)
          .scale(V(delta.length()*1.07,7.5,18)).setPosition(start.lerp(end,.5)));
      }
    }
  }
  const ribs=new T.InstancedMesh(unit,farMat,voussoirs.length);
  voussoirs.forEach((a,i)=>ribs.setMatrixAt(i,a));scene.add(ribs);
  const distant=[];
  // Spires break up the silhouettes between the full-detail city and the mist.
  const spireGeo=new T.CylinderGeometry(.06,1,1,5,1,true);
  const slate=new T.MeshLambertMaterial({color:0x535564});
  for(const [band,matrices] of bands) {
    const cores=new T.InstancedMesh(unit,farMat,matrices.length);
    matrices.forEach((matrix,i)=>cores.setMatrixAt(i,matrix));
    cores.computeBoundingSphere();scene.add(cores);
    const towers=[];
    for(const matrix of matrices) {
      if(Math.abs(matrix.elements[13]-altitude(band*depth))>420)continue;
      for(let k=0;k<14;k++){
        const x=random()-.5,y=k%2?.5:-.5;
        const p=V(x,y,random()*.68-.34).applyMatrix4(matrix);
        const dir=V(0,y,0).transformDirection(matrix);
        const r=1+random()*2.3,h=5+random()*10;
        const q=new T.Quaternion().setFromUnitVectors(V(0,1,0),dir);
        towers.push(new T.Matrix4().compose(p.addScaledVector(dir,h*.4),q,V(r,h,r)));
      }
    }
    const spires=new T.InstancedMesh(spireGeo,slate,towers.length);
    towers.forEach((m,i)=>spires.setMatrixAt(i,m));
    spires.computeBoundingSphere();scene.add(spires);
    distant.push({s:band*depth,cores,spires});
  }
  return (s,ultra)=>{
    const elev=altitude(s);
    for(const b of distant){
      b.cores.visible=b.s-s> -270&&b.s-s<(ultra?1570:1220);
      b.spires.visible=b.cores.visible&&b.s-s<850;
    }
    for(const b of segments) {
      const d=b.dist-s;
      const range=Math.hypot(b.x,b.y-elev,d);
      b.group.visible=d> -132&&range<(ultra?510:lowPower?262:331);
    }
  };
}
