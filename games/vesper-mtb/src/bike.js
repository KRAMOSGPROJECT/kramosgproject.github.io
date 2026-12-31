import {T,V,material,rod,hose,oval,mesh,geometry,canvas,texture,mergeParts,clamp,mix,damp,smooth} from './engine.js';
import {line,slopeX,height,roadGrade,LENGTH,width} from './terrain.js';

export class Bike {
  constructor(){this.reset();}
  reset(s=0,branch=1) {
    this.s=s; this.branch=branch; this.x=line(s,branch);
    this.speed=s?5:0;this.heading=Math.atan(slopeX(s,branch));
    this.steer=this.lean=this.shock=this.spring=this.bob=this.time=0;
    this.grade=roadGrade(s,branch);
    this.pitch=-.32;
    this.y=height(this.x,s)+1.46;
    this.outside=0;this.pedal=this.brake=false;
  }
  step(dt,input) {
    const s=this.s;
    this.time+=dt;
    this.steer=damp(this.steer,input.turn,8,dt);
    this.pedal=input.pedal&&!input.brake; this.brake=input.brake;
    const gap=line(s)-line(s,-1);
    if(s<15) this.branch=1;
    else if(s<37&&gap>.04) {
      const center=line(s)-gap*.5;
      if(this.x<center-.13 || (s<22&&this.steer<-.29))this.branch=-1;
      else if(this.x>center+.13 || (s<22&&this.steer>.29))this.branch=1;
    }
    const b=this.branch;
    const offset=this.x-line(s,b);
    this.outside=Math.max(0,Math.abs(offset)-width(s));
    const grade=roadGrade(s,b)/Math.hypot(1,slopeX(s,b));
    this.grade=damp(this.grade,grade,5,dt);
    const drag=.0108*this.speed*this.speed+.34+Math.min(1.9,this.outside)*3.3;
    const torque=9.81*this.grade/Math.hypot(1,this.grade)+(this.pedal?4.7:0)-drag;
    this.speed=clamp(this.speed+(torque-(input.brake?10.4:0))*dt,0,25.2);
    if(!input.brake&&this.speed<3) this.speed+=dt*2.65;
    const look=1+this.speed*.058;
    const course=Math.atan(slopeX(s+look,b));
    const bend=Math.atan(slopeX(s+look+3,b))-course;
    // Trail assistance limits drift but still lets the player miss a bend.
    const assistance=clamp(offset*.115,-.38,.38)*(1-Math.abs(this.steer)*.85);
    const inertia=1-smooth(12,22,this.speed)*.26;
    this.heading=damp(this.heading,course*(.92-.24*smooth(10,23,this.speed))-assistance+this.steer*.49,6.45*inertia,dt);
    const ds=this.speed*dt/Math.hypot(1,this.grade);
    this.s=Math.min(LENGTH,s+Math.cos(this.heading)*ds);
    this.x+=Math.sin(this.heading)*ds;
    const bank=clamp(this.steer*.31+bend*.106*this.speed,-.52,.52);
    this.lean=damp(this.lean,bank*smooth(.4,6,this.speed),5.9,dt);
    const surface=height(this.x,this.s)+1.46;
    const target=surface-this.y;
    this.spring+=(target*255-this.spring*25)*dt;
    this.y+=this.spring*dt;
    this.shock=damp(this.shock,clamp(target*.16+.088*this.brake+.02*Math.sin(this.s*2.3),-.09,.09),12,dt);
    this.bob=damp(this.bob,Math.sin(11*this.time)*(this.pedal?.016:.003)+
      Math.sin(this.s*3.84)*(.004+this.outside*.007),10,dt);
    const gradeAhead=(height(line(this.s,b),this.s)-height(line(this.s+10,b),this.s+10))/10;
    this.pitch=damp(this.pitch,-.118-Math.atan(gradeAhead*.78)*.84,4,dt);
    return Math.min(Math.abs(this.x-line(this.s,1)),Math.abs(this.x-line(this.s,-1)))>4.85;
  }
  camera(camera) {
    camera.position.set(this.x+this.lean*.33,this.y+this.bob-this.shock*.46,-this.s);
    const ahead=Math.atan((line(this.s+12,this.branch)-line(this.s,this.branch))/12);
    camera.rotation.set(this.pitch,-mix(this.heading,ahead,.43),-this.lean*.65,'YXZ');
    const fov=77+8*smooth(7,23,this.speed);
    if(Math.abs(camera.fov-fov)>.03){camera.fov=fov;camera.updateProjectionMatrix();}
  }
}

// Elliptical muscle and palm sections follow the forearm to the knuckles.
function arm(group,skin,sign) {
  const rings=[
    [.562,-.397,.375,.079,.068],[.536,-.37,.318,.073,.064],
    [.483,-.328,.246,.065,.059],[.439,-.295,.183,.051,.046],
    [.398,-.272,.129,.039,.034],[.371,-.25,.089,.035,.031],
    [.36,-.237,.074,.037,.029],[.354,-.226,.055,.044,.026],
    [.35,-.221,.03,.047,.022],[.349,-.221,.014,.047,.020],
    [.348,-.224,.004,.044,.018],[.348,-.226,-.003,.04,.014]];
  const p=[],idx=[],N=24;
  for(let i=0;i<rings.length;i++) {
    const [x,y,z,w,h]=rings[i];
    for(let j=0;j<N;j++) {
      const a=Math.PI*2*j/N,u=Math.cos(a),v=Math.sin(a);
      const muscle=1+.045*Math.sin(a*3+i*.19)+.019*Math.sin(a*5);
      p.push(sign*(x+w*u*muscle),y+h*v*muscle-.006*u,z-.27*w*u*(1-smooth(3,8,i)));
      if(i) {
        const k=i*N+j,l=i*N+(j+1)%N;
        if(sign===1)idx.push(k-N,k,l,l,l-N,k-N);
        else idx.push(k-N,l,k,l,k-N,l-N);
      }
    }
  }
  mesh(group,geometry(p,idx),skin);
  for(let j=0;j<4;j++){
    const x=sign*(.315+j*.022);
    const y=-.211-j*.0018;
    const finger=[[x,y-.003,.034],[x,y-.001,.006],[x+sign*.002,y-.006,-.01],
       [x,y-.021,-.016],[x-sign*.002,y-.037,-.009],[x-sign*.002,y-.041,.005]];
    const r=[.0124,.0119,.0113,.0106][j];
    hose(group,skin,finger,r,19,10);
    oval(group,skin,[x,y-.002,.01],r*1.03,r*1.19,r*1.56);
    oval(group,skin,finger[5],r,r,r);
  }
  hose(group,skin,[[.337*sign,-.235,.056],[.323*sign,-.246,.034],[.315*sign,-.266,.021],
    [.313*sign,-.269,.002],[.329*sign,-.267,-.008]],.0128,18,12);
  oval(group,skin,[.333*sign,-.24,.041],.021,.024,.025);
}

export function cockpit() {
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(80,1,.015,4);
  const root=new T.Group(),bars=new T.Group(),fork=new T.Group(),tire=new T.Group();
  scene.add(root);root.add(bars,fork);fork.add(tire);
  const black=material(0x32363c,.27,.45),grip=material(0x16181a,0,.87),rubber=material(0x19191a);
  const rim=material(0x4b5054,.3,.42),silver=material(0xb3c2cc,.43,.39),bolt=material(0x566168,.55,.29);
  const white=material(0xf1f0dc,.15,.37),blue=material(0x037acc,.42,.27),gold=material(0xce8743,.46,.29);
  const skin=material(0xd08a69,0,.62);
  skin.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      float speck=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453);
      diffuseColor.rgb*=.958+.084*speck;
      diffuseColor.rgb*=mix(vec3(.69,.55,.49),vec3(1.04,1.,.99),smoothstep(-.52,.44,normal.y));
    `.replace('normal.y','vNormal.y'));
  };
  skin.side=T.DoubleSide;
  const light=new T.DirectionalLight(0xffe3bf,2.52);
  light.position.set(-.88,1,.45);
  scene.add(light,new T.HemisphereLight(0xe5f1ff,0xe3c2ad,1.62));
  for(const sign of [-1,1]){
    const f=x=>sign*x;
    hose(bars,black,[[0,-.27,-.051],[f(.085),-.269,-.049],[f(.155),-.255,-.037],
      [f(.212),-.248,-.019],[f(.296),-.246,.001],[f(.404),-.245,.016]],.014,36,18);
    rod(bars,grip,[f(.289),-.246,.001],[f(.417),-.245,.018],.019,.019,28);
    for(let k=0;k<39;k++){
      const p=.291+.0032*k,z=.001+.00042*k;
      rod(bars,k%3?black:rim,[f(p),-.246,z],[f(p+.0012),-.246,z],.0196,.0196,18);
    }
    for(const u of [.228,.244,.283,.416]){
      const z=u>.3?.018:(u-.29)*.18;
      rod(bars,u===.283?bolt:black,[f(u-.006),-.246,z],[f(u+.006),-.246,z],.021,.021,20);
      if(u<.4) rod(bars,silver,[f(u),-.228,z],[f(u),-.222,z],.004,.004,6);
    }
    rod(bars,black,[f(.24),-.246,-.01],[f(.25),-.257,-.078],.019,.013);
    hose(bars,rim,[[f(.25),-.257,-.078],[f(.273),-.262,-.098],[f(.316),-.264,-.074],
      [f(.366),-.266,-.062],[f(.378),-.264,-.071]],.005,22);
    rod(bars,silver,[f(.25),-.26,-.078],[f(.25),-.242,-.078],.006,.006,8);
    hose(bars,grip,[[f(.238),-.25,-.066],[f(.145),-.224,-.176],[f(.035),-.199,-.202],
      [-f(.062),-.26,-.161],[-f(.024),-.42,-.038]],.0034,30);
    hose(bars,black,[[f(.214),-.254,-.032],[f(.168),-.231,-.148],[f(.067),-.258,-.203],
      [-f(.022),-.38,-.18],[-f(.056),-.546,-.14]],.0026,30);
    rod(fork,gold,[f(.063),-.39,-.044],[f(.063),-.685,-.202],.022,.023,24);
    rod(fork,white,[f(.063),-.465,-.085],[f(.063),-.69,-.207],.028,.028,24);
    rod(fork,black,[f(.063),-.38,-.045],[f(.063),-.336,-.036],.032,.031,24);
    rod(fork,sign===1?blue:bolt,[f(.063),-.337,-.036],[f(.063),-.327,-.034],.022,.021,12);
    rod(fork,silver,[f(.063),-.332,-.034],[f(.063),-.322,-.031],.006,.006,6);
    rod(fork,white,[0,-.355,-.035],[f(.064),-.356,-.042],.029,.031,24);
    arm(bars,skin,sign);
  }
  rod(fork,white,[0,-.344,-.012],[0,-.474,.294],.033,.048,28);
  rod(bars,black,[0,-.379,-.017],[0,-.255,.017],.036,.033,32);
  rod(bars,black,[0,-.269,0],[0,-.269,-.058],.031,.031,24);
  rod(bars,rim,[0,-.254,.016],[0,-.249,.017],.027,.027,32);
  rod(bars,black,[0,-.249,.017],[0,-.247,.018],.024,.024,32);
  rod(bars,silver,[0,-.248,.018],[0,-.244,.018],.007,.007,6);
  rod(bars,grip,[0,-.244,.018],[0,-.243,.018],.004,.004,6);
  for(const x of [-.025,.025]){
    rod(bars,rim,[x-.006,-.27,-.05],[x+.006,-.27,-.05],.023,.023,24);
    rod(bars,silver,[x,-.25,-.05],[x,-.245,-.05],.004,.004,6);
  }
  mesh(tire,new T.TorusGeometry(.328,.032,18,80),rubber).rotation.y=Math.PI/2;
  mesh(tire,new T.TorusGeometry(.298,.012,8,60),rim).rotation.y=Math.PI/2;
  const tread=new T.BoxGeometry(.018,.011,.021);
  for(let i=0;i<66;i++) for(const j of [-1,0,1]){
    const a=(i+(j?.49:0))*Math.PI/33,r=j?.354:.36;
    const m=mesh(tire,tread,j?rubber:rim,j*.022,Math.cos(a)*r,Math.sin(a)*r);
    m.rotation.set(a,.29*(i%2?1:-1),-j*.53);
  }
  for(let i=0;i<28;i++){
    const a=i*Math.PI/14;
    rod(tire,black,[(i%2?1:-1)*.03,0,0],[0,.3*Math.cos(a),.3*Math.sin(a)],.001);
  }
  mergeParts(bars);mergeParts(tire);
  tire.position.set(0,-.649,-.242);
  const fixed=new T.Group(); fork.children.slice().filter(m=>m!==tire).forEach(m=>fixed.add(m));
  mergeParts(fixed);fork.add(fixed);
  const original=new T.Vector3(0,0,0);
  // A very small eye adaptation as spans pass overhead.
  const fill=scene.children.find(o=>o.isHemisphereLight);
  return {scene,camera,update(bike,aspect){
    camera.aspect=aspect;camera.updateProjectionMatrix();
    const portrait=smooth(1.35,.55,aspect);
    const z=.414+.13*portrait;
    root.position.set(0,.037-.053*portrait,-z);
    root.scale.set(Math.min(1.14,aspect*z*1.87),1+.08*portrait,1);
    root.rotation.z=-bike.lean*.28+bike.bob*.26;
    bars.position.copy(original);
    bars.position.y=bike.shock*.33+bike.bob*.58;
    bars.rotation.set(bike.shock*.54,-bike.steer*.16,-bike.lean*.23);
    fork.rotation.y=-bike.steer*.17;
    fork.position.y=bike.shock*.68;
    tire.rotation.x=-bike.s/.36;
    light.position.x=-.9*Math.cos(bike.heading);
    const cover=Math.exp(-Math.pow(((bike.s+19)%222-111)/17,2));
    light.intensity=2.52-cover*1.65;
    fill.intensity=1.62-cover*.23;
  }};
}

export function dust(scene) {
  const ctx=canvas(96),grad=ctx.createRadialGradient(48,48,0,48,48,47);
  grad.addColorStop(0,'#fff3d9bb');grad.addColorStop(.38,'#eed0a778');grad.addColorStop(1,'#c79b6500');
  ctx.fillStyle=grad;ctx.fillRect(0,0,96,96);
  const map=texture(ctx),count=155,points=new T.BufferGeometry();
  const pos=new Float32Array(count*3),life=new Float32Array(count);
  const p=new T.BufferAttribute(pos,3),age=new T.BufferAttribute(life,1);
  points.setAttribute('position',p);points.setAttribute('age',age);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{sprite:{value:map},res:{value:720}},
    vertexShader:`attribute float age; varying float alpha; uniform float res;
      void main(){vec4 eye=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*eye;alpha=age*.65*smoothstep(.15,1.,-eye.z);
      gl_PointSize=clamp((1.1-age*.88)*res/max(.1,-eye.z),1.,res*.36);}`,
    fragmentShader:`uniform sampler2D sprite;varying float alpha;
      void main(){gl_FragColor=texture2D(sprite,gl_PointCoord);gl_FragColor.a*=alpha;
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`});
  const system=new T.Points(points,mat);system.frustumCulled=false;scene.add(system);
  let slot=0;
  const emit=(x,y,z,amount)=>{
    for(let i=0;i<Math.floor(amount+Math.random());i++){
      slot=(slot+1)%count;life[slot]=1;
      p.setXYZ(slot,x+Math.random()*.32-.16,y+.14+Math.random()*.16,z);
    }
  };
  return {reset(){life.fill(0);age.needsUpdate=true;},update(dt,bike,rival,res){
    mat.uniforms.res.value=res;
    for(let j=0;j<count;j++)if(life[j]>0) {
      life[j]=Math.max(0,life[j]-dt*(.84+.42*Math.sin(j)));
      pos[j*3]+=dt*(.22+Math.cos(j*5)*.5);pos[j*3+1]+=dt*.53;
    }
    const strength=(bike.brake?1:0)+Math.max(0,Math.abs(bike.lean)*3-.28);
    if(strength&&bike.speed>3) {
      for(const side of [-1,1])emit(bike.x+side*.32,bike.y-1.42,-bike.s-.96,strength*dt*32);
    }
    if(rival.speed>4)emit(rival.x,rival.y,-rival.s+.55,dt*rival.speed*2.1);
    p.needsUpdate=age.needsUpdate=true;
  }};
}
