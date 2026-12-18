struct P { pos: vec2f, vel: vec2f, mass: f32, radius: f32, color: u32, id: u32 };
struct L { a: u32, b: u32, al: f32 };
// size: css px, stroke width in device pixels and pixel ratio; then the
// connection color; palette has a slot per color
struct R { size: vec4f, conn: vec4f, palette: array<vec4f, 16> };
@group(0) @binding(0) var<uniform> ru: R;
@group(0) @binding(1) var<storage, read> parts: array<P>;
@group(0) @binding(2) var<storage, read> lines: array<L>;

fn clip(p: vec2f) -> vec4f {
  return vec4f(p.x / ru.size.x * 2.0 - 1.0, 1.0 - p.y / ru.size.y * 2.0, 0.0, 1.0);
}

struct DiscOut { @builtin(position) pos: vec4f, @location(0) uv: vec2f, @location(1) col: vec3f, @location(2) radius: f32 };
@vertex fn vs_disc(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> DiscOut {
  let p = parts[ii];
  let corner = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2.0 - 1.0;
  var o: DiscOut;
  o.radius = p.radius * ru.size.w;
  o.uv = corner * (max(0.5, o.radius) + 0.65);
  o.pos = clip(p.pos + o.uv / ru.size.w);
  o.col = ru.palette[min(p.color, 15u)].rgb;
  return o;
}
@fragment fn fs_disc(i: DiscOut) -> @location(0) vec4f {
  let r = max(i.radius, 0.5);
  let d = length(i.uv);
  let a = (1.0 - smoothstep(r-0.55, r+0.55, d)) * min(1.0, 4.0*i.radius*i.radius);
  return vec4f(i.col + vec3f(0.08*(1.0-smoothstep(0.0,0.9*r,d))), a);
}
struct LineOut { @builtin(position) pos: vec4f, @location(0) col: vec4f, @location(1) uv: vec2f, @location(2) dims: vec2f };
@vertex fn vs_line(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> LineOut {
  let l = lines[ii];
  let a = parts[l.a];
  let b = parts[l.b];
  let delta = b.pos-a.pos;
  let len = max(0.0001,length(delta));
  let axis = delta/len;
  let end = (vi & 1u) == 1u;
  let halfWidth = ru.size.z * 0.5;
  let extent = halfWidth+0.5;
  var o: LineOut;
  o.dims = vec2f(len*ru.size.w,halfWidth);
  o.uv = vec2f(select(-extent,o.dims.x+extent,end),select(-extent,extent,vi>=2u));
  o.pos = clip(a.pos+(axis*o.uv.x+vec2f(-axis.y,axis.x)*o.uv.y)/ru.size.w);
  let color = select(a.color,b.color,end);
  o.col = vec4f(mix(ru.conn.rgb,ru.palette[min(color,15u)].rgb,0.55),l.al);
  return o;
}
@fragment fn fs_line(i: LineOut) -> @location(0) vec4f {
  let d = length(vec2f(i.uv.x-clamp(i.uv.x,0.0,i.dims.x),i.uv.y));
  let coverage = clamp(i.dims.y+0.5-d,0.0,min(1.0,2.0*i.dims.y));
  return vec4f(i.col.rgb,i.col.a*coverage);
}
