import { expect, test } from "bun:test";
import { AudioEnvelope } from "./audio";
import { embedProtocol, parseEmbedEvent, type EmbedEvent } from "../utils/plyrEmbed";

const event: EmbedEvent = {
	protocol: embedProtocol, type: "snapshot", subscription: "test", sequence: 1,
	instance: "one", discontinuity: 0, track: { uri: "at://test/track/one", cid: "one" },
	audioContent: null, state: "playing", position: 10, duration: 100, rate: 1, visible: true,
	clock: { epochMs: 1000, monotonicMs: 100 }, analysisStatus: "available",
	analysis: { source: "live", rms: 0.25, bands: [1, 2, 3], sampleRate: 48000, windowSamples: 2048 },
};

test("audio follows measured level, rejects replay and expires without packets", () => {
	const envelope = new AudioEnvelope();
	expect(envelope.accept(event, 100, 1000)).toBe(true);
	expect(envelope.sample(116, 16)).toBeGreaterThan(0);
	expect(envelope.accept({ ...event, analysis: null }, 117, 1017)).toBe(false);
	for (let now = 200; now < 3000; now += 100) envelope.sample(now, 100);
	expect(envelope.sample(3000, 100)).toBe(0);
});

test("pause, unavailable, stale, source change and reset discard the previous envelope", () => {
	for (const patch of [
		{ state: "paused" as const }, { analysis: null }, { visible: false },
		{ analysisStatus: "cors-unavailable" as const }, { clock: { epochMs: 0, monotonicMs: 0 } },
		{ instance: "two", analysis: null }, { discontinuity: 1, analysis: null },
	]) {
		const envelope = new AudioEnvelope();
		envelope.accept(event, 100, 1000);
		expect(envelope.sample(200, 100)).toBeGreaterThan(0);
		envelope.accept({ ...event, sequence: 2, ...patch }, 200, 1100);
		expect(envelope.sample(216, 16)).toBe(0);
		envelope.reset();
		expect(envelope.accept(event, 100, 1000)).toBe(true);
	}
});

test("seed 2744: generated measurement histories stay finite and bounded", () => {
	let seed = 2744;
	const next = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
	const envelope = new AudioEnvelope();
	for (let i = 0; i < 2000; i++) {
		const rms = next() * 100;
		const packet = { ...event, sequence: i, clock: { epochMs: i * 100, monotonicMs: i * 100 },
			analysis: { source: "live" as const, rms, bands: [next(), next(), next()], sampleRate: 48000, windowSamples: 2048 } };
		const parsed = parseEmbedEvent(packet);
		expect(parsed).toBeDefined();
		if (parsed) envelope.accept(parsed, i * 100, i * 100);
		const value = envelope.sample(i * 100, next() * 200);
		expect(value).toBeGreaterThanOrEqual(0);
		expect(value).toBeLessThanOrEqual(1);
		expect(parseEmbedEvent({ ...packet, analysis: { ...packet.analysis, rms: NaN } })).toBeUndefined();
	}
});
