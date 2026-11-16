import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { WasmPhysics } from './wasmPhysics';
import { ParticleStore } from './particleStore';

for (const binary of ['physics.wasm', 'physics-nosimd.wasm']) {
    const { w } = await WasmPhysics.fromBytes(readFileSync(new URL(binary, import.meta.url)));
    const store = new ParticleStore();
    store.attach(w);
    function setup(mode: number, drag: number, gravity: number, attract: number, count = 50) {
        store.resize(count);
        for (let i = 0; i < count; i++) {
            store.x[i] = 30 + (i * 37) % 600;
            store.y[i] = 30 + (i * 53) % 400;
            store.vx[i] = store.vy[i] = 0;
            store.radius[i] = 1.5;
            store.mass[i] = 1;
            store.color[i] = i % 8;
        }
        w.seed(2744);
        w.seedSpecies(2744);
        w.setShapeCount(0);
        w.setMouse(false, 0, 0, 250, 0.5, false, false, false, 0, 1, 0);
        w.setSettings(60, attract, 0.13, 0, gravity, drag, 0.8, 640, 480, false, mode, 0.12, 0.02);
    }
    test(`${binary}: bounded flow acts in every color/drag/gravity/attraction combination`, () => {
        for (const mode of [0, 1, 2]) for (const drag of [0, 0.01, 0.2]) {
            for (const gravity of [-25, 0, 25]) for (const attract of [-1000, 0, 1000]) {
                setup(mode, drag, gravity, attract);
                w.setAudio(0);
                w.step(1000 / 60);
                const base = [...store.vx];
                setup(mode, drag, gravity, attract);
                w.setAudio(1);
                w.step(1000 / 60);
                expect([...store.vx]).not.toEqual(base);
                for (let f = 0; f < 60; f++) w.step(1000 / 60);
                for (let i = 0; i < store.count; i++) {
                    expect(Number.isFinite(store.vx[i]) && Number.isFinite(store.vy[i])).toBe(true);
                    expect(store.x[i]).toBeGreaterThanOrEqual(0);
                    expect(store.x[i]).toBeLessThanOrEqual(640);
                    expect(store.y[i]).toBeGreaterThanOrEqual(0);
                    expect(store.y[i]).toBeLessThanOrEqual(480);
                }
            }
        }
    });
    test(`${binary}: disabled and invalid measurements preserve an isolated resting particle`, () => {
        for (const level of [0, NaN, Infinity, -1]) {
            setup(0, 0, 0, 0, 1);
            w.setAudio(level);
            for (let f = 0; f < 60; f++) w.step(1000 / 60);
            expect(store.x[0]).toBe(30);
            expect(store.y[0]).toBe(30);
        }
    });
}
