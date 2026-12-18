import { RANGES, type SettingKey } from "./config";
const fmt = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: 4 });
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

export function scaleFor(key: SettingKey) {
	const { min = 0, max = 1, shoulder = max, step = 1 } = RANGES[key];
	const hi = shoulder,
		lo = min < 0 ? -hi : min;
	const a = min < lo ? 0.115 : 0,
		b = max > hi ? (a ? 0.885 : 0.84) : 1;
	const power = key === "AVERAGE_PARTICLE_SIZE" ? 1.55 : 1;
	const position = (v: number) =>
		v > hi
			? b + (1 - b) * Math.sqrt((v - hi) / (max - hi))
			: v < lo
				? a - a * Math.sqrt((lo - v) / (lo - min))
				: a + (b - a) * ((v - lo) / (hi - lo)) ** (1 / power);
	const number = (x: number) =>
		x > b
			? hi + (max - hi) * ((x - b) / (1 - b)) ** 2
			: x < a
				? lo - (lo - min) * ((a - x) / a) ** 2
				: lo + (hi - lo) * ((x - a) / (b - a)) ** power;

	return { a, b, lo, hi, min, max, position, number, step };
}
export function bindSlider(input: HTMLInputElement, key: SettingKey, value: HTMLElement, change: (n: number) => void) {
	const { a, b, lo, hi, min, max, position, number, step } = scaleFor(key);
	const row = input.parentElement!,
		group = row.parentElement!;
	const rail = input.ownerDocument.createElement("div");
	rail.className = "rail";
	rail.setAttribute("aria-hidden", "true");
	row.append(rail);
	rail.innerHTML = '<div class="fill"></div><div class="knob"></div>';
	for (const side of [-1, 1]) {
		const edge = side < 0 ? a : b;
		if (edge === 0 || edge === 1) continue;
		for (let i = 0; i <= 9; i++) {
			const tick = input.ownerDocument.createElement("i");
			tick.style.left = 100 * (edge + side * (side < 0 ? a : 1 - b) * (1 - (1 - i / 9) ** 1.35)) + "%";
			tick.style.height = (i === 0 ? 14 : i % 3 === 0 ? 9 : 6) + "px";
			tick.style.opacity = String(i === 0 ? 0.9 : 0.32 + 0.045 * i);
			rail.append(tick);
		}
	}
	let current = +input.value;
	const paint = (n: number) => {
		current = n;
		input.value = String(n);
		value.textContent = fmt(n);
		input.setAttribute("aria-valuetext", fmt(n));
		row.style.setProperty("--p", 100 * position(n) + "%");
		row.style.setProperty("--zero", 100 * position(lo < 0 ? 0 : lo) + "%");
		group.classList.toggle("beyond", n > hi || n < lo);
	};
	const apply = (n: number) => {
		n = clamp(+(Math.round(n / step) * step).toFixed(4), min, max);
		if (n === current) {
			paint(n);
			return;
		}
		change(n);
		paint(n);
	};

	input.oninput = () => apply(+input.value);
	let hold: number | undefined;
	// WebKit touch identifiers can be negative. Only null means idle.
	let id: number | null = null;
	let origin = 0,
		offset = 0,
		goal = 0,
		x = 0,
		frame = 0,
		since = 0,
		last = 0,
		startY = 0,
		startX = 0,
		drag = false;
	function follow(now: number) {
		frame = 0;
		if (id === null || !row.isConnected) return;
		const dt = clamp(now - last, 0, 65);
		last = now;
		const side = goal > b ? 1 : goal < a ? -1 : 0;
		const edge = side > 0 ? b : a;
		if (!side || side * (goal - x) <= 0) {
			x = goal;
			since = 0;
		} else {
			if (side * (x - edge) < 0) {
				x = edge;
				since = 0;
			}
			if (!since) since = now;
			const travel = side > 0 ? 1 - b : a;
			const wait = Math.abs(x - edge) < 0.00001 ? 190 : 0;
			if (now - since >= wait) x += side * Math.min(Math.abs(goal - x), (travel * dt) / 1450);
			if (Math.abs(goal - x) > 1e-6) frame = requestAnimationFrame(follow);
		}
		row.style.setProperty("--pull", String(clamp((goal - x) * 8, -1, 1)));
		apply(number(x));
	}
	function aim(clientX: number) {
		const r = rail.getBoundingClientRect();
		goal = clamp((clientX - r.left) / r.width - offset);
		if (frame) cancelAnimationFrame(frame);
		follow(performance.now());
	}
	row.onpointerdown = (e) => {
		if (!e.isPrimary || e.button !== 0) return;
		e.preventDefault();
		if (e.pointerType === "mouse") input.focus({ preventScroll: true });
		row.setPointerCapture(e.pointerId);
		id = e.pointerId;
		origin = current;
		startX = e.clientX;
		startY = e.clientY;
		drag = false;
		x = position(current);
		since = 0;
		last = performance.now();
		const r = rail.getBoundingClientRect();
		const dx = startX - r.left - r.width * x;
		offset = Math.abs(dx) < 13 ? dx / r.width : 0;
		group.classList.add("tracking");
		if (e.pointerType === "mouse") {
			drag = true;
			aim(startX);
		} else if (startX > r.left + b * r.width || startX < r.left + a * r.width) {
			hold = window.setTimeout(() => {
				if (id !== null && !drag) {
					drag = true;
					aim(startX);
				}
			}, 160);
		}
	};
	row.onpointermove = (e) => {
		if (e.pointerId !== id) return;
		if (!drag && Math.abs(e.clientX - startX) < Math.max(3, Math.abs(e.clientY - startY))) return;
		drag = true;
		aim(e.clientX);
	};
	function end() {
		id = null;
		clearTimeout(hold);
		if (frame) cancelAnimationFrame(frame);
		row.style.removeProperty("--pull");
		group.classList.remove("tracking");
	}
	row.onpointerup = (e) => {
		if (e.pointerId !== id) return;
		if (!drag) aim(e.clientX);
		end();
	};
	row.onpointercancel = row.onlostpointercapture = (e: PointerEvent) => {
		if (e.pointerId === id) {
			end();
			apply(origin);
		}
	};
	input.onkeydown = (e) => {
		const moves: Record<string, number> = {
			ArrowRight: current + step,
			ArrowUp: current + step,
			ArrowLeft: current - step,
			ArrowDown: current - step,
			Home: current > lo ? lo : min,
			End: current < hi ? hi : max,
			PageUp: current + 10 * step,
			PageDown: current - 10 * step,
			Escape: origin,
		};
		if (!(e.key in moves) || (e.key === "Escape" && id === null)) return;
		e.preventDefault();
		end();
		apply(moves[e.key]);
	};
	for (const type of ["touchstart", "touchmove"])
		row.addEventListener(type, (e) => e.stopPropagation(), { passive: true });

	paint(current);
	return (v: number) => {
		end();
		paint(v);
	};
}
