import { embedProtocol, parseEmbedEvent } from "./plyrEmbed";
import { audioEnvelope } from "../particles/audio";

export const ANALYSIS_ORIGIN = "https://next.plyr.fm";

const messages = {
	disabled: "audio response unavailable in this player",
	"unsupported-browser": "audio response needs desktop Chrome or Edge without touch input",
	unsubscribed: "connecting audio response…",
	"awaiting-playback": "play a track to move the particles",
	background: "audio response paused while hidden",
	paused: "audio response paused",
	buffering: "waiting for audio…",
	"gesture-required": "press play inside the player to enable audio response",
	"cors-unavailable": "this track cannot provide audio response; music still plays",
	"capture-unavailable": "audio response unavailable for this track",
	available: "particles are listening",
};

export function observeAudio(frame: HTMLIFrameElement, status: (text: string) => void) {
	let disconnect = () => {};
	const connect = () => {
		disconnect();
		audioEnvelope.reset();
		const subscription = crypto.randomUUID();
		let ready = false;
		let attempts = 0;
		let lastReceived = performance.now();
		const send = (type: "subscribe" | "unsubscribe") => frame.contentWindow?.postMessage({
			protocol: embedProtocol, type, subscription, hz: 10,
		}, ANALYSIS_ORIGIN);
		const receive = (event: MessageEvent<unknown>) => {
			if (event.origin !== ANALYSIS_ORIGIN || event.source !== frame.contentWindow) return;
			const snapshot = parseEmbedEvent(event.data);
			if (!snapshot || snapshot.subscription !== subscription) return;
			const now = performance.now();
			if (!audioEnvelope.accept(snapshot, now, performance.timeOrigin + now)) return;
			if (document.hidden) audioEnvelope.clear();
			ready = true;
			lastReceived = now;
			status(snapshot.analysisStatus ? messages[snapshot.analysisStatus] : "audio response unavailable");
			if (audioEnvelope.active) window.particleSystem?.wake();
		};
		window.addEventListener("message", receive);
		status("connecting audio response…");
		send("subscribe");
		const timer = setInterval(() => {
			if (!ready && ++attempts < 20) send("subscribe");
			if (performance.now() - lastReceived > 1500) status("waiting for audio response…");
		}, 500);
		disconnect = () => {
			clearInterval(timer);
			window.removeEventListener("message", receive);
			send("unsubscribe");
			audioEnvelope.reset();
		};
	};
	frame.addEventListener("load", connect);
	const visibility = () => { audioEnvelope.clear(); };
	document.addEventListener("visibilitychange", visibility);
	connect();
	return () => {
		frame.removeEventListener("load", connect);
		document.removeEventListener("visibilitychange", visibility);
		disconnect();
	};
}
