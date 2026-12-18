import { expect, test } from "bun:test";
import { RANGES, SETTING_KEYS } from "./config";
import { scaleFor } from "./slider";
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
