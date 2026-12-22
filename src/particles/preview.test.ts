import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { DEFAULT_SETTINGS } from './config';
import { HEIGHT, WIDTH, png, renderFrame, seeded } from './preview';
import { configureField, WasmPhysics } from './wasmPhysics';

const { w: physics } = await WasmPhysics.fromBytes(readFileSync(new URL('./physics.wasm', import.meta.url)));
const look = { ...DEFAULT_SETTINGS, PARTICLE_COUNT: 400 };

function frame(seed: number) {
    physics.seed(seed);
    return renderFrame(physics, look, seeded(seed));
}

test('a look and a seed render the same frame every time', () => {
    expect(frame(7)).toEqual(frame(7));
    expect(frame(8)).not.toEqual(frame(7));
});

test('a frame encodes as a png of the card size', async () => {
    const bytes = await png(frame(7));
    expect([...bytes.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const ihdr = new DataView(bytes.buffer, bytes.byteOffset + 16, 8);
    expect([ihdr.getUint32(0), ihdr.getUint32(4)]).toEqual([WIDTH, HEIGHT]);
});

test('a link with invisible discs still shows thin connections and placed shapes', () => {
    const draw = (width: number, shapes = '') => {
        physics.seed(12);
        return renderFrame(physics, { ...look, AVERAGE_PARTICLE_SIZE: 0, CONNECTION_WIDTH: width, SHAPES: shapes }, seeded(12));
    };
    const fine = draw(0.3);
    const ink = (rgb: Float32Array) => rgb.reduce((sum, v) => sum + v, 0);
    expect(ink(fine)).toBeGreaterThan(WIDTH * HEIGHT * (7 + 6 + 16) / 255 + 1);
    expect(ink(draw(5))).toBeGreaterThan(ink(fine));
    expect(draw(0.3, 'cff0000_0_0_100')[(HEIGHT / 2 * WIDTH + WIDTH / 2) * 3]).toBeGreaterThan(0.8);
});

test('zero drag and signed extremes reach the live and card physics unchanged', () => {
    for (const lines of [false, true]) {
        let received: unknown[] = [];
        configureField({setSettings: (...args) => { received = args; }}, {
            ...DEFAULT_SETTINGS, DRAG: 0, GRAVITY: -95, ATTRACT: 3950,
        }, 400, 210, lines);
        expect(received.slice(0, 10)).toEqual([60, 3950, 0.13, 0.05, -95, 0, 0.8, 400, 210, lines]);
    }
});

test('a shared look renders its luminosity without changing particle placement', () => {
    const base = frame(7);
    physics.seed(7);
    const lit = renderFrame(physics, { ...look, LUMINOSITY: 0.5 }, seeded(7));
    expect(lit.some((v, i) => v > base[i] + 0.02)).toBe(true);
    expect(lit.every(Number.isFinite)).toBe(true);
});

test('backlight alone illuminates a shared look and casts a shadow past the wall', () => {
    physics.seed(7);
    const lit = renderFrame(physics, { ...look, BACKLIGHT: 1, SHAPES: 'sn_0_0_115', AVERAGE_PARTICLE_SIZE: 0, CONNECTION_OPACITY: 0 }, seeded(7));
    const red = (x: number) => lit[(WIDTH * (HEIGHT / 2) + x) * 3];
    expect(red(410)).toBeGreaterThan(0.7);
    expect(red(820)).toBeLessThan(red(100) / 2);
});
