import { hexToRgb, type Rgb, type Settings } from "./config";

export const EMITTERS = 5;

// A single spectrum lets the entire scene share one scalar transport pass.
export function lightColor(settings: Settings, ms: number): Rgb {
	const rgb = hexToRgb(settings.LIGHT_COLOR);
	if (settings.RAINBOW) {
		const phase = (ms / 18000) * Math.PI * 2;
		for (let k = 0; k < 3; k++) rgb[k] = 0.56 + 0.44 * Math.cos(phase - k * (2 * Math.PI / 3));
	}
	return [10 * rgb[0] ** 2, 10 * rgb[1] ** 2, 10 * rgb[2] ** 2];
}

// Limit mean optical depth across a screen. Local clumps still cast shadows.
export function absorption(settings: Settings, width: number, height: number) {
	const coverage = settings.PARTICLE_COUNT * settings.AVERAGE_PARTICLE_SIZE ** 2 / (width * height);
	return 2.8 / Math.max(1, coverage / 0.009);
}
