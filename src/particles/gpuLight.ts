import { absorption, EMITTERS, lightColor } from "./illumination";
import transport from "./transport.wgsl?raw";
import lighting from "./lighting.wgsl?raw";
import common from "../../zig/src/gpu/common.wgsl?raw";
import type { Settings } from "./config";

const N = 128;
const pixels = N * N;
const groups = (n: number) => Math.ceil(n / 128);

type Kernel = { pipeline: GPUComputePipeline; group: GPUBindGroup; count: number };
type Resources = Record<number, GPUBuffer | GPUTextureView | GPUSampler>;

function bind(device: GPUDevice, pipeline: GPUPipelineBase, resources: Resources) {
	return device.createBindGroup({
		layout: pipeline.getBindGroupLayout(0),
		entries: Object.entries(resources).map(([slot, value]) => ({
			binding: Number(slot),
			resource: value instanceof GPUBuffer ? { buffer: value } : value,
		})),
	});
}

export class GpuLight {
	private buffers: GPUBuffer[] = [];
	private bins: GPUBuffer;
	private params: GPUBuffer;
	private field: GPUTexture;
	private passes: Kernel[] = [];
	private deposit: GPUComputePipeline;
	private steer: GPUComputePipeline;
	private composite: GPURenderPipeline;
	private resources: Resources;
	private drawGroup!: GPUBindGroup;
	private depositGroup!: GPUBindGroup;
	private steerGroup!: GPUBindGroup;
	private particles?: GPUBuffer;
	private target?: GPUTexture;

	constructor(
		private device: GPUDevice,
		format: GPUTextureFormat,
		uni: GPUBuffer,
		runi: GPUBuffer,
		shapes: GPUBuffer,
	) {
		const B = GPUBufferUsage;
		const allocate = (size: number, usage = B.STORAGE) => {
			const b = device.createBuffer({ size, usage });
			this.buffers.push(b);
			return b;
		};
		const module = (code: string) => device.createShaderModule({ code: `const N = ${N}u; const EMITTERS = ${EMITTERS}u;\n` + code });
		const compute = (module: GPUShaderModule, entryPoint: string) =>
			device.createComputePipeline({ layout: "auto", compute: { module, entryPoint } });
		const stage = (pipeline: GPUComputePipeline, res: Resources, n: number) => ({
			pipeline,
			group: bind(device, pipeline, res),
			count: groups(n),
		});
		const sceneModule = module(common + lighting);
		const solver = module(transport);
		this.deposit = compute(sceneModule, "deposit");
		this.steer = compute(sceneModule, "steer");
		this.composite = device.createRenderPipeline({
			layout: "auto",
			vertex: { module: sceneModule, entryPoint: "full" },
			fragment: { module: sceneModule, entryPoint: "composite", targets: [{ format }] },
		});
		this.bins = allocate(8 * pixels, B.STORAGE | B.COPY_DST);
		this.params = allocate(48, B.UNIFORM | B.COPY_DST);
		const scene = allocate(8 * pixels);
		this.field = device.createTexture({
			size: [N, N],
			format: "rgba16float",
			usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
		});
		const field = this.field.createView();
		const sampler = device.createSampler({ minFilter: "linear", magFilter: "linear" });
		this.resources = { 0: uni, 1: runi, 2: this.params, 4: this.bins, 7: field, 8: sampler };
		this.passes.push(
			stage(compute(sceneModule, "raster"), { 0: uni, 2: this.params, 4: this.bins, 5: shapes, 6: scene }, pixels),
		);

		// Retain the outward rays for the transpose. Only adjacent levels
		// of incident light are needed at a time.
		const levels = [];
		let base = 0,
			previous = 0;
		const pitch = 6 * N * (N + 1);
		for (let span = 1; span < N; span *= 2) {
			const count = ((2 * N) / span) * (2 * span + 1) * (N + 1);
			const offset = (levels.length % 2) * pitch;
			const up = allocate(16, B.UNIFORM | B.COPY_DST);
			const down = allocate(16, B.UNIFORM | B.COPY_DST);
			device.queue.writeBuffer(up, 0, new Uint32Array([span, base, previous, 0]));
			device.queue.writeBuffer(down, 0, new Uint32Array([span, base, offset, pitch - offset]));
			levels.push({ count, up, down });
			previous = base;
			base += count;
		}
		const rays = allocate(16 * base);
		const incident = allocate(16 * 2 * pitch);
		const merge = compute(solver, "up"),
			transpose = compute(solver, "down");
		for (const l of levels) this.passes.push(stage(merge, { 0: l.up, 1: rays, 3: scene }, l.count));
		for (const l of levels.reverse()) this.passes.push(stage(transpose, { 0: l.down, 1: rays, 2: incident }, l.count));
		this.passes.push(stage(compute(solver, "resolve"), { 2: incident, 3: scene, 4: field }, pixels));
	}

	solve(
		enc: GPUCommandEncoder,
		sorted: GPUBuffer,
		motion: GPUBuffer,
		n: number,
		settings: Settings,
		dt: number,
		x: number,
		y: number,
		width: number,
		height: number,
	) {
		const r = this.resources;
		if (this.particles !== sorted) {
			this.particles = sorted;
			this.depositGroup = bind(this.device, this.deposit, { 0: r[0], 3: sorted, 4: this.bins });
			this.steerGroup = bind(this.device, this.steer, {
				0: r[0],
				1: r[1],
				2: this.params,
				7: r[7],
				8: r[8],
				9: motion,
			});
		}
		const attraction = settings.COLOR_MODE === "species" ? settings.LIGHT_ATTRACTION : 0;
		this.device.queue.writeBuffer(
			this.params,
			0,
			new Float32Array([
				x, y, settings.BACKLIGHT, attraction, dt, settings.FIREFLIES,
				absorption(settings, width, height), 0, ...lightColor(settings, performance.now()), 0,
			]),
		);
		enc.clearBuffer(this.bins);
		const pass = enc.beginComputePass();
		const run = (pipeline: GPUComputePipeline, group: GPUBindGroup, count: number) => {
			pass.setPipeline(pipeline);
			pass.setBindGroup(0, group);
			pass.dispatchWorkgroups(count);
		};
		run(this.deposit, this.depositGroup, groups(n));
		for (const k of this.passes) run(k.pipeline, k.group, k.count);
		if (attraction) run(this.steer, this.steerGroup, groups(n));
		pass.end();
	}

	retint(settings: Settings, ms: number) {
		this.device.queue.writeBuffer(this.params, 32, new Float32Array(lightColor(settings, ms)));
	}

	draw(pass: GPURenderPassEncoder, target: GPUTexture) {
		if (this.target !== target) {
			this.target = target;
			const r = this.resources;
			this.drawGroup = bind(this.device, this.composite, {
				1: r[1],
				2: this.params,
				7: r[7],
				8: r[8],
				10: target.createView(),
			});
		}
		pass.setPipeline(this.composite);
		pass.setBindGroup(0, this.drawGroup);
		pass.draw(3);
	}

	dispose() {
		for (const buffer of this.buffers) buffer.destroy();
		this.field.destroy();
	}
}
