import { expect, test } from "bun:test";
import { RANGES, SETTING_KEYS } from "./config";
import { bindSlider, scaleFor } from "./slider";
test("every position on the continuous rail round trips, including the shoulders", () => {
	for (const key of SETTING_KEYS) {
		if (RANGES[key].step === undefined) continue;
		const { min, max, a, b, lo, hi, position, number } = scaleFor(key);
		expect(number(a)).toBeCloseTo(lo, 7);
		expect(number(b)).toBeCloseTo(hi, 7);
		expect(position(min)).toBe(0);
		expect(position(max)).toBe(1);
		for (let i = 0; i <= 100; i++) expect(position(number(i / 100))).toBeCloseTo(i / 100, 7);
	}
});

test("touch drags accept signed pointer IDs and keep the value after capture ends", () => {
	const rail = { append() {}, setAttribute() {}, getBoundingClientRect: () => ({ left: 0, width: 300 }) };
	const row = {
		isConnected: true,
		parentElement: { classList: { add() {}, remove() {}, toggle() {} } },
		style: { setProperty() {}, removeProperty() {} },
		append() {}, setPointerCapture() {}, addEventListener() {},
	} as unknown as HTMLElement;
	const input = {
		value: "0.8", parentElement: row, setAttribute() {},
		ownerDocument: { createElement: () => rail },
	} as unknown as HTMLInputElement;
	let elasticity: number;
	const reset = bindSlider(input, "ELASTICITY", {} as HTMLElement, n => { elasticity = n; });
	for (const pointerId of [-143, -1, 0, 1]) {
		reset(0.8);
		elasticity = 0.8;
		const down = {
			pointerId, pointerType: "touch", isPrimary: true, button: 0,
			clientX: 230, clientY: 12, preventDefault() {},
		} as PointerEvent;
		const move = { ...down, clientX: 130 } as PointerEvent;
		row.onpointerdown!(down);
		row.onpointermove!(move);
		expect(elasticity).toBe(0.5);
		row.onpointerup!(move);
		row.onlostpointercapture!(move);
		expect(elasticity).toBe(0.5);
	}
});
