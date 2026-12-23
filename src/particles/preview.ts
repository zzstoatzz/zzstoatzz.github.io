// A still of a look for a link preview: a crowd with the look's settings,
// settled in physics.wasm and drawn the way the renderers draw it
// (webglRenderer.ts, gpu/render.wgsl), as a PNG. scripts/og.ts renders the
// site's own card with it at build; worker/ renders one per shared look.
//
// Use phone density in a landscape viewport. Keep all four walls in view:
// gravity can move almost the whole crowd to a single edge.
import type { Rgb, Settings } from "./config";
import { hexToRgb } from "./config";
import type { GpuExports } from "./gpuPhysics";
import { spawnParticle } from "./particle";
import { LightField } from "./light";
import { ParticleStore } from "./particleStore";
import { ShapeField } from "./shapes";
import { configureField, setObstacles, type PhysicsExports } from "./wasmPhysics";

export const WIDTH = 1200;
export const HEIGHT = 630;
const DPR = 3;

// the screen a look's PARTICLE_COUNT fills, in css px
const PHONE = 375 * 812;

// species take this long to settle into creatures; anything else stops once at rest
const SPECIES_FRAMES = 1518;
const MAX_FRAMES = 900;
const FRAME_MS = 1000 / 60;
const BACKGROUND = hexToRgb("#070610"); // BackgroundContext's default
// mulberry32
export function seeded(s: number) {
	return () => {
		s = (s + 0x6d2b79f5) >>> 0;
		let t = s;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

// The look's frame as rgb floats, WIDTH × HEIGHT. `random` places the crowd,
// and the physics' own rng (wall bounces) is the caller's to seed: with both
// seeded, the same settings render the same frame.
export function renderFrame(
	physics: PhysicsExports & GpuExports,
	settings: Settings,
	random: () => number,
): Float32Array {
	const w = WIDTH / DPR;
	const h = HEIGHT / DPR;
	const count = Math.round((settings.PARTICLE_COUNT * w * h) / PHONE);
	const species = settings.COLOR_MODE === "species";
	const light = settings.BACKLIGHT || settings.FIREFLIES ? new LightField() : null;
	const field = new ShapeField();
	field.resize(w, h);
	field.deserialize(settings.SHAPES);
	const store = new ParticleStore();
	store.attach(physics);
	store.setCustomColor(settings.PARTICLE_COLOR);
	store.resize(count);
	for (let i = 0; i < count; i++) spawnParticle(store, i, random() * w, random() * h, settings, random);

	const s = settings;
	physics.seedSpecies(s.SPECIES_SEED);
	setObstacles(physics, field.shapes);
	configureField(physics, s, w, h, false);
	// Budget pair work, not particle count. Dense looks keep their density,
	// and an intermediate frame catches falling particles before they pile up.
	const neighbors = Math.min(count, (Math.PI * s.INTERACTION_RADIUS ** 2 * count) / (w * h));
	const budget = Math.max(1, Math.floor(55000000 / (count * (neighbors + field.count + 1))));
	const falling = s.GRAVITY ? Math.ceil(125 / Math.sqrt(Math.abs(s.GRAVITY))) : MAX_FRAMES;
	const frames = Math.min(budget, species ? SPECIES_FRAMES : MAX_FRAMES, s.GRAVITY ? falling : Infinity);
	physics.restWake();
	for (let f = 0; f < frames; f++) {
		if (light && species && s.LIGHT_ATTRACTION) {
			// Keep card rendering bounded by sampling the evolving field at most 16 times.
			if (f % Math.ceil(frames / 16) === 0) {
				store.sync();
				light.update(store, field, s.BACKLIGHT, s.LIGHT_X * w, s.LIGHT_Y * h, s);
			}
			light.steer(store, s.LIGHT_ATTRACTION, FRAME_MS);
		}
		const painting = s.COLOR_MODE === "dye" && f < Math.min(60, frames / 2);
		physics.setMouse(
			painting,
			w * 0.43,
			h * 0.5,
			s.EXPLOSION_RADIUS,
			s.EXPLOSION_FORCE,
			s.ENABLE_VORTEX_FORCE,
			painting,
			false,
			0,
			1,
			0,
		);
		if (!physics.step(FRAME_MS)) throw new Error("card simulation failed");
		if (light && species && s.LIGHT_ATTRACTION) store.sync();
		if (!species && !painting && physics.cpuRest()) break;
	}
	configureField(physics, s, w, h, true);
	physics.setMouse(false, 0, 0, 0, 0, false, false, false, 0, 1, 0);
	if (!physics.step(FRAME_MS)) throw new Error("card line pass failed");
	store.sync();

	const px = new Float32Array(WIDTH * HEIGHT * 3);
	for (let i = 0; i < WIDTH * HEIGHT; i++) px.set(BACKGROUND, i * 3);
	if (light) {
		light.update(store, field, s.BACKLIGHT, s.LIGHT_X * w, s.LIGHT_Y * h, s);
		const { size, rgba } = light;
		for (let y = 0; y < HEIGHT; y++) {
			const v = Math.max(0, ((y + 0.5) * size) / WIDTH - 0.5);
			for (let x = 0; x < WIDTH; x++) {
				const u = Math.max(0, Math.min(size - 1.001, ((x + 0.5) * size) / WIDTH - 0.5));
				const offset = (y * WIDTH + x) * 3;
				for (let j = 0; j < 2; j++)
					for (let i = 0; i < 2; i++) {
						const p = ((Math.floor(v) + j) * size + Math.floor(u) + i) * 4;
						const a = ((i ? u % 1 : 1 - (u % 1)) * (j ? v % 1 : 1 - (v % 1)) * rgba[p + 3]) / 255;
						for (let k = 0; k < 3; k++) px[offset + k] += a * (rgba[p + k] / 255 - BACKGROUND[k]);
					}
			}
		}
	}
	const at = (x: number, y: number): [number, number] => [x * DPR, y * DPR];

	if (s.CONNECTION_OPACITY > 0) {
		const conn = hexToRgb(s.CONNECTION_COLOR);
		const verts = physics.connVerts();
		const pos = new Float32Array(physics.memory.buffer, physics.connPosPtr(), verts * 3);
		const alpha = new Float32Array(physics.memory.buffer, physics.connAlphaPtr(), verts);
		const color = new Float32Array(physics.memory.buffer, physics.connColorPtr(), verts * 3);
		const tint = (v: number) => [0, 1, 2].map((k) => conn[k] * 0.45 + color[v * 3 + k] * 0.55) as Rgb;
		for (let v = 0; v < verts; v += 2) {
			const [ax, ay] = at(pos[v * 3], pos[v * 3 + 1]);
			const [bx, by] = at(pos[v * 3 + 3], pos[v * 3 + 4]);
			segment(px, ax, ay, bx, by, tint(v), tint(v + 1), alpha[v], s.CONNECTION_WIDTH * DPR);
		}
	}

	for (let i = 0; i < store.count; i++) {
		const [cx, cy] = at(store.x[i], store.y[i]);
		const color = store.palette[store.color[i]];
		const shade = Math.max(s.BACKLIGHT, s.FIREFLIES);
		const ink = shade ? (color.map((c) => c * (1 - shade) + 0.01 * shade) as Rgb) : color;
		disc(px, cx, cy, store.radius[i] * DPR, ink);
	}
	for (const shape of field.shapes) {
		const { x, y, r, color } = shape;
		const fill: Rgb = color ? hexToRgb(color) : [0, 0, 0];
		const edge: Rgb = color ? fill : hexToRgb("#64ffda");
		const pad = color ? 0.75 : 0.5;
		const left = Math.max(0, Math.floor((x - r - 1) * DPR)),
			right = Math.min(WIDTH, Math.ceil((x + r + 1) * DPR));
		const top = Math.max(0, Math.floor((y - r - 1) * DPR)),
			bottom = Math.min(HEIGHT, Math.ceil((y + r + 1) * DPR));
		for (let iy = top; iy < bottom; iy++)
			for (let ix = left; ix < right; ix++) {
				const cx = (ix + 0.5) / DPR,
					cy = (iy + 0.5) / DPR;
				if (field.contains(shape, cx, cy)) blend(px, ix, iy, fill, color ? 0.82 : 0.72);
				if (field.contains(shape, cx, cy, pad) && !field.contains(shape, cx, cy, -pad))
					blend(px, ix, iy, edge, color ? 0.9 : 0.22);
			}
	}
	return px;
}

function blend(px: Float32Array, ix: number, iy: number, c: Rgb, a: number) {
	if (ix < 0 || iy < 0 || ix >= WIDTH || iy >= HEIGHT || a <= 0) return;
	const o = (iy * WIDTH + ix) * 3;
	for (let k = 0; k < 3; k++) px[o + k] += (c[k] - px[o + k]) * a;
}

function smoothstep(e0: number, e1: number, v: number) {
	const t = Math.min(1, Math.max(0, (v - e0) / (e1 - e0)));
	return t * t * (3 - 2 * t);
}

function disc(px: Float32Array, cx: number, cy: number, r: number, c: Rgb) {
	if (!(r > 0)) return;
	const radius = Math.max(0.5, r),
		extent = radius + 0.55;
	const ink: Rgb = [0, 0, 0];
	for (let y = Math.max(0, Math.floor(cy - extent)); y < Math.min(HEIGHT, cy + extent); y++) {
		for (let x = Math.max(0, Math.floor(cx - extent)); x < Math.min(WIDTH, cx + extent); x++) {
			const d = Math.sqrt((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2);
			if (d >= extent) continue;
			const lift = 0.08 * (1 - smoothstep(0, 0.9 * radius, d));
			for (let k = 0; k < 3; k++) ink[k] = Math.min(1, c[k] + lift);
			blend(px, x, y, ink, (1 - smoothstep(radius - 0.55, extent, d)) * Math.min(1, 4 * r * r));
		}
	}
}

// Scan along the dominant axis, touching only pixels near the capsule.
function segment(
	px: Float32Array,
	ax: number,
	ay: number,
	bx: number,
	by: number,
	ca: Rgb,
	cb: Rgb,
	a: number,
	width: number,
) {
	const flip = Math.abs(by - ay) > Math.abs(bx - ax);
	if (flip) {
		[ax, ay, bx, by] = [ay, ax, by, bx];
	}
	const dx = bx - ax,
		dy = by - ay,
		len2 = dx * dx + dy * dy;
	if (!(len2 > 0)) return;
	const extent = width * 0.5 + 0.5;
	const ink: Rgb = [0, 0, 0];
	const end = Math.min(flip ? HEIGHT : WIDTH, Math.max(ax, bx) + extent);
	for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - extent)); x < end; x++) {
		const u = x + 0.5 - ax;
		const mid = ay + dy * Math.max(0, Math.min(1, u / dx));
		const limit = Math.min(flip ? WIDTH : HEIGHT, mid + extent * 1.42);
		for (let y = Math.max(0, Math.floor(mid - extent * 1.42)); y < limit; y++) {
			const v = y + 0.5 - ay;
			const t = Math.max(0, Math.min(1, (u * dx + v * dy) / len2));
			const d = Math.sqrt((u - t * dx) ** 2 + (v - t * dy) ** 2);
			if (d >= extent) continue;
			for (let k = 0; k < 3; k++) ink[k] = ca[k] + t * (cb[k] - ca[k]);
			blend(px, flip ? y : x, flip ? x : y, ink, a * Math.min(1, width, extent - d));
		}
	}
}

// --- a minimal png: 8-bit rgb, unfiltered (the antialiasing noise defeats
// the row filters), one zlib stream

export async function png(rgb: Float32Array): Promise<Uint8Array<ArrayBuffer>> {
	const stride = WIDTH * 3;
	// each row: filter type 0, then the row's bytes
	const raw = new Uint8Array(HEIGHT * (stride + 1));
	for (let y = 0; y < HEIGHT; y++) {
		for (let i = 0; i < stride; i++) {
			raw[y * (stride + 1) + 1 + i] = Math.round(Math.min(1, Math.max(0, rgb[y * stride + i])) * 255);
		}
	}
	const ihdr = new Uint8Array(13);
	const view = new DataView(ihdr.buffer);
	view.setUint32(0, WIDTH);
	view.setUint32(4, HEIGHT);
	ihdr.set([8, 2, 0, 0, 0], 8);
	const idat = new Uint8Array(
		await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer(),
	);
	return concat([
		new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
		chunk("IHDR", ihdr),
		chunk("IDAT", idat),
		chunk("IEND", new Uint8Array(0)),
	]);
}

function chunk(type: string, data: Uint8Array) {
	const body = concat([new TextEncoder().encode(type), data]);
	const out = new Uint8Array(12 + data.length);
	const view = new DataView(out.buffer);
	view.setUint32(0, data.length);
	out.set(body, 4);
	view.setUint32(8 + data.length, crc32(body));
	return out;
}

function concat(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
	const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
	let o = 0;
	for (const p of parts) {
		out.set(p, o);
		o += p.length;
	}
	return out;
}

function crc32(buf: Uint8Array) {
	let c = ~0;
	for (const byte of buf) {
		c ^= byte;
		for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
	}
	return ~c >>> 0;
}
