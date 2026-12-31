import {T,seeded,geometry,mesh,canvas,texture,clamp,smooth} from './engine.js';
import {field} from './surface.js';

export function sky(scene) {
  const rng=seeded(262),noise=field(512,rng,5,.56);
  const skyCanvas=canvas(512),im=skyCanvas.createImageData(512,512);
  for(let i=0;i<noise.length;i++){
    const k=128+noise[i]*168;
    im.data.set([k,k,k,255],4*i);
  }
  skyCanvas.putImageData(im,0,0);
  const cloud=texture(skyCanvas,false,1);
  const dome=mesh(scene,new T.SphereGeometry(2350,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{cloud:{value:cloud}},
    vertexShader:`varying vec3 dir;
      void main(){dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
    varying vec3 dir;
    uniform sampler2D cloud;
    void main(){
      vec3 d=normalize(dir);
      float y=max(0.,d.y);
      vec3 blue=mix(vec3(.2,.52,1.13),vec3(.024,.198,.61),smoothstep(-.11,.36,y));
      blue=mix(blue,vec3(.009,.058,.24),smoothstep(.55,1.15,y));
      vec2 p=d.xz/(.035+y)*.123;
      float a=texture2D(cloud,p).r;
      float v=a+.17*texture2D(cloud,p*4.).r;
      float cover=smoothstep(.61,.79,v)*smoothstep(.018,.119,y);
      float light=smoothstep(-.15,.12,v-texture2D(cloud,p+vec2(.014,.006)).r-.055);
      vec3 clouds=mix(vec3(.58,.71,.88),vec3(2.8,2.66,2.52),light);
      vec3 sky=mix(blue,clouds,cover);
      float sun=max(0.,dot(d,normalize(vec3(-.65,.74,.24))));
      sky+=vec3(1.,.86,.61)*(.38*pow(sun,9.)+4.*pow(sun,420.)+16.*pow(sun,2400.));
      gl_FragColor=vec4(sky,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }));
  dome.renderOrder=-5;
  const valley=new T.MeshLambertMaterial({vertexColors:true});
  // Terraced foothills and exposed alpine strata around a flooded valley.
  for(let row=0;row<11;row++){
    const p=[],c=[],idx=[],w=101;
    for(let j=0;j<=26;j++) for(let i=0;i<w;i++){
      const x=(i-50)*16,s=(row*26+j)*12-260;
      const r=noise[((row*52+j*2)%512)*512+i*2]*.68+
        noise[(((row*52+j*2)*3)%512)*512+(i*6)%512]*.26;
      const rise=smooth(135,725,Math.abs(x));
      const y=-467+135*r+rise*(395+430*r+53*Math.cos(.032*x+.013*s))
        +.09*(1400-s)+Math.sin(x*.046+s*.017)*31;
      p.push(x,y,-s);
      const meadow=.67+.46*rng()+.4*Math.cos(Math.floor(i/3)+5*Math.floor(j/3))+.44*r;
      const rock=smooth(-254,10,y+66*r);
      const ice=smooth(44,104,y+57*r);
      c.push(.074*meadow+rock*.118+ice*.48,.132*meadow+rock*.09+ice*.48,.067*meadow+rock*.136+ice*.5);
      if(i&&j){const k=j*w+i;idx.push(k-w-1,k-w,k,k-w-1,k,k-1);}
    }
    mesh(scene,geometry(p,idx,{color:[c,3]}),valley);
  }
  const water=new T.MeshPhongMaterial({color:0x207a8b,shininess:36,specular:0x91bad0});
  water.onBeforeCompile=shader=>{
    shader.uniforms.bumps={value:cloud};
    shader.vertexShader='varying vec2 lake;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nlake=position.xy;');
    shader.fragmentShader='varying vec2 lake;uniform sampler2D bumps;\n'+shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.rgb*=.62+texture2D(bumps,lake*vec2(.023,.18)).r*.61;');
  };
  const lake=mesh(scene,new T.PlaneGeometry(4200,4200),water,0,-452,-840);
  lake.rotation.x=-Math.PI/2;
  return camera=>dome.position.copy(camera.position);
}
