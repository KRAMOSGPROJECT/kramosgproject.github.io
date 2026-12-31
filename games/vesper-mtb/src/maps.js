import {line, height, LENGTH} from './terrain.js';

export const tracks=['1_alternative.mp3','2_numbers_inst.mp3','3_numbers_score.mp3','4_rather_sleep.mp3','5_school_rooftop.mp3','6_7weeks.mp3','7_7weeks_slowed.m4a','8_dust_collector.mp3'];
export const menuMusic=tracks[2];
// name, track, length, travel half-width, sky zenith, horizon, fog, density,
// sun, ambient, location plates. The coordinates use forward station s = -z.
const entries=[
 ['Megastructure Alpine',0,LENGTH,5.1,0x2878df,0xc3edff,0x99c6ea,.00197,2.66,1.12,[]],
 ['Sky Cylinder Suburbia',0,1020,9,0x4686bf,0xe2ffff,0x9bcdee,.00255,2.45,1.47,['02_sky_cylinder_suburbia']],
 ['Dreamcore Green Hills',1,960,47,0x045cda,0x88dbff,0xaadfec,.0034,2.7,1.35,['03_dreamcore_green_hills']],
 ['Cloud Ridge',1,880,6,0x4753b7,0xffaccf,0xf1b4c6,.004,1.95,1.65,['04_cloud_ridge']],
 ['Infinite Suburbia',3,1280,10,0x001579,0x4383ff,0x88aefe,.004,2.9,1.07,['05_infinite_suburbia']],
 ['Pastel Checkered Mall & Playplace',3,780,6.1,0xefcbf4,0xfff4d3,0xf5dce0,.018,1.1,2.05,['06a_pastel_checkered_mall','06b_liminal_playplace','06c_party_hallway']],
 ['Blooming School Corridor',4,840,3.8,0x2362c4,0xe5f7ff,0xc6d2ef,.014,3.38,1.3,['07a_blooming_school_corridor','07b_blooming_corridor_2']],
 ['Ocean Horizon Train',4,1060,3.2,0x158ed4,0xf1ffff,0xbde7ec,.006,3.1,1.37,['08_ocean_horizon_train']],
 ['False Sky Suburbs',5,920,10,0x808187,0xc7ccdc,0xa7b4c4,.022,.66,1.31,['09_false_sky_suburbs']],
 ['Indoor Atrium City',5,900,7,0x231d37,0x392443,0x5a4352,.014,.67,1.1,['10a_indoor_atrium_city','10b_carpeted_meadow_hall']],
 ['Level 0 & Midnight Lawn',6,864,10,0x01010a,0x060616,0xaca269,.026,.99,1.26,['11a_level0_backrooms','11b_midnight_lawn']],
 ['Poolrooms & Violet Hour',7,960,6,0x3425b0,0xf88bc9,0x2c666c,.024,.7,1.14,['12a_dark_poolrooms','12b_flooded_poolrooms','12c_subway_pool','12d_violet_hour']]
];
export const maps=entries.map(([name,song,length,span,top,horizon,fog,density,sun,fill,photos],index)=>{
 const id=index+1,road=(s,b=1)=>{
   switch(id){
     case 1:return line(s,b);
     case 3:return 10*Math.sin(s*.033)+4*Math.sin(s*.061);
     case 4:return 8*Math.sin(s*.044)+2*Math.sin(s*.093);
     case 11:return s<432?3.8*Math.sin(s*Math.PI/48):0;
     case 12:return s<624?0:3.3*Math.sin((s-624)*.029);
     default:return 0;
   }
 };
 const ground=(x,s)=>{
   if(id===1)return height(x,s);
   if(id===3)return 3.5*Math.sin(s*.053)-s*.045+(1-Math.exp(-((x-road(s))**2)/270))*(6*Math.sin(x*.1+s*.044)+3*Math.cos(x*.14-s*.068));
   if(id===4)return 1.7*Math.sin(s*.082)-.036*s-.048*(x-road(s))**2;
   if(id===2)return Math.min(.65,x*x/312);
   return 0;
 };
 const width=s=>id===11?(s<432?10:11):id===12?(s>=624?11:6):span;
 return {id,name,track:tracks[song],length,span,top,horizon,fog,density,sun,fill,photos,road,ground,width,
   tangent:(s,b=1)=>Math.atan((road(s+.1,b)-road(s-.1,b))*5),
   edge:(x,s)=>id===11||id===12?Math.abs(x):Math.min(Math.abs(x-road(s)),Math.abs(x-road(s,-1)))};
});
export const modes=[
 ['Free Roam','Find the light shards and hidden portals.'],
 ['Downhill Race','Beat four pace riders to the finish.'],
 ['Checkpoint Rush','Pass every gate before time runs out.']
];
