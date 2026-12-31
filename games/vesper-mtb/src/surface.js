import {T,canvas,texture,seeded,clamp} from './engine.js';

// Periodic multi-octave value noise. Each octave wraps at the tile boundary.
export function field(size,rng,start=4,fall=.62) {
  const out=new Float32Array(size*size);
  let weight=1,total=0;
  for(let n=start;n<=size;n*=2) {
    const grid=new Float32Array(n*n);
    for(let i=0;i<grid.length;i++) grid[i]=rng()*2-1;
    for(let y=0;y<size;y++) {
      const v=y*n/size,j=v|0,lo=j*n,hi=((j+1)%n)*n;
      let b=v-j; b=b*b*(3-2*b);
      for(let x=0;x<size;x++) {
        const u=x*n/size,i=u|0,k=(i+1)%n;
        let a=u-i; a=a*a*(3-2*a);
        out[y*size+x]+=weight*((grid[lo+i]*(1-a)+grid[lo+k]*a)*(1-b)
          +(grid[hi+i]*(1-a)+grid[hi+k]*a)*b);
      }
    }
    total+=weight; weight*=fall;
  }
  for(let i=0;i<out.length;i++) out[i]/=total;
  return out;
}

function maps(kind) {
  const s=1024,rng=seeded(306+kind),ctx=canvas(s),image=ctx.createImageData(s,s);
  const heights=new Float32Array(s*s),large=field(s,rng,4,.7),fine=field(s,rng,32,.79);
  for(let i=0;i<heights.length;i++) {
    const x=i%s,y=i>>10,a=large[i],b=fine[i],grain=rng()-.5;
    let h,r,g,blue;
    if(kind===0) {
      h=b*.42+grain*.13;
      const l=75*a+95*b+grain*38;
      r=88+.67*l+a*26; g=109+.71*l; blue=48+.50*l;
    } else if(kind===1) {
      h=b*.4+grain*.085;
      const l=49*a+75*b+grain*33;
      r=166+l; g=120+l*.88; blue=78+l*.75;
    } else {
      const band=Math.abs(Math.sin(y*.035+x*.008+6*a+b*.9));
      const split=clamp(1-Math.abs(a+.3*b)*38)+clamp(1-band*9);
      h=a*2.7+b*.58+grain*.06-.23*split;
      const l=52*a+110*b+grain*39-57*split+band*16;
      r=168+l; g=161+l; blue=141+l;
    }
    heights[i]=h;
    image.data.set([r,g,blue,255],4*i);
  }
  // Embedded gravel, broken edges and narrow multicoloured grass fibres.
  if(kind!==2) for(let i=0;i<(kind?15800:122000);i++) {
    const x=rng()*s,y=rng()*s,rad=kind? .6+Math.pow(rng(),6)*6 : .55+rng()*.95;
    const len=kind?rad*(.45+rng()*.42):3+rng()*9;
    const angle=(rng()-.5)*(kind?6.28:2.2)+Math.sin(x*.04+y*.02)*.55;
    const co=Math.cos(angle),si=Math.sin(angle),c=(rng()-.44)*(kind?135:102);
    const extent=Math.ceil(Math.max(len,rad));
    for(let j=-extent;j<=extent;j++) for(let k=-extent;k<=extent;k++) {
      const a=(j*co-k*si)/rad,b=(k*co+j*si)/len,d=a*a+b*b;
      if(d>1) continue;
      const p=(((y+k+s)|0)%s)*s+(((x+j+s)|0)%s);
      const relief=kind?(d>.76?-.09:rad*.046*(1-d)):(1-d)*.055;
      heights[p]+=relief;
      const l=(kind?(d>.76?-34:c-b*23):(c+19*b)*(1-d));
      for(let channel=0;channel<3;channel++) image.data[4*p+channel]+=l;
    }
  }
  ctx.putImageData(image,0,0);
  const n=canvas(s),normal=n.createImageData(s,s),q=canvas(s),rough=q.createImageData(s,s);
  for(let i=0;i<heights.length;i++) {
    const dx=(heights[(i&~1023)+((i-1)&1023)]-heights[(i&~1023)+((i+1)&1023)])*2;
    const dy=(heights[(i+s)%heights.length]-heights[(i+heights.length-s)%heights.length])*2;
    const inv=127/Math.sqrt(1+dx*dx+dy*dy);
    normal.data.set([128+dx*inv,128+dy*inv,128+inv,255],4*i);
    const v=(kind===1?200:227)-fine[i]*80+rng()*22;
    rough.data.set([v,v,v,255],4*i);
  }
  n.putImageData(normal,0,0); q.putImageData(rough,0,0);
  return [texture(ctx),texture(n,false),texture(q,false)];
}

export async function surfaces(step) {
  const [grass,gn,gr]=maps(0); await step(32);
  const [dirt,dn,dr]=maps(1); await step(48);
  const [rock,rn,rr]=maps(2); await step(61);
  const ground=new T.MeshStandardMaterial({roughness:1});
  ground.onBeforeCompile=shader=>{
    const uniforms={grass,gn,gr,dirt,dn,dr,rock,rn,rr};
    for(const [k,value] of Object.entries(uniforms)) shader.uniforms[k]={value};
    shader.vertexShader='attribute vec4 trail; varying vec4 vTrail; varying vec3 vWorld;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvTrail=trail; vWorld=position;');
    shader.fragmentShader=`
      uniform sampler2D grass,gn,gr,dirt,dn,dr,rock,rn,rr;
      varying vec4 vTrail;
      varying vec3 vWorld;
      `+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 p=vWorld.xz;
      vec2 gUV=p/4.3;
      vec2 dUV=vec2(p.x+.13*p.y,p.y)/3.55;
      vec2 rUV=vec2(p.y-vWorld.y*.32,p.x+vWorld.y*.53)/6.;
      vec3 leaf=texture2D(grass,gUV).rgb;
      vec3 soil=texture2D(dirt,dUV).rgb;
      vec3 stone=texture2D(rock,rUV).rgb;
      vec3 broad=texture2D(grass,p/23.).rgb;
      float lanes=min(abs(vTrail.x),abs(vTrail.y));
      float edge=lanes+(leaf.g-.17)*1.21+(broad.g-.17)*1.12;
      float track=1.-smoothstep(vTrail.z-.14,vTrail.z+.13,edge);
      float rockiness=smoothstep(.32,.97,vTrail.w+leaf.r*.87+.1*sin(p.y*.85))*(1.-track);
      float rut=abs(lanes-.31-.043*sin(p.y*1.8)-.05*sin(p.y*.6));
      float wear=smoothstep(.0,.9,lanes);
      soil*=1.12-.29*wear-.24*(1.-smoothstep(.0,.09,rut))+.09*smoothstep(.08,.12,rut);
      leaf*=.69+2.2*broad.g;
      leaf.r+=.025*sin(p.y*.24+p.x*.4)*broad.g*3.;
      vec3 surface=mix(mix(leaf,soil,track),stone,rockiness);
      float cloud=.79+.21*smoothstep(-.65,.5,sin(p.y*.063+p.x*.037)+.45*cos(p.x*.15));
      diffuseColor.rgb*=surface*cloud;
      `).replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=mix(mix(texture2D(gr,gUV).g,texture2D(dr,dUV).g,track),
                        texture2D(rr,rUV).g,rockiness);
      `).replace('#include <normal_fragment_maps>',`
      vec3 detail=mix(mix(texture2D(gn,gUV).xyz,texture2D(dn,dUV).xyz,track),
                      texture2D(rn,rUV).xyz,rockiness)*2.-1.;
      vec3 R=normalize(mat3(viewMatrix)*vec3(1.,0.,0.));
      vec3 B=normalize(cross(normal,R));
      normal=normalize(normal+(.67+.35*rockiness)*(detail.x*cross(B,normal)+detail.y*B));
      `);
  };
  const cliff=new T.MeshStandardMaterial({map:rock,normalMap:rn,roughnessMap:rr,vertexColors:true});
  cliff.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 crag; varying vec3 geoNormal;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\ncrag=position;geoNormal=normal;');
    shader.fragmentShader='varying vec3 crag; varying vec3 geoNormal;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 w=pow(abs(geoNormal),vec3(4.));
        w/=max(.001,w.x+w.y+w.z);
        vec3 p=crag*.212;
        diffuseColor.rgb*=w.x*texture2D(map,p.zy).rgb+w.y*texture2D(map,p.xz).rgb+w.z*texture2D(map,p.xy).rgb;
      `);
  };
  ground.userData.maps=[grass,gn,gr,dirt,dn,dr,rock,rn,rr];
  return {ground,cliff};
}
