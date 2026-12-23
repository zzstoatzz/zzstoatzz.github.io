// Settings, their slider ranges and defaults, and the particle colors.

export interface Settings {
	PARTICLE_COUNT: number;
	AVERAGE_PARTICLE_SIZE: number;
	BACKLIGHT: number;
	LIGHT_COLOR: string;
	RAINBOW: boolean;
	FIREFLIES: number;
	LIGHT_X: number;
	LIGHT_Y: number;
	FOLLOW_MOUSE: boolean;
	DRAG: number;
	EXPLOSION_RADIUS: number;
	EXPLOSION_FORCE: number;
	ATTRACT: number;
	GRAVITY: number;
	ELASTICITY: number;
	INTERACTION_RADIUS: number;
	SMOOTHING_FACTOR: number;
	CONNECTION_OPACITY: number;
	CONNECTION_COLOR: string;
	CONNECTION_WIDTH: number;
	PARTICLE_COLOR: string;
	// true: every particle takes PARTICLE_COLOR; false: a random PARTICLE_COLORS mix
	PARTICLE_SINGLE_COLOR: boolean;
	ENABLE_VORTEX_FORCE: boolean;
	// placed obstacles, as ShapeField.serialize() writes them
	SHAPES: string;
	// experimental: what color does besides look (physics.zig ColorMode)
	COLOR_MODE: ColorMode;
	SPECIES_FORCE: number;
	LIGHT_ATTRACTION: number;
	// picks the species table: the same seed makes the same species
	SPECIES_SEED: number;
	DYE_SPREAD: number;
}

// in physics.zig ColorMode order: the index is what zig gets
export const COLOR_MODES = ["off", "species", "dye"] as const;
export type ColorMode = (typeof COLOR_MODES)[number];
// the table keeps pumping energy in (a chase is a pull one way and a push
// the other), so species only form with this much drag or more; less and the
// crowd boils into a gas
export const SPECIES_DRAG = 0.15;
// species seeds run 0..SPECIES_SEEDS-1
export const SPECIES_SEEDS = 2 ** 31 - 1;

export type SettingKey = keyof Settings;

export interface Range<T> {
	min?: number;
	max?: number;
	// The ordinary rail ends at this magnitude. Links accept the full min/max.
	shoulder?: number;
	step?: number;
	default: T;
	// the only values a string setting may take
	options?: readonly string[];
}

export const RANGES: { [K in SettingKey]: Range<Settings[K]> } = {
	PARTICLE_COUNT: { min: 50, max: 30000, shoulder: 15000, step: 50, default: 1500 },
	AVERAGE_PARTICLE_SIZE: { min: 0, max: 20, shoulder: 6, step: 0.01, default: 1.5 },
	BACKLIGHT: { min: 0, max: 1, step: 0.01, default: 0 },
	LIGHT_COLOR: { default: "#ffb679" },
	RAINBOW: { default: false },
	FIREFLIES: { min: 0, max: 1, step: 0.01, default: 0 },
	LIGHT_X: { min: 0, max: 1, step: 0.001, default: 0.34 },
	LIGHT_Y: { min: 0, max: 1, step: 0.001, default: 0.48 },
	FOLLOW_MOUSE: { default: true },
	DRAG: { min: 0, max: 0.8, shoulder: 0.2, step: 0.005, default: 0.01 },
	EXPLOSION_RADIUS: { min: 50, max: 1500, shoulder: 500, step: 10, default: 250 },
	EXPLOSION_FORCE: { min: 0, max: 30, shoulder: 7.5, step: 0.05, default: 0.5 },
	ATTRACT: { min: -4000, max: 4000, shoulder: 1000, step: 1, default: -100 },
	GRAVITY: { min: -100, max: 100, shoulder: 25, step: 0.5, default: 0 },
	ELASTICITY: { min: 0.1, max: 1.0, step: 0.05, default: 0.8 },
	INTERACTION_RADIUS: { min: 10, max: 300, step: 5, default: 60 },
	SMOOTHING_FACTOR: { min: 0.01, max: 0.3, step: 0.01, default: 0.13 },
	CONNECTION_OPACITY: { min: 0, max: 1, shoulder: 0.5, step: 0.01, default: 0.05 },
	CONNECTION_COLOR: { default: "#64ffda" },
	CONNECTION_WIDTH: { min: 0.1, max: 8, shoulder: 2, step: 0.1, default: 0.3 },
	PARTICLE_COLOR: { default: "#64ffda" },
	PARTICLE_SINGLE_COLOR: { default: false },
	ENABLE_VORTEX_FORCE: { default: false },
	SHAPES: { default: "" },
	COLOR_MODE: { default: "off", options: COLOR_MODES },
	SPECIES_FORCE: { min: 0, max: 1.2, shoulder: 0.3, step: 0.005, default: 0.12 },
	LIGHT_ATTRACTION: { min: -1, max: 1, step: 0.01, default: 0 },
	SPECIES_SEED: { min: 0, max: SPECIES_SEEDS - 1, step: 1, default: 1 },
	DYE_SPREAD: { min: 0, max: 0.8, shoulder: 0.2, step: 0.005, default: 0.02 },
};

export const SETTING_KEYS = Object.keys(RANGES) as SettingKey[];

export const DEFAULT_SETTINGS = Object.fromEntries(
	SETTING_KEYS.map((key) => [key, RANGES[key].default]),
) as unknown as Settings;

// Randomized particle size
export const MIN_RANDOM_SIZE = 0; // absolute minimum radius
export const MAX_RANDOM_SIZE = 32.0; // absolute maximum radius
export const SIZE_VARIATION_FACTOR = 0.6; // size varies +/- 60% from the average

// Particle color presets
export const PARTICLE_COLORS = [
	"#64ffda", // Teal
	"#00bfff", // Deep sky blue
	"#ff6b6b", // Light red
	"#f8f38d", // Light yellow
	"#42b883", // Vue green
	"#bd93f9", // Purple
	"#ff79c6", // Pink
	"#ffb86c", // Orange
];

export type Rgb = [number, number, number];

// "#rrggbb" -> [r, g, b] in 0..1
export function hexToRgb(hex: string): Rgb {
	return [
		Number.parseInt(hex.slice(1, 3), 16) / 255,
		Number.parseInt(hex.slice(3, 5), 16) / 255,
		Number.parseInt(hex.slice(5, 7), 16) / 255,
	];
}

// [r, g, b] per PARTICLE_COLORS entry. Particles store a color as an index:
// 0..PARTICLE_COLORS.length-1 for the mix, CUSTOM_COLOR for the single color.
export const PARTICLE_RGB = PARTICLE_COLORS.map(hexToRgb);
export const CUSTOM_COLOR = PARTICLE_COLORS.length;

// Stroke diameter in device pixels.
export function lineCoverage(settings: Settings) {
	return (settings.CONNECTION_WIDTH || 1) * (window.devicePixelRatio || 1);
}
