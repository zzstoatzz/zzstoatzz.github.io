// Per-particle operations on a ParticleStore (see particleStore.ts). A particle
// is just an index into the store's arrays.
import type { Settings } from "./config";
import { MIN_RANDOM_SIZE, MAX_RANDOM_SIZE, SIZE_VARIATION_FACTOR, PARTICLE_COLORS, CUSTOM_COLOR } from "./config";
import type { ParticleStore } from "./particleStore";

// Radius from the average size and the particle's fixed variation factor,
// below size one the disc fades away without losing its gravitational pull.
function setSize(s: ParticleStore, i: number, avg: number) {
	const variationAmount = s.sizeVar[i] * SIZE_VARIATION_FACTOR;
	const sizeWithVariation = avg * (1 + variationAmount);
	s.radius[i] = Math.max(MIN_RANDOM_SIZE, Math.min(MAX_RANDOM_SIZE, sizeWithVariation));
	const physical = Math.max(0.5, Math.max(1, avg) * (1 + variationAmount));
	s.mass[i] = Math.PI * physical * physical;
}

// A random color from the mix. Always draws, so the random sequence does not
// depend on the color mode.
export function randomColor(settings: Settings, random = Math.random): number {
	const c = Math.floor(random() * PARTICLE_COLORS.length);
	return settings.PARTICLE_SINGLE_COLOR ? CUSTOM_COLOR : c;
}

// New particle at (x, y) with a small random velocity, a random size
// variation in [-1, 1] and a color (random from the mix, or the single color).
// A seeded `random` makes the same crowd every time (scripts/og.ts).
export function spawnParticle(
	s: ParticleStore,
	i: number,
	x: number,
	y: number,
	settings: Settings,
	random = Math.random,
) {
	s.x[i] = x;
	s.y[i] = y;
	s.vx[i] = (random() - 0.5) * 2;
	s.vy[i] = (random() - 0.5) * 2;
	s.sizeVar[i] = random() * 2 - 1;
	setSize(s, i, settings.AVERAGE_PARTICLE_SIZE);
	s.color[i] = randomColor(settings, random);
}

// Re-derive the size when the size slider changes.
export function applyParticleSettings(s: ParticleStore, i: number, settings: Settings) {
	setSize(s, i, settings.AVERAGE_PARTICLE_SIZE);
}
