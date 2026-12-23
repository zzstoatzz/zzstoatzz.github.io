import { DEFAULT_SETTINGS } from "./config";
import { absorption, EMITTERS, lightColor } from "./illumination";
import { Radiance } from "./radiance";
import type { ParticleStore } from "./particleStore";
import type { ShapeField } from "./shapes";

const SIZE = 64;
const CELLS = SIZE * SIZE;
const STEP = 128 / SIZE;
const TRANSMISSION = Math.exp(-0.006 * STEP);

export class LightField {
	readonly size = SIZE;
	private readonly rays = new Radiance(SIZE);
	private readonly density = new Float32Array(CELLS);
	private readonly intensity = new Float32Array(CELLS);
	readonly rgba = new Uint8ClampedArray(CELLS * 4);
	private cell = 1;

	private obstacles(shapes: ShapeField) {
		const { transmission } = this.rays;
		transmission.fill(TRANSMISSION);
		if (!shapes.count) return;
		const cell = this.cell;
		// Sample coverage at edges so moving a wall doesn't switch whole cells on or off.
		for (let p = 0; p < CELLS; p++) {
			const x = ((p % SIZE) + 0.5) * cell,
				y = (Math.floor(p / SIZE) + 0.5) * cell;
			if (!shapes.hitTest(x, y, cell * 0.71)) continue;
			let open = 0;
			for (let j = -3; j <= 3; j += 2) {
				for (let k = -3; k <= 3; k += 2) {
					if (!shapes.hitTest(x + (k * cell) / 8, y + (j * cell) / 8)) open++;
				}
			}
			transmission[p] *= open / 16;
		}
	}

	update(
		s: ParticleStore,
		shapes: ShapeField,
		backlight: number,
		lampX = shapes.width * 0.34,
		lampY = shapes.height * 0.48,
		settings = DEFAULT_SETTINGS,
		ms = 0,
	) {
		const cell = (this.cell = Math.max(shapes.width, shapes.height) / SIZE);
		this.obstacles(shapes);
		const { transmission: t, source } = this.rays;
		const loss = absorption(settings, shapes.width, shapes.height);
		source.fill(0);
		this.density.fill(0);
		for (let i = 0; i < s.count; i++) {
			if (!s.radius[i] || (shapes.count && shapes.hitTest(s.x[i], s.y[i]))) continue;
			const x = Math.max(0, Math.min(SIZE - 1.001, s.x[i] / cell - 0.5));
			const y = Math.max(0, Math.min(SIZE - 1.001, s.y[i] / cell - 0.5));
			const dx = x % 1,
				dy = y % 1,
				p = Math.floor(y) * SIZE + Math.floor(x);
			const a = (1 - dx) * (1 - dy) * t[p],
				b = dx * (1 - dy) * t[p + 1];
			const c = (1 - dx) * dy * t[p + SIZE],
				d = dx * dy * t[p + SIZE + 1];
			const sum = a + b + c + d;
			if (!sum) continue;
			const area = s.radius[i] ** 2 / sum;
			this.density[p] += a * area;
			this.density[p + 1] += b * area;
			this.density[p + SIZE] += c * area;
			this.density[p + SIZE + 1] += d * area;
			if (i < EMITTERS && settings.FIREFLIES) {
				const power = (1.4 * settings.FIREFLIES) / (STEP * TRANSMISSION);
				source[p] += a * power;
				source[p + 1] += b * power;
				source[p + SIZE] += c * power;
				source[p + SIZE + 1] += d * power;
			}
		}
		for (let p = 0; p < CELLS; p++) {
			const dx = (p % SIZE) + 0.5 - lampX / cell,
				dy = Math.floor(p / SIZE) + 0.5 - lampY / cell;
			source[p] += (backlight * STEP * Math.exp(-0.72 * (dx * dx + dy * dy)) * t[p]) / TRANSMISSION;
			t[p] *= Math.exp((-loss * this.density[p] * STEP) / (cell * cell));
		}
		const incoming = this.rays.solve();
		for (let p = 0; p < CELLS; p++) {
			this.intensity[p] = incoming[p] * t[p] + source[p] * 3;
		}
		this.retint(settings, ms);
	}

	retint(settings: typeof DEFAULT_SETTINGS, ms: number) {
		const tint = lightColor(settings, ms);
		for (let p = 0; p < CELLS; p++) {
			const intensity = this.intensity[p];
			const r = intensity * tint[0],
				g = intensity * tint[1],
				b = intensity * tint[2];
			const cr = r / (r + 1.7),
				cg = g / (g + 1.7),
				cb = b / (b + 1.7);
			const peak = Math.max(cr, cg, cb);
			const scale = peak ? 255 / peak : 0;
			this.rgba[4 * p] = cr * scale;
			this.rgba[4 * p + 1] = cg * scale;
			this.rgba[4 * p + 2] = cb * scale;
			this.rgba[4 * p + 3] = 255 * peak;
		}
	}

	steer(s: ParticleStore, attraction: number, ms: number) {
		const e = this.intensity;
		const gain = attraction * Math.min(ms * 0.06, 2) * 0.25;
		for (let i = 0; i < s.count; i++) {
			const x = Math.max(0, Math.min(SIZE - 1.001, s.x[i] / this.cell - 0.5));
			const y = Math.max(0, Math.min(SIZE - 1.001, s.y[i] / this.cell - 0.5));
			let dx = 0,
				dy = 0;
			for (let j = Math.floor(y); j <= Math.floor(y) + 1; j++) {
				for (let k = Math.floor(x); k <= Math.floor(x) + 1; k++) {
					const weight = (1 - Math.abs(k - x)) * (1 - Math.abs(j - y));
					const p = j * SIZE + k;
					dx += weight * (e[k === SIZE - 1 ? p : p + 1] - e[k ? p - 1 : p]);
					dy += weight * (e[j === SIZE - 1 ? p : p + SIZE] - e[j ? p - SIZE : p]);
				}
			}
			const force = gain / (0.06 / 5.94 + Math.hypot(dx, dy));
			s.vx[i] += force * dx;
			s.vy[i] += force * dy;
		}
	}
}

export class LightLayer extends LightField {
	private readonly canvas = document.createElement("canvas");
	private readonly ctx: CanvasRenderingContext2D;
	private readonly pixels = new ImageData(this.rgba, SIZE, SIZE);

	constructor() {
		super();
		this.canvas.width = this.canvas.height = SIZE;
		this.ctx = this.canvas.getContext("2d")!;
	}

	draw(ctx: CanvasRenderingContext2D) {
		this.ctx.putImageData(this.pixels, 0, 0);
		const span = Math.max(ctx.canvas.width, ctx.canvas.height);
		ctx.drawImage(this.canvas, 0, 0, span, span);
	}
}
