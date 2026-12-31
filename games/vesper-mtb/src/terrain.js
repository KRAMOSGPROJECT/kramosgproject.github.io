import {T,V,clamp,mix,smooth,seeded,geometry,mesh,canvas,texture,rod,material} from './engine.js';
import {surfaces} from './surface.js';

export const LENGTH=1440;
const knots=[0,3,17,8,-16,-31,-6,26,34,9,1,-27,-12,22,11,-18,-33,-8,26,18,33,5,-28,-4,21,32,12,-23,-29,3,15,2,-16,-3,21,1];
// Uniform Catmull-Rom over downhill station. Both branches share endpoints and tangents.
function spine(s) {
  const u=s/45,i=Math.floor(u),t=u-i;
  const k=j=>knots[clamp(i+j,0,knots.length-1)];
  const a=k(-1),b=k(0),c=k(1),d=k(2);
  return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
}
function split(s) {
  return 19*smooth(14,56,s)*(1-smooth(66,121,s));
}
export const line=(s,branch=1)=>spine(s)-(branch<0?split(s):0);
export const slopeX=(s,b=1)=>(line(s+.2,b)-line(s-.2,b))*2.5;
export const width=s=>.99+.115*Math.sin(.18*s)+.08*Math.sin(.46*s);
const ripple=(x,s)=>Math.sin(x*.7+s*.41)*.28+Math.cos(.96*x-.12*s)*.21+
    Math.sin(x*2.5+s*.96)*.064+Math.cos(.2*x+s*.23)*.54;
export function altitude(s) {
  return -s*.25-1.72*Math.sin(s*.053)-.44*Math.sin(s*.103)
     -1.45*(1-Math.exp(-Math.max(0,s)/12))
     +.13*Math.sin(s*.46)+.031*Math.sin(s*1.71)+.016*Math.sin(s*3.38);
}
export function height(x,s) {
  const r=x-spine(s),l=r+split(s),d=Math.min(Math.abs(r),Math.abs(l));
  const beyond=Math.max(-l,r,0),gap=Math.min(0,l*r),side=r>0?1:-1;
  const edge=6.4+1.93*Math.sin(s*.13+side*1.76)+1.3*Math.sin(s*.24);
  const bank=Math.max(0,beyond-edge+2);
  const cliffs=Math.max(0,beyond-edge);
  const rough=smooth(.78,4.4,d);
  const gutter=-.037*Math.exp(-Math.pow((d-.32)*6,2));
  return altitude(s)+gutter+.052*d+rough*(ripple(x,s)+.54*Math.sin(s*.164+side*1.4))
    -bank*bank*.12-cliffs*(1.65+.46*Math.sin(.15*s))-.015*gap
    -.21*split(s)*smooth(0,1,-r/Math.max(.01,split(s)));
}
export function roadGrade(s,b=1) {
  return (height(line(s-1,b),s-1)-height(line(s+1,b),s+1))*.5;
}
function strip(start,mat) {
  const p=[],attrs=[],idx=[];
  let count=0;
  for(let j=0;j<=120;j++) {
    const s=start+j*.4,R=spine(s),L=R-split(s),w=width(s);
    const cols=[];
    for(const sign of [-1,1]) {
      const offsets=[0,.3,.6,.87,1.1,1.38,1.7,2.1,2.6,3.2,4,4.9,6,7.2,8.6,10.2,12,15,19,24,31,41,55];
      if(sign<0) for(const a of offsets.reverse()) cols.push(L-a);
      else for(const a of offsets) cols.push(R+a);
      if(sign<0) for(let k=1;k<32&&start<121&&start>=0;k++) cols.push(mix(L,R,k/32));
    }
    count=cols.length;
    cols.forEach((x,i)=>{
      const edge=Math.max(x-R,L-x,0),y=height(x,s);
      const steep=clamp(Math.abs(height(x+.35,s)-height(x-.35,s))*.78);
      const jitter=edge>6?Math.min(1,(edge-6)*.13)*ripple(x,s):0;
      p.push(x+jitter,y,-s);
      attrs.push(x-L,x-R,w,Math.max(steep,smooth(5,13,edge)));
      if(i>0&&j>0) {
        const k=p.length/3-1;
        idx.push(k-count-1,k-count,k,k-count-1,k,k-1);
      }
    });
  }
  const g=geometry(p,idx,{trail:[attrs,4]});
  // Collapsed median vertices on the single trail use the adjacent edge normals.
  const n=g.attributes.normal;
  for(let j=0;j<=120;j++) if(split(start+j*.4)<.0001) {
    for(let k=22;k<=count-23;k++) n.setXYZ(j*count+k,0,1,-roadGrade(start+j*.4));
  }
  const m=new T.Mesh(g,mat); m.receiveShadow=true;
  return m;
}

function crags(start,rng,mat) {
  const p=[],uv=[],col=[],idx=[];
  // Broken limestone fins with tilted beds and exposed vertical faces.
  for(let j=0;j<32;j++) {
    const s=start+rng()*48,sign=rng()<.5?-1:1;
    if(s<28 && sign<0 || s<13)continue;
    const prominent=j%9===0;
    const dx=prominent? 5.6+rng()*2.2:7.7+rng()*6;
    const x=line(s,sign)+sign*dx,y=height(x,s);
    const radius=Math.min(dx*.43,1+rng()*2.9),top=prominent?1.2+rng()*3.2:rng()*2;
    const tilt=(rng()-.5)*1.15,off=rng()*14,base=p.length/3;
    const shape=Array.from({length:11},()=>.77+rng()*.37);
    for(let h=0;h<=8;h++) {
      const f=[0,.23,.41,.55,.73,.87,.96,.985,1][h];
      for(let k=0;k<=11;k++) {
        const a=k/11*Math.PI*2;
        const r=radius*shape[k%11]*(h===8?.005:h===7?.53:1.03+rng()*.22);
        const px=r*Math.cos(a),pz=r*Math.sin(a)*1.23;
        const py=(f-1)*(12+top)+top+px*tilt+Math.sin(a*3+off)*.49+rng()*.34;
        p.push(x+px+tilt*(1-f)*2,y+py,-s+pz);
        uv.push(off+k*.13,.17*py+.04*px);
        const c=(.44+.7*f)*(.76+.36*rng());
        col.push(c,c,c*.98);
        if(h&&k) {
          const i=base+h*12+k;
          idx.push(i-13,i-1,i,i-13,i,i-12);
        }
      }
    }
  }
  const g=geometry(p,idx,{uv:[uv,2],color:[col,3]}).toNonIndexed();
  const smoothN=g.attributes.normal.clone();
  g.computeVertexNormals();
  const n=g.attributes.normal;
  for(let i=0;i<n.array.length;i++) n.array[i]=mix(n.array[i],smoothN.array[i],.46);
  const m=new T.Mesh(g,mat);
  m.castShadow=m.receiveShadow=true; return m;
}

const bladeMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
bladeMat.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
    '#include <normal_fragment_begin>\n normal=normalize(mat3(viewMatrix)*vec3(0.,1.,.1));');
};
const pebbleMat=new T.MeshStandardMaterial();
const pebbleGeo=new T.IcosahedronGeometry(1,0);
function detail(start,rng) {
  const p=[],c=[],n=[],pebbles=new T.InstancedMesh(pebbleGeo,pebbleMat,600);
  const dummy=new T.Object3D(),color=new T.Color();
  for(let i=0;i<600;i++) {
    const s=start+rng()*48,b=rng()<.5?-1:1,dx=(.24+rng()*1.55)*(rng()<.5?-1:1);
    const x=line(s,b)+dx,r=(.013+rng()**3*.09)*(Math.abs(dx)<.8?.41:1);
    dummy.position.set(x,height(x,s)-.006,-s);
    dummy.rotation.set(rng()*.3,rng()*6,rng()*.4);
    dummy.scale.set(r,r*.49,r*(.54+rng()));
    dummy.updateMatrix(); pebbles.setMatrixAt(i,dummy.matrix);
    pebbles.setColorAt(i,color.setHex(rng()<.7?0xb59978:0xd1c1a1).multiplyScalar(.35+rng()*.8));
  }
  pebbles.receiveShadow=true;
  for(let i=0;i<6500;i++) {
    const s=start+rng()*48,b=rng()<.5?-1:1;
    const x=line(s,b)+(rng()<.5?-1:1)*(width(s)+rng()**1.55*6-.06);
    if(Math.min(Math.abs(x-line(s,1)),Math.abs(x-line(s,-1)))<width(s)-.055)continue;
    const y=height(x,s)-.045;
    const len=.09+rng()*.16,w=.005+rng()*.012,lean=rng()*.13;
    const tint=.53+rng()*.72;
    for(let a=-1;a<=1;a+=2) {
      p.push(x-w,y,-s-w*a,x+w,y,-s+w*a,x+lean*a,y+len,-s+.05);
      c.push(.055*tint,.077*tint,.012,.05*tint,.07*tint,.01,.29*tint,.33*tint,.074*tint);
      n.push(0,1,0,0,1,0,0,1,0);
    }
    if(rng()<.045) {
      const h=y+len,tx=x+lean;
      p.push(tx-.024,h,-s,tx+.024,h,-s,tx,h+.048,-s+.02);
      for(let k=0;k<3;k++){c.push(.95,.79,rng()*.7);n.push(0,1,0);}
    }
  }
  const grass=new T.Mesh(geometry(p,null,{normal:[n,3],color:[c,3]}),bladeMat);
  grass.receiveShadow=true;
  return {grass,pebbles};
}
let treeMat;
function spruce() {
  // Each spray has an underlit spine, side twigs and sunlit tips.
  const ctx=canvas(512,1024),rng=seeded(735);
  const stroke=(x,y,a,b,w,color)=>{
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke();
  };
  stroke(256,1010,256,21,10,'#3c392a');
  for(let j=0;j<350;j++) {
    const t=1-j/351,x=256,y=15+t*900,side=j%2?1:-1;
    const length=(.37+rng()*.63)*Math.pow(t,.65)*218;
    const drop=(rng()*.27+.29)*length;
    const tint=30+rng()*40;
    const green='rgb('+tint*.78+','+tint*1.32+','+tint*.71+')';
    stroke(x,y,x+side*length,y+drop,3,'#18291e');
    for(let k=0;k<35;k++) {
      const f=k/35,px=x+length*f*side,py=y+drop*(f+.13*Math.sin(f*3));
      const w=(.6+rng()*.4)*(1-f*.71)*(t*44+17);
      const u=px+w*side*.71,v=py+(k%2?1:-.63)*w;
      stroke(px,py,u,v,4,green);
      for(let n=0;n<8;n++) {
        const a=n/8,h=px+(u-px)*a,l=py+(v-py)*a;
        stroke(h,l,h+side*(rng()*13+2),l+(rng()-.6)*25,2,n===7?'#789052':green);
      }
    }
  }
  treeMat=new T.MeshLambertMaterial({map:texture(ctx),alphaTest:.39,side:T.DoubleSide,vertexColors:true});
  treeMat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal=normalize(mat3(viewMatrix)*vec3(-.25,1.,.1));');
  };
}
function foliage(start,rng) {
  if(!treeMat)spruce();
  const pos=[],uv=[],col=[],idx=[],n=[];
  for(let i=0;i<38;i++) {
    const s=start+rng()*48,b=Math.sin(s*.048)>.15?1:-1;
    if(s<26&&b<0)continue;
    const x=line(s,b)+b*(5.7+rng()*5.6),y=height(x,s)-.45;
    const h=2+rng()**2*6.8,lum=.53+rng()*.85;
    for(let j=0;j<3;j++) {
      const a=j*Math.PI/3+s,dx=Math.cos(a)*h*.27,dz=Math.sin(a)*h*.27,m=pos.length/3;
      pos.push(x-dx,y,-s-dz,x+dx,y,-s+dz,x+dx,y+h,-s+dz,x-dx,y+h,-s-dz);
      uv.push(0,0,1,0,1,1,0,1);
      for(const f of [.46,.36,1.15,1.38]){
        col.push(lum*f,lum*f,lum*f);n.push(0,1,0);
      }
      idx.push(m,m+1,m+2,m,m+2,m+3);
    }
  }
  const trees=new T.Mesh(geometry(pos,idx,{color:[col,3],uv:[uv,2],normal:[n,3]}),treeMat);
  trees.castShadow=trees.receiveShadow=true;
  return trees;
}

export async function terrain(scene,step) {
  const mats=await surfaces(step),chunks=[];
  const finish=new T.Group(),pole=material(0x342d29);
  scene.add(finish);
  const banner=canvas(1024,176);
  banner.fillStyle='#192329';banner.fillRect(0,0,1024,176);
  banner.fillStyle='#ff6538';banner.fillRect(0,0,1024,12);
  banner.font='italic 900 102px Arial';banner.textAlign='center';banner.fillStyle='white';
  banner.fillText('F I N I S H',512,129);
  for(let i=0;i<4;i++)for(let j=0;j<4;j++)if((i+j)%2===0)
    for(const x of [0,864])banner.fillRect(x+i*40,16+j*40,40,40);
  const gate=new T.MeshStandardMaterial({map:texture(banner),side:T.DoubleSide});
  const x=line(LENGTH),elev=height(x,LENGTH);
  for(const dx of [-2.4,2.4])rod(finish,pole,[x+dx,elev-1,-LENGTH],[x+dx,elev+4,-LENGTH],.062);
  mesh(finish,new T.PlaneGeometry(4.8,.825),gate,x,elev+3.58,-LENGTH);

  for(let s=-48;s<=LENGTH+48;s+=48) {
    const part=new T.Group(),rng=seeded(87+s);
    const rocks=crags(s,rng,mats.cliff),trees=foliage(s,rng);
    part.add(strip(s,mats.ground),rocks,trees);
    scene.add(part);
    chunks.push({s,part,rocks,trees});
    if(s%288===0) await step(63+Math.round(s/LENGTH*13));
  }
  return (s,ultra)=>{
    finish.visible=s>LENGTH-190;
    for(const chunk of chunks) {
      const d=chunk.s-s;
      chunk.part.visible=d> -166&&d<(ultra?630:440);
      if(chunk.extra&&(d< -100||d>180)){
        const {grass,pebbles}=chunk.extra;
        chunk.part.remove(grass,pebbles);
        grass.geometry.dispose();pebbles.dispose();
        chunk.extra=null;
      }
      if(!chunk.part.visible)continue;
      chunk.rocks.visible=d<320;
      chunk.trees.visible=d<360;
      if(d> -91&&d<100&&!chunk.extra) {
        chunk.extra=detail(chunk.s,seeded(917+chunk.s));
        chunk.part.add(chunk.extra.grass,chunk.extra.pebbles);
      }
      if(chunk.extra){
        chunk.extra.grass.visible=d<(ultra?83:36)&&d> -52;
        chunk.extra.pebbles.visible=d<31&&d> -52;
      }
    }
  };
}
