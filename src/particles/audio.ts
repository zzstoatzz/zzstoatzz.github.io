import type { EmbedEvent } from "../utils/plyrEmbed";

export class AudioEnvelope {
	private target = 0;
	private level = 0;
	private received = -Infinity;
	private identity = "";
	private sequence = -1;
	get active() { return this.target > 0 || this.level > 0; }

	clear() {
		this.target = this.level = 0;
		this.received = -Infinity;
		this.identity = "";
	}

	reset() {
		this.clear();
		this.sequence = -1;
	}

	accept(event: EmbedEvent, now: number, epoch: number) {
		if (event.sequence <= this.sequence) return false;
		this.sequence = event.sequence;
		const identity = JSON.stringify([event.instance, event.discontinuity, event.track]);
		if (identity !== this.identity) this.level = 0;
		this.identity = identity;
		this.received = now;
		const age = epoch - event.clock.epochMs;
		const live = event.analysis;
		if (age < -100 || age > 500 || event.state !== "playing" || !event.visible
			|| event.analysisStatus !== "available" || !live || live.rms < 0 || live.bands.some(b => b < 0)) {
			this.target = this.level = 0;
		} else {
			this.target = Math.min(1, Math.sqrt(live.rms) * 1.6);
		}
		return true;
	}

	sample(now: number, dt: number) {
		if (now - this.received > 500) this.target = 0;
		const tau = this.target > this.level ? 45 : 180;
		this.level += (this.target - this.level) * (1 - Math.exp(-Math.max(0, Math.min(dt, 100)) / tau));
		if (this.level < 0.001) this.level = 0;
		return this.level;
	}
}

export const audioEnvelope = new AudioEnvelope();
let enabled = false;
const listeners = new Set<() => void>();
export const audioEnabled = () => enabled;
export function subscribeAudio(listener: () => void) {
	listeners.add(listener);
	return () => { listeners.delete(listener); };
}
export function enableAudio(value: boolean) {
	if (enabled === value) return;
	enabled = value;
	audioEnvelope.reset();
	for (const listener of listeners) listener();
}
