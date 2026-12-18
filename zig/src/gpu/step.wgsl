// 4. one particle per thread, in sorted order: gather pair forces from the
// 3x3 cells around it (each particle writes only itself, so no float atomics),
// then walls, mouse, the update and shape bounces, and write it back. lines
// go to an append buffer whose counter is also the indirect draw's count.
@group(0) @binding(1) var<storage, read> sorted: array<P>;
@group(0) @binding(2) var<storage, read> starts: array<u32>;
@group(0) @binding(3) var<storage, read_write> out: array<D>;
@group(0) @binding(4) var<storage, read_write> lines: array<L>;
@group(0) @binding(5) var<storage, read_write> args: array<atomic<u32>>;
// [max speed (f32 bits), sum of speed * 256, lines wanted, 0], read back by
// js for the rest check and the line budget
@group(0) @binding(6) var<storage, read_write> st: array<atomic<u32>>;
@group(0) @binding(7) var<storage, read> shapes: array<Shape>;
// physics.zig `species`, row-major: how color a feels color b
@group(0) @binding(8) var<storage, read> species: array<f32>;

// the pair force on a particle at p from one of mass m at q (physics.zig
// sweep): 1/d^2, flat inside min_dist, faded out over the last stretch of r
fn pair(p: vec2f, q: vec2f, m: f32) -> vec2f {
  let d = q - p;
  let d2 = dot(d, d);
  if (d2 >= u.r2 || d2 < 1e-6) { return vec2f(0.0); }
  let dist = sqrt(d2);
  let sd = max(dist, u.min_dist);
  let t = clamp((u.r - dist) * u.inv_band, 0.0, 1.0);
  return (u.fs * m * t * t * (3.0 - 2.0 * t) / (sd * sd * dist)) * d;
}

fn edge(sh: Shape, k: u32) -> vec3f {
  switch k {
    case 0u: { return vec3f(sh.n01.xy, sh.off.x); }
    case 1u: { return vec3f(sh.n01.zw, sh.off.y); }
    case 2u: { return vec3f(sh.n23.xy, sh.off.z); }
    default: { return vec3f(sh.n23.zw, sh.off.w); }
  }
}

fn inside(sh: Shape, p: vec2f, pad: f32) -> bool {
  let d = p - sh.c.xy;
  if (dot(d, d) > (sh.c.z + pad) * (sh.c.z + pad)) { return false; }
  let sides = u32(sh.c.w);
  for (var k = 0u; k < sides; k++) {
    let e = edge(sh, k);
    if (dot(e.xy, p) - e.z >= pad) { return false; }
  }
  return true;
}

// physics.zig bounce: position and normal velocity after the whole step.
fn bounce(pos: f32, vel: f32, dt: f32, radius: f32, size: f32, elasticity: f32) -> vec2f {
  let hi = size - radius;
  if (hi <= radius) { return vec2f(size * 0.5, 0.0); }
  var q = clamp(pos, radius, hi) + vel * dt;
  var v = vel;
  for (var k = 0; k < 16; k++) {
    if (q >= radius && q <= hi) { return vec2f(q, v); }
    let wall = select(hi, radius, q < radius);
    q = wall + (wall - q) * elasticity;
    v *= -elasticity;
  }
  let span = hi - radius;
  let period = 2.0 * span;
  let phase = (q - radius) - period * floor((q - radius) / period);
  return vec2f(radius + min(phase, period - phase), select(v, -v, phase > span));
}

@compute @workgroup_size(128) fn main(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= u.n) { return; }
  let me = sorted[i];
  let p = me.pos;
  var dv = vec2f(0.0);
  let c = cell_xy(p);
  let attr = u.has_attr != 0u;
  let lines_on = u.build_lines != 0u;
  let loadRatio = 3.14159265 * u.r2 * f32(u.n) / (12.0 * max(1.0, u.w * u.h));
  let reach = u.r * inverseSqrt(sqrt(1.0 + loadRatio * loadRatio));
  var wanted = 0u;
  let nl = p.x < u.r;
  let nt = p.y < u.r;
  let nx = nl || u.w - p.x < u.r;
  let ny = nt || u.h - p.y < u.r;
  let walls = attr && u.fs < 0.0 && (nx || ny);
  let species_on = u.mode == MODE_SPECIES && u.sp_force > 0.0;
  let dye_on = u.mode == MODE_DYE && u.dye_rate > 0.0;
  let core = SPECIES_CORE * u.r;
  var color = me.color;
  var seed = me.id * 9781u + u.frame * 6271u + 1u;
  for (var oy = -1; oy <= 1; oy++) {
    let cy = c.y + oy;
    if (cy < 0 || cy >= i32(u.rows)) { continue; }
    // a row's three cells are one contiguous run of sorted particles
    let row = u32(cy) * u.cols;
    let lo = starts[row + u32(max(c.x - 1, 0))];
    let hi = starts[row + u32(min(c.x + 1, i32(u.cols) - 1)) + 1u];
    for (var j = lo; j < hi; j++) {
      let o = sorted[j];
      if (walls) {
        // soft walls (physics.zig wallForce): the mirror images of the
        // neighbors, this particle included, push like the crowd does
        let mx = select(2.0 * u.w - o.pos.x, -o.pos.x, nl);
        let my = select(2.0 * u.h - o.pos.y, -o.pos.y, nt);
        if (nx) { dv += pair(p, vec2f(mx, o.pos.y), o.mass); }
        if (ny) { dv += pair(p, vec2f(o.pos.x, my), o.mass); }
        if (nx && ny) { dv += pair(p, vec2f(mx, my), o.mass); }
      }
      if (j == i) { continue; }
      let d = o.pos - p;
      let d2 = dot(d, d);
      if (d2 >= u.r2 || d2 < 1e-6) { continue; }
      let dist = sqrt(d2);
      if (attr) { dv += pair(p, o.pos, o.mass); }
      if (species_on) {
        // physics.zig sweep: a shared push inside the core, then the table's
        // pull or push, peaking midway out
        var f = dist / core - 1.0;
        if (dist >= core) {
          let m = species[(me.color % MAX_SPECIES) * MAX_SPECIES + o.color % MAX_SPECIES];
          f = m * (1.0 - abs(2.0 * dist - u.r - core) / (u.r - core));
        }
        dv += (u.sp_force * u.dt * 60.0 * f / dist) * d;
      }
      if (dye_on && o.color != me.color && d2 < DYE_REACH * DYE_REACH * u.r2) {
        // physics.zig rub, from this side only: half the chance
        if (rnd(&seed) < 0.5 * u.dye_rate * u.dt * 60.0 * length(me.vel - o.vel)) { color = o.color; }
      }
      if (lines_on && j > i) {
        let al = u.opacity * (1.0 - smoothstep(0.0, reach, dist));
        if (al > 0.001) {
          wanted++;
          // over budget, keep a subset that's stable per pair (no flicker)
          // and spread evenly (no band where the first threads ran)
          let ia = min(me.id, o.id);
          let ib = max(me.id, o.id);
          if (hash((ia * 2654435761u) ^ hash(ib)) <= u.line_keep) {
            let k = atomicAdd(&args[1], 1u);
            if (k < u.line_cap) { lines[k] = L(i, j, al); }
          }
        }
      }
    }
  }

  if (u.m_active != 0u) {
    let d = p - vec2f(u.mx, u.my);
    let d2 = dot(d, d);
    if (u.mode == MODE_DYE && u.m_down != 0u && d2 < PAINT_REACH * PAINT_REACH * u.m_radius * u.m_radius) {
      color = u.paint;
    }
    if (d2 < u.m_radius * u.m_radius && d2 > 1e-6) {
      let dist = sqrt(d2);
      let strength = u.m_force * (1.0 - dist / u.m_radius) * (u.dt * 60.0);
      let dir = d / dist;
      if (u.m_vortex == 0u) {
        dv += dir * strength;
      } else {
        dv += dir * strength * select(1.0, 0.3, u.m_down != 0u);
        if (u.m_spinning != 0u) {
          dv += vec2f(-dir.y, dir.x) * (strength * u.m_vint * 0.8 * u.m_speed);
        }
      }
    }
  }

  // Particle.update
  var v = me.vel + dv;
  let dt_adj = u.dt * 60.0;
  v.y += u.gravity * u.dt;
  if (length(v) > 1e-6) { v *= max(0.0, 1.0 - u.drag * dt_adj); }
  let r = me.radius;
  let e = u.elasticity;
  let horizontal = bounce(p.x, v.x, dt_adj, r, u.w, e);
  let vertical = bounce(p.y, v.y, dt_adj, r, u.h, e);
  var q = vec2f(horizontal.x, vertical.x);
  v = vec2f(horizontal.y, vertical.y);

  // ShapeField.collide
  for (var s = 0u; s < u.nshapes; s++) {
    let sh = shapes[s];
    if (!inside(sh, q, r)) { continue; }
    var n = vec2f(1.0, 0.0);
    var depth = 0.0;
    let sides = u32(sh.c.w);
    if (sides == 0u) {
      let d = q - sh.c.xy;
      let dist = length(d);
      depth = sh.c.z + r;
      if (dist >= 1e-6) { n = d / dist; depth -= dist; }
    } else {
      var best = -1e30;
      for (var k = 0u; k < sides; k++) {
        let ed = edge(sh, k);
        let dd = dot(ed.xy, q) - ed.z;
        if (dd > best) { best = dd; n = ed.xy; }
      }
      depth = r - best;
    }
    if (depth <= 0.0) { continue; }
    q += n * (depth + 0.1);
    let vn = dot(v, n);
    if (vn < 0.0) {
      v += n * (-(1.0 + e) * vn);
      v += vec2f(-n.y, n.x) * ((rnd(&seed) - 0.5) * 0.1 * abs(vn));
    }
  }

  out[i] = D(q, v, me.id, color);
  let sp = length(v);
  atomicMax(&st[0], bitcast<u32>(sp));
  atomicAdd(&st[1], u32(min(sp, 40.0) * 256.0));
  if (wanted > 0u) { atomicAdd(&st[2], wanted); }
}
