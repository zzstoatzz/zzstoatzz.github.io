import * as THREE from "three";
import type { Settings } from "./config";
import { lineCoverage } from "./config";
import type { ParticleStore } from "./particleStore";

const MAX_PARTICLES = 50000;
const MAX_CONNECTIONS = 200000;

// Flag a buffer attribute for upload, limited to its first `count` floats.
function markRange(attr: THREE.BufferAttribute, count: number) {
	attr.clearUpdateRanges();
	attr.addUpdateRange(0, count);
	attr.needsUpdate = true;
}

type PointsMesh = THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
type LinesMesh = THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;

// The particle geometry's attribute, as the BufferAttribute this file made it.
function attr(geo: THREE.BufferGeometry, name: string) {
	return geo.getAttribute(name) as THREE.BufferAttribute;
}

export class WebGLParticleRenderer {
	width: number;
	height: number;
	renderer: THREE.WebGLRenderer;
	domElement: HTMLCanvasElement;
	scene: THREE.Scene;
	camera: THREE.OrthographicCamera;
	particlesMesh!: PointsMesh;
	connectionsMesh!: LinesMesh;
	private storeVersion = -1;

	constructor(width: number, height: number) {
		this.width = width;
		this.height = height;

		this.renderer = new THREE.WebGLRenderer({
			alpha: true,
			antialias: false,
			premultipliedAlpha: true,
		});
		this.renderer.setSize(width, height);
		this.renderer.setPixelRatio(window.devicePixelRatio);
		this.renderer.setClearColor(0x000000, 0);

		this.domElement = this.renderer.domElement;

		this.scene = new THREE.Scene();

		// Orthographic camera: y-down matching Canvas 2D coordinates
		// top=0 at screen top, bottom=height at screen bottom
		this.camera = new THREE.OrthographicCamera(0, width, 0, height, -1, 1);

		this._initParticles();
		this._initConnections();
	}

	_initParticles() {
		const geo = new THREE.BufferGeometry();

		const positions = new Float32Array(MAX_PARTICLES * 3);
		const colors = new Float32Array(MAX_PARTICLES * 3);
		const sizes = new Float32Array(MAX_PARTICLES);

		geo.setAttribute("position", new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
		geo.setAttribute("customColor", new THREE.BufferAttribute(colors, 3).setUsage(THREE.DynamicDrawUsage));
		geo.setAttribute("size", new THREE.BufferAttribute(sizes, 1).setUsage(THREE.DynamicDrawUsage));
		geo.setDrawRange(0, 0);

		// Bubble shader — smooth, uniform, no per-particle randomness.
		// Every particle renders identically: solid source color across the
		// full disc, a very gentle inner lift for soap-film feel, hairline
		// antialiased edge. No noise/grain.
		const material = new THREE.ShaderMaterial({
			uniforms: {
				pixelRatio: { value: this.renderer.getPixelRatio() },
				backlight: { value: 0 },
			},
			vertexShader: `
				attribute vec3 customColor;
				attribute float size;
				varying vec3 vColor; varying float radius;
				uniform float pixelRatio;
				void main() {
					vColor = customColor;
					radius = size * pixelRatio; gl_PointSize = ceil(2.0 * radius + 2.0);
					gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
				}
			`,
			fragmentShader: `
				uniform float backlight;
				varying vec3 vColor; varying float radius;
				void main() {
					float d = length(gl_PointCoord - 0.5) * ceil(2.0 * radius + 2.0);
						float r = max(radius, 0.5);
						float alpha = (1.0 - smoothstep(r-0.55, r+0.55, d)) * min(1.0,4.0*radius*radius);
						float core = 1.0-smoothstep(0.0,0.9*r,d);
						vec3 finalColor = vColor + vec3(core * 0.08);

					gl_FragColor = vec4(mix(finalColor, vec3(0.01, 0.008, 0.022), backlight), alpha);
				}
			`,
			transparent: true,
			depthTest: false,
			depthWrite: false,
			blending: THREE.NormalBlending,
		});

		this.particlesMesh = new THREE.Points(geo, material);
		this.particlesMesh.renderOrder = 1;
		this.scene.add(this.particlesMesh);
	}

	_initConnections() {
		const geo = new THREE.InstancedBufferGeometry();
		geo.setAttribute("position", new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3));
		geo.setIndex([0, 1, 2, 2, 1, 3]);
		for (const [name, stride] of [
			["point", 3],
			["tint", 3],
			["opacityPair", 1],
		] as const) {
			const data = new THREE.InstancedInterleavedBuffer(new Float32Array(MAX_CONNECTIONS * 2 * stride), 2 * stride);
			data.setUsage(THREE.DynamicDrawUsage);
			geo.setAttribute(name + "A", new THREE.InterleavedBufferAttribute(data, stride, 0));
			geo.setAttribute(name + "B", new THREE.InterleavedBufferAttribute(data, stride, stride));
		}
		geo.instanceCount = 0;
		const material = new THREE.ShaderMaterial({
			uniforms: {
				connectionColor: { value: new THREE.Vector3() },
				coverage: { value: 1 },
				dpr: { value: this.renderer.getPixelRatio() },
			},
			vertexShader: `
                attribute vec3 pointA, pointB, tintA, tintB;
                attribute float opacityPairA;
                uniform float coverage,dpr;
                uniform vec3 connectionColor;
                varying vec2 local,dims;
                varying vec4 rgba;
                void main(){
						vec2 delta=pointB.xy-pointA.xy;
						float len=max(length(delta),0.0001);
						vec2 axis=delta/len;
						dims=vec2(len*dpr,coverage*0.5);
						float extent=dims.y+0.5;
						local=vec2(mix(-extent,dims.x+extent,position.x),position.y*extent);
						vec2 pt=pointA.xy+(axis*local.x+vec2(-axis.y,axis.x)*local.y)/dpr;
						gl_Position=projectionMatrix*modelViewMatrix*vec4(pt,0.0,1.0);
						rgba=vec4(mix(connectionColor,mix(tintA,tintB,position.x),0.55),opacityPairA);
                }`,
			fragmentShader: `
                varying vec2 local,dims;
                varying vec4 rgba;
                void main(){
						float d=length(vec2(local.x-clamp(local.x,0.0,dims.x),local.y));
						gl_FragColor=vec4(rgba.rgb,rgba.a*clamp(dims.y+0.5-d,0.0,min(1.0,2.0*dims.y)));
                }`,
			transparent: true,
			depthTest: false,
			depthWrite: false,
			side: THREE.DoubleSide,
			forceSinglePass: true,
		});
		this.connectionsMesh = new THREE.Mesh(geo, material);
		this.connectionsMesh.frustumCulled = false;
		this.connectionsMesh.renderOrder = 0;
		this.scene.add(this.connectionsMesh);
	}

	updateParticles(s: ParticleStore, count: number, backlight: number) {
		this.particlesMesh.material.uniforms.backlight.value = backlight;
		const geo = this.particlesMesh.geometry;
		const posArr = attr(geo, "position").array;
		const xs = s.x;
		const ys = s.y;
		for (let i = 0; i < count; i++) {
			posArr[i * 3] = xs[i];
			posArr[i * 3 + 1] = ys[i];
		}
		// Upload only the live range. Without update ranges three.js re-sends
		// the whole MAX_PARTICLES buffer every frame.
		markRange(attr(geo, "position"), count * 3);

		// Color and size change only on spawn or a settings change.
		if (s.version !== this.storeVersion) {
			this.storeVersion = s.version;
			const colArr = attr(geo, "customColor").array;
			const { color, palette } = s;
			for (let i = 0; i < count; i++) colArr.set(palette[color[i]], i * 3);
			attr(geo, "size").array.set(s.radius.subarray(0, count));
			markRange(attr(geo, "customColor"), count * 3);
			markRange(attr(geo, "size"), count);
		}
		geo.setDrawRange(0, count);
	}

	// Upload pre-built connection buffer (built during physics pass to avoid double iteration).
	// connColor: per-endpoint RGB (Float32Array, length vertCount*3) — each line endpoint
	// carries its source particle's color so connections gradient between bubbles.
	uploadConnections(
		connPos: Float32Array,
		connAlpha: Float32Array,
		connColor: Float32Array,
		vertCount: number,
		settings: Settings,
	) {
		const geo = this.connectionsMesh.geometry;

		geo.instanceCount = vertCount / 2;
		if (vertCount === 0) {
			return;
		}

		const cc = settings.CONNECTION_COLOR;
		this.connectionsMesh.material.uniforms.connectionColor.value.set(
			parseInt(cc.slice(1, 3), 16) / 255,
			parseInt(cc.slice(3, 5), 16) / 255,
			parseInt(cc.slice(5, 7), 16) / 255,
		);
		this.connectionsMesh.material.uniforms.coverage.value = lineCoverage(settings);

		for (const [name, src] of [
			["pointA", connPos],
			["tintA", connColor],
			["opacityPairA", connAlpha],
		] as const) {
			const data = (geo.getAttribute(name) as THREE.InterleavedBufferAttribute).data;
			const n = geo.instanceCount * data.stride;
			data.array.set(src.subarray(0, n));
			data.clearUpdateRanges();
			data.addUpdateRange(0, n);
			data.needsUpdate = true;
		}
	}
	render() {
		this.renderer.render(this.scene, this.camera);
	}

	resize(width: number, height: number) {
		this.width = width;
		this.height = height;
		this.renderer.setSize(width, height);
		this.camera.right = width;
		this.camera.bottom = height;
		this.camera.updateProjectionMatrix();
	}

	dispose() {
		this.particlesMesh.geometry.dispose();
		this.particlesMesh.material.dispose();
		this.connectionsMesh.geometry.dispose();
		this.connectionsMesh.material.dispose();
		this.renderer.dispose();
		if (this.domElement.parentElement) {
			this.domElement.parentElement.removeChild(this.domElement);
		}
	}
}
