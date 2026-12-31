import {T,material,mesh,rod,oval,hose,mergeParts,clamp,damp,canvas,texture} from './engine.js';


const ink=material(0x171d25),red=material(0xd41c22),navy=material(0x073563),
  blue=material(0x0874c9),skin=material(0xc97b51),silver=material(0xa7aaa9,.56),
  ivory=material(0xeee3cc),ochre=material(0xd39a52),tread=material(0x19191b);

function helmet(parent) {
  oval(parent,ink,[0,1.549,-.314],.134,.126,.163);
  oval(parent,blue,[0,1.596,-.318],.139,.116,.174);
  for(let k=-2;k<=2;k++){
    const x=.042*k;
    oval(parent,k===0?ivory:navy,[x,1.693-.015*Math.abs(k),-.31],.012,.014,.09);
  }
  oval(parent,navy,[0,1.594,-.467],.145,.023,.132);
}
function limb(group,mat,r) {
  const m=mesh(group,new T.CylinderGeometry(r*.75,r,1,12),mat);
  const up=new T.Vector3(0,1,0),v=new T.Vector3();
  return (a,b)=>{
    v.subVectors(b,a);m.scale.y=v.length();
    m.position.lerpVectors(a,b,.5);m.quaternion.setFromUnitVectors(up,v.normalize());
  };
}
function shadow(parent) {
  const ctx=canvas(64),fill=ctx.createRadialGradient(32,32,2,32,32,32);
  fill.addColorStop(0,'#160e08ae');fill.addColorStop(1,'#160e0800');
  ctx.fillStyle=fill;ctx.fillRect(0,0,64,64);
  const m=mesh(parent,new T.PlaneGeometry(.74,2.4),new T.MeshBasicMaterial({
    map:texture(ctx),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
  }),0,.036,0);
  m.rotation.x=-Math.PI/2;
}
export function rival(scene,colour=0xd41c22) {
  const red=material(colour,.07,.5);
  const body=new T.Group(),rig=new T.Group(),base=new T.Group(),chassis=new T.Group();
  scene.add(base);base.add(rig);rig.add(chassis,body);
  shadow(base);
  const wheels=[];
  for(const z of [-.59,.59]){
    const w=new T.Group();rig.add(w);w.position.set(0,.36,z);wheels.push(w);
    mesh(w,new T.TorusGeometry(.325,.035,9,44),tread).rotation.y=Math.PI/2;
    mesh(w,new T.TorusGeometry(.284,.014,8,40),ink).rotation.y=Math.PI/2;
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12;
      rod(w,silver,[(i%2-.5)*.08,0,0],[0,.28*Math.cos(a),.28*Math.sin(a)],.0025,.0025,4);
    }
    rod(w,ink,[-.06,0,0],[.06,0,0],.037);
    mergeParts(w);
  }
  for(const k of [-1,1]) {
    rod(chassis,red,[k*.053,.36,.59],[0,.385,.06],.018);
    rod(chassis,ink,[k*.053,.36,.59],[0,.69,.138],.014);
    rod(chassis,ink,[k*.056,.36,-.59],[k*.056,.895,-.39],.029);
    rod(chassis,ochre,[k*.056,.65,-.48],[k*.056,.81,-.419],.023);
  }
  rod(chassis,red,[0,.385,.06],[0,.86,-.4],.045,.034);
  rod(chassis,red,[0,.76,.14],[0,.86,-.4],.032);
  rod(chassis,ink,[0,.385,.06],[0,.914,.197],.024);
  oval(chassis,ink,[0,.924,.194],.089,.035,.146);
  rod(chassis,ink,[0,.86,-.4],[0,.971,-.38],.03);
  rod(chassis,ink,[-.385,.97,-.387],[.385,.97,-.387],.016);
  mergeParts(chassis);
  oval(body,ink,[0,1,.163],.18,.147,.162);
  oval(body,navy,[0,1.112,.084],.184,.191,.142).rotation.x=-.74;
  oval(body,red,[0,1.26,-.049],.224,.312,.154).rotation.x=-.77;
  oval(body,red,[0,1.358,-.158],.253,.143,.156);
  oval(body,navy,[0,1.32,.038],.12,.196,.067).rotation.x=-.77;
  oval(body,red,[0,1.342,.045],.095,.162,.065).rotation.x=-.77;
  rod(body,skin,[0,1.39,-.21],[0,1.558,-.315],.081,.092);
  helmet(body);
  const legs=[];
  for(const k of [-1,1]) {
    rod(body,red,[.19*k,1.37,-.168],[k*.336,1.187,-.16],.089,.069);
    rod(body,blue,[k*.313,1.22,-.16],[k*.358,1.145,-.166],.073,.064);
    rod(body,skin,[k*.356,1.144,-.165],[k*.34,.973,-.393],.054,.036);
    oval(body,ink,[k*.34,.978,-.39],.047,.042,.063);
    hose(body,ivory,[[k*.08,1.454,-.109],[k*.15,1.44,-.09],[k*.213,1.391,-.069]],.012);
    const thigh=limb(rig,ink,.098),shin=limb(rig,skin,.064),sock=limb(rig,navy,.052),crank=limb(rig,silver,.014);
    const shoe=oval(rig,ink,[0,0,0],.056,.047,.122),kneePad=oval(rig,ink,[0,0,0],.084,.086,.084);
    const hip=new T.Vector3(k*.098,1,.154),axis=new T.Vector3(k*.11,.39,.06);
    const foot=new T.Vector3(),knee=new T.Vector3(),ankle=new T.Vector3();
    legs.push(phase=>{
      foot.set(k*.127,.426+k*.164*Math.cos(phase),.06+k*.164*Math.sin(phase));
      knee.lerpVectors(hip,foot,.52);
      knee.z-=Math.sqrt(Math.max(.01,.437**2-hip.distanceToSquared(foot)*.25));
      knee.x=k*.177;
      kneePad.position.copy(knee);shoe.position.copy(foot);
      thigh(hip,knee);shin(knee,foot);crank(axis,foot);sock(ankle.lerpVectors(foot,knee,.46),foot);
    });
  }
  mergeParts(body);
  rig.traverse(m=>{if(m.isMesh)m.castShadow=true;});
  let phase=0;
  return {base,rig,body,wheels,setPerson(on){
      for(const child of rig.children)if(child!==chassis&&!wheels.includes(child))child.visible=on;
    },
    pose(x,y,s,yaw,pitch,lean,dist,speed,dt){
      base.position.set(x,y,-s);
      base.rotation.set(-pitch,-yaw,0,'YXZ');
      rig.rotation.z=-lean;body.rotation.z=lean*.14;
      phase+=dt*Math.min(7,Math.abs(speed)*1.6);
      body.position.y=.017*Math.sin(phase*2);
      for(const w of wheels)w.rotation.x=-dist/.36;
      legs.forEach(move=>move(phase));
    }
  };
}
