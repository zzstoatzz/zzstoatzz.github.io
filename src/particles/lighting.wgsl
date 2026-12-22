struct Render { size: vec4f, conn: vec4f, palette: array<vec4f,16> }
struct Light { pos: vec2f, strength: f32, emission: f32, attraction: f32, dt: f32 }
struct Deposit { r: atomic<u32>, g: atomic<u32>, b: atomic<u32>, density: atomic<u32> }
@group(0) @binding(1) var<uniform> ru: Render;
@group(0) @binding(2) var<uniform> lamp: Light;
@group(0) @binding(3) var<storage,read> particles: array<P>;
@group(0) @binding(4) var<storage,read_write> bins: array<Deposit>;
@group(0) @binding(5) var<storage,read> shapes: array<Shape>;
@group(0) @binding(6) var<storage,read_write> scene: array<vec4f>;
@group(0) @binding(7) var radiance: texture_2d<f32>;
@group(0) @binding(8) var linearSampler: sampler;
@group(0) @binding(9) var<storage,read_write> motion: array<D>;
@group(0) @binding(10) var src: texture_2d<f32>;

// Accumulate area in fixed point. Even 30,000 particles at the maximum
// radius (32px) fit in a single u32 bin at this scale.
fn deposit(q:vec2u,rgb:vec3f,area:f32) {
  let i=q.y*N+q.x;
  let flux=vec3u(round(rgb*area*128.0));
  atomicAdd(&bins[i].r,flux.r);
  atomicAdd(&bins[i].g,flux.g);
  atomicAdd(&bins[i].b,flux.b);
  atomicAdd(&bins[i].density,u32(round(area*128.0)));
}

@compute @workgroup_size(128)
fn emit(@builtin(global_invocation_id) id:vec3u){
  if(id.x>=u.n){return;}
  let p=particles[id.x];
  let xy=clamp(p.pos*(f32(N)/max(u.w,u.h))-0.5,vec2f(0),vec2f(f32(N)-1.001));
  let q=vec2u(xy);
  let d=fract(xy);
  let rgb=pow(ru.palette[p.color].rgb,vec3f(2.2));
  let a=p.radius*p.radius;
  deposit(q,rgb,a*(1-d.x)*(1-d.y));
  deposit(q+vec2u(1,0),rgb,a*d.x*(1-d.y));
  deposit(q+vec2u(0,1),rgb,a*(1-d.x)*d.y);
  deposit(q+vec2u(1),rgb,a*d.x*d.y);
}

@compute @workgroup_size(128)
fn raster(@builtin(global_invocation_id) id:vec3u){
  let i=id.x;
  if(i>=N*N){return;}
  let cell=max(u.w,u.h)/f32(N);
  let p=(vec2f(vec2u(i%N,i/N))+0.5)*cell;
  var open=1.0;
  for(var j=0u;j<u.nshapes;j++){
    let sh=shapes[j];
    var dist=length(p-sh.c.xy)-sh.c.z;
    if(dist>cell){continue;}
    if(sh.c.w>0){
      dist=max(dot(p,sh.n01.xy)-sh.off.x,max(dot(p,sh.n01.zw)-sh.off.y,dot(p,sh.n23.xy)-sh.off.z));
      if(sh.c.w>3){dist=max(dist,dot(p,sh.n23.zw)-sh.off.w);}
    }
    open=min(open,clamp(0.5+dist/cell,0.0,1.0));
  }
  let area=f32(atomicLoad(&bins[i].density))/128.0;
  let rgb=vec3f(vec3u(atomicLoad(&bins[i].r),atomicLoad(&bins[i].g),atomicLoad(&bins[i].b)))/128.0;
  let d=(p-lamp.pos)/cell;
  let source=exp(-dot(d,d)*0.72)*lamp.strength;
  let t=exp(-0.006-2.8*area/(cell*cell));
  scene[i]=open*vec4f(rgb*lamp.emission*0.012+source*vec3f(10,5.1,2.25),t);
}

fn sampleLight(p:vec2f)->vec3f {
  return textureSampleLevel(radiance,linearSampler,p/max(ru.size.x,ru.size.y),0).rgb;
}
fn energy(p:vec2f)->f32 {
  return dot(sampleLight(p),vec3f(0.2126,0.7152,0.0722));
}

@compute @workgroup_size(128)
fn steer(@builtin(global_invocation_id) id:vec3u){
  if(id.x>=u.n){return;}
  let p=motion[id.x].pos;
  let h=max(ru.size.x,ru.size.y)/f32(N);
  let x=vec2f(h,0);
  let g=vec2f(energy(p+x)-energy(p-x),energy(p+x.yx)-energy(p-x.yx));
  motion[id.x].vel+=lamp.attraction*min(lamp.dt*0.06,2.0)*0.25*g/(0.06+length(g));
}

@vertex fn full(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
  return vec4f(vec2f(f32((i<<1u)&2u),f32(i&2u))*2-1,0,1);
}

@fragment fn composite(@builtin(position) pos:vec4f)->@location(0) vec4f {
  let particlesHere=textureLoad(src,vec2i(pos.xy),0);
  let p=pos.xy/ru.size.w;
  let light=sampleLight(p);
  let color=light/(light+vec3f(1.7));
  let a=max(color.r,max(color.g,color.b));
  let ink=mix(particlesHere.rgb,vec3f(0.01,0.008,0.022)*particlesHere.a,lamp.strength);
  return vec4f(ink+color*(1-particlesHere.a),particlesHere.a+a*(1-particlesHere.a));
}
