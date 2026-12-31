import {clamp,damp,smooth} from './engine.js';
export const vehicles=[
 // Name, top speed, thrust, yaw response, grip, spring, eye height, collision radius
 ['Downhill MTB',22,5.3,1.86,.96,13,1.49,.36],
 ['Trail Motocross',34,10.7,1.52,.87,17,1.56,.41],
 ['Retro Scooter',19,4.55,1.29,.97,21,1.45,.39],
 ['Drift Roadster',42,9.4,1.05,.74,27,1.08,.99]
].map(([name,top,accel,turn,grip,spring,eye,radius],id)=>({id,name,top,accel,turn,grip,spring,eye,radius}));

export class Drive {
 constructor(map,vehicle,blocked=()=>false) {
   this.map=map;this.v=vehicle;this.blocked=blocked;
   this.distance=this.time=0;this.charge=1;this.place(0);
 }
 // Called at spawn and explicit recoveries only. Portals retain the original yaw.
 place(s,x=this.map.road(s),heading=this.map.tangent(s)) {
   this.s=s;this.x=x;this.heading=heading;
   this.steer=this.lean=this.speed=this.slip=this.shock=this.spring=this.bob=this.pitch=0;
   this.floor=this.map.ground(x,s);this.y=this.floor+this.v.eye;
   this.pedal=this.brake=this.boost=false;this.reverseWait=0;this.hit=false;
 }
 step(dt,input) {
   const {map,v}=this, turn=input.turn;
   this.time+=dt;this.brake=input.brake;this.pedal=input.gas&&!input.brake;
   this.boost=input.boost&&!input.brake&&this.charge>0;
   this.charge=clamp(this.charge+dt*(this.boost?-.29:input.boost?0:.087));
   const fwd=Math.cos(this.heading),side=Math.sin(this.heading);
   const grade=(this.floor-map.ground(this.x+side*.6,this.s+fwd*.6))/.6;
   const soft=map.id<=4&&map.id!==2&&map.edge(this.x,this.s)>1.35;
   const drag=(soft?.95:.24)+Math.abs(this.speed)*(soft?.2:.018);
   const thrust=(this.pedal?v.accel:0)+(this.boost?11:0);
   if(input.brake){
     if(this.speed>.01){this.speed=Math.max(0,this.speed-dt*13.7);this.reverseWait=0;}
     else if((this.reverseWait+=dt)>.4)this.speed=Math.max(-5,this.speed-dt*3.9);
   }else{
     this.reverseWait=0;
     const cap=v.top*(this.boost?1.38:1),a=thrust+clamp(grade,-.58,.58)*8.3;
     this.speed+=dt*a;
     this.speed=Math.sign(this.speed)*Math.max(0,Math.abs(this.speed)-dt*(drag+Math.max(0,this.speed-cap)*3));
     this.speed=clamp(this.speed,-5,v.top*1.4);
   }
   const velocity=Math.abs(this.speed),ratio=velocity/v.top;
   this.steer=damp(this.steer,turn,turn?12:17,dt);
   // The steering display may recenter, but only a held steering input can
   // change yaw. No road position, tangent or target is used here.
   this.slip=0;
   if(turn!==0 && velocity>.001){
     const grip=v.grip-(soft?.12:0)-(v.id===3&&input.brake?.36:0);
     const yaw=turn*v.turn*Math.min(1,velocity/3.5)*Math.sign(this.speed)*
        (.49+.51*Math.abs(this.steer))/(1+ratio*.81);
     this.heading+=yaw*dt;
     this.slip=turn*(1-grip)*smooth(.18,.88,ratio)*(v.id===3?1.23:.5);
   }
   const bearing=this.heading-this.slip;
   const ds=this.speed*dt/Math.hypot(1,grade);
   const x=this.x+Math.sin(bearing)*ds,s=this.s+Math.cos(bearing)*ds;
   const boundary=s< -4||s>map.length+1||map.edge(x,s)>map.width(s)-v.radius;
   this.hit=boundary||this.blocked(x,s,v.radius);
   if(!this.hit){
     this.x=x;this.s=s;this.distance+=Math.abs(ds);
   }else this.speed=0;
   this.floor=map.ground(this.x,this.s);
   const deflection=this.floor+v.eye-this.y;
   this.spring+=(deflection*v.spring*v.spring-this.spring*v.spring*1.65)*dt;
   this.y+=this.spring*dt;
   this.shock=damp(this.shock,clamp(deflection*.21+.061*this.brake,-.084,.094),12,dt);
   this.bob=Math.sin(this.distance*3.2)*Math.min(1,velocity/7)*(soft?.017:.005);
   this.lean=damp(this.lean,(turn*.35+this.slip*.42)*smooth(.1,7,velocity),6,dt);
   this.pitch=damp(this.pitch,Math.atan(clamp(grade,-.53,.59)),5,dt);
 }
}
