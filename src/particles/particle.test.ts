import { expect, test } from "bun:test";
import { ParticleStore } from "./particleStore";
import { applyParticleSettings } from "./particle";
import { DEFAULT_SETTINGS } from "./config";

test("subpixel and hidden dots keep their pull", () => {
	const s = new ParticleStore();
	s.resize(1);
	for (const radius of [1, 0.18, 0.01, 0]) {
		applyParticleSettings(s, 0, { ...DEFAULT_SETTINGS, AVERAGE_PARTICLE_SIZE: radius });
		expect(s.radius[0]).toBe(radius);
		expect(s.mass[0]).toBe(Math.PI);
	}
});
