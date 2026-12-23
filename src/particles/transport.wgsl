// https://orionreed.github.io/radiance/reciprocal-hrc/
// Two axes, slopes -span..span, one opaque
// sentinel row between the top and bottom of every line.
struct Ray { lo: vec2f, hi: vec2f }
struct Level { span: u32, base: u32, prev: u32, next: u32 }
@group(0) @binding(0) var<uniform> level: Level;
@group(0) @binding(1) var<storage,read_write> rays: array<Ray>;
@group(0) @binding(2) var<storage,read_write> incoming: array<Ray>;
@group(0) @binding(3) var<storage,read> scene: array<vec2f>;
@group(0) @binding(4) var field: texture_storage_2d<rgba16float,write>;

const stride = N+1u;
fn addr(block:u32, y:i32, k:i32, span:u32) -> u32 {
  return (block*(2u*span+1u)+u32(k+i32(span)))*stride + u32(y+i32(stride))%stride;
}

fn join(a:Ray,b:Ray) -> Ray {
  let t = a.lo.y*b.lo.y;
  return Ray(vec2f(a.lo.x+a.lo.y*b.lo.x,t),vec2f(b.hi.x+b.hi.y*a.hi.x,t));
}

@compute @workgroup_size(128)
fn up(@builtin(global_invocation_id) id:vec3u) {
  let i=id.x;
  let s=level.span;
  if(i>=2u*N/s*(2u*s+1u)*stride){return;}
  let block=i/stride/(2u*s+1u);
  let y=i32(i%stride);
  let k=i32(i/stride%(2u*s+1u))-i32(s);
  if(s==1u){
    let x=block%N;
    let row=u32(y)%N;
    let cell=select(row*N+x,x*N+row,block>=N);
    let v=select(scene[cell],vec2f(0),u32(y)==N);
    rays[i]=Ray(v,v);
    return;
  }
  let h=s/2u;
  let a=k>>1u;
  let b=k-a;
  let first=level.prev;
  var r=join(rays[first+addr(2u*block,y,a,h)],rays[first+addr(2u*block+1u,y+a,b,h)]);
  if(a!=b){
    let other=join(rays[first+addr(2u*block,y,b,h)],rays[first+addr(2u*block+1u,y+b,a,h)]);
    r=Ray(0.5*(r.lo+other.lo),0.5*(r.hi+other.hi));
  }else if(abs(k)<i32(s)){
    // Match the quarter-row variance of odd slopes with a three-path tent.
    let l=join(rays[first+addr(2u*block,y,a-1,h)],rays[first+addr(2u*block+1u,y+a-1,b+1,h)]);
    let hpath=join(rays[first+addr(2u*block,y,a+1,h)],rays[first+addr(2u*block+1u,y+a+1,b-1,h)]);
    r=Ray(0.75*r.lo+0.125*(l.lo+hpath.lo),0.75*r.hi+0.125*(l.hi+hpath.hi));
  }
  rays[level.base+i]=r;
}

// Transpose of the merge. Gather each parent through the same bent paths
// and weights used in the upward pass, without floating-point atomics.
@compute @workgroup_size(128)
fn down(@builtin(global_invocation_id) id:vec3u) {
  let i=id.x;
  let s=level.span;
  if(i>=2u*N/s*(2u*s+1u)*stride){return;}
  let block=i/stride/(2u*s+1u);
  let y=i32(i%stride);
  let k=i32(i/stride%(2u*s+1u))-i32(s);
  let right=(block&1u)!=0u;
  var lo=0.0;
  var hi=0.0;
  var mass=0.0;
  for(var j=-2;j<=2;j++){
    let other=k+j;
    if(abs(other)>i32(s)){continue;}
    let slope=k+other;
    let py=select(y,y-other,right);
    var a=0.0;
    var b=0.0;
    var w=0.0;
    if(s*2u==N){
      let m=f32(slope)/f32(N);
      w=select(1.0,0.5,abs(slope)==i32(N))/(f32(N)*pow(1.0+m*m,1.5));
    }else{
      let parent=incoming[level.next+addr(block/2u,py,slope,2u*s)];
      a=parent.lo.x;
      b=parent.hi.x;
      w=parent.lo.y;
    }
    let sibling=rays[level.base+addr(block^1u,select(y+k,py,right),other,s)];
    let straight=select(0.75,1.0,abs(k)==i32(s));
    let weight=select(select(0.125,0.5,abs(j)==1),straight,j==0);
    mass+=weight*w;
    lo+=weight*select(a,a*sibling.lo.y+sibling.hi.x*w,right);
    hi+=weight*select(b*sibling.hi.y+sibling.lo.x*w,b,right);
  }
  incoming[level.prev+i]=Ray(vec2f(lo,mass),vec2f(hi,0));
}

@compute @workgroup_size(128)
fn resolve(@builtin(global_invocation_id) id:vec3u){
  let x=id.x%N;
  let y=id.x/N;
  if(y>=N){return;}
  var sum=0.0;
  for(var j=0u;j<3u;j++){
    let a=incoming[(3u*x+j)*stride+y];
    let b=incoming[(3u*(N+y)+j)*stride+x];
    sum+=a.lo.x+a.hi.x+b.lo.x+b.hi.x;
  }
  let cell=scene[id.x];
  textureStore(field,vec2u(x,y),vec4f((sum*cell.y+cell.x*3.0)*vec3f(10,5.1,2.25),1));
}
