import { ShapeField } from "./shapes";
import { ParticleStore } from "./particleStore";
import { LightField } from "./light";
import { expect, test } from "bun:test";
import { Radiance } from "./radiance";
import { queryOf, settingsFromQuery } from "./settingsManager";

test("luminosity composes with every color mode and preserves signed attraction", () => {
	for (const mode of ["off", "species", "dye"] as const) {
		const look = { COLOR_MODE: mode, LUMINOSITY: 0.41, LIGHT_ATTRACTION: -0.7 };
		expect(settingsFromQuery(queryOf(look))).toEqual(look);
	}
	expect(settingsFromQuery("COLOR_MODE=light")).toEqual({});
});

test("transport is reciprocal through nonuniform fog", () => {
	const field = new Radiance(16);
	for (let i = 0; i < 256; i++) field.transmission[i] = 0.65 + (i % 7) * 0.05;
	for (const [a, b] of [
		[18, 109],
		[49, 210],
		[70, 153],
		[135, 136],
	]) {
		field.source.fill(0);
		field.source[a] = 1;
		const forward = field.solve()[b];
		expect(forward).toBeGreaterThan(0);
		field.source.fill(0);
		field.source[b] = 1;
		expect(field.solve()[a]).toBeCloseTo(forward, 6);
	}
});

test("a wall casts a shadow without light leaking around the grid", () => {
	const field = new Radiance(16);
	field.source[132] = 1;
	expect(field.solve()[140]).toBeGreaterThan(0);
	for (let i = 0; i < 16; i++) field.transmission[16 * i + 8] = 0;
	const result = field.solve();
	expect(result[134]).toBeGreaterThan(0);
	for (let p = 0; p < 256; p++) if (p % 16 > 8) expect(result[p]).toBe(0);
	field.source.fill(0);
	expect(field.solve().every((v) => v === 0)).toBe(true);
});

function scene(count = 1) {
	const shapes = new ShapeField();
	shapes.resize(640, 640);
	const s = new ParticleStore();
	s.resize(count);
	s.x.fill(205);
	s.y.fill(325);
	s.radius.fill(1);
	s.palette[0] = [1, 0, 0];
	s.palette[1] = [0, 0, 1];
	const light = new LightField();
	const center = 4 * (32 * 64 + 20);
	return { s, shapes, light, center };
}

test("equal total area emits equally, independent of IDs and clustering", () => {
	const { s, shapes, light, center } = scene(4);
	light.update(s, shapes, 0.5);
	const cluster = light.rgba.slice();
	expect(cluster[center + 3]).toBeGreaterThan(0);
	s.radius.fill(0);
	s.radius[3] = 2;
	light.update(s, shapes, 0.5);
	expect(light.rgba).toEqual(cluster);
	s.color[3] = 1;
	light.update(s, shapes, 0.5);
	expect(light.rgba[center]).toBe(0);
	expect(light.rgba[center + 2]).toBe(255);
	light.update(s, shapes, 0);
	expect(light.rgba.every((v) => !v)).toBe(true);
});

test("every particle contributes its current color and brighter settings increase output", () => {
	const { s, shapes, light, center } = scene(2);
	s.color[1] = 1;
	light.update(s, shapes, 0.25);
	const alpha = light.rgba[center + 3];
	expect(light.rgba[center]).toBe(255);
	expect(light.rgba[center + 2]).toBe(255);
	light.update(s, shapes, 1);
	expect(light.rgba[center + 3]).toBeGreaterThan(alpha);
});

test("light attraction is signed and doesn't change velocity at zero", () => {
	const { s, shapes, light } = scene(2);
	s.x[1] += 20;
	s.radius[1] = 4;
	light.update(s, shapes, 1);
	light.steer(s, 0, 16);
	expect(s.vx[0]).toBe(0);
	light.steer(s, 1, 16);
	expect(s.vx[0]).toBeGreaterThan(0);
	light.steer(s, -1, 16);
	expect(s.vx[0]).toBeCloseTo(0, 6);
});

test("a single light fades with distance and obstacles block its path", () => {
	const { s, shapes, light, center } = scene();
	s.radius[0] = 5;
	const alpha = (d: number) => light.rgba[center + 4 * d + 3];
	light.update(s, shapes, 1);
	expect(alpha(1)).toBeGreaterThan(alpha(3));
	expect(alpha(3)).toBeGreaterThan(alpha(6));
	expect(alpha(6)).toBeGreaterThan(0);
	for (const type of ["triangle", "circle", "square"] as const) {
		shapes.clear();
		shapes.add(type, 235, 325, 18);
		light.update(s, shapes, 1);
		expect(alpha(6)).toBe(0);
		expect(alpha(1)).toBeGreaterThan(0);
	}
});

test("a gap admits distant light and the cast shadow follows the source", () => {
	const { s, shapes, light } = scene();
	s.resize(0);
	const alpha = (x: number, y: number) => light.rgba[(64 * y + x) * 4 + 3];
	light.update(s, shapes, 0, 1, 155, 325);
	const open = alpha(52, 32);
	expect(open).toBeGreaterThan(10);
	shapes.add("circle", 320, 219, 79);
	shapes.add("circle", 320, 431, 79);
	light.update(s, shapes, 0, 1, 155, 325);
	expect(alpha(52, 32)).toBeGreaterThan(open * 0.65);
	const shadow = alpha(52, 12);
	expect(shadow).toBeLessThan(open * 0.1);
	light.update(s, shapes, 0, 1, 155, 475);
	expect(alpha(52, 32)).toBeLessThan(open * 0.2);
});

test("unlit particles absorb the backlight without emitting it", () => {
	const { s, shapes, light, center } = scene();
	s.radius[0] = 0;
	light.update(s, shapes, 0, 1, 105, 325);
	const open = light.rgba[center + 4 * 10 + 3];
	s.radius[0] = 12;
	light.update(s, shapes, 0, 1, 105, 325);
	expect(light.rgba[center + 4 * 10 + 3]).toBeLessThan(open);
	light.update(s, shapes, 0, 0);
	expect(light.rgba.some(Boolean)).toBe(false);
});
