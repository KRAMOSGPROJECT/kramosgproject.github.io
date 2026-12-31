// Pinned identical versions. A slow or blocked CDN must not strand the rider.
export const T = await Promise.race([
  import('https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.min.js'),
  new Promise((_, reject) => setTimeout(reject, 3000))
]).catch(() => import('../vendor/three.module.min.js'));

export function seeded(seed) {
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
}
export const clamp = (n,a=0,b=1) => Math.max(a,Math.min(b,n));
export const mix = (a,b,t) => a+(b-a)*t;
export function smooth(a,b,n) { const t=clamp((n-a)/(b-a)); return t*t*(3-2*t); }
export const damp = (a,b,k,dt) => mix(a,b,1-Math.exp(-k*dt));
export const V = (x,y,z) => new T.Vector3(x,y,z);
export function material(color,metalness=0,roughness=.75) {
  return new T.MeshStandardMaterial({color,metalness,roughness});
}
export function mesh(parent,geo,mat,x=0,y=0,z=0) {
  const m = new T.Mesh(geo,mat);
  parent.add(m);
  m.position.set(x,y,z);
  return m;
}
const orb = new T.SphereGeometry(1,16,12);
export function oval(parent,mat,p,x,y,z) {
  const m=mesh(parent,orb,mat,...p);
  m.scale.set(x,y,z);
  return m;
}
const up=V(0,1,0);
export function rod(parent,mat,a,b,r,r2=r,n=10) {
  const v=V(...b).sub(V(...a)),mid=V(...a).addScaledVector(v,.5);
  const m=mesh(parent,new T.CylinderGeometry(r2,r,v.length(),n),mat,...mid);
  m.quaternion.setFromUnitVectors(up,v.normalize());
  return m;
}
export function hose(parent,mat,points,r,segments=16,sides=7) {
  return mesh(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),segments,r,sides,false),mat);
}
export function canvas(w,h=w) {
  const c=document.createElement('canvas');
  c.width=w; c.height=h;
  return c.getContext('2d');
}
export function texture(ctx,srgb=true,aniso=4) {
  const tex=new T.CanvasTexture(ctx.canvas);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.anisotropy=aniso;
  if(srgb) tex.colorSpace=T.SRGBColorSpace;
  return tex;
}
export function geometry(pos,index,attrs={}) {
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  if(index) g.setIndex(index);
  for(const [key,[data,size]] of Object.entries(attrs))
    g.setAttribute(key,new T.Float32BufferAttribute(data,size));
  if(!attrs.normal) g.computeVertexNormals();
  return g;
}
// Batch fixed geometry without a runtime dependency on the examples package.
export function mergeParts(group) {
  const batches=new Map();
  group.updateWorldMatrix(true,true);
  const inv=group.matrixWorld.clone().invert(), matrix=new T.Matrix4();
  group.traverse(m=>{
    if(!m.isMesh || m.isInstancedMesh) return;
    const g=m.geometry.clone().applyMatrix4(matrix.multiplyMatrices(inv,m.matrixWorld));
    if(!batches.has(m.material)) batches.set(m.material,{p:[],n:[],uv:[],i:[],objects:[]});
    const b=batches.get(m.material),base=b.p.length/3;
    b.objects.push(m);
    for(const [key,arr] of [['position',b.p],['normal',b.n],['uv',b.uv]]) {
      const data=g.attributes[key];
      if(data) for(const v of data.array) arr.push(v);
      else for(let i=0;i<g.attributes.position.count*2;i++) arr.push(0);
    }
    const count=g.index?.count ?? g.attributes.position.count;
    for(let i=0;i<count;i++) b.i.push(base+(g.index?g.index.array[i]:i));
    g.dispose();
  });
  for(const [mat,b] of batches) {
    b.objects.forEach(m=>m.removeFromParent());
    mesh(group,geometry(b.p,b.i,{normal:[b.n,3],uv:[b.uv,2]}),mat);
  }
}
