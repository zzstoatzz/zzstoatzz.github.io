// Reciprocal HRC, following https://orionreed.github.io/radiance/reciprocal-hrc/
// Each ray stores light leaving the low and high ends and transmission between
// them. The reverse traversal distributes incoming light to the same children.
export class Radiance {
	readonly source: Float32Array;
	readonly transmission: Float32Array;
	readonly light: Float32Array;
	private readonly left: Int32Array;
	private readonly right: Int32Array;
	private readonly lo: Float32Array;
	private readonly hi: Float32Array;
	private readonly through: Float32Array;
	private readonly fromLeft: Float32Array;
	private readonly fromRight: Float32Array;
	private readonly mass: Float32Array;
	private readonly root: number;

	constructor(readonly size = 64) {
		if (size < 2 || size & (size - 1)) throw new Error("expected a power of two");
		const pixels = size * size;
		this.source = new Float32Array(pixels);
		this.transmission = new Float32Array(pixels).fill(1);
		this.light = new Float32Array(pixels);

		// Index zero is a black wall. Pad every scanline with one opaque
		// pixel so rays can wrap without carrying light across the boundary.
		const stride = size + 1;
		let count = 1 + pixels;
		for (let span = 2; span <= size; span *= 2) count += (size / span) * (2 * span + 1) * stride;
		this.left = new Int32Array(2 * count);
		this.right = new Int32Array(2 * count);
		let base = 1;
		let next = 1 + pixels;
		for (let span = 2; span <= size; span *= 2) {
			const half = span / 2;
			const start = next;
			const child = (x: number, y: number, slope: number) => {
				if (span === 2) return y === size ? 0 : 1 + x * size + y;
				return base + ((x / half) * (span + 1) + slope + half) * stride + y;
			};
			for (let x = 0; x < size; x += span) {
				for (let k = -span; k <= span; k++) {
					const a = Math.floor(k / 2);
					const b = k - a;
					for (let y = 0; y <= size; y++) {
						this.left[2 * next] = child(x, y, a);
						this.right[2 * next] = child(x + half, (y + a + stride) % stride, b);
						this.left[2 * next + 1] = child(x, y, b);
						this.right[2 * next + 1] = child(x + half, (y + b + stride) % stride, a);
						next++;
					}
				}
			}
			base = start;
		}
		this.root = base;
		this.mass = new Float32Array(next);
		for (let i = base; i < next; i++) {
			const slope = Math.floor((i - base) / stride) / size - 1;
			this.mass[i] = (Math.abs(slope) === 1 ? 0.5 : 1) / (size * (1 + slope ** 2) ** 1.5);
		}
		this.lo = new Float32Array(next);
		this.hi = new Float32Array(next);
		this.through = new Float32Array(next);
		this.fromLeft = new Float32Array(next);
		this.fromRight = new Float32Array(next);
		for (let i = next - 1; i > pixels; i--) {
			for (let j = 2 * i; j <= 2 * i + 1; j++) {
				this.mass[this.left[j]] += this.mass[i] * 0.5;
				this.mass[this.right[j]] += this.mass[i] * 0.5;
			}
		}
	}

	solve() {
		this.light.fill(0);
		this.sweep(false);
		this.sweep(true);
		return this.light;
	}

	private sweep(transpose: boolean) {
		const { size, left, right, lo, hi, through: t, fromLeft: l, fromRight: r } = this;
		const first = 1 + size * size;
		for (let i = 0; i < first - 1; i++) {
			const p = transpose ? i : (i % size) * size + Math.floor(i / size);
			lo[i + 1] = hi[i + 1] = this.source[p];
			t[i + 1] = this.transmission[p];
		}
		for (let i = first; i < this.root; i++) {
			const a = left[2 * i],
				b = right[2 * i],
				c = left[2 * i + 1],
				d = right[2 * i + 1];
			lo[i] = (lo[a] + t[a] * lo[b] + lo[c] + t[c] * lo[d]) * 0.5;
			hi[i] = (hi[b] + t[b] * hi[a] + hi[d] + t[d] * hi[c]) * 0.5;
			t[i] = (t[a] * t[b] + t[c] * t[d]) * 0.5;
		}
		l.fill(0);
		r.fill(0);
		for (let i = lo.length - 1; i >= first; i--) {
			// The weighted energy of each join contributes even when both
			// incoming boundary values are zero.
			for (let j = 2 * i; j <= 2 * i + 1; j++) {
				const a = left[j],
					b = right[j];
				const w = this.mass[i] * 0.5;
				l[a] += l[i] * 0.5;
				r[b] += r[i] * 0.5;
				l[b] += l[i] * t[a] * 0.5 + hi[a] * w;
				r[a] += r[i] * t[b] * 0.5 + lo[b] * w;
			}
		}
		for (let i = 0; i < first - 1; i++) {
			const p = transpose ? i : (i % size) * size + Math.floor(i / size);
			this.light[p] += l[i + 1] + r[i + 1];
		}
	}
}
